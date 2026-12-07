"""California water and WIC bakes (national/ca_water.py): parsers on
hand-written rows (no network), privacy rules, and pack-wide rules
(registration, attribution, CI cadence and cache, committed files). Also the
CalHeatScore state spec (state_layers/ca-health.json) and its colors."""

from __future__ import annotations

import datetime as dt
import json
import re
from pathlib import Path

import pytest

from app.layers.service import LAYERS  # first: it registers the packs

# isort: split
from app.layers.national import _ca_water_parse as cw
from app.layers.national import ca_water as pack
from app.layers.national import states
from scripts.bake import SOURCES

ROOT = Path(__file__).resolve().parents[2]
TODAY = dt.date(2026, 12, 4)


def _square(x: float, y: float, d: float = 0.1) -> dict:
    ring = [[x, y], [x + d, y], [x + d, y + d], [x, y + d], [x, y]]
    return {"type": "Polygon", "coordinates": [ring]}


# --- SAFER water systems ---------------------------------------------------------


def _safer_row(**kw) -> dict:
    row = {
        "WATER_SYSTEM_NUMBER": "CA5000048",
        "SYSTEM_NAME": "LAZY B MOBILEHOME PARK",
        "COUNTY": "STANISLAUS",
        "FEDERAL_CLASSIFICATION_TYPE": "COMMUNITY",
        "POPULATION": 125,
        "OWNER_TYPE": "PRIVATE",
        "FINAL_SAFER_STATUS": "Failing",
        "FAILING_START_DATE": "2024-04-09",
        "PRIMARY_ANALYTES": "NITRATE",
        "E_COLI_ANALYTES": "N/A",
        "TT_ANALYTES": "N/A",
        "PL_ADDRESS": "123 SOME ROAD",
        "LATITUDE_MEASURE": 37.6,
        "LONGITUDE_MEASURE": -121.0,
    }
    row.update(kw)
    return row


def test_safer_keeps_failing_and_at_risk_community_systems_and_schools():
    rows = [
        _safer_row(),
        _safer_row(
            WATER_SYSTEM_NUMBER="CA5000109",
            SYSTEM_NAME="CERES UNIFIED/WESTPORT SCHOOL",
            FEDERAL_CLASSIFICATION_TYPE="NON-TRANSIENT NON-COMMUNITY",
            OWNER_TYPE="LOCAL",
            PRIMARY_ANALYTES="COMBINED URANIUM; NITRATE",
        ),
        _safer_row(WATER_SYSTEM_NUMBER="CA5010028", FINAL_SAFER_STATUS="At-Risk"),
        _safer_row(WATER_SYSTEM_NUMBER="CA5010017", FINAL_SAFER_STATUS="Potentially At-Risk"),
        _safer_row(WATER_SYSTEM_NUMBER="CA5010010", FINAL_SAFER_STATUS="Not Assessed"),
        _safer_row(WATER_SYSTEM_NUMBER="CA5000001", FINAL_SAFER_STATUS="Not At-Risk"),
        _safer_row(WATER_SYSTEM_NUMBER="CA5000002", FEDERAL_CLASSIFICATION_TYPE="TRANSIENT"),
        _safer_row(WATER_SYSTEM_NUMBER="bad id"),
    ]
    recs = cw.safer_records(rows)
    assert sorted(recs) == ["CA5000048", "CA5000109", "CA5010017", "CA5010028"]
    assert recs["CA5000048"] == {
        "name": "LAZY B MOBILEHOME PARK",
        "pwsid": "CA5000048",
        "status": "Failing",
        "kind": "Community water system",
        "county": "Stanislaus",
        "population": 125,
        "contaminants": "Nitrate",
        "failing_since": "2024-04-09",
    }
    assert recs["CA5000109"]["kind"] == "School"
    assert recs["CA5000109"]["contaminants"] == "Combined Uranium; Nitrate"
    # Risk ratings carry no contaminant or "since" date (they aren't failing).
    assert "contaminants" not in recs["CA5010028"] and "failing_since" not in recs["CA5010028"]


@pytest.mark.parametrize(
    ("name", "owner", "shown"),
    [
        ("RIVER ROAD MUTUAL WATER COMPANY", "PRIVATE", True),
        ("MARTIN'S MOBILE HOME COURT", "PRIVATE", True),
        ("COUNTRY VILLA APTS", "PRIVATE", True),
        ("HUGHSON, CITY OF", "LOCAL", True),
        ("COBLES CORNER", "LOCAL", True),  # public owner: an agency, not a person
        ("COBLES CORNER", "PRIVATE", False),
        ("BUEHNER WATER SYSTEM", "PRIVATE", False),  # "WATER" alone isn't a business
        ("JOHN SMITH", "PRIVATE", False),
        ("SMITH ESTATES", "PRIVATE", False),  # a family name before a weak word
        ("JONES TRACT WATER SYSTEM", "PRIVATE", False),
        ("OAK GROVE ESTATES", "PRIVATE", True),
        ("SMITH'S RV PARK", "PRIVATE", True),
        ("", "LOCAL", False),
    ],
)
def test_private_systems_are_named_only_when_the_name_is_a_business(name, owner, shown):
    got = cw.safer_name({"SYSTEM_NAME": name, "OWNER_TYPE": owner})
    assert (got != cw.PRIVATE_NAME) is shown
    if shown:
        assert got == name


def test_safer_joins_boundaries_and_never_falls_back_to_a_point():
    recs = cw.safer_records(
        [
            _safer_row(),
            _safer_row(WATER_SYSTEM_NUMBER="CA5010028", FINAL_SAFER_STATUS="At-Risk"),
            _safer_row(WATER_SYSTEM_NUMBER="CA5099999"),  # no boundary: left out
        ]
    )
    bounds = {
        "features": [
            {"geometry": _square(-121.0, 37.6, 0.01), "properties": {"SABL_PWSID": "CA5000048"}},
            {"geometry": _square(-121.2, 37.6, 0.05), "properties": {"SABL_PWSID": "CA5000048"}},
            {"geometry": _square(-121.0, 37.5), "properties": {"SABL_PWSID": "CA5010028"}},
            {"geometry": _square(-120.0, 37.0), "properties": {"SABL_PWSID": "CA0000001"}},
            {"geometry": None, "properties": {"SABL_PWSID": "CA5099999"}},
        ]
    }
    feats = cw.safer_features(recs, bounds)
    assert [f["properties"]["pwsid"] for f in feats] == ["CA5010028", "CA5000048"]  # worst last
    assert all(f["geometry"]["type"] == "Polygon" for f in feats)
    # The larger of a system's two pieces is kept.
    assert feats[1]["geometry"]["coordinates"][0][0] == [-121.2, 37.6]


# --- Dry wells by tract --------------------------------------------------------------


def _dry(date: str, lat: float | None, lon: float | None, **kw) -> dict:
    row = {
        "Report Date": date,
        "LATITUDE": lat,
        "LONGITUDE": lon,
        "County": "Stanislaus",
        "CITY": "Empire",
        "Additional Info": "free text about a family",
    }
    row.update(kw)
    return row


def test_dry_wells_are_only_ever_counts_by_tract():
    rows = [
        _dry("2026-09-02T00:00:00", 37.65, -120.95),
        _dry("2025-01-15T00:00:00", 37.66, -120.94),
        _dry("2024-12-31T00:00:00", 37.61, -120.99),
        _dry("2022-07-01T00:00:00", 37.65, -120.95),  # older than 3 years
        _dry("2026-10-01T00:00:00", 37.55, -120.75),  # outside every tract
        _dry("", 37.65, -120.95, **{"Approximate Issue Start Date": None}),  # no date
        _dry("2026-10-01T00:00:00", None, None),  # no location
        _dry("2026-10-01T00:00:00", 47.6, -122.3),  # not in California
    ]
    points = cw.dry_well_points(rows, TODAY)
    assert len(points) == 4
    tracts = {
        "features": [
            {
                "geometry": _square(-121.0, 37.6),
                "properties": {"GEOID": "06099002701", "NAME": "Census Tract 27.01"},
            },
            {
                "geometry": _square(-122.0, 38.0),
                "properties": {"GEOID": "06099000100", "NAME": "Census Tract 1"},
            },
        ]
    }
    feats = cw.dry_well_tracts(points, tracts)
    assert len(feats) == 1
    assert feats[0]["properties"] == {
        "name": "Census Tract 27.01",
        "county": "Stanislaus",
        "geoid": "06099002701",
        "reports": 3,
        "band": "2-4",
        "latest": 2026,
    }
    assert feats[0]["geometry"]["type"] == "Polygon"
    text = json.dumps(feats)
    assert "Empire" not in text and "family" not in text


def test_dry_well_bands():
    assert [cw.band(n) for n in (1, 2, 4, 5, 9, 10, 40)] == [
        "1",
        "2-4",
        "2-4",
        "5-9",
        "5-9",
        "10+",
        "10+",
    ]


# --- WIC stores ---------------------------------------------------------------------------


def test_wic_stores_trim_padding_and_drop_bad_rows():
    rows = [
        {
            "VENDOR": "SAVE MART #609      ",
            "ADDRESS": "11980 HIGHWAY 88     ",
            "SECOND ADDRESS": "   ",
            "CITY": "Jackson    ",
            "ZIP": "95642",
            "LATITUDE": 38.36238,
            "LONGITUDE": -120.8013,
        },
        {
            "VENDOR": "SAVE MART #609",
            "ADDRESS": "11980 HIGHWAY 88",
            "LATITUDE": 38.36,
            "LONGITUDE": -120.8,
        },
        {"VENDOR": "NO LOCATION", "ADDRESS": "1 MAIN", "LATITUDE": "", "LONGITUDE": ""},
        {"VENDOR": "", "ADDRESS": "2 MAIN", "LATITUDE": 37.6, "LONGITUDE": -121.0},
    ]
    feats = cw.wic_features(rows)
    assert len(feats) == 1
    assert feats[0]["properties"] == {
        "name": "SAVE MART #609",
        "address": "11980 HIGHWAY 88",
        "city": "Jackson",
        "zip": "95642",
    }
    assert feats[0]["geometry"]["coordinates"] == [-120.8013, 38.36238]


# --- Pack rules ---------------------------------------------------------------------------


def test_pack_layers_are_registered_self_describing_and_credited():
    assert set(pack.LAYERS) == {"ca-water-systems-at-risk", "ca-dry-wells", "ca-wic-stores"}
    for name, layer in pack.LAYERS.items():
        assert LAYERS[name] is layer, name
        assert layer.title_es and layer.title_es != layer.title, name
        assert layer.description_es, name
        assert layer.coverage == "CA" and name.startswith("ca-"), name
        assert layer.loader and layer.ttl and not layer.view, name
        assert SOURCES.get(name), f"{name}: no attribution in bake.py SOURCES"


def test_weekly_cadence_and_its_own_ci_cache():
    import sys

    sys.path.insert(0, str(ROOT / "backend" / "scripts"))
    from refresh_live import WEEKLY

    assert set(pack.WEEKLY) == set(pack.LAYERS) and set(pack.WEEKLY) <= set(WEEKLY)
    yml = (ROOT / ".github/workflows/pages.yml").read_text()
    for name in pack.WEEKLY:
        assert yml.count(f"frontend/public/data/layers/{name}.geojson") == 2, name


PERSONAL = re.compile(
    r"^(owner\w*|contact\w*|email|phone|address|city|notes?|info|lat(itude)?|lon(gitude)?)$", re.I
)


def test_committed_files_are_small_private_and_well_formed():
    for name in pack.LAYERS:
        path = ROOT / "frontend/public/data/layers" / f"{name}.geojson"
        assert path.stat().st_size < 3_000_000, name
        fc = json.loads(path.read_text())
        assert fc["type"] == "FeatureCollection" and fc["features"], name
        keys = {k for f in fc["features"] for k in f["properties"]}
        types = {f["geometry"]["type"] for f in fc["features"]}
        if name == "ca-wic-stores":  # businesses: the street address is the point
            assert keys <= {"name", "address", "city", "zip"} and types == {"Point"}
            continue
        assert not any(PERSONAL.search(k) for k in keys), (name, keys)
        assert types <= {"Polygon", "MultiPolygon"}, name  # never a point
    dry = json.loads((ROOT / "frontend/public/data/layers/ca-dry-wells.geojson").read_text())
    for f in dry["features"]:
        assert set(f["properties"]) <= {"name", "county", "geoid", "reports", "band", "latest"}
        assert isinstance(f["properties"]["latest"], int)  # a year, never a day


def test_calheatscore_spec_and_colors():
    layer = LAYERS["ca-heat-score"]
    assert layer.coverage == "CA" and layer.view and layer.view.geometry == "polygon"
    assert layer.view.fields["CHS_Day_0"] == "today"
    assert layer.classes is states.STYLES["ca-heat-score"]
    assert [i[0] for i in layer.classes.items] == [("0",), ("1",), ("2",), ("3",), ("4",)]
    assert "calheatscore" in SOURCES["ca-heat-score"].lower()
