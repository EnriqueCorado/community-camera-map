// Current PM2.5 AQI readings for "Smoke at work", from EPA AirNow's current
// monitors (Esri Living Atlas, public ArcGIS, no key, CORS open; the same
// source as the map's "Air quality monitors" layer).
// PRIVACY: the request is always the same fixed box around Stanislaus County.
// The city the visitor picks is never sent: the nearest monitor is chosen here.
import { parseMonitors, type Monitor } from "./smoke";

export const AIRNOW_MONITORS =
  "https://services.arcgis.com/cJ9YHowT8TU7DUyn/arcgis/rest/services/Air_Now_Current_Monitors_Ozone_and_PM/FeatureServer/0/query";

/** Stanislaus County plus about 30 miles around it. */
export const SMOKE_BBOX = "-121.6,37.0,-120.2,38.1";

export function monitorsUrl(): string {
  const p = new URLSearchParams({
    where: "1=1",
    geometry: SMOKE_BBOX,
    geometryType: "esriGeometryEnvelope",
    inSR: "4326",
    spatialRel: "esriSpatialRelIntersects",
    outFields: "SiteName,PM25_AQI,LocalTimeString,Status,Latitude,Longitude",
    returnGeometry: "false",
    f: "json",
  });
  return `${AIRNOW_MONITORS}?${p}`;
}

// Monitors report once an hour: keep a reading for 15 minutes, so switching
// cities costs nothing and a tab left open still refreshes.
const FRESH_MS = 15 * 60_000;
let cache: { at: number; p: Promise<Monitor[]> } | null = null;

/** Active monitors with a PM2.5 AQI. Rejects on network/HTTP errors or an
 *  empty answer; a failed request isn't cached, so the visitor can retry. */
export function getMonitors(now = Date.now()): Promise<Monitor[]> {
  if (cache && now - cache.at < FRESH_MS) return cache.p;
  const p = fetch(monitorsUrl(), { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(10_000) })
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<unknown>;
    })
    .then((json) => {
      const list = parseMonitors(json);
      if (!list.length) throw new Error("no readings");
      return list;
    });
  const entry = { at: now, p };
  cache = entry;
  p.catch(() => {
    if (cache === entry) cache = null;
  });
  return p;
}
