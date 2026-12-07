"""Data-age decisions for the Pages workflow (scripts/freshness.py) and the
cache carry that keeps a run from deploying older data than the last one."""

from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend" / "scripts"))
import freshness  # noqa: E402

H = 3600.0
# 2026-12-02 16:02 UTC: a "history"-cron run that used to skip the fast refresh.
NOW = dt.datetime(2026, 12, 2, 16, 2, tzinfo=dt.UTC).timestamp()


def fc(n: int) -> str:
    return json.dumps({"type": "FeatureCollection", "features": [{}] * n})


# --- plan ----------------------------------------------------------------------


def test_cold_cache_runs_every_tier_once():
    due = freshness.plan({}, NOW, "schedule", "4,19,34,49 * * * *")
    assert due == {"hourly": True, "cameras": True, "daily": True, "weekly": True, "history": False}


def test_tiers_follow_data_age_not_the_cron_string():
    fresh = {
        "hourly": NOW - 20 * 60,
        "cameras": NOW - 20 * 60,
        "daily": NOW - 2 * H,  # after today's 11:37 UTC slot
        "weekly": NOW - 24 * H,  # after Monday's 09:41 UTC slot
        "weekly:ok": NOW - 24 * H,  # and it finished
        "history": NOW - 20 * H,
    }
    # Whatever cron fired (even the daily or weekly one), nothing slow is due.
    for sched in ("4,19,34,49 * * * *", "37 11 * * *", "41 9 * * 1", "12 20 * * *"):
        assert not any(freshness.plan(fresh, NOW, "schedule", sched).values()), sched
    stale = {
        "hourly": NOW - 56 * 60,
        "cameras": NOW - 3 * H,
        "daily": NOW - 23.5 * H,
        "weekly": NOW - 7 * 24 * H,
        "history": NOW - 20 * H,
    }
    # GitHub dropped the hourly/daily/weekly crons: a plain fast run catches up.
    due = freshness.plan(stale, NOW, "schedule", "4,19,34,49 * * * *")
    assert due == {"hourly": True, "cameras": True, "daily": True, "weekly": True, "history": False}


def test_hourly_just_under_the_hour_is_not_due_but_its_cron_forces_it():
    tiers = {"hourly": NOW - 50 * 60, "cameras": NOW - 50 * 60, "daily": NOW, "weekly": NOW}
    assert not freshness.plan(tiers, NOW, "schedule", "")["hourly"]
    due = freshness.plan(tiers, NOW, "schedule", "7 * * * *")
    assert due["hourly"] and due["cameras"] and not due["daily"]


def test_push_and_manual_runs():
    tiers = {t: NOW for t in ("hourly", "cameras", "daily", "weekly", "history")}
    push = freshness.plan(tiers, NOW, "push")
    assert push == {
        "hourly": True,
        "cameras": True,
        "daily": False,
        "weekly": False,
        "history": False,
    }
    manual = freshness.plan(tiers, NOW, "workflow_dispatch")
    assert manual == {
        "hourly": True,
        "cameras": True,
        "daily": True,
        "weekly": False,
        "history": True,
    }


def test_manual_auto_runs_plan_by_data_age():
    """The watchdog's dispatches (tiers=auto) force nothing; a plain manual
    run (tiers=all, the default) still means "refresh now"."""
    tiers = {t: NOW for t in ("hourly", "cameras", "daily", "weekly", "weekly:ok", "history")}
    auto = freshness.plan(tiers, NOW, "workflow_dispatch", mode="auto")
    assert not any(auto.values())
    tiers["hourly"] = tiers["cameras"] = NOW - 2 * H
    auto = freshness.plan(tiers, NOW, "workflow_dispatch", mode="auto")
    assert auto == {
        "hourly": True,
        "cameras": True,
        "daily": False,
        "weekly": False,
        "history": False,
    }
    assert freshness.plan(tiers, NOW, "workflow_dispatch", mode="all")["daily"]
    # The mode only matters for manual runs.
    assert freshness.plan(tiers, NOW, "push", mode="auto")["hourly"]
    with pytest.raises(ValueError):
        freshness.plan(tiers, NOW, "workflow_dispatch", mode="everything")


def test_plan_cli_tiers_mode(tmp_path, monkeypatch):
    monkeypatch.delenv("GITHUB_OUTPUT", raising=False)
    state = tmp_path / "state"
    freshness.mark(state, ["hourly", "cameras", "daily", "weekly", "history"], freshness._now())
    freshness.mark(state, ["weekly"], freshness._now(), ok=True)
    out = tmp_path / "gh_out"
    monkeypatch.setenv("GITHUB_OUTPUT", str(out))

    def run(*extra: str) -> dict[str, str]:
        out.write_text("")
        base = ["plan", "--state", str(state), "--event", "workflow_dispatch"]
        assert freshness.main([*base, *extra]) == 0
        return dict(line.split("=") for line in out.read_text().split())

    assert run("--tiers", "auto")["daily"] == "false"
    assert run("--tiers", "all")["daily"] == "true"
    assert run("--tiers", "")["daily"] == "true"  # no input (not a manual run): all
    assert run()["daily"] == "true"
    base = ["plan", "--state", str(state), "--event", "workflow_dispatch"]
    assert freshness.main([*base, "--tiers", "bogus"]) == 2


def test_last_slot():
    def at(*a: int) -> float:
        return dt.datetime(*a, tzinfo=dt.UTC).timestamp()

    # NOW is Wednesday 2026-12-02 16:02 UTC.
    assert freshness.last_slot("37 11 * * *", NOW) == at(2026, 12, 2, 11, 37)
    assert freshness.last_slot("37 11 * * *", at(2026, 12, 2, 11, 36)) == at(2026, 12, 1, 11, 37)
    assert freshness.last_slot("37 11 * * *", at(2026, 12, 2, 11, 37)) == at(2026, 12, 2, 11, 37)
    assert freshness.last_slot("41 9 * * 1", NOW) == at(2026, 11, 30, 9, 41)  # Monday
    # Monday before the slot: the week before.
    assert freshness.last_slot("41 9 * * 1", at(2026, 11, 30, 9, 0)) == at(2026, 11, 23, 9, 41)
    assert freshness.last_slot("0 0 * * 0", NOW) == at(2026, 11, 29, 0, 0)  # Sunday
    with pytest.raises(ValueError):
        freshness.last_slot("0 0 1 * *", NOW)


def test_daily_and_weekly_keep_their_schedule_however_runs_arrive():
    """Runs arrive irregularly (here every 2-4 hours, like GitHub's ~8 a day):
    the daily tier runs once a day at the first run after 11:37 UTC, and the
    weekly tier once a week after Monday 09:41, without drifting earlier."""
    import random

    rng = random.Random(7)
    start = dt.datetime(2026, 11, 2, 0, 0, tzinfo=dt.UTC).timestamp()  # a Monday
    tiers: dict[str, float] = {}
    runs: dict[str, list[float]] = {"daily": [], "weekly": []}
    t = start
    while t < start + 8 * 7 * 24 * H:
        due = freshness.plan(tiers, t, "schedule", "4,19,34,49 * * * *")
        for tier in ("daily", "weekly"):
            if due[tier]:
                runs[tier].append(t)
                tiers[tier] = t
                tiers[f"{tier}:ok"] = t
        t += rng.uniform(2 * H, 4 * H)
    daily = [dt.datetime.fromtimestamp(x, dt.UTC) for x in runs["daily"][1:]]  # [0]: cold cache
    assert len({d.date() for d in daily}) == len(daily)  # once a day at most
    assert len(daily) >= 8 * 7 - 2
    for d in daily:  # never before the slot, and at the first run after it
        slot = d.replace(hour=11, minute=37, second=0, microsecond=0)
        assert slot <= d < slot + dt.timedelta(hours=4), d
    weekly = [dt.datetime.fromtimestamp(x, dt.UTC) for x in runs["weekly"][1:]]
    assert len(weekly) == 8  # every Monday slot (the cold-cache run came before the first)
    for w in weekly:
        slot = w.replace(hour=9, minute=41, second=0, microsecond=0)
        assert w.weekday() == 0 and slot <= w < slot + dt.timedelta(hours=4), w


def test_unfinished_weekly_is_retried_after_12_hours(tmp_path):
    attempt = NOW - 10 * H  # Wednesday, after Monday's slot
    tiers = {"weekly": attempt}  # attempted, never finished (the old timeout)
    assert not freshness.plan(tiers, NOW, "schedule")["weekly"]
    assert freshness.plan(tiers, attempt + 12 * H, "schedule")["weekly"]
    # An older "finished" doesn't count for a newer attempt.
    tiers["weekly:ok"] = attempt - 7 * 24 * H
    assert freshness.plan(tiers, attempt + 12 * H, "schedule")["weekly"]
    # Finished: not due until next Monday's slot.
    tiers["weekly:ok"] = attempt
    assert not freshness.plan(tiers, attempt + 12 * H, "schedule")["weekly"]
    monday = dt.datetime(2026, 12, 7, 9, 41, tzinfo=dt.UTC).timestamp()
    assert not freshness.plan(tiers, monday - 60, "schedule")["weekly"]
    assert freshness.plan(tiers, monday, "schedule")["weekly"]
    # The daily tier has no retry: an unfinished daily waits for its next slot.
    assert not freshness.plan({"daily": NOW - 3 * H}, NOW + 13 * H, "schedule")["daily"]
    # The CLI records both with the plan time.
    at = str(attempt)
    assert freshness.main(["mark", "--state", str(tmp_path), "--at", at, "weekly"]) == 0
    assert freshness.load_tiers(tmp_path) == {"weekly": attempt, "weekly:ok": 0.0}
    assert freshness.plan(freshness.load_tiers(tmp_path), attempt + 12 * H, "schedule")["weekly"]
    assert freshness.main(["mark", "--state", str(tmp_path), "--at", at, "--ok", "weekly"]) == 0
    assert freshness.load_tiers(tmp_path) == {"weekly": attempt, "weekly:ok": attempt}
    with pytest.raises(ValueError):
        freshness.mark(tmp_path, ["fortnightly"], NOW, ok=True)


def test_state_from_before_ok_marks_counts_as_finished(tmp_path):
    """A cache saved before "<tier>:ok" existed: its weekly run counts as done,
    so the first run after the upgrade doesn't redo a finished weekly."""
    last = NOW - 10 * H
    freshness.write_json(tmp_path / "tiers.json", {"weekly": last, "daily": last})
    tiers = freshness.load_tiers(tmp_path, NOW)
    assert tiers["weekly:ok"] == last
    assert not freshness.plan(tiers, NOW + 13 * H, "schedule")["weekly"]
    # The next attempt keeps that "finished" time, so if it fails it's retried.
    freshness.mark(tmp_path, ["weekly"], NOW)
    tiers = freshness.load_tiers(tmp_path, NOW)
    assert tiers["weekly:ok"] == last
    assert freshness.plan(tiers, NOW + 12 * H, "schedule")["weekly"]


def test_watchdog_dispatches_never_start_a_weekly_retry():
    attempt = NOW - 13 * H
    tiers = {"weekly": attempt, "weekly:ok": 0.0}
    assert freshness.plan(tiers, NOW, "schedule")["weekly"]
    assert freshness.plan(tiers, NOW, "workflow_dispatch", mode="all")["weekly"]
    assert not freshness.plan(tiers, NOW, "workflow_dispatch", mode="auto")["weekly"]


def test_history_once_per_utc_day_from_20_utc():
    evening = dt.datetime(2026, 12, 2, 21, 30, tzinfo=dt.UTC).timestamp()
    yesterday = evening - 25 * H
    assert freshness.plan({"history": yesterday}, evening, "schedule")["history"]
    assert not freshness.plan({"history": evening - H}, evening, "schedule")["history"]
    morning = dt.datetime(2026, 12, 2, 9, 0, tzinfo=dt.UTC).timestamp()
    assert not freshness.plan({"history": yesterday}, morning, "schedule")["history"]


def test_mark_records_attempts_and_rejects_unknown_tiers(tmp_path):
    freshness.mark(tmp_path, ["weekly", "history"], NOW)
    assert freshness.load_tiers(tmp_path) == {"weekly": NOW, "weekly:ok": 0.0, "history": NOW}
    with pytest.raises(ValueError):
        freshness.mark(tmp_path, ["fortnightly"], NOW)
    (tmp_path / "tiers.json").write_text("not json")
    assert freshness.load_tiers(tmp_path) == {}  # corrupt cache = cold cache


def test_plan_cli_writes_github_output(tmp_path, monkeypatch, capsys):
    out = tmp_path / "gh_out"
    monkeypatch.setenv("GITHUB_OUTPUT", str(out))
    assert freshness.main(["plan", "--state", str(tmp_path / "missing"), "--event", "push"]) == 0
    lines = dict(line.split("=") for line in out.read_text().split())
    assert lines["hourly"] == "true" and lines["cameras"] == "true"
    assert set(lines) == {"hourly", "cameras", "daily", "weekly", "history", "now"}


# --- check ---------------------------------------------------------------------


def iso(t: float) -> str:
    return dt.datetime.fromtimestamp(t, dt.UTC).isoformat(timespec="seconds")


def test_check_flags_stale_and_regressions():
    r = freshness.check({"live_at": iso(NOW - 0.5 * H)}, NOW, {"live_at": iso(NOW - H)})
    assert r["stale"] is False and r["regression"] is False and r["age_hours"] == "0.5"
    # The October copy from git, while the site already shows newer data.
    october = {"live_at": "2026-10-15T13:03:28+00:00"}
    r = freshness.check(october, NOW, {"live_at": iso(NOW - H)})
    assert r["stale"] is True and r["regression"] is True
    assert freshness.check({}, NOW, None)["stale"] is True  # no live_at: never "fresh"
    # Naive timestamps (older bakes) are UTC.
    assert freshness.check({"live_at": "2026-12-02T15:02:00"}, NOW, None)["age_hours"] == "1.0"
    # Unknown deployed state (first deploy, network error): no regression claim.
    assert freshness.check(october, NOW, None)["regression"] is False


def test_check_cli_fails_only_on_regression(tmp_path, monkeypatch):
    monkeypatch.delenv("GITHUB_OUTPUT", raising=False)
    meta = tmp_path / "meta.json"
    meta.write_text(json.dumps({"live_at": "2026-10-15T13:03:28+00:00"}))
    monkeypatch.setattr(freshness, "_fetch_json", lambda _u: {"live_at": iso(NOW)})
    args = ["check", "--meta", str(meta), "--deployed", "https://x.invalid/meta.json"]
    assert freshness.main(args) == 1
    assert freshness.main([*args, "--allow-older"]) == 0
    monkeypatch.setattr(freshness, "_fetch_json", lambda _u: None)
    assert freshness.main(args) == 0  # stale only warns (the alarm job opens the issue)


def test_bad_or_poisoned_times_never_wedge_the_workflow(tmp_path, monkeypatch):
    # tiers.json with NaN / far-future / junk values: those tiers are simply due.
    (tmp_path / "tiers.json").write_text(
        '{"hourly": NaN, "daily": 1e300, "weekly": "x", "history": Infinity, "cameras": %s}'
        % (NOW - 60)
    )
    assert freshness.load_tiers(tmp_path, NOW) == {"cameras": NOW - 60}
    due = freshness.plan(freshness.load_tiers(tmp_path, NOW), NOW, "schedule")
    assert due["hourly"] and due["daily"] and due["weekly"] and not due["cameras"]
    # A deployed live_at in the future is ignored, not a permanent "rollback".
    future = {"live_at": "2099-01-01T00:00:00+00:00"}
    assert freshness.check({"live_at": iso(NOW)}, NOW, future)["regression"] is False
    # Output values are normalized: nothing can add lines to $GITHUB_OUTPUT.
    r = freshness.check({"live_at": "2026-12-02T15:02:00\nstale=false"}, NOW, None)
    assert r["live_at"] == "" and r["stale"] is True
    with pytest.raises(ValueError):
        freshness._emit({"x": "a\nstale=false"})
    # A cached state or meta.json from the future is not carried in.
    run = make_site(tmp_path / "run", {"quakes": 1.0}, {"quakes": 1}, {"live_at": iso(NOW - 5 * H)})
    state = tmp_path / "state"
    (state / "layers").mkdir(parents=True)
    (state / "layers" / "quakes.geojson").write_text(fc(2))
    sha = freshness._sha(state / "layers" / "quakes.geojson")
    (state / "state.json").write_text(json.dumps({"quakes": {"t": 4e9, "n": 2, "sha": sha}}))
    (state / "meta.json").write_text(json.dumps(future))
    assert freshness.carry_in(run, state) == []
    assert json.loads((run / "meta.json").read_text())["live_at"] == iso(NOW - 5 * H)


# --- carry -------------------------------------------------------------------------


def make_site(root: Path, times: dict[str, float], counts: dict[str, int], meta: dict) -> Path:
    (root / "layers").mkdir(parents=True)
    for name, n in counts.items():
        (root / "layers" / f"{name}.geojson").write_text(fc(n))
    (root / "layer_times.json").write_text(json.dumps(times))
    (root / "layers.json").write_text(
        json.dumps(
            [{"name": n, "available": True, "count": c, "source": "x"} for n, c in counts.items()]
        )
    )
    (root / "meta.json").write_text(json.dumps(meta))
    return root


def test_carry_round_trip_keeps_newer_data_and_never_credits_a_missed_cache(tmp_path):
    october = dt.datetime(2026, 10, 15, tzinfo=dt.UTC).timestamp()
    # Last deploy: quakes (fast) and haze (hourly) refreshed this morning.
    last = make_site(
        tmp_path / "last",
        {"quakes": NOW - H, "smoke-haze": NOW - H, "aed": october},
        {"quakes": 9, "smoke-haze": 4, "aed": 2},
        {"baked_at": "2026-10-15T02:37:55+00:00", "live_at": iso(NOW - H)},
    )
    state = tmp_path / "live-state"
    (state).mkdir()
    (state / "tiers.json").write_text(json.dumps({"hourly": NOW - H}))
    freshness.carry_out(last, state, ["quakes"])
    assert (state / "layers" / "quakes.geojson").is_file()
    assert not (state / "layers" / "smoke-haze.geojson").exists()  # its own cache holds it
    assert json.loads((state / "tiers.json").read_text()) == {"hourly": NOW - H}  # untouched

    # This run starts from the committed October copies; the hourly cache
    # restored smoke-haze in place, but a stale aed file is not what was saved.
    run = make_site(
        tmp_path / "run",
        {"quakes": october, "smoke-haze": october, "aed": october},
        {"quakes": 1, "smoke-haze": 4, "aed": 7},
        {"baked_at": "2026-10-15T02:37:55+00:00", "live_at": "2026-10-15T13:03:28+00:00"},
    )
    taken = freshness.carry_in(run, state)
    assert taken == ["quakes", "smoke-haze"]
    times = json.loads((run / "layer_times.json").read_text())
    assert times == {"quakes": NOW - H, "smoke-haze": NOW - H, "aed": october}
    cat = {c["name"]: c for c in json.loads((run / "layers.json").read_text())}
    assert cat["quakes"]["count"] == 9 and cat["quakes"]["source"] == "x"
    assert cat["aed"]["count"] == 7  # unchanged: not credited
    assert len(json.loads((run / "layers" / "quakes.geojson").read_text())["features"]) == 9
    assert json.loads((run / "meta.json").read_text())["live_at"] == iso(NOW - H)


def test_carry_in_keeps_newer_committed_data_and_rejects_tampering(tmp_path):
    state = tmp_path / "live-state"
    old = make_site(
        tmp_path / "old", {"quakes": NOW - 5 * H}, {"quakes": 3}, {"live_at": iso(NOW - 5 * H)}
    )
    freshness.carry_out(old, state, ["quakes"])
    newer = make_site(
        tmp_path / "new", {"quakes": NOW - H}, {"quakes": 5}, {"live_at": iso(NOW - H)}
    )
    assert freshness.carry_in(newer, state) == []
    assert json.loads((newer / "meta.json").read_text())["live_at"] == iso(NOW - H)
    # A carried file that doesn't match its recorded hash is ignored.
    (state / "layers" / "quakes.geojson").write_text(fc(99))
    stale = make_site(tmp_path / "stale", {"quakes": 1.0}, {"quakes": 1}, {})
    assert freshness.carry_in(stale, state) == []
    # Names are file names: anything path-like in a cached state is skipped.
    s = json.loads((state / "state.json").read_text())
    s["../../evil"] = {"t": NOW, "n": 1, "sha": "x"}
    (state / "state.json").write_text(json.dumps(s))
    assert freshness.carry_in(stale, state) == []


def test_carry_in_without_a_cache_is_a_no_op(tmp_path):
    run = make_site(
        tmp_path / "run", {"quakes": 1.0}, {"quakes": 1}, {"live_at": "2026-10-15T13:03:28"}
    )
    before = {p.name: p.read_bytes() for p in run.rglob("*") if p.is_file()}
    assert freshness.carry_in(run, tmp_path / "missing") == []
    assert {p.name: p.read_bytes() for p in run.rglob("*") if p.is_file()} == before


# --- refresh_live wiring --------------------------------------------------------------


def test_fast_refresh_stamps_meta_and_layer_times(tmp_path, monkeypatch):
    import refresh_live

    from app.layers import service as svc

    out = make_site(tmp_path / "data", {}, {"quakes": 0}, {"baked_at": "2026-10-15T02:37:55+00:00"})
    times = out / "layer_times.json"
    monkeypatch.setattr(refresh_live, "OUT", out)
    monkeypatch.setattr(svc, "LAYER_TIMES", times)

    class FakeLayers:
        def __init__(self, **_kw):
            pass

        def list_layers(self):
            return []

        def is_available(self, _layer):
            return True

        down: set[str] = set()

        async def get_bytes(self, name):
            if name in self.down:
                raise RuntimeError("down")
            return fc(4).encode()

    class Layer:
        def __init__(self, name):
            self.name = name

    monkeypatch.setattr(refresh_live, "LayerService", FakeLayers)
    monkeypatch.setattr(
        FakeLayers, "list_layers", lambda _self: [Layer(n) for n in refresh_live.FAST]
    )
    monkeypatch.setattr(refresh_live, "sync_catalog", lambda c, _l, _s: c)
    import asyncio

    fast = refresh_live.FAST
    october = "2026-10-15T13:03:28+00:00"
    # Only one source working while the rest fail: not "live" (the alarm must see it).
    FakeLayers.down = set(fast) - {"quakes"}
    asyncio.run(refresh_live.main(fast))
    assert json.loads((out / "meta.json").read_text()).get("live_at") is None
    assert set(json.loads(times.read_text())) == {"quakes"}  # quakes itself is fresh

    # Most sources working (a couple down): live_at is stamped, baked_at kept.
    FakeLayers.down = {"flights", "storm-reports"}
    asyncio.run(refresh_live.main(fast))
    meta = json.loads((out / "meta.json").read_text())
    assert meta["baked_at"] == "2026-10-15T02:37:55+00:00"
    age = freshness.live_age_hours(meta, dt.datetime.now(dt.UTC).timestamp())
    assert age is not None and age < 0.1
    assert set(json.loads(times.read_text())) == set(fast) - {"flights", "storm-reports"}
    cat = {c["name"]: c for c in json.loads((out / "layers.json").read_text())}
    assert cat["quakes"]["count"] == 4

    # A daily-only refresh never claims the live layers are fresh.
    (out / "meta.json").write_text(json.dumps({"live_at": october}))
    monkeypatch.setattr(FakeLayers, "get_bytes", lambda _s, _n: _async(fc(1).encode()))
    monkeypatch.setattr(FakeLayers, "list_layers", lambda _self: [Layer("aed")])
    asyncio.run(refresh_live.main(("aed",)))
    assert json.loads((out / "meta.json").read_text())["live_at"] == october


async def _async(v):
    return v


def test_weekly_refresh_budget_and_oldest_first(tmp_path, monkeypatch):
    """A slow server can't hold the weekly step past its budget: layers left
    out make the run exit 3 (so the tier isn't marked finished), and the next
    run starts with them."""
    import asyncio

    import refresh_live

    from app.layers import service as svc

    names = ("a-list", "b-list", "c-list", "d-list")
    out = make_site(tmp_path / "data", {}, dict.fromkeys(names, 0), {})
    times = out / "layer_times.json"
    times.write_text(json.dumps({"a-list": NOW, "b-list": NOW - H, "c-list": "x"}))
    monkeypatch.setattr(refresh_live, "OUT", out)
    monkeypatch.setattr(svc, "LAYER_TIMES", times)
    # Never refreshed (or unreadable) first, then the oldest; ties keep their order.
    assert refresh_live.oldest_first(names) == ("c-list", "d-list", "b-list", "a-list")
    times.write_text(json.dumps({"a-list": NOW, "b-list": NOW - H}))

    delays = {"a-list": 0.0, "b-list": 5.0, "c-list": 0.0, "d-list": 0.0}

    class Layer:
        def __init__(self, name):
            self.name = name

    class FakeLayers:
        def __init__(self, **_kw):
            pass

        def list_layers(self):
            return [Layer(n) for n in names]

        def is_available(self, _layer):
            return True

        async def get_bytes(self, name):
            await asyncio.sleep(delays[name])
            return fc(2).encode()

    monkeypatch.setattr(refresh_live, "LayerService", FakeLayers)
    monkeypatch.setattr(refresh_live, "sync_catalog", lambda c, _l, _s: c)
    # Per-layer cap: the slow one is given up on, the rest still refresh.
    assert asyncio.run(refresh_live.main(names, budget=60, layer_timeout=0.2)) == 0
    assert set(json.loads(times.read_text())) >= {"a-list", "c-list", "d-list"}
    assert json.loads(times.read_text())["b-list"] == NOW - H  # kept its old time
    # Budget: the slow one eats it, so the layers after it are left out.
    times.write_text("{}")
    assert asyncio.run(refresh_live.main(("a-list", "b-list", "c-list"), budget=1.2)) == 3
    assert set(json.loads(times.read_text())) == {"a-list"}
    # c was never tried; b timed out in the first run (its attempt is
    # recorded), so c goes first, then b.
    assert refresh_live.oldest_first(("a-list", "b-list", "c-list"))[:2] == ("c-list", "b-list")


def test_weekly_layers_that_keep_failing_go_last_and_a_rotated_set_finishes(tmp_path, monkeypatch):
    import asyncio
    import time

    import refresh_live

    from app.layers import service as svc

    names = ("a-list", "b-list", "c-list")
    out = make_site(tmp_path / "data", {}, dict.fromkeys(names, 0), {})
    times = out / "layer_times.json"
    times.write_text(json.dumps({"a-list": NOW, "b-list": NOW - H, "c-list": NOW - 2 * H}))
    monkeypatch.setattr(refresh_live, "OUT", out)
    monkeypatch.setattr(svc, "LAYER_TIMES", times)

    class Layer:
        def __init__(self, name):
            self.name = name

    class FakeLayers:
        def __init__(self, **_kw):
            pass

        def list_layers(self):
            return [Layer(n) for n in names]

        def is_available(self, _layer):
            return True

        async def get_bytes(self, name):
            if name == "c-list":
                raise RuntimeError("server down")
            await asyncio.sleep(3 if name == "b-list" else 0)
            return fc(2).encode()

    monkeypatch.setattr(refresh_live, "LayerService", FakeLayers)
    monkeypatch.setattr(refresh_live, "sync_catalog", lambda c, _l, _s: c)
    assert refresh_live.oldest_first(names)[0] == "c-list"
    # c fails: its attempt is recorded, so it moves behind the others.
    assert asyncio.run(refresh_live.main(("c-list",))) == 0
    assert refresh_live.oldest_first(names)[-1] == "c-list"
    # Budget runs out on b with a never-tried layer left: unfinished (exit 3).
    times.write_text(json.dumps({}))
    (out / "layer_attempts.json").write_text("{}")
    assert asyncio.run(refresh_live.main(("b-list", "a-list"), budget=1.5)) == 3
    # The same, but every layer left out was refreshed recently: finished.
    recent = time.time() - 3600
    times.write_text(json.dumps({"a-list": recent, "b-list": recent}))
    assert asyncio.run(refresh_live.main(("b-list", "a-list"), budget=1.5)) == 0


def test_workflow_plans_by_age_and_carries_live_state():
    yaml = pytest.importorskip("yaml")
    wf = yaml.safe_load((ROOT / ".github/workflows/pages.yml").read_text())
    jobs = wf["jobs"]
    outputs = set(jobs["plan"]["outputs"])
    assert outputs == {"hourly", "cameras", "daily", "weekly", "history", "now"}
    text = (ROOT / ".github/workflows/pages.yml").read_text()
    # No step or job decides freshness by which cron string fired, except the
    # plan job's own input.
    assert "github.event.schedule ==" not in text
    for name in ("windy", "cameras", "history"):
        assert "needs.plan.outputs." in jobs[name]["if"], name
    steps = jobs["build"]["steps"]
    names = [s.get("name", "") for s in steps]
    fast = next(s for s in steps if s.get("name", "").startswith("Refresh live layers"))
    assert "if" not in fast  # every build run refreshes the fast layers
    assert names.index("Carry in newer data from earlier runs") < names.index(fast["name"])

    # The plan job and the build job restore the same cache (same path = same key version).
    def live_state(job):
        return next(s for s in jobs[job]["steps"] if s.get("with", {}).get("path") == "live-state")

    assert live_state("plan")["with"]["restore-keys"] == live_state("build")["with"]["restore-keys"]
    save = next(
        s
        for s in steps
        if "cache/save" in s.get("uses", "") and s.get("with", {}).get("path") == "live-state"
    )
    assert save["with"]["key"].startswith(live_state("build")["with"]["restore-keys"])
    # Keys stay in their isolated jobs.
    for job in ("build", "plan", "history", "deploy", "freshness-alarm"):
        assert "secrets." not in yaml.safe_dump(jobs[job]), job


def test_workflow_tier_crons_dispatch_mode_and_weekly_retry():
    yaml = pytest.importorskip("yaml")
    wf = yaml.safe_load((ROOT / ".github/workflows/pages.yml").read_text())
    on = wf.get("on", wf.get(True))  # PyYAML reads a bare `on:` key as True
    crons = {c["cron"] for c in on["schedule"]}
    # Every tier's cron (what its slot or forcing is based on) is scheduled.
    assert set(freshness.TIER_CRON.values()) <= crons
    for cron in (freshness.TIER_CRON[t] for t in freshness.CALENDAR):
        freshness.last_slot(cron, NOW)  # a form last_slot understands
    # Manual runs choose all|auto; the plan step passes it through env.
    tiers_input = on["workflow_dispatch"]["inputs"]["tiers"]
    assert tuple(tiers_input["options"]) == freshness.MODES and tiers_input["default"] == "all"
    plan_step = next(s for s in wf["jobs"]["plan"]["steps"] if s.get("id") == "plan")
    assert plan_step["env"]["TIERS"] == "${{ inputs.tiers }}"
    assert '--tiers "$TIERS"' in plan_step["run"] and "${{" not in plan_step["run"]
    # Weekly: budgeted below the step timeout; "finished" only after the refresh.
    weekly = next(s for s in wf["jobs"]["build"]["steps"] if s.get("id") == "weekly")
    lines = [ln.strip() for ln in weekly["run"].strip().splitlines()]
    assert lines[0].endswith(" weekly") and "--ok" not in lines[0]
    assert "refresh_live.py --weekly" in lines[1]
    assert lines[2].endswith("--ok weekly")
    budget = float(lines[1].split("--budget ")[1].split()[0])
    assert budget + 5 * 60 <= weekly["timeout-minutes"] * 60
    assert weekly["continue-on-error"] is True  # a slow server must not block the deploy


def test_every_refreshed_layer_is_carried_by_some_cache():
    """A layer a run refreshes but no cache carries would ship its committed
    (stale) copy on the next run that doesn't refresh it."""
    import re

    import refresh_live

    from app.layers.national.roads import KEYED

    text = (ROOT / ".github/workflows/pages.yml").read_text()
    cached = set(re.findall(r"frontend/public/data/layers/([a-z0-9-]+)\.geojson", text))
    tiers = (*refresh_live.HOURLY, *refresh_live.DAILY, *refresh_live.WEEKLY, *KEYED)
    missing = [
        n
        for n in tiers
        if n not in cached and not n.endswith("-free-school-meals")  # globbed cache
    ]
    assert missing == []
    assert "frontend/public/data/layers/*-free-school-meals.geojson" in text
    # The fast layers are carried by live-state (refresh_live.py --carry-out).
    assert "refresh_live.py --carry-out ../live-state" in text


def test_mark_uses_the_plan_time(tmp_path):
    """Tiers are marked with the time the plan job decided, so a history
    snapshot planned at 23:55 UTC counts for that day even if the build
    records it after midnight, and the hourly period doesn't drift."""
    late = dt.datetime(2026, 12, 2, 23, 55, tzinfo=dt.UTC).timestamp()
    assert freshness.main(["mark", "--state", str(tmp_path), "--at", str(late), "history"]) == 0
    assert freshness.load_tiers(tmp_path) == {"history": late}
    evening = dt.datetime(2026, 12, 3, 20, 30, tzinfo=dt.UTC).timestamp()
    assert freshness.plan(freshness.load_tiers(tmp_path, evening), evening, "schedule")["history"]
    # A missing (empty output) or bogus --at falls back to now.
    for at in ("", "4e9", "nan", "x"):
        assert freshness.main(["mark", "--state", str(tmp_path), "--at", at, "hourly"]) == 0
        assert abs(freshness.load_tiers(tmp_path)["hourly"] - freshness._now()) < 60
