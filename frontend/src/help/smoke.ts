// Pure logic for "Smoke at work": which parts of Cal/OSHA's wildfire smoke
// rule (8 CCR §5141.1) apply at a given AQI for PM2.5, and reading the EPA
// AirNow monitor list to find the reading nearest a city. No React/DOM:
// unit-tested in e2e/tests/unit-smoke.spec.ts. Facts live in smoke-facts.ts.
import { AQI_BANDS, SMOKE_THRESHOLDS as T } from "./smoke-facts";
import type { Bilingual } from "./letter-types";

/** "below": under 151, the rule doesn't apply yet. "covered": 151 to 500,
 *  respirators offered. "required": over 500, respirators required. */
export type SmokeTier = "below" | "covered" | "required";

export function smokeTier(aqi: number): SmokeTier {
  if (aqi > T.requiredOver) return "required";
  if (aqi >= T.coveredAt) return "covered";
  return "below";
}

/** The §5141.1(b) category for an AQI, or "above the scale" over 500. */
export function aqiBand(aqi: number): Bilingual {
  const b = AQI_BANDS.find((x) => aqi <= x.max);
  return b ? { en: b.en, es: b.es } : { en: "Beyond the top of the scale", es: "Por encima del máximo de la escala" };
}

/** A typed AQI: whole numbers 0 to 999 ("172", " 172 "). AQI values are
 *  whole numbers; anything else (decimals, words, negatives) is null. */
export function parseAqi(s: string): number | null {
  const v = s.trim();
  if (!/^\d{1,3}$/.test(v)) return null;
  return Number(v);
}

// ------------------------------------------------------------- monitors

export interface Monitor {
  name: string;
  lat: number;
  lon: number;
  /** Current AQI for PM2.5, rounded. */
  aqi: number;
  /** The reading's local time, as AirNow writes it ("2026-12-04 19:00:00 GMT-8"). */
  time: string;
}

const num = (v: unknown): number | null => {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};

/** Read the AirNow current-monitors query (ArcGIS JSON, attributes only).
 *  Keeps active monitors that report a PM2.5 AQI; drops everything else. */
export function parseMonitors(json: unknown): Monitor[] {
  const feats = (json as { features?: unknown } | null)?.features;
  if (!Array.isArray(feats)) return [];
  const out: Monitor[] = [];
  for (const f of feats) {
    const a = (f as { attributes?: Record<string, unknown> } | null)?.attributes;
    if (!a) continue;
    const aqi = num(a.PM25_AQI);
    const lat = num(a.Latitude);
    const lon = num(a.Longitude);
    if (aqi == null || aqi < 0 || lat == null || lon == null) continue;
    if (a.Status != null && a.Status !== "Active") continue;
    out.push({
      name: typeof a.SiteName === "string" ? a.SiteName.slice(0, 80) : "",
      lat,
      lon,
      aqi: Math.round(aqi),
      time: typeof a.LocalTimeString === "string" ? a.LocalTimeString.slice(0, 40) : "",
    });
  }
  return out;
}

/** Great-circle distance in miles. */
export function milesBetween(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lon2 - lon1) / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Readings farther than this from the city aren't used (another valley's air). */
export const MAX_MILES = 30;

/** The monitor nearest a point, within MAX_MILES, or null. */
export function nearestMonitor(list: readonly Monitor[], lat: number, lon: number): (Monitor & { miles: number }) | null {
  let best: (Monitor & { miles: number }) | null = null;
  for (const m of list) {
    const miles = milesBetween(lat, lon, m.lat, m.lon);
    if (miles <= MAX_MILES && (!best || miles < best.miles)) best = { ...m, miles };
  }
  return best;
}
