"""California drinking water and WIC stores, baked weekly in CI.

  - ca-water-systems-at-risk: the State Water Board's SAFER status (Failing,
    At-Risk, Potentially At-Risk) for community water systems and schools,
    drawn on each system's service area (the Board's own boundary layer,
    joined by water system number). Risk is not a test result: the popup and
    the help tool say "higher risk, ask for the latest test results".
  - ca-dry-wells: DWR's household dry well reports from the last 3 years,
    counted by census tract. The reports are about people's home wells, so the
    points (and the city and notes fields) never leave the bake.
  - ca-wic-stores: CDPH's list of WIC-authorized stores (with coordinates;
    no geocoding needed).

All three are open data portals' CKAN datastore APIs (data.ca.gov,
data.cnra.ca.gov, data.chhs.ca.gov), fetched with explicit row limits so a
truncated download fails instead of shipping a partial map. Parsers and
privacy rules: _ca_water_parse.py.
"""

from __future__ import annotations

import datetime as dt
import json
import logging

import httpx

from ...core.config import Settings
from ...core.http import fetch_capped
from .. import arcgis
from ..service import Classes, Layer
from . import _ca_water_parse as cw

logger = logging.getLogger(__name__)

HOUR = 3600
WEEK = 7 * 24 * HOUR
MB = 1024 * 1024
UA = {
    "User-Agent": (
        "Mozilla/5.0 (compatible; community-camera-map/bake; "
        "+https://github.com/EnriqueCorado/community-camera-map)"
    )
}

# --- Sources (one constant each) ----------------------------------------------
# data.ca.gov "safer-failing-and-at-risk-drinking-water-systems" (public domain)
SAFER_CKAN = "https://data.ca.gov/api/3/action/datastore_search"
SAFER_RESOURCE = "255887bb-5451-4c19-8e35-27899ae8c3ad"
SABL = (
    "https://gispublic.waterboards.ca.gov/portalserver/rest/services/Drinking_Water/"
    "California_Drinking_Water_System_Area_Boundaries/FeatureServer/0"
)
# data.cnra.ca.gov "dry-well-reporting-system-data" (DWR; public access)
DRY_WELL_CKAN = "https://data.cnra.ca.gov/api/3/action/datastore_search"
DRY_WELL_RESOURCE = "e1fd9f48-a613-4567-8042-3d2e064d77c8"
TIGER_TRACTS = (
    "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/Tracts_Blocks/MapServer/0"
)
# data.ca.gov "women-infants-and-children-wic-authorized-vendors" (CDPH; CC BY),
# whose datastore lives on data.chhs.ca.gov
WIC_CKAN = "https://data.chhs.ca.gov/api/3/action/datastore_search"
WIC_RESOURCE = "ee10b67b-2b93-47e7-aa41-cecfbbd32e17"

SAFER_FIELDS = (
    "WATER_SYSTEM_NUMBER,SYSTEM_NAME,COUNTY,FEDERAL_CLASSIFICATION_TYPE,POPULATION,"
    "OWNER_TYPE,FINAL_SAFER_STATUS,FAILING_START_DATE,PRIMARY_ANALYTES,E_COLI_ANALYTES,"
    "TT_ANALYTES"
)
DRY_WELL_FIELDS = "Report Date,Approximate Issue Start Date,CREATE DATE,County,LATITUDE,LONGITUDE"
WIC_FIELDS = "VENDOR,ADDRESS,SECOND ADDRESS,CITY,ZIP,LATITUDE,LONGITUDE"


async def ckan_rows(
    client: httpx.AsyncClient, api: str, resource: str, fields: str, limit: int
) -> list[dict]:
    """Every row of a CKAN datastore resource in one request, or an error if
    the table has grown past `limit` (never a silently truncated layer)."""
    body, _ = await fetch_capped(
        client,
        api,
        max_bytes=48 * MB,
        headers=UA,
        params={"resource_id": resource, "fields": fields, "limit": str(limit)},
    )
    data = json.loads(body)
    if not isinstance(data, dict) or not data.get("success"):
        raise ValueError("CKAN: request failed")
    result = data.get("result") or {}
    rows, total = result.get("records"), result.get("total")
    if not isinstance(rows, list) or not isinstance(total, int):
        raise ValueError("CKAN: unexpected response")
    if total > len(rows):
        raise ValueError(f"CKAN: {total} rows but only {len(rows)} returned (raise the limit)")
    return rows


def _enough(name: str, feats: list, minimum: int) -> dict:
    """An upstream change must fail the refresh (the last good file stays),
    not empty the map."""
    out = cw.fc(feats)
    if len(out["features"]) < minimum:
        raise ValueError(f"{name}: only {len(out['features'])} features (expected >= {minimum})")
    return out


# --- Loaders ----------------------------------------------------------------------


async def _safer(client: httpx.AsyncClient, _s: Settings) -> dict:
    rows = await ckan_rows(client, SAFER_CKAN, SAFER_RESOURCE, SAFER_FIELDS, 10000)
    records = cw.safer_records(rows)
    ids = sorted(records)
    boundaries: dict = {"features": []}
    for i in range(0, len(ids), 100):  # keep each query URL short
        chunk = ",".join(f"'{p}'" for p in ids[i : i + 100])  # PWSIDs are ^CA\d{7}$
        part = await arcgis.fetch_layer(
            client,
            SABL,
            where=f"SABL_PWSID IN ({chunk})",
            out_fields="SABL_PWSID",
            simplify=0.0005,
        )
        boundaries["features"].extend(part["features"])
    feats = cw.safer_features(records, boundaries)
    logger.info("SAFER: %d of %d systems have a service-area boundary", len(feats), len(ids))
    return _enough("ca-water-systems-at-risk", feats, 600)


async def _dry_wells(client: httpx.AsyncClient, _s: Settings) -> dict:
    rows = await ckan_rows(client, DRY_WELL_CKAN, DRY_WELL_RESOURCE, DRY_WELL_FIELDS, 20000)
    points = cw.dry_well_points(rows, dt.date.today())
    tracts = await arcgis.fetch_layer(
        client, TIGER_TRACTS, where="STATE='06'", out_fields="GEOID,NAME", simplify=0.001
    )
    # A dry year can be quiet; a few tracts is still a real answer.
    return _enough("ca-dry-wells", cw.dry_well_tracts(points, tracts), 20)


async def _wic(client: httpx.AsyncClient, _s: Settings) -> dict:
    rows = await ckan_rows(client, WIC_CKAN, WIC_RESOURCE, WIC_FIELDS, 20000)
    return _enough("ca-wic-stores", cw.wic_features(rows), 2500)


# --- Registry -------------------------------------------------------------------------

SOURCES: dict[str, str] = {}
LAYERS: dict[str, Layer] = {}


def _add(source: str, **kw) -> None:
    layer = Layer(**kw)
    LAYERS[layer.name] = layer
    SOURCES[layer.name] = source


_add(
    "California State Water Resources Control Board, SAFER Drinking Water Risk Assessment "
    "(data.ca.gov, public domain) and Drinking Water System Area Boundaries",
    name="ca-water-systems-at-risk",
    title="Water systems failing or at risk (California)",
    title_es="Sistemas de agua que fallan o en riesgo (California)",
    description=(
        "Community water systems and schools the State Water Board lists as Failing (out of "
        "compliance or not meeting drinking water standards again and again), At-Risk or "
        "Potentially At-Risk of failing, on each system's service area. A risk rating is not a "
        "test of your tap water: ask your water system for its latest results. Small private "
        "systems are not named."
    ),
    description_es=(
        "Sistemas comunitarios de agua y escuelas que la Junta Estatal del Agua considera que "
        "fallan (no cumplen o no cumplen una y otra vez las normas del agua potable), están en "
        "riesgo o posiblemente en riesgo de fallar, sobre el área de servicio de cada sistema. "
        "Un nivel de riesgo no es una prueba del agua de su llave: pida a su sistema de agua sus "
        "resultados más recientes. No se nombran los sistemas privados pequeños."
    ),
    category="info",
    coverage="CA",
    loader=_safer,
    ttl=WEEK,
    group="infra",
    classes=Classes(
        "status",
        (
            (("Failing",), "#b91c1c", "Failing", "Falla"),
            (("At-Risk",), "#f97316", "At-Risk", "En riesgo"),
            (("Potentially At-Risk",), "#facc15", "Potentially At-Risk", "Posiblemente en riesgo"),
        ),
    ),
)
_add(
    "California Department of Water Resources, Dry Well Reporting System (data.cnra.ca.gov); "
    "counted by census tract (U.S. Census TIGERweb)",
    name="ca-dry-wells",
    title="Dry well reports, last 3 years (California)",
    title_es="Reportes de pozos secos, últimos 3 años (California)",
    description=(
        "How many household wells were reported dry (or nearly dry) to the state in the last 3 "
        "years, by census tract. Reporting is voluntary, so many dry wells are never counted. "
        "Individual wells are never shown."
    ),
    description_es=(
        "Cuántos pozos de casas se reportaron secos (o casi secos) al estado en los últimos 3 "
        "años, por sector censal. Reportar es voluntario, así que muchos pozos secos nunca se "
        "cuentan. Nunca se muestran pozos individuales."
    ),
    category="info",
    coverage="CA",
    loader=_dry_wells,
    ttl=WEEK,
    group="infra",
    classes=Classes(
        "band",
        (
            (("1",), "#fde68a", "1 report", "1 reporte"),
            (("2-4",), "#f59e0b", "2-4 reports", "2-4 reportes"),
            (("5-9",), "#c2410c", "5-9 reports", "5-9 reportes"),
            (("10+",), "#7c2d12", "10 or more", "10 o más"),
        ),
    ),
)
_add(
    "California Department of Public Health, WIC Authorized Vendors (data.ca.gov / "
    "data.chhs.ca.gov, CC BY)",
    name="ca-wic-stores",
    title="Stores that take WIC (California)",
    title_es="Tiendas que aceptan WIC (California)",
    description=(
        "Stores the California WIC program authorizes to accept WIC benefits for healthy "
        "foods (CDPH list). Call the store to check before you go."
    ),
    description_es=(
        "Tiendas autorizadas por el programa WIC de California para aceptar los beneficios de WIC "
        "para alimentos saludables (lista del CDPH). Llame a la tienda para confirmar antes de ir."
    ),
    category="info",
    coverage="CA",
    loader=_wic,
    ttl=WEEK,
    group="help",
)

# CI cadence (scripts/refresh_live.py --weekly): the lists change slowly and the
# boundary join takes a few minutes.
WEEKLY = ("ca-water-systems-at-risk", "ca-dry-wells", "ca-wic-stores")
