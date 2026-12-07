"""When the Pages workflow's slower refresh tiers are due, and whether the
data about to be deployed is fresh. Standard library only: the workflow's
`plan` job runs it with the runner's own python3, before anything is installed.

GitHub delivers only a fraction of scheduled runs (about 8 a day for a
15-minute cron), often late, so nothing here needs a particular cron to fire
(the watchdog in watchdog/ also starts runs when the site's data gets old).
Each tier records when it last *ran* (attempted, so a failing source can't
make every run retry a long refresh) in `live-state/tiers.json`, which the
workflow carries between runs in its own cache. The hourly tiers are due
again once that record is old enough; the daily and weekly tiers once their
cron's time has passed since it (the first run after, however late), so they
keep their time of day instead of drifting. A weekly refresh that didn't
finish (`mark --ok` never ran) is retried after RETRY_AFTER, not a week later.

    python3 scripts/freshness.py plan --state ../live-state --event schedule --schedule "7 * * * *"
    # (key=value lines also go to $GITHUB_OUTPUT when it is set)
    python3 scripts/freshness.py mark --state ../live-state --at "$PLAN_NOW" hourly cameras
    python3 scripts/freshness.py mark --state ../live-state --at "$PLAN_NOW" --ok weekly
    python3 scripts/freshness.py check --meta ../frontend/public/data/meta.json \
        --deployed https://example.github.io/site/data/meta.json --max-hours 3

The carry helpers (`carry_in` / `carry_out`) move the refreshed layer files,
their times and counts, and meta.json between the build and that cache, so a
run that can't refresh something deploys the last good copy rather than the
one committed to git. scripts/refresh_live.py calls them (`--carry-in`,
`--carry-out`) with its FAST layer list.
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import math
import os
import re
import shutil
import urllib.request
from collections.abc import Iterable
from pathlib import Path

HOUR = 3600.0
# Each tier's own cron in .github/workflows/pages.yml (a test checks that
# they are there). Simple crons only: "M H * * *" or "M H * * D".
TIER_CRON = {
    "hourly": "7 * * * *",
    "cameras": "7 * * * *",
    "daily": "37 11 * * *",
    "weekly": "41 9 * * 1",
}
# Tiers due by age: again once their last run is this old (slightly under the
# period, so a run a few minutes early still counts), and always when their
# own cron fires (even late).
DUE_AFTER = {
    "hourly": 55 * 60.0,  # haze index, webcam lists, fire layers
    "cameras": 55 * 60.0,  # Iteris allows 10 calls / 60 s per key: hourly at most
}
# Tiers on the calendar: due on the first run after their cron's latest time
# that they haven't run since, so they keep their schedule (an age rule like
# "23 hours", stamped with the run time, drifts earlier every period).
CALENDAR = (
    "daily",  # OpenStreetMap places + plate readers (Overpass rate-limits)
    "weekly",  # nationwide service lists (refresh_live.py budget: 25 minutes)
)
TIERS = (*DUE_AFTER, *CALENDAR)
# A tier here whose last attempt didn't finish (no `mark --ok` at or after it:
# the step timed out or refresh_live.py ran out of budget) is due again this
# long after that attempt instead of a whole period later. It resumes with
# the oldest lists (refresh_live.py --weekly goes oldest first).
RETRY_AFTER = {"weekly": 12 * HOUR}
# The History slider's daily snapshot: once per UTC day, from this hour on
# (around midday Pacific, as the old "12 20 * * *" cron).
HISTORY_HOUR_UTC = 20
# Runs that always refresh these tiers: a push may add layers or fix a
# transform; a manual run means "refresh now". (Weekly never: 25 minutes.)
# A manual run with tiers=auto (the watchdog's) forces nothing: it plans by
# data age like a scheduled run.
FORCED = {
    "push": ("hourly", "cameras"),
    "workflow_dispatch": ("hourly", "cameras", "daily", "history"),
}
MODES = ("all", "auto")
# The deployed data counts as out of date past this age (the site's amber
# "may be out of date" state uses the same 3 hours: frontend/src/live-age.ts).
STALE_HOURS = 3.0

_NAME = re.compile(r"^[a-z0-9][a-z0-9-]{0,80}$")  # layer names: also safe file names


def _now() -> float:
    return dt.datetime.now(dt.UTC).timestamp()


# Times from the cache or the deployed site are only trusted when they are
# finite and not in the future (a little clock skew allowed): a bad or
# poisoned value must never make a tier "never due", crash the plan, or make
# every later deploy look like a rollback.
SKEW = 10 * 60.0


def _sane(t: object, now: float) -> float | None:
    try:
        t = float(t)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return None
    return t if math.isfinite(t) and 0 <= t <= now + SKEW else None


def read_json(path: Path, default):
    try:
        data = json.loads(path.read_text())
    except (OSError, ValueError):
        return default
    return data if isinstance(data, type(default)) else default


def write_json(path: Path, data, *, compact: bool = False) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if compact:
        path.write_text(json.dumps(data, separators=(",", ":")))
    else:
        path.write_text(json.dumps(data, sort_keys=True, indent=0))


def load_tiers(state: Path, now: float | None = None) -> dict[str, float]:
    """Recorded tier runs; unusable entries are dropped (that tier is due)."""
    now = _now() if now is None else now
    raw = read_json(state / "tiers.json", {})
    out: dict[str, float] = {}
    for k, v in raw.items():
        if (t := _sane(v, now)) is not None:
            out[str(k)] = t
    # State saved before "<tier>:ok" existed: its last run counts as finished
    # (otherwise the first run after the upgrade redoes a finished tier).
    for tier in RETRY_AFTER:
        if tier in out and f"{tier}:ok" not in raw:
            out[f"{tier}:ok"] = out[tier]
    return out


def mark(
    state: Path, names: Iterable[str], now: float | None = None, *, ok: bool = False
) -> dict[str, float]:
    """Record that `names` ran (were attempted) now; with `ok`, that they
    finished (stored as "<tier>:ok", with the same plan time as the attempt)."""
    t = _now() if now is None else now
    tiers = load_tiers(state, t)
    for n in names:
        if n not in TIERS and n != "history":
            raise ValueError(f"unknown tier {n!r}")
        tiers[f"{n}:ok" if ok else n] = t
        if not ok and n in RETRY_AFTER:
            # "Never finished" (0), so load_tiers doesn't take this new state
            # for one saved before ":ok" existed.
            tiers.setdefault(f"{n}:ok", 0.0)
    write_json(state / "tiers.json", tiers)
    return tiers


def last_slot(cron: str, now: float) -> float:
    """The latest time at or before `now` that `cron` fires (UTC): "M H * * *"
    (daily) or "M H * * D" (weekly; D is cron's 0-6 from Sunday)."""
    minute, hour, dom, month, dow = cron.split()
    if dom != "*" or month != "*":
        raise ValueError(f"unsupported cron {cron!r}")
    t = dt.datetime.fromtimestamp(now, dt.UTC)
    slot = t.replace(hour=int(hour), minute=int(minute), second=0, microsecond=0)
    if dow != "*":
        slot -= dt.timedelta(days=(t.weekday() - (int(dow) - 1)) % 7)  # Python: Monday = 0
    if slot > t:
        slot -= dt.timedelta(days=1 if dow == "*" else 7)
    return slot.timestamp()


def plan(
    tiers: dict[str, float], now: float, event: str, schedule: str = "", mode: str = "all"
) -> dict[str, bool]:
    """Which tiers this run should refresh. A tier never recorded is due (a
    cold cache: one full refresh, then back to normal)."""
    if mode not in MODES:
        raise ValueError(f"unknown tiers mode {mode!r}")
    auto = event == "workflow_dispatch" and mode == "auto"
    forced = set() if auto else set(FORCED.get(event, ()))
    out: dict[str, bool] = {}
    for tier in TIERS:
        last = tiers.get(tier)
        if tier in forced or last is None:
            out[tier] = True
        elif tier in DUE_AFTER:
            own_cron = event == "schedule" and bool(schedule) and TIER_CRON[tier] == schedule
            out[tier] = own_cron or now - last >= DUE_AFTER[tier]
        else:
            ok = tiers.get(f"{tier}:ok")
            unfinished = tier in RETRY_AFTER and (ok is None or ok < last)
            # Retries wait for a scheduled or manual run: a watchdog dispatch
            # (auto) is there to ship fresh live data, not to hold it back.
            out[tier] = last < last_slot(TIER_CRON[tier], now) or (
                unfinished and not auto and now - last >= RETRY_AFTER[tier]
            )
    today = dt.datetime.fromtimestamp(now, dt.UTC)
    last_h = tiers.get("history")
    last_day = dt.datetime.fromtimestamp(last_h, dt.UTC).date() if last_h is not None else None
    out["history"] = "history" in forced or (
        today.hour >= HISTORY_HOUR_UTC and last_day != today.date()
    )
    return out


def parse_time(value, now: float | None = None) -> float | None:
    """An ISO-8601 time (naive = UTC) as epoch seconds, or None. With `now`,
    a time in the future (beyond clock skew) is None too."""
    if not isinstance(value, str) or not value or len(value) > 40:
        return None
    try:
        t = dt.datetime.fromisoformat(value)
    except ValueError:
        return None
    if t.tzinfo is None:
        t = t.replace(tzinfo=dt.UTC)
    ts = t.timestamp()
    return ts if now is None else _sane(ts, now)


def iso(ts: float | None) -> str:
    """Normalized ISO time (UTC), or "" (safe for $GITHUB_OUTPUT and logs)."""
    if ts is None:
        return ""
    return dt.datetime.fromtimestamp(ts, dt.UTC).isoformat(timespec="seconds")


def live_age_hours(meta: dict, now: float) -> float | None:
    t = parse_time(meta.get("live_at"))
    return None if t is None else max(0.0, (now - t) / HOUR)


def check(
    meta: dict, now: float, deployed: dict | None, max_hours: float = STALE_HOURS
) -> dict[str, object]:
    """Is the meta.json about to be deployed fresh, and not older than what's
    live now? `regression` means deploying it would roll the site back."""
    age = live_age_hours(meta, now)
    ours = parse_time(meta.get("live_at"))
    # A deployed time in the future is ignored (it would block every deploy).
    theirs = parse_time((deployed or {}).get("live_at"), now)
    return {
        "live_at": iso(ours),
        "age_hours": "" if age is None else f"{age:.1f}",
        "stale": age is None or age > max_hours,
        "regression": theirs is not None and (ours is None or ours < theirs),
        "deployed_live_at": iso(theirs),
    }


# --- carrying refreshed data between runs (scripts/refresh_live.py) ---------


def _sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _is_fc(path: Path) -> bool:
    try:
        fc = json.loads(path.read_text())
    except (OSError, ValueError):
        return False
    return (
        isinstance(fc, dict)
        and fc.get("type") == "FeatureCollection"
        and isinstance(fc.get("features"), list)
    )


def carry_out(out: Path, state: Path, carried: Iterable[str]) -> dict[str, dict]:
    """Save this build's data state into `state` (the cached folder): each
    timed layer's fetch time, feature count and file hash (state.json), the
    files of the `carried` layers (the FAST ones: no other cache holds them),
    and meta.json. tiers.json is left alone."""
    times = read_json(out / "layer_times.json", {})
    catalog = {c.get("name"): c for c in read_json(out / "layers.json", []) if isinstance(c, dict)}
    files = state / "layers"
    if files.exists():
        shutil.rmtree(files)
    files.mkdir(parents=True)
    carried = set(carried)
    entries: dict[str, dict] = {}
    now = _now()
    for name, raw_t in times.items():
        path = out / "layers" / f"{name}.geojson"
        t = _sane(raw_t, now)
        if t is None or not _NAME.match(name) or not path.is_file():
            continue
        count = catalog.get(name, {}).get("count")
        entries[name] = {
            "t": t,
            "n": count if isinstance(count, int) else None,
            "sha": _sha(path),
        }
        if name in carried:
            shutil.copyfile(path, files / path.name)
    write_json(state / "state.json", entries, compact=True)
    meta = read_json(out / "meta.json", {})
    write_json(state / "meta.json", meta, compact=True)
    return entries


def carry_in(out: Path, state: Path) -> list[str]:
    """Bring a cached data state into this build, layer by layer, wherever the
    cached copy is newer than the one here (committed or just restored):

    - a carried file (FAST layers) replaces the committed one;
    - a layer another cache already restored in place counts only if the
      file here is byte-for-byte the one the cached state describes (a
      missed or evicted cache never gets credited with a newer time);
    - its time (layer_times.json) and count (layers.json) come along.

    meta.json takes the newer `live_at` / `baked_at`. Returns the layers taken."""
    entries = read_json(state / "state.json", {})
    times = read_json(out / "layer_times.json", {})
    catalog_path = out / "layers.json"
    catalog = read_json(catalog_path, [])
    by_name = {c.get("name"): c for c in catalog if isinstance(c, dict)}
    taken: list[str] = []
    now = _now()
    for name, e in sorted(entries.items()):
        if not _NAME.match(name) or not isinstance(e, dict):
            continue
        t = _sane(e.get("t"), now)
        if t is None:
            continue
        here_t = _sane(times.get(name, 0), now) or 0.0
        if t <= here_t:
            continue  # what's here is at least as new
        target = out / "layers" / f"{name}.geojson"
        cached = state / "layers" / f"{name}.geojson"
        if cached.is_symlink() or target.is_symlink():
            continue  # data files only
        if cached.is_file():
            if _sha(cached) != e.get("sha") or not _is_fc(cached):
                continue
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(cached, target)
        elif not (target.is_file() and _sha(target) == e.get("sha")):
            continue
        times[name] = t
        n = e.get("n")
        if name in by_name and isinstance(n, int):
            by_name[name]["available"] = True
            by_name[name]["count"] = n
        taken.append(name)
    if taken:
        write_json(out / "layer_times.json", times)
        write_json(catalog_path, catalog, compact=True)
    cached_meta = read_json(state / "meta.json", {})
    meta = read_json(out / "meta.json", {})
    changed = False
    for key in ("live_at", "baked_at"):
        theirs = parse_time(cached_meta.get(key), now)
        if theirs is not None and theirs > (parse_time(meta.get(key)) or 0):
            meta[key] = iso(theirs)
            changed = True
    if changed:
        write_json(out / "meta.json", meta, compact=True)
    return taken


# --- CLI ----------------------------------------------------------------------


def _fetch_json(url: str) -> dict | None:
    req = urllib.request.Request(url, headers={"User-Agent": "community-camera-map/freshness"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:  # noqa: S310 - our own https URL
            data = json.loads(r.read(1_000_000))
    except (OSError, ValueError) as exc:
        print(f"::warning::could not read the deployed meta.json ({type(exc).__name__})")
        return None
    return data if isinstance(data, dict) else None


def _bool(b: object) -> str:
    return "true" if b else "false"


def _emit(pairs: dict[str, object]) -> None:
    """key=value lines: to the log, and to $GITHUB_OUTPUT when set (printing
    them there directly would swallow the ::warning:: annotations)."""
    lines = [f"{k}={_bool(v) if isinstance(v, bool) else v}" for k, v in pairs.items()]
    if any(ch in line for line in lines for ch in "\r\n"):
        raise ValueError("refusing a multi-line output value")
    print("\n".join(lines))
    if out := os.environ.get("GITHUB_OUTPUT"):
        with open(out, "a") as f:
            f.write("\n".join(lines) + "\n")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("plan", help="print tier=true|false lines (for $GITHUB_OUTPUT)")
    p.add_argument("--state", type=Path, required=True)
    p.add_argument("--event", required=True)
    p.add_argument("--schedule", default="")
    p.add_argument(
        "--tiers",
        default="all",
        help="manual runs: all = force the usual tiers, auto = by data age (empty = all)",
    )
    m = sub.add_parser("mark", help="record that tiers ran now")
    m.add_argument("--state", type=Path, required=True)
    m.add_argument(
        "--at", default="", help="the time the plan job decided (its `now` output); default: now"
    )
    m.add_argument("--ok", action="store_true", help="record that the tiers finished")
    m.add_argument("tiers", nargs="+")
    c = sub.add_parser("check", help="is the meta.json about to be deployed fresh?")
    c.add_argument("--meta", type=Path, required=True)
    c.add_argument("--deployed", help="URL of the live site's meta.json (regression check)")
    c.add_argument("--max-hours", type=float, default=STALE_HOURS)
    c.add_argument(
        "--allow-older", action="store_true", help="warn instead of failing on a regression"
    )
    args = ap.parse_args(argv)
    now = _now()

    if args.cmd == "plan":
        tiers = load_tiers(args.state, now)
        mode = args.tiers or "all"  # empty: not a manual run (no inputs)
        if mode not in MODES:  # a typo must not silently force (or skip) anything
            print(f"::error::unknown tiers mode {mode!r} (all or auto)")
            return 2
        due = plan(tiers, now, args.event, args.schedule, mode)
        for tier, yes in due.items():
            last = tiers.get(tier)
            ago = "never" if last is None else f"{(now - last) / HOUR:.1f} h ago"
            if tier in RETRY_AFTER and last is not None:
                ok = tiers.get(f"{tier}:ok")
                ago += ", finished" if ok is not None and ok >= last else ", did not finish"
            print(f"{tier}: {'due' if yes else 'not due'} (last ran {ago})")
        _emit({**due, "now": f"{now:.0f}"})
        return 0
    if args.cmd == "mark":
        # The plan's time, not when the build got here (10-20 minutes later):
        # keeps the hourly period from drifting, and a snapshot taken at 23:55
        # UTC counts for that day, not the next.
        at = _sane(args.at, now) if args.at else None  # empty: no plan time
        mark(args.state, args.tiers, now if at is None else at, ok=args.ok)
        return 0
    meta = read_json(args.meta, {})
    deployed = _fetch_json(args.deployed) if args.deployed else None
    r = check(meta, now, deployed, args.max_hours)
    _emit(r)
    if r["stale"]:
        print(f"::warning::live layers are {r['age_hours'] or '?'} h old (over {args.max_hours} h)")
    if r["regression"]:
        msg = (
            f"this build's live data ({r['live_at'] or 'none'}) is older than the deployed site's "
            f"({r['deployed_live_at']}): not deploying it"
        )
        if not args.allow_older:
            print(f"::error::{msg}")
            return 1
        print(f"::warning::{msg} (allowed by the manual run)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
