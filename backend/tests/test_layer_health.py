"""The layer health report's offline classification (no network)."""

from __future__ import annotations

import asyncio
import datetime as dt

import httpx
import pytest

from scripts.layer_health import (
    ORIGIN,
    _get,
    classify,
    hidden_layers,
    last_edit,
    load_hidden,
    load_specs,
    needs_attention,
    parse,
    sample_query,
    stale_able,
    summary,
    unreachable_hosts,
)

NOW = dt.datetime(2026, 10, 22, tzinfo=dt.UTC)
OLD = int(dt.datetime(2021, 1, 5, tzinfo=dt.UTC).timestamp() * 1000)
RECENT = int(dt.datetime(2026, 9, 1, tzinfo=dt.UTC).timestamp() * 1000)


def _spec(**kw) -> dict:
    spec = {
        "name": "ca-food-pantries",
        "state": "CA",
        "title": "Food pantries (Fresno)",
        "group": "help",
        "category": "point",
        "view": {
            "url": "https://x.gov/arcgis/rest/services/A/MapServer/0",
            "fields": {"NAME": "name"},
        },
        "verified": {"bbox": [-120, 36, -119, 37], "features_in_probe": 12},
    }
    spec.update(kw)
    return spec


def _meta(edited: int | None = RECENT, fields=("OBJECTID", "NAME")) -> dict:
    meta = {"fields": [{"name": f} for f in fields]}
    if edited is not None:
        meta["editingInfo"] = {"lastEditDate": edited}
    return meta


GEOJSON = {"type": "FeatureCollection", "features": [{"type": "Feature"}]}


def test_a_working_layer_is_ok():
    assert classify(_spec(), _meta(), GEOJSON, now=NOW) == ("ok", "")
    assert classify(_spec(), _meta(), GEOJSON, now=NOW, acao=ORIGIN)[0] == "ok"


@pytest.mark.parametrize(
    "meta, sample, acao, why",
    [
        ("HTTP 404", GEOJSON, "*", "layer description: HTTP 404"),
        (_meta(fields=("OBJECTID",)), GEOJSON, "*", "fields gone from the layer: NAME"),
        ({}, GEOJSON, "*", "fields gone"),  # a description with no field list
        (_meta(), "ArcGIS error: Invalid query", "*", "sample query: ArcGIS error"),
        (_meta(), {"features": []}, "*", "did not return GeoJSON"),
        (_meta(), GEOJSON, "", "no CORS"),
        (_meta(), GEOJSON, "https://evil.example", "no CORS"),
    ],
)
def test_broken_layers_say_why(meta, sample, acao, why):
    status, detail = classify(_spec(), meta, sample, now=NOW, acao=acao)
    assert status == "broken"
    assert why in detail


def test_empty_only_when_the_verifier_saw_features():
    none = {"type": "FeatureCollection", "features": []}
    status, detail = classify(_spec(), _meta(), none, now=NOW)
    assert status == "empty" and "12" in detail
    # Nothing in the sample area when verified either: a sparse layer, not a fault.
    sparse = _spec(verified={"bbox": [-120, 36, -119, 37], "features_in_probe": 0})
    assert classify(sparse, _meta(), none, now=NOW)[0] == "ok"
    assert classify(_spec(verified={}), _meta(), none, now=NOW)[0] == "ok"
    # Live feeds go quiet: no closures this week is not a fault.
    for kw in ({"group": "live"}, {"category": "roadops"}, {"title": "Active wildfires (Florida)"}):
        assert classify(_spec(**kw), _meta(), none, now=NOW)[0] == "ok"


def test_stale_when_timely_data_is_years_old():
    status, detail = classify(_spec(), _meta(edited=OLD), GEOJSON, now=NOW)
    assert (status, detail) == ("stale", "data last edited 2021-01-05")
    # No edit date reported: can't tell, so not stale.
    assert classify(_spec(), _meta(edited=None), GEOJSON, now=NOW)[0] == "ok"
    # Static boundaries never go stale.
    zoning = _spec(
        name="ca-fresno-zoning", title="Zoning (Fresno)", group="planning", category="landuse"
    )
    assert classify(zoning, _meta(edited=OLD), GEOJSON, now=NOW)[0] == "ok"


def test_data_edit_date_wins_over_schema_edit_date():
    meta = _meta(edited=RECENT)
    meta["editingInfo"]["dataLastEditDate"] = OLD
    assert last_edit(meta) == dt.datetime(2021, 1, 5, tzinfo=dt.UTC)
    assert last_edit({}) is None
    assert last_edit({"editingInfo": {"lastEditDate": None}}) is None
    # A server's junk never crashes the run.
    for junk in (1e20, float("nan"), float("inf"), -5, "2021-01-05"):
        assert last_edit({"editingInfo": {"lastEditDate": junk}}) is None
    assert last_edit({"editingInfo": []}) is None
    assert classify(_spec(), {"fields": 5}, GEOJSON, now=NOW)[0] == "broken"


@pytest.mark.parametrize(
    "kw, expected",
    [
        ({}, True),  # help: places people go change
        ({"group": "roads", "category": "roadops", "title": "Road closures (Cheyenne)"}, True),
        ({"group": "hazards", "category": "hazard", "title": "Active wildfires (Florida)"}, True),
        ({"group": "civic", "category": "point", "title": "Early voting sites (DuPage)"}, False),
        ({"group": "civic", "category": "boundary", "title": "Trash days (Anchorage)"}, False),
        ({"group": "planning", "category": "landuse", "title": "Zoning (Austin)"}, False),
        ({"group": "nature", "category": "park", "title": "State parks"}, False),
        (
            {"group": "hazards", "category": "hazard", "title": "Hurricane evacuation zones (NYC)"},
            False,
        ),
        ({"group": "hazards", "category": "hazard", "title": "Landslide deposits (Oregon)"}, False),
        (
            {
                "group": "roads",
                "category": "roadops",
                "title": "Hurricane evacuation routes (Texas)",
            },
            False,
        ),
        ({"group": "help", "category": "point", "title": "School districts"}, False),
    ],
)
def test_which_layers_can_go_stale(kw, expected):
    assert stale_able(_spec(**kw)) is expected


def test_parse_reads_arcgis_errors_inside_http_200():
    assert (
        parse(200, '{"type": "FeatureCollection", "features": []}')["type"] == "FeatureCollection"
    )
    assert (
        parse(200, '{"error": {"code": 400, "message": "Invalid URL"}}')
        == "ArcGIS error: Invalid URL"
    )
    assert parse(200, '{"error": {"code": 499}}') == "ArcGIS error: 499"
    assert parse(200, "<html>Service unavailable</html>") == "not JSON"
    assert parse(200, "[1, 2]") == "not a JSON object"
    assert parse(403, "{}") == "HTTP 403"


def test_one_bad_run_waits_a_week():
    broken = {"name": "ca-x", "status": "broken"}
    assert needs_attention(broken, None)  # no earlier report: report it now
    assert not needs_attention(broken, {"ca-x": "ok"})
    assert not needs_attention(broken, {})  # new layer
    assert needs_attention(broken, {"ca-x": "empty"})
    assert needs_attention({"name": "ca-x", "status": "stale"}, {"ca-x": "ok"})
    assert not needs_attention({"name": "ca-x", "status": "ok"}, {"ca-x": "broken"})


def _row(name, status, attention, state="CA", detail="x"):
    url = f"https://x.gov/arcgis/rest/services/{name}/MapServer/0"
    return {
        "name": name,
        "state": state,
        "title": name.upper(),
        "url": url,
        "status": status,
        "detail": detail,
        "attention": attention,
    }


def test_summary_groups_by_status_then_state():
    rows = [
        _row("ca-a", "broken", True, detail="HTTP `500`\n@someone [x](https://evil)"),
        _row("tx-b", "broken", True, state="TX"),
        _row("ca-c", "stale", True),
        _row("ca-d", "empty", False),
        _row("ca-e", "ok", False),
    ]
    md = summary(rows, checked="2026-10-22")
    assert md.startswith("Checked 5 state layers on 2026-10-22: 2 broken, 1 empty, 1 stale, 1 ok.")
    assert "**3 need attention**" in md
    assert (
        md.index("## Broken (2)")
        < md.index("### CA (1)")
        < md.index("### TX (1)")
        < md.index("## Stale (1)")
    )
    assert "## Empty" not in md  # ca-d failed once: waiting, names only
    assert "1 failed for the first time" in md and "`ca-d`" in md
    # Server text stays inside one code span on one line.
    assert "`HTTP '500' @someone [x](https://evil)`" in md


def test_summary_fits_in_an_issue():
    rows = [_row(f"ca-layer-{i}", "broken", True, detail="y" * 300) for i in range(2000)]
    md = summary(rows, checked="2026-10-22")
    assert len(md) < 65_536
    assert "cut for length" in md
    # Cut inside the first-time list: the <details> block still closes.
    waiting = [_row(f"ca-layer-{i:05}", "broken", False) for i in range(5000)]
    md = summary(waiting, checked="2026-10-22", max_chars=2000)
    assert len(md) < 2000
    assert md.count("<details>") == md.count("</details>") == 1


def test_summary_says_when_nothing_was_compared():
    md = summary([_row("ca-a", "broken", True)], checked="2026-10-22", compared=False)
    assert "no earlier report to compare with" in md


def test_sample_query_matches_the_map():
    point = _spec()
    point["view"].update(geometry="point", min_zoom=10, where="STATUS='OPEN'")
    q = sample_query(point, [-120, 36, -119, 37])
    assert q["where"] == "STATUS='OPEN'" and q["outFields"] == "NAME"
    assert q["geometry"] == "-120,36,-119,37" and q["f"] == "geojson"
    assert q["resultRecordCount"] == "2000"  # small pages time out on big Esri services
    assert "maxAllowableOffset" not in q
    poly = _spec()
    poly["view"].update(geometry="polygon", min_zoom=10, max_features=500)
    q = sample_query(poly, [-120, 36, -119, 37])
    assert q["resultRecordCount"] == "500"
    assert q["maxAllowableOffset"] == "0.000343"  # (180 / (512 * 2 ** 10)).toPrecision(3)


def test_every_shipped_spec_can_be_probed():
    specs = load_specs()
    assert len(specs) > 1000
    for spec in specs:
        stale_able(spec)  # no KeyError on any real spec
        assert spec["view"]["fields"] and spec["view"]["url"]


def test_a_server_refusing_every_connection_is_one_line():
    rows = [
        {
            "name": f"ky-a{i}",
            "state": "KY",
            "title": "A",
            "status": "broken",
            "attention": True,
            "detail": "layer description: no answer (ConnectError)",
            "url": f"https://gis.lojic.org/x/MapServer/{i}",
        }
        for i in range(3)
    ] + [
        {
            "name": "ky-b",
            "state": "KY",
            "title": "B",
            "status": "broken",
            "attention": True,
            "detail": "sample query: HTTP 404",
            "url": "https://other.gov/x/MapServer/0",
        },
    ]
    assert unreachable_hosts(rows) == {"gis.lojic.org": 3}
    md = summary(rows, checked="2026-10-22")
    assert "`gis.lojic.org`: 3 layers" in md
    assert "ky-a0" not in md and "ky-b" in md


def test_hourly_live_feeds_are_never_called_stale():
    road = {
        "name": "or-odot-construction",
        "title": "ODOT construction",
        "group": "roads",
        "category": "roadops",
        "view": {"refresh_s": 3600},
    }
    assert not stale_able(road)
    assert stale_able({**road, "view": {"refresh_s": 86400}})


def test_seasonal_centers_may_be_empty():
    none = {"type": "FeatureCollection", "features": []}
    for title in (
        "Cooling centers (San Antonio)",
        "Open heat & cold relief centers (Contra Costa County)",
        "Warming centres (Anchorage)",
    ):
        assert classify(_spec(title=title), _meta(), none, now=NOW)[0] == "ok"
    assert classify(_spec(title="Community centers (Fresno)"), _meta(), none, now=NOW)[0] == (
        "empty"
    )


def _rows(**statuses):
    return [_row(n.replace("_", "-"), s, False) for n, s in statuses.items()]


def test_hidden_after_two_failing_runs_and_back_when_it_passes():
    rows = _rows(ca_a="broken", ca_b="empty", ca_c="broken", ca_d="stale", ca_e="ok") + _rows(
        **{f"ca_ok{i}": "ok" for i in range(40)}
    )
    previous = {"ca-a": "broken", "ca-b": "broken", "ca-c": "ok", "ca-d": "stale", "ca-e": "broken"}
    # ca-c failed once (waits), ca-d is stale (a person decides), ca-e recovered.
    assert hidden_layers(rows, previous, set()) == ["ca-a", "ca-b"]
    # Already hidden and still failing: stays hidden even without last week's report.
    assert hidden_layers(rows, None, {"ca-c", "ca-e"}) == ["ca-c"]
    assert hidden_layers(rows, None, set()) == []


def test_servers_refusing_every_connection_are_not_hidden():
    rows = [
        {**_row(f"ky-a{i}", "broken", False), "url": f"https://gis.lojic.org/x/MapServer/{i}"}
        for i in range(2)
    ]
    for r in rows:
        r["detail"] = "layer description: no answer (ConnectTimeout)"
    rows += _rows(**{f"ky_ok{i}": "ok" for i in range(40)})
    assert hidden_layers(rows, {"ky-a0": "broken", "ky-a1": "broken"}, set()) == []
    # Already hidden: a dark server doesn't bring a still-broken layer back.
    assert hidden_layers(rows, None, {"ky-a0"}) == ["ky-a0"]


def test_a_run_where_too_much_failed_changes_nothing():
    rows = _rows(**{f"ca_x{i}": "broken" for i in range(20)}) + _rows(
        **{f"ca_ok{i}": "ok" for i in range(80)}
    )
    previous = {r["name"]: "broken" for r in rows}
    assert hidden_layers(rows, previous, set()) is None  # 20% > MAX_HIDDEN_SHARE
    md = summary(rows, checked="2026-12-02", hidden=None)
    assert "left as it was" in md
    # A --limit run doesn't compute the list either, and says so plainly.
    md = summary(rows, checked="2026-12-02", hidden=None, partial=True)
    assert "partial run" in md and "trusted" not in md


def test_summary_marks_hidden_layers():
    rows = [_row("ca-a", "broken", True), _row("ca-b", "broken", True)]
    md = summary(rows, checked="2026-12-02", hidden=["ca-a"])
    assert "1 layer broken or empty two runs in a row is hidden" in md
    assert "`ca-a` CA-A" in md and md.split("`ca-a`")[1].split("\n")[0].endswith("*hidden*")
    assert not md.split("`ca-b`")[1].split("\n")[0].endswith("*hidden*")
    assert "changes nothing" not in md


def test_load_hidden_tolerates_a_missing_or_odd_file(tmp_path):
    assert load_hidden(tmp_path / "missing.json") == set()
    bad = tmp_path / "bad.json"
    bad.write_text("{not json")
    assert load_hidden(bad) == set()
    bad.write_text('{"a": 1}')
    assert load_hidden(bad) == set()
    good = tmp_path / "good.json"
    good.write_text('["ca-a", 5, "tx-b"]')
    assert load_hidden(good) == {"ca-a", "tx-b"}
    # The committed list parses and holds only state-layer names.
    assert all(n[2] == "-" for n in load_hidden())


class _Server:
    """Answers like a firewall that refuses script user agents; `script` lists
    what to do first ("drop": a network error, "403", "500")."""

    def __init__(self, *script: str):
        self.agents: list[str] = []
        self.script = list(script)

    def __call__(self, request: httpx.Request) -> httpx.Response:
        ua = request.headers.get("user-agent", "")
        self.agents.append(ua)
        step = self.script.pop(0) if self.script else ""
        if step == "drop":
            raise httpx.ConnectError("refused", request=request)
        if step == "500":
            return httpx.Response(500, text="busy")
        if "Mozilla" not in ua:
            return httpx.Response(403, text="<html>blocked</html>")
        return httpx.Response(
            200,
            json={"fields": []},
            headers={"access-control-allow-origin": ORIGIN},
        )


def _fetch(server: _Server, monkeypatch) -> tuple:
    async def no_wait(_s):
        return None

    monkeypatch.setattr("scripts.layer_health.asyncio.sleep", no_wait)

    async def run():
        async with httpx.AsyncClient(
            transport=httpx.MockTransport(server), headers={"User-Agent": "script"}
        ) as client:
            return await _get(client, "https://x.gov/arcgis/rest/services/A/MapServer/0", {})

    return asyncio.run(run())


def test_a_firewall_that_blocks_scripts_is_retried_as_a_browser(monkeypatch):
    server = _Server()
    body, acao = _fetch(server, monkeypatch)
    assert body == {"fields": []} and acao == ORIGIN
    assert server.agents[0] == "script" and "Mozilla" in server.agents[1]


def test_a_network_blip_still_leaves_the_browser_retry(monkeypatch):
    server = _Server("drop")
    body, _ = _fetch(server, monkeypatch)
    assert body == {"fields": []}
    assert len(server.agents) == 3  # blip, 403 as a script, ok as a browser


def test_a_dead_server_is_tried_twice_at_most(monkeypatch):
    server = _Server("drop", "drop", "drop")
    body, _ = _fetch(server, monkeypatch)
    assert body == "no answer (ConnectError)" and len(server.agents) == 2
    server = _Server("500", "500", "500")
    assert _fetch(server, monkeypatch)[0] == "HTTP 500" and len(server.agents) == 2
