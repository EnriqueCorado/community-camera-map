"""Parsers for the California water and WIC bakes (national/ca_water.py).

Pure functions on already-downloaded rows, so they're tested without the
network (tests/test_ca_water.py). Privacy rules, from CLAUDE.md:

  - SAFER water systems: a private system's name is kept only when it names a
    business or institution (mobile home park, mutual water company, school);
    otherwise it shows as "Small private water system" (a small system can be
    named after its owner). Never the owner, contact, phone or address
    fields, and never a point at the system's "physical location" (for a small
    private system that can be someone's home): areas come from the State
    Water Board's service-area boundaries.
  - Dry well reports are household wells: only counts by census tract leave
    this module, never a point, a city or a report's free-text notes.
  - WIC stores are businesses: name and street address are fine.
"""

from __future__ import annotations

import datetime as dt
import re
from collections import Counter
from collections.abc import Iterable

from ..alpr_access import point_in_geometry

# --- Shared ------------------------------------------------------------------------


def fc(features: Iterable[dict | None]) -> dict:
    return {"type": "FeatureCollection", "features": [f for f in features if f]}


def _clean(v: object) -> str:
    """CKAN rows pad text to the column width ("SAVE MART #609      ")."""
    return re.sub(r"\s+", " ", str(v or "")).strip()


def _num(v: object) -> float | None:
    try:
        return float(v)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return None


def _latlon(row: dict) -> tuple[float, float] | None:
    lat, lon = _num(row.get("LATITUDE")), _num(row.get("LONGITUDE"))
    if lat is None or lon is None or not (32.0 <= lat <= 42.5 and -124.6 <= lon <= -114.0):
        return None
    return lat, lon


def _round(coords, nd: int = 5):
    if isinstance(coords, int | float):
        return round(float(coords), nd)
    return [_round(c, nd) for c in coords]


def rounded(geom: dict) -> dict:
    """~1 m precision is plenty for a map and keeps the baked files small."""
    return {"type": geom["type"], "coordinates": _round(geom["coordinates"])}


def _bbox(geom: dict) -> tuple[float, float, float, float]:
    xs: list[float] = []
    ys: list[float] = []

    def walk(c) -> None:
        if c and isinstance(c[0], int | float):
            xs.append(c[0])
            ys.append(c[1])
        else:
            for x in c:
                walk(x)

    walk(geom.get("coordinates") or [])
    return (min(xs), min(ys), max(xs), max(ys)) if xs else (0.0, 0.0, 0.0, 0.0)


# --- SAFER: failing and at-risk drinking water systems -----------------------------

# What the map shows, worst first. "Not At-Risk" and "Not Assessed" are left out.
SAFER_SHOWN = ("Failing", "At-Risk", "Potentially At-Risk")
_KINDS = {"COMMUNITY": "Community water system", "NON-TRANSIENT NON-COMMUNITY": "School"}
_PUBLIC_OWNERS = {"LOCAL", "STATE GOVERNMENT", "FEDERAL GOVERNMENT", "MIXED (PUBLIC/PRIVATE)"}
# A private system's name is shown only when it names a business or an
# institution; "SMITH WATER SYSTEM" is not enough ("WATER" alone doesn't count).
_ORG_NAME = re.compile(
    r"\b(MUTUAL|COMPANY|INC|LLC|CORP|CORPORATION|ASSN|ASSOC|ASSOCIATION|HOA|"
    r"DISTRICT|DIST|CSD|PUD|MWC|MOBILE ?HOMES?|MOBILEHOME|MHP|MHC|MHRV|"
    r"APTS|APARTMENTS|SCHOOLS?|UNIFIED|ACADEMY|CHURCH|CENTER|COLLEGE|PRESCHOOL|"
    r"DAYCARE|HOSPITAL|MOTEL|RESORT|MARINA|COUNTY|SUBDIVISION|COOP|COOPERATIVE|"
    r"UTILITY|UTILITIES)\b"
)
# Weaker words also follow family names ("SMITH ESTATES", "JONES TRACT"), so they
# count only after at least two other words ("OAK GROVE ESTATES") or first.
_WEAK_ORG_WORDS = {
    "CO",
    "RV",
    "PARK",
    "ESTATES",
    "VILLAGE",
    "MANOR",
    "TRACT",
    "CAMP",
    "CITY",
    "TOWN",
    "COMMUNITY",
}


def _names_an_org(name: str) -> bool:
    if _ORG_NAME.search(name):
        return True
    words = re.findall(r"[A-Z0-9']+", name)
    return any(w in _WEAK_ORG_WORDS and i != 1 for i, w in enumerate(words))


PRIVATE_NAME = "Small private water system"


def safer_name(row: dict) -> str:
    name = _clean(row.get("SYSTEM_NAME")).upper()
    owner = _clean(row.get("OWNER_TYPE")).upper()
    if not name:
        return PRIVATE_NAME
    if owner in _PUBLIC_OWNERS or _names_an_org(name):
        return name
    return PRIVATE_NAME


def _contaminants(row: dict) -> str:
    parts = [
        _clean(row.get(k))
        for k in ("PRIMARY_ANALYTES", "E_COLI_ANALYTES", "TT_ANALYTES")
        if _clean(row.get(k)).upper() not in ("", "N/A", "NA", "NONE")
    ]
    seen: list[str] = []
    for p in "; ".join(parts).split(";"):
        p = p.strip()
        if p and p not in seen:
            seen.append(p)
    return "; ".join(seen)


def safer_records(rows: list[dict]) -> dict[str, dict]:
    """PWSID -> the properties the map shows, for Failing / At-Risk /
    Potentially At-Risk community systems and schools."""
    out: dict[str, dict] = {}
    for r in rows:
        status = _clean(r.get("FINAL_SAFER_STATUS"))
        kind = _KINDS.get(_clean(r.get("FEDERAL_CLASSIFICATION_TYPE")).upper())
        pwsid = _clean(r.get("WATER_SYSTEM_NUMBER")).upper()
        if status not in SAFER_SHOWN or not kind or not re.fullmatch(r"CA\d{7}", pwsid):
            continue
        props: dict = {
            "name": safer_name(r),
            "pwsid": pwsid,
            "status": status,
            "kind": kind,
            "county": _clean(r.get("COUNTY")).title(),
        }
        pop = _num(r.get("POPULATION"))
        if pop and pop > 0:
            props["population"] = int(pop)
        if status == "Failing":
            if what := _contaminants(r):
                props["contaminants"] = what.title().replace("Mcl", "MCL")
            since = _clean(r.get("FAILING_START_DATE"))
            if re.fullmatch(r"\d{4}-\d{2}-\d{2}", since):
                props["failing_since"] = since
        out[pwsid] = props
    return out


def safer_features(records: dict[str, dict], boundaries: dict) -> list[dict]:
    """Join SAFER records to service-area polygons by PWSID (one feature per
    system; a system with several boundary pieces keeps its largest)."""
    best: dict[str, dict] = {}
    for f in boundaries.get("features", []):
        props = f.get("properties") or {}
        pwsid = _clean(props.get("SABL_PWSID")).upper()
        geom = f.get("geometry")
        if pwsid not in records or not geom or geom.get("type") not in ("Polygon", "MultiPolygon"):
            continue
        w, s, e, n = _bbox(geom)
        size = (e - w) * (n - s)
        if pwsid not in best or size > best[pwsid]["size"]:
            best[pwsid] = {"size": size, "geometry": geom}
    order = {s: i for i, s in enumerate(SAFER_SHOWN)}
    feats = [
        {"type": "Feature", "geometry": rounded(b["geometry"]), "properties": records[p]}
        for p, b in best.items()
    ]
    # Worst drawn last (on top) when areas overlap.
    feats.sort(key=lambda f: -order[f["properties"]["status"]])
    return feats


# --- DWR dry well reports, counted by census tract ----------------------------------

YEARS_SHOWN = 3


def _report_date(row: dict) -> dt.date | None:
    for key in ("Report Date", "Approximate Issue Start Date", "CREATE DATE"):
        v = _clean(row.get(key))
        for fmt, n in (("%Y-%m-%d", 10), ("%m/%d/%Y", 10)):
            try:
                return dt.datetime.strptime(v[:n], fmt).date()
            except ValueError:
                continue
    return None


DryWell = tuple[float, float, dt.date, str]


def dry_well_points(rows: list[dict], today: dt.date) -> list[DryWell]:
    """(lon, lat, date, county) of each household dry-well report in the last
    YEARS_SHOWN years. Used only to count by tract; never published."""
    since = today - dt.timedelta(days=round(365.25 * YEARS_SHOWN))
    out = []
    for r in rows:
        when = _report_date(r)
        where = _latlon(r)
        if not when or not where or when < since or when > today:
            continue
        lat, lon = where
        out.append((lon, lat, when, _clean(r.get("County")).title()))
    return out


def band(n: int) -> str:
    return "1" if n == 1 else "2-4" if n <= 4 else "5-9" if n <= 9 else "10+"


def dry_well_tracts(points: list[DryWell], tracts: dict) -> list[dict]:
    """One feature per census tract with at least one recent report: the count,
    a band for the legend and the latest report's year (no finer: one report is one household)."""
    index = []
    for f in tracts.get("features", []):
        geom = f.get("geometry")
        if geom and geom.get("type") in ("Polygon", "MultiPolygon"):
            index.append((f, _bbox(geom)))
    counts: dict[str, list] = {}
    for lon, lat, when, county in points:
        for f, (w, s, e, n) in index:
            if w <= lon <= e and s <= lat <= n and point_in_geometry(lon, lat, f["geometry"]):
                geoid = str(f["properties"].get("GEOID"))
                hit = counts.setdefault(geoid, [f, 0, when, Counter()])
                hit[1] += 1
                hit[2] = max(hit[2], when)
                if county:
                    hit[3][county] += 1
                break
    feats = []
    for geoid, (f, n, latest, counties) in sorted(counts.items()):
        name = _clean(f["properties"].get("NAME")) or f"Census tract {geoid}"
        feats.append(
            {
                "type": "Feature",
                "geometry": rounded(f["geometry"]),
                "properties": {
                    "name": name,
                    **({"county": counties.most_common(1)[0][0]} if counties else {}),
                    "geoid": geoid,
                    "reports": n,
                    "band": band(n),
                    "latest": latest.year,
                },
            }
        )
    return feats


# --- CDPH WIC-authorized stores ------------------------------------------------------


def wic_features(rows: list[dict]) -> list[dict]:
    feats = []
    seen: set[tuple] = set()
    for r in rows:
        name = _clean(r.get("VENDOR"))
        where = _latlon(r)
        if not name or not where:
            continue
        lat, lon = where
        address = " ".join(
            x for x in (_clean(r.get("ADDRESS")), _clean(r.get("SECOND ADDRESS"))) if x
        )
        key = (name.upper(), address.upper())
        if key in seen:
            continue
        seen.add(key)
        props = {"name": name, "address": address, "city": _clean(r.get("CITY")).title()}
        if z := _clean(r.get("ZIP"))[:5]:
            props["zip"] = z
        feats.append(
            {
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": [round(lon, 5), round(lat, 5)]},
                "properties": props,
            }
        )
    return feats
