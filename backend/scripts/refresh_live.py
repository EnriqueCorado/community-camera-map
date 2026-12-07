"""Refresh the fast-changing, keyless layers of the static site in place.

Run by every GitHub Pages workflow run right before the build, so the public
site's live layers stay fresh without a server. It only overwrites a layer's
file when the fetch succeeds — on failure the last good copy (carried between
runs in CI's cache, else the committed one) is kept. Nothing is committed back
to git.

    cd backend && uv run python scripts/refresh_live.py            # fast layers
    cd backend && uv run python scripts/refresh_live.py --hourly   # + haze, webcams
    cd backend && uv run python scripts/refresh_live.py --daily    # OpenStreetMap places
    cd backend && uv run python scripts/refresh_live.py --weekly   # nationwide service lists
    cd backend && uv run python scripts/refresh_live.py --weekly --budget 1500 --layer-timeout 600
    cd backend && uv run python scripts/refresh_live.py --keyed    # road ops (511 / OHGO keys)
    cd backend && uv run python scripts/refresh_live.py --carry-in ../live-state   # CI cache
    cd backend && uv run python scripts/refresh_live.py --carry-out ../live-state

--daily and --weekly refresh only their own tier (CI runs the fast refresh
on every run first; which slower tiers are due is decided by data age in
scripts/freshness.py, not by which cron fired).

--weekly goes oldest list first. With --budget (seconds) no layer starts once
it is spent, and the run exits with status 3 if any layer was left out (CI
then retries the tier hours later instead of a week later, and the retry
starts with what this run didn't get to). --layer-timeout caps each layer.

Keys: none needed. The Windy list is refreshed separately in CI
(`--only windy-webcams`) so its key never shares a process with the step that
decodes third-party images. The road-operations layers (KEYED) are baked with
the Iteris 511 / OHGO keys in CI's isolated `cameras` job only, and handed to
the build job as plain files (`--adopt`), so the build job never holds a key.
"""

from __future__ import annotations

import argparse
import asyncio
import datetime as dt
import json
import logging
import math
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import httpx
from bake import SOURCES  # noqa: E402 - sibling script
from freshness import carry_in, carry_out, read_json  # noqa: E402 - sibling script

from app.core.config import get_settings
from app.layers import service as _registry  # noqa: F401 - loads every pack before one is imported
from app.layers.national import ca_water, parity, state_bakes
from app.layers.national.care_compare import WEEKLY as CARE_COMPARE_WEEKLY
from app.layers.national.help_offices import WEEKLY as HELP_OFFICES_WEEKLY
from app.layers.national.roads import KEYED
from app.layers.national.school_meals import WEEKLY as SCHOOL_MEALS_WEEKLY
from app.layers.national.services import WEEKLY as SERVICES_WEEKLY
from app.layers.service import LayerService, record_layer_times, sync_catalog

for _noisy in ("httpx", "httpcore"):
    logging.getLogger(_noisy).setLevel(logging.WARNING)

OUT = Path(__file__).resolve().parent.parent.parent / "frontend" / "public" / "data"

FAST = (
    "flights",
    "air-quality",
    "river-gauges",
    "storm-reports",
    "power-outages",
    "outage-areas",
    "wildfire",
    "weather-alerts",
    "quakes",
    "lane-closures",
    "message-signs",
    "streamflow",
    "road-weather",
    "chain-controls",
    *parity.FAST,  # ODIN multi-state outages (national/parity.py)
)
# Slow-changing, and Overpass servers rate-limit: once a day.
DAILY = (
    "drought",  # the Drought Monitor updates weekly (Thursdays)
    "voting",  # empties itself once the election is over
    "wastewater",  # CDC updates weekly
    "groundwater",  # DWR posts new well readings daily
    "ceqa-projects",  # filings arrive daily
    "housing-proposals",  # yearly reports, checked daily (cheap)
    "new-homes",
    "aed",
    "drinking-water",
    "restrooms",
    "ev-chargers",
    "libraries",
    "playgrounds",
    "pharmacies",
    "fire-stations",
    "free-wifi",
    "food-banks",
    "clinics",
    "community-centers",
    "farmers-markets",
    *state_bakes.DAILY,  # state feeds (national/state_bakes.py)
    *parity.DAILY,  # nationwide equivalents of CA-only layers (national/parity.py)
)
# Nationwide baked lists that change slowly and take minutes to rebuild
# (PDF/spreadsheet downloads + Census geocoding): once a week, own cache in CI.
WEEKLY = (
    *SERVICES_WEEKLY,
    *HELP_OFFICES_WEEKLY,  # SSA, LSC legal aid, Marketplace assisters, post offices (home)
    *CARE_COMPARE_WEEKLY,  # CMS dialysis, hospice, home health, hospital ratings
    "building-permits",  # Census BPS: yearly, by place
    *state_bakes.WEEKLY,  # state child-care lists (Texas is geocoded)
    *SCHOOL_MEALS_WEEKLY,  # free school meals, one file per state (NCES + state lists)
    *ca_water.WEEKLY,  # CA SAFER water systems, dry wells by tract, WIC stores
)
HOURLY = (
    "reservoirs",
    "fire-weather",
    "volcanoes",
    "fire-cameras",  # before smoke-haze, which reuses it
    "smoke-haze",
    "river-cameras",
    "fire-hotspots",
    "wildfire-perimeters",
    *state_bakes.HOURLY,
)  # haze reuses fire-cameras


# Exit status when --budget ran out before every layer was tried.
BUDGET_SPENT = 3
# A layer left out by the budget still counts as done when it was tried (or
# refreshed) this recently: the weekly lists rotate across runs.
TRIED_WITHIN = 6 * 24 * 3600


def _stamp(table: dict, name: str) -> float:
    try:
        v = float(table.get(name, 0))
    except (TypeError, ValueError):
        return 0.0
    return v if math.isfinite(v) else 0.0


def last_touched(name: str) -> float:
    """The later of a layer's last refresh (layer_times.json) and its last
    failed or timed-out attempt (layer_attempts.json)."""
    times = read_json(OUT / "layer_times.json", {})
    attempts = read_json(OUT / "layer_attempts.json", {})
    return max(_stamp(times, name), _stamp(attempts, name))


def oldest_first(names: tuple[str, ...]) -> tuple[str, ...]:
    """`names` by when they were last refreshed or tried, never-touched first;
    ties keep their order. A layer that keeps failing goes to the back instead
    of using the budget first on every run."""
    return tuple(sorted(names, key=last_touched))


def record_attempts(names: list[str]) -> None:
    if not names:
        return
    path = OUT / "layer_attempts.json"
    attempts = read_json(path, {})
    now = time.time()
    for n in names:
        attempts[n] = now
    path.write_text(json.dumps(attempts, indent=0, sort_keys=True))


async def main(
    names: tuple[str, ...],
    budget: float | None = None,
    layer_timeout: float | None = None,
) -> int:
    settings = get_settings()
    start = time.monotonic()
    left_out: list[str] = []
    catalog_path = OUT / "layers.json"
    catalog = json.loads(catalog_path.read_text())
    by_name = {c["name"]: c for c in catalog}
    ok = 0
    refreshed: list[str] = []
    failed: list[str] = []
    async with httpx.AsyncClient(
        timeout=60.0, headers={"User-Agent": "community-camera-map/refresh"}, follow_redirects=True
    ) as client:
        layers = LayerService(settings=settings, client=client, fallback_to_baked=False)
        # Registry changes (new layers, titles, views) reach the catalog first,
        # so layers added since the last bake can be marked available below.
        catalog = sync_catalog(catalog, layers.list_layers(), SOURCES)
        by_name = {c["name"]: c for c in catalog}
        for i, name in enumerate(names):
            layer = next((x for x in layers.list_layers() if x.name == name), None)
            if layer is None or not layers.is_available(layer):
                print(f"  skip {name}")
                continue
            # This layer may use what's left of the budget, up to its own cap.
            cap = layer_timeout
            if budget is not None:
                remaining = budget - (time.monotonic() - start)
                if remaining < 1:
                    left_out = list(names[i:])
                    break
                cap = remaining if cap is None else min(cap, remaining)
            try:
                body = await asyncio.wait_for(layers.get_bytes(name), cap)
                n = len(json.loads(body).get("features", []))
            except TimeoutError:
                if budget is not None and time.monotonic() - start >= budget - 1:
                    left_out = list(names[i:])  # cut short by the budget: not really tried
                    print(f"  keep {name} (budget spent)")
                    break
                limit = f" after {cap:.0f} s" if cap is not None else ""
                print(f"  keep {name} (timed out{limit})")
                failed.append(name)
                continue
            except Exception as exc:  # noqa: BLE001 - keep the last good file
                print(f"  keep {name} (refresh failed: {type(exc).__name__})")
                failed.append(name)
                continue
            (OUT / "layers" / f"{name}.geojson").write_bytes(body)
            if name in by_name:
                by_name[name]["available"] = True
                by_name[name]["count"] = n
            ok += 1
            refreshed.append(name)
            print(f"  {name}: {n} features")
    catalog_path.write_text(json.dumps(catalog, separators=(",", ":")))
    record_layer_times(refreshed)
    record_attempts(failed)
    fast = [n for n in names if n in FAST]
    # Only claim "live" when most of the live layers refreshed: one source
    # working while the rest fail must not hide an outage from the alarm.
    if fast and 2 * len(set(refreshed) & set(fast)) >= len(fast):
        meta_path = OUT / "meta.json"
        meta = json.loads(meta_path.read_text()) if meta_path.exists() else {}
        meta["live_at"] = dt.datetime.now(dt.UTC).isoformat(timespec="seconds")
        meta_path.write_text(json.dumps(meta))
    print(f"refreshed {ok}/{len(names)} layers")
    if left_out:
        print(
            f"::warning::refresh budget ({budget:.0f} s) spent; {len(left_out)} layers left "
            f"for the next run: {', '.join(left_out)}"
        )
        # Done when every layer left out was refreshed or tried in a recent
        # run: otherwise a set slower than one budget would never finish.
        cutoff = time.time() - TRIED_WITHIN
        if any(last_touched(n) < cutoff for n in left_out):
            return BUDGET_SPENT
    return 0


def adopt(names: str, src: Path | None = None) -> int:
    """Mark each of `names` (comma-separated) available if a valid
    FeatureCollection was dropped in place, or (with `src`) arrived in `src`
    and is moved in place (the Windy list and the keyed road layers are built in
    isolated CI jobs and handed over as data). A layer whose file didn't arrive
    keeps its previous copy, count and time."""
    catalog_path = OUT / "layers.json"
    catalog = json.loads(catalog_path.read_text())
    adopted: list[str] = []
    for name in names.split(","):
        path = OUT / "layers" / f"{name}.geojson"
        incoming = (src / f"{name}.geojson") if src else path
        try:
            fc = json.loads(incoming.read_text())
            ok = fc.get("type") == "FeatureCollection" and isinstance(fc.get("features"), list)
        except (OSError, ValueError, AttributeError):
            ok = False
        if not ok:
            if name == "windy-webcams":  # no committed copy to fall back on
                path.unlink(missing_ok=True)
            print(f"  no valid {name} artifact; kept the previous copy")
            continue
        if src:
            path.write_text(json.dumps(fc, separators=(",", ":")))
        for c in catalog:
            if c["name"] == name:
                c["available"] = True
                c["count"] = len(fc["features"])
        adopted.append(name)
        print(f"  adopted {name}: {len(fc['features'])} features")
    catalog_path.write_text(json.dumps(catalog, separators=(",", ":")))
    if timed := [n for n in adopted if n != "windy-webcams"]:  # "updated X ago"
        record_layer_times(timed)
    return 0


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--hourly", action="store_true", help="also refresh slower/heavier layers")
    ap.add_argument("--daily", action="store_true", help="refresh the OpenStreetMap places")
    ap.add_argument("--weekly", action="store_true", help="refresh the nationwide service lists")
    ap.add_argument(
        "--budget", type=float, help="seconds: start no layer after this; exit 3 if any was left"
    )
    ap.add_argument("--layer-timeout", type=float, help="seconds: give up on one layer after this")
    ap.add_argument("--keyed", action="store_true", help="refresh the keyed road-ops layers")
    ap.add_argument("--only", help="comma-separated layer names (e.g. windy-webcams)")
    ap.add_argument(
        "--adopt", help="mark already-present layer files available (comma-separated; CI artifacts)"
    )
    ap.add_argument("--from", dest="src", type=Path, help="--adopt: take the files from this dir")
    ap.add_argument(
        "--carry-in", type=Path, help="CI: take newer layers/times/counts from this cached dir"
    )
    ap.add_argument(
        "--carry-out", type=Path, help="CI: save layers/times/counts/meta to this cached dir"
    )
    args = ap.parse_args()
    # Progress shows up in the CI log as it happens (and survives a timeout).
    sys.stdout.reconfigure(line_buffering=True)  # type: ignore[union-attr]
    if args.adopt:
        raise SystemExit(adopt(args.adopt, args.src))
    if args.carry_in:
        taken = carry_in(OUT, args.carry_in)
        print(f"carried in {len(taken)} newer layers: {', '.join(taken) or '-'}")
        raise SystemExit(0)
    if args.carry_out:
        saved = carry_out(OUT, args.carry_out, FAST)
        print(f"carried out {len(saved)} layer states ({len(FAST)} fast layer files)")
        raise SystemExit(0)
    chosen = (
        tuple(args.only.split(","))
        if args.only
        else KEYED  # CI: only in the isolated job that holds the 511 / OHGO keys
        if args.keyed
        else oldest_first(WEEKLY)  # CI refreshes FAST in its own step on every run
        if args.weekly
        else DAILY
        if args.daily
        else FAST + (HOURLY if args.hourly else ())
    )
    raise SystemExit(asyncio.run(main(chosen, args.budget, args.layer_timeout)))
