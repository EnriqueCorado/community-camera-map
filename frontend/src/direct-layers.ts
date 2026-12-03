// Fast-changing layers the static site reads straight from their public
// source when switched on, instead of the snapshot the Pages workflow baked
// (which is only as fresh as GitHub's unreliable scheduled runs). Only sources
// that are keyless GeoJSON with `Access-Control-Allow-Origin: *` and that the
// backend bakes verbatim (no server-side transform to reproduce) qualify:
//   quakes          USGS feed (backend: _geojson, same URL)
//   weather-alerts  NWS API, California (backend: _geojson, same URL; the
//                   nationwide view still comes from NOAA's map service)
// Any failure (network, timeout, HTTP error, unexpected shape) falls back to
// the baked snapshot (api.layerData in api/client.ts). Nothing the visitor
// types is sent: fixed URLs, no query from the page, no cookies, no referrer.
// Pure apart from loadDirect's fetch (unit-tested in e2e/tests/unit-live-age.spec.ts).

type FC = GeoJSON.FeatureCollection;

export interface DirectSource {
  url: string;
  /** Properties kept: what the popup, styling and History use. Everything
   *  else the source sends is dropped (popups escape what's kept). */
  fields: readonly string[];
  /** Geometry types accepted; other features are dropped. */
  geometry: readonly GeoJSON.GeoJsonGeometryTypes[];
  /** NWS alerts often point at forecast zones instead of carrying a shape
   *  (the baked copy keeps them too; the map just can't draw them). */
  nullGeometry?: boolean;
}

export const DIRECT_SOURCES: Record<string, DirectSource> = {
  quakes: {
    url: "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson",
    fields: ["mag", "place", "time", "updated", "title", "type", "status", "tsunami", "magType"],
    geometry: ["Point"],
  },
  "weather-alerts": {
    url: "https://api.weather.gov/alerts/active?area=CA",
    fields: [
      "event", "headline", "areaDesc", "severity", "urgency", "certainty", "status",
      "messageType", "sent", "effective", "onset", "expires", "ends",
    ],
    geometry: ["Polygon", "MultiPolygon"],
    nullGeometry: true,
  },
};

/** Exact hosts a direct source may be fetched from (defense in depth). */
const DIRECT_HOSTS = new Set(["earthquake.usgs.gov", "api.weather.gov"]);
export const DIRECT_TIMEOUT_MS = 8_000;
/** Re-use a fetch this long (the map and the sidebar may both ask). */
const REUSE_MS = 60_000;
const MAX_FEATURES = 10_000;
const MAX_BYTES = 15_000_000;
const MAX_STRING = 2_000;

export const isDirect = (name: string): boolean => Object.hasOwn(DIRECT_SOURCES, name);

export function allowedDirectUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !u.username && !u.password && u.port === "" && DIRECT_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
}

/** Nested coordinate arrays of finite numbers, no deeper than a MultiPolygon. */
function coordsOk(c: unknown, depth: number): boolean {
  if (!Array.isArray(c) || depth > 4) return false;
  if (c.length && typeof c[0] === "number") return c.length >= 2 && c.every((x) => typeof x === "number" && Number.isFinite(x));
  return c.every((x) => coordsOk(x, depth + 1));
}

function cleanValue(v: unknown): string | number | boolean | null | undefined {
  if (v === null || typeof v === "boolean") return v;
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "string") return v.length > MAX_STRING ? `${v.slice(0, MAX_STRING)}…` : v;
  return undefined; // objects/arrays (e.g. NWS "parameters") never reach the map
}

/** The source's response as a FeatureCollection holding only allowlisted
 *  properties and geometry; null when it isn't a usable FeatureCollection. */
export function sanitizeDirect(raw: unknown, src: DirectSource): FC | null {
  if (!raw || typeof raw !== "object") return null;
  const fc = raw as { type?: unknown; features?: unknown };
  if (fc.type !== "FeatureCollection" || !Array.isArray(fc.features) || fc.features.length > MAX_FEATURES) return null;
  const features: GeoJSON.Feature[] = [];
  for (const f of fc.features as unknown[]) {
    if (!f || typeof f !== "object") continue;
    const { type, geometry, properties, id } = f as { type?: unknown; geometry?: unknown; properties?: unknown; id?: unknown };
    if (type !== "Feature") continue;
    let geom: GeoJSON.Geometry | null = null;
    if (geometry == null) {
      if (!src.nullGeometry) continue;
    } else {
      const g = geometry as { type?: unknown; coordinates?: unknown };
      if (!src.geometry.includes(g.type as GeoJSON.GeoJsonGeometryTypes) || !coordsOk(g.coordinates, 0)) continue;
      geom = { type: g.type, coordinates: g.coordinates } as GeoJSON.Geometry;
    }
    const props: Record<string, string | number | boolean | null> = {};
    const p = properties && typeof properties === "object" ? (properties as Record<string, unknown>) : {};
    for (const k of src.fields) {
      if (!Object.hasOwn(p, k)) continue;
      const v = cleanValue(p[k]);
      if (v !== undefined) props[k] = v;
    }
    const out: GeoJSON.Feature = { type: "Feature", geometry: geom as GeoJSON.Geometry, properties: props };
    if (typeof id === "string" || (typeof id === "number" && Number.isFinite(id))) out.id = id;
    features.push(out);
  }
  return { type: "FeatureCollection", features };
}

const recent = new Map<string, { at: number; p: Promise<FC> }>();
const loadedAt = new Map<string, number>();

/** When the map last got this layer straight from its source (epoch
 *  seconds), so the sidebar shows that load's age; undefined after a failed
 *  load (the map fell back to the snapshot, whose own time then applies). */
export const directLoadedAt = (name: string): number | undefined => loadedAt.get(name);

// A tiny store, so the sidebar re-renders when a direct load lands or fails
// (React's useSyncExternalStore(subscribeDirect, directVersion)).
let version = 0;
const listeners = new Set<() => void>();
export const directVersion = (): number => version;
export function subscribeDirect(cb: () => void): () => void {
  listeners.add(cb);
  return () => void listeners.delete(cb);
}
function setLoaded(name: string, at: number | null) {
  if (at == null) loadedAt.delete(name);
  else loadedAt.set(name, at);
  version += 1;
  for (const cb of listeners) cb();
}

/** The body as JSON, refusing more than MAX_BYTES even without a
 *  Content-Length (chunked responses). */
async function readJson(r: Response): Promise<unknown> {
  if (Number(r.headers.get("Content-Length") ?? 0) > MAX_BYTES) throw new Error("response too large");
  if (!r.body) return r.json();
  const reader = r.body.getReader();
  const chunks: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.byteLength;
    if (n > MAX_BYTES) {
      void reader.cancel();
      throw new Error("response too large");
    }
    chunks.push(value);
  }
  const buf = new Uint8Array(n);
  let o = 0;
  for (const c of chunks) {
    buf.set(c, o);
    o += c.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(buf));
}

/** Fetch a direct layer from its source (shared for REUSE_MS). Rejects on any
 *  problem; the caller falls back to the baked snapshot. */
export function loadDirect(name: string, fetchImpl: typeof fetch = fetch, now = Date.now()): Promise<FC> {
  const src = Object.hasOwn(DIRECT_SOURCES, name) ? DIRECT_SOURCES[name] : undefined;
  if (!src || !allowedDirectUrl(src.url)) return Promise.reject(new Error(`no direct source for ${name}`));
  const hit = recent.get(name);
  if (hit && now - hit.at < REUSE_MS) return hit.p;
  const p = (async () => {
    const r = await fetchImpl(src.url, {
      signal: AbortSignal.timeout(DIRECT_TIMEOUT_MS),
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    if (!r.ok) throw new Error(`${r.status} from ${new URL(src.url).host}`);
    const fc = sanitizeDirect(await readJson(r), src);
    if (!fc) throw new Error(`unexpected response from ${new URL(src.url).host}`);
    return fc;
  })();
  recent.set(name, { at: now, p });
  p.then(
    () => setLoaded(name, Date.now() / 1000),
    () => {
      setLoaded(name, null);
      if (recent.get(name)?.p === p) recent.delete(name); // retry next time
    },
  );
  return p;
}
