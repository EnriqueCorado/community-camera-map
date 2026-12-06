import type { ClassesSpec, MetricSpec } from "./api/client";
import { SERVICE_COLORS } from "./services-pack";
import { SCHOOL_MEAL_COLORS } from "./school-meals";
// Single source of truth for layer colors, shared by the map and the sidebar
// legend so the dots on the map always match their legend swatch.

export const CAM = "#35c08b";
export const ALPR_CLUSTER = "#b23"; // deep red family for ALPR clusters

// Short keys so the MapLibre "match" expression stays strongly typed under
// noUncheckedIndexedAccess.
export const VENDOR_COLORS = {
  flock: "#d1431f",
  motorola: "#2463b5",
  other: "#7a6e9c",
} as const;

// Keyed by the vendor string as it appears in the data + sidebar labels.
export const VENDOR_SWATCH: Record<string, string> = {
  "Flock Safety": VENDOR_COLORS.flock,
  "Motorola / Vigilant": VENDOR_COLORS.motorola,
  "Other / unknown": VENDOR_COLORS.other,
};

export const OVERLAY_COLOR: Record<string, string> = {
  ...SERVICE_COLORS,
  ...SCHOOL_MEAL_COLORS, // <st>-free-school-meals (school-meals.ts)
  voting: "#1d4ed8",
  buses: "#0f766e",
  "transit-vehicles": "#0e7490",
  wastewater: "#7c3aed",
  groundwater: "#0369a1",
  // State burn-ban bakes (backend national/state_bakes.py)
  "tx-burn-bans": "#dc2626",
  "ar-burn-bans": "#dc2626",
  "river-gauges": "#0284c7",
  "storm-reports": "#9333ea",
  "fire-weather": "#ea580c",
  "smoke-forecast": "#78716c",
  volcanoes: "#b91c1c",
  "housing-proposals": "#d97706",
  "new-homes": "#16a34a",
  "ceqa-projects": "#7c3aed",
  "national-parks": "#15803d",
  "power-outages": "#dc2626",
  "outage-areas": "#f97316",
  "health-asthma": "#0e7490",
  "health-diabetes": "#be185d",
  "health-uninsured": "#7c3aed",
  "food-insecurity": "#c2410c",
  "snap-stores": "#15803d",
  "fatal-crashes": "#7f1d1d",
  reservoirs: "#0284c7",
  drought: "#ca8a04",
  "heat-risk": "#e11d48",
  "city-limits": "#3b82f6",
  annexations: "#f59e0b",
  "general-plan": "#14b8a6",
  zoning: "#a855f7",
  parks: "#22c55e",
  schools: "#eab308",
  wildfire: "#ef4444",
  "weather-alerts": "#f97316",
  quakes: "#e11d48",
  census: "#2b8cbe",
  hospitals: "#ec4899",
  "law-enforcement": "#0ea5e9",
  flood: "#06b6d4",
  "fire-hazard": "#c2410c",
  enviroscreen: "#7c3aed",
  streamflow: "#0891b2",
  "lane-closures": "#f43f5e",
  "message-signs": "#64748b",
  "work-zones": "#f97316",
  "road-incidents": "#e11d48",
  "message-signs-usa": "#475569",
  "road-weather-usa": "#0ea5e9",
  "air-quality": "#16a34a",
  "transit-routes": "#9333ea",
  "transit-stops": "#a855f7",
  "supervisor-districts": "#0d9488",
  "zip-codes": "#78716c",
  "congressional-districts": "#4f46e5",
  airports: "#475569",
  amtrak: "#1d4ed8",
  dams: "#0e7490",
  "fire-cameras": "#ea580c",
  "river-cameras": "#0284c7",
  "windy-webcams": "#db2777",
  "smoke-haze": "#78716c",
  flights: "#3b82f6",
  "rain-radar": "#22c55e",
  satellite: "#0f766e",
  "fire-hotspots": "#b45309",
  iss: "#f59e0b",
  satellites: "#6366f1",
  trains: "#be123c",
  wildlife: "#65a30d",
  wikipedia: "#334155",
  "weather-now": "#0ea5e9",
  aed: "#dc2626",
  "drinking-water": "#0284c7",
  restrooms: "#8b5cf6",
  "ev-chargers": "#059669",
  "road-weather": "#0ea5e9",
  "chain-controls": "#64748b",
  "wildfire-perimeters": "#dc2626",
  faults: "#9f1239",
  superfund: "#a16207",
  "power-plants": "#ca8a04",
  substations: "#57534e",
  "air-now": "#16a34a",
  libraries: "#7c3aed",
  playgrounds: "#db2777",
  pharmacies: "#0d9488",
  "fire-stations": "#b91c1c",
  "free-wifi": "#2563eb",
  "cooling-centers": "#0891b2",
  sandbags: "#92400e",
  shelters: "#be185d",
  "fire-districts": "#ef4444",
  bridges: "#475569",
  rivers: "#0284c7",
  railroads: "#44403c",
  "elementary-districts": "#8b5cf6",
  "high-school-districts": "#6d28d9",
  "county-islands": "#f97316",
  "mosquito-districts": "#65a30d",
  "historic-places": "#a16207",
  "food-banks": "#ea580c",
  clinics: "#e11d48",
  "community-centers": "#0f766e",
  "farmers-markets": "#4d7c0f",
  "historical-markers": "#854d0e",
  "mobile-home-parks": "#c2410c",
  "legal-help": "#7c3aed",
  "census-spanish": "#756bb1",
  "census-poverty": "#756bb1",
  "census-renters": "#756bb1",
  "census-foreign-born": "#756bb1",
  // Hazards / environment / water pack
  "wildfire-hazard-potential": "#c2410c",
  "landslide-susceptibility": "#92400e",
  "sea-level-rise": "#0369a1",
  "storm-surge": "#1d4ed8",
  "faults-usa": "#9f1239",
  landslides: "#a16207",
  "fire-hotspots-usa": "#b45309",
  "hms-fires": "#dc2626",
  "smoke-plumes": "#57534e",
  hurricanes: "#7c3aed",
  "disaster-declarations": "#e11d48",
  "open-shelters": "#be185d",
  "recovery-centers": "#0f766e",
  "epa-violations": "#b91c1c",
  "toxic-releases": "#9333ea",
  "chemical-plants": "#ea580c",
  "drinking-water-violations": "#0891b2",
  "water-systems": "#0284c7",
  brownfields: "#854d0e",
  "gas-pipelines": "#f59e0b",
  "nuclear-plants": "#65a30d",
  "nuclear-plant-rings": "#4d7c0f",
  levees: "#4338ca",
  "leveed-areas": "#6366f1",
  // nationwide flag areas and points (backend national/census_extra.py)
  "food-deserts": "#c2410c",
  "opportunity-zones": "#0f766e",
  "opportunity-zones-2": "#2563eb",
  "cejst-disadvantaged": "#9333ea",
  "hud-lihtc": "#0d9488",
  "hud-public-housing": "#4338ca",
  // Nationwide planning pack
  "state-senate": "#1d4ed8",
  "state-house": "#7c3aed",
  counties: "#475569",
  "county-subdivisions": "#78716c",
  "census-places": "#ea580c",
  "tribal-lands": "#b45309",
  "voting-districts": "#be185d",
  "public-lands": "#16a34a",
  "rivers-usa": "#0284c7",
  streams: "#0ea5e9",
  "water-bodies": "#0369a1",
  trails: "#a16207",
  "land-cover": "#65a30d",
  crops: "#ca8a04",
  "mobile-home-parks-usa": "#c2410c",
  "building-permits": "#db2777",
  "transit-stops-usa": "#a855f7",
  "transit-routes-usa": "#9333ea",
  "rail-crossings": "#dc2626",
  "traffic-counts": "#f97316",
  pavement: "#b91c1c",
  "alt-fuel": "#059669",
  "truck-parking": "#334155",
  "poor-bridges": "#b91c1c",
  ports: "#0e7490",
  // California water, heat and WIC (backend national/ca_water.py, state_layers/ca-health.json)
  "ca-water-systems-at-risk": "#b91c1c",
  "ca-dry-wells": "#c2410c",
  "ca-wic-stores": "#7c3aed",
  "ca-heat-score": "#ea580c",
};

// CalEnviroScreen overall percentile ramp (green = low burden, red = high).
export const ENVIRO_STOPS: [number, string][] = [
  [0, "#1a9850"],
  [25, "#a6d96a"],
  [50, "#fee08b"],
  [75, "#fdae61"],
  [100, "#d73027"],
];

/** Share-of-residents choropleth (percent), light -> dark purple. */
export const PCT_STOPS: [number, string][] = [
  [0, "#f2f0f7"],
  [15, "#cbc9e2"],
  [30, "#9e9ac8"],
  [50, "#756bb1"],
  [70, "#54278f"],
];

/** Which census property each census layer colors by. */
export const CENSUS_FIELD: Record<string, string> = {
  census: "median_income",
  "census-spanish": "pct_spanish",
  "census-poverty": "pct_poverty",
  "census-renters": "pct_renters",
  "census-foreign-born": "pct_foreign_born",
};

export const CENSUS_STOPS: [number, string][] = [
  [0, "#eef3f7"],
  [50000, "#b6d2e3"],
  [80000, "#74a9cf"],
  [110000, "#2b8cbe"],
  [150000, "#045a8d"],
];

/** CDC PLACES prevalence (% of adults) per layer, light -> dark. Breaks
 *  roughly span the national tract range for each measure. */
export const HEALTH_STOPS: Record<string, [number, string][]> = {
  "health-asthma": [[7, "#ecfeff"], [9, "#a5f3fc"], [11, "#22d3ee"], [13, "#0891b2"], [15, "#155e75"]],
  "health-diabetes": [[5, "#fdf2f8"], [9, "#fbcfe8"], [13, "#f472b6"], [17, "#db2777"], [22, "#831843"]],
  "health-uninsured": [[3, "#f5f3ff"], [8, "#ddd6fe"], [15, "#a78bfa"], [25, "#7c3aed"], [35, "#4c1d95"]],
  "food-insecurity": [[5, "#fff7ed"], [12, "#fed7aa"], [20, "#fb923c"], [30, "#ea580c"], [40, "#7c2d12"]],
};

/** U.S. Drought Monitor categories D0-D4 (the USDM's own palette). */
export const DROUGHT_COLORS: [number, string][] = [
  [0, "#ffff00"],
  [1, "#fcd37f"],
  [2, "#ffaa00"],
  [3, "#e60000"],
  [4, "#730000"],
];

/** NWS HeatRisk levels 0-4 (the NWS palette, as drawn by its image service). */
export const HEAT_COLORS: [number, string][] = [
  [0, "#c7e9c0"],
  [1, "#f4ec4c"],
  [2, "#f19637"],
  [3, "#d7191c"],
  [4, "#b01aa0"],
];

/** Reservoir % full -> dot color (red = low, blue = full). */
export const RESERVOIR_STOPS: [number, string][] = [
  [20, "#dc2626"],
  [50, "#eab308"],
  [80, "#0284c7"],
];

/** CDC wastewater viral activity level -> dot color (green low ... red very high). */
export const WVAL_COLORS: [string, string][] = [
  ["Very Low", "#16a34a"],
  ["Low", "#84cc16"],
  ["Moderate", "#eab308"],
  ["High", "#f97316"],
  ["Very High", "#dc2626"],
];

/** Wastewater levels -> label keys (en/es in i18n.tsx). */
export const WVAL_KEYS: Record<string, "wvalVeryLow" | "wvalLow" | "wvalModerate" | "wvalHigh" | "wvalVeryHigh"> = {
  "Very Low": "wvalVeryLow",
  Low: "wvalLow",
  Moderate: "wvalModerate",
  High: "wvalHigh",
  "Very High": "wvalVeryHigh",
};

/** Depth to groundwater (ft below ground) -> dot color: blue near the
 *  surface, brown when deep. */
export const GROUNDWATER_STOPS: [number, string][] = [
  [10, "#1d4ed8"],
  [50, "#38bdf8"],
  [100, "#facc15"],
  [200, "#b45309"],
  [400, "#78350f"],
];

/** NOAA river gauge flood status -> dot color. */
export const GAUGE_COLORS: [string, string][] = [
  ["no_flooding", "#16a34a"],
  ["action", "#eab308"],
  ["minor", "#f97316"],
  ["moderate", "#dc2626"],
  ["major", "#9333ea"],
];

/** River gauge status -> label keys (en/es in i18n.tsx). */
export const GAUGE_KEYS: Record<
  string,
  "gaugeNone" | "gaugeAction" | "gaugeMinor" | "gaugeModerate" | "gaugeMajor" | "gaugeNotDefined" | "gaugeStale" | "gaugeOut" | "gaugeLow"
> = {
  no_flooding: "gaugeNone",
  action: "gaugeAction",
  minor: "gaugeMinor",
  moderate: "gaugeModerate",
  major: "gaugeMajor",
  not_defined: "gaugeNotDefined",
  low_threshold: "gaugeLow",
  obs_not_current: "gaugeStale",
  out_of_service: "gaugeOut",
};
/** Gray: no flood stages, not current, or out of service. */
export const GAUGE_OTHER = "#94a3b8";

/** SPC fire weather outlook levels (dn) -> label keys. */
export const FIREWX_KEYS: Record<number, "firewxElevated" | "firewxCritical" | "firewxExtreme"> = {
  5: "firewxElevated",
  8: "firewxCritical",
  10: "firewxExtreme",
};

/** NWS storm report kinds (keyword in the report type) -> dot color + label key. */
export const STORM_KINDS: [string, string, "stormTornado" | "stormHail" | "stormFlood" | "stormWind"][] = [
  ["Tornado", "#7f1d1d", "stormTornado"],
  ["Hail", "#0891b2", "stormHail"],
  ["Flood", "#1d4ed8", "stormFlood"],
  ["Wind", "#9333ea", "stormWind"],
  ["Wnd", "#9333ea", "stormWind"],
];

/** Development stage (all "Growth & development" layers) -> dot color + label key. */
export const DEV_STAGES: [string, string, "devProposed" | "devReview" | "devApproved" | "devPermitted" | "devCompleted" | "devDenied" | "devExempt"][] = [
  ["proposed", "#f59e0b", "devProposed"],
  ["review", "#a855f7", "devReview"],
  ["approved", "#2563eb", "devApproved"],
  ["permitted", "#db2777", "devPermitted"],
  ["completed", "#16a34a", "devCompleted"],
  ["denied", "#64748b", "devDenied"],
  ["exempt", "#94a3b8", "devExempt"],
];

/** USGS aviation color codes -> label keys. */
export const VOLCANO_KEYS: Record<string, "volcanoGreen" | "volcanoYellow" | "volcanoOrange" | "volcanoRed"> = {
  GREEN: "volcanoGreen",
  YELLOW: "volcanoYellow",
  ORANGE: "volcanoOrange",
  RED: "volcanoRed",
};

/** USGS volcano alert levels -> label keys. */
export const VOLCANO_ALERT_KEYS: Record<string, "volcAlertNormal" | "volcAlertAdvisory" | "volcAlertWatch" | "volcAlertWarning"> = {
  NORMAL: "volcAlertNormal",
  ADVISORY: "volcAlertAdvisory",
  WATCH: "volcAlertWatch",
  WARNING: "volcAlertWarning",
};

/** USGS aviation color codes -> dot color. */
export const VOLCANO_COLORS: [string, string][] = [
  ["GREEN", "#16a34a"],
  ["YELLOW", "#eab308"],
  ["ORANGE", "#f97316"],
  ["RED", "#dc2626"],
];

/** SPC fire weather outlook levels (dn) -> fill color (SPC's palette). */
export const FIREWX_COLORS: [number, string][] = [
  [5, "#ffbb66"],
  [8, "#ff4444"],
  [10, "#ff00ff"],
];

/** Outage type (normalized by the backend) -> dot color. */
export const OUTAGE_COLORS: [string, string][] = [
  ["unplanned", "#dc2626"],
  ["planned", "#f59e0b"],
];

/** Voting location kinds -> label keys (en/es in i18n.tsx). */
export const VOTING_KEYS: Record<string, "votingCenter" | "votingDropBox" | "votingOutdoorBox" | "votingCurbside"> = {
  "vote-center": "votingCenter",
  "drop-box": "votingDropBox",
  "outdoor-drop-box": "votingOutdoorBox",
  curbside: "votingCurbside",
};

/** Voting location kinds -> dot color. */
export const VOTING_COLORS: [string, string][] = [
  ["vote-center", "#1d4ed8"],
  ["drop-box", "#0f766e"],
  ["outdoor-drop-box", "#0891b2"],
  ["curbside", "#7c3aed"],
];

/** Named 5-step ramps for catalog-described choropleths (light -> dark). */
export const RAMPS: Record<string, string[]> = {
  purple: ["#f2f0f7", "#cbc9e2", "#9e9ac8", "#756bb1", "#54278f"],
  blue: ["#eef3f7", "#b6d2e3", "#74a9cf", "#2b8cbe", "#045a8d"],
  green: ["#edf8e9", "#bae4b3", "#74c476", "#31a354", "#006d2c"],
  orange: ["#feedde", "#fdbe85", "#fd8d3c", "#e6550d", "#a63603"],
  red: ["#fee5d9", "#fcae91", "#fb6a4a", "#de2d26", "#a50f15"],
  teal: ["#ecfeff", "#a5f3fc", "#22d3ee", "#0891b2", "#155e75"],
  // Lines on a basemap: every step visible (green = light/smooth ... dark red = heavy/rough).
  traffic: ["#22c55e", "#eab308", "#f97316", "#dc2626", "#7f1d1d"],
};

/** A metric's legend/paint stops: each break paired with its ramp color. */
export function metricStops(m: MetricSpec): [number, string][] {
  const ramp = RAMPS[m.ramp] ?? RAMPS.purple!;
  // Fewer breaks than colors: spread them over the whole ramp, so the top
  // step is always the darkest (a 3-level scale uses light / middle / dark).
  const n = m.breaks.length;
  return m.breaks.map((b, i) => [b, ramp[n > 1 ? Math.round((i * (ramp.length - 1)) / (n - 1)) : 0]!]);
}

/** A metric value for legends and popups ("12%", "$85k", "1978"...). */
export function fmtMetric(v: number, fmt: MetricSpec["fmt"], locale: string, compact = false): string {
  const n = (x: number, d = 0) => x.toLocaleString(locale, { maximumFractionDigits: d });
  switch (fmt) {
    case "pct":
      return `${n(v, compact ? 0 : 1)}%`;
    case "usd":
      return compact && v >= 1000 ? `$${n(v / 1000, 0)}k` : `$${n(v)}`;
    case "year":
      return String(Math.round(v));
    case "score":
    case "index":
      return n(v, 2);
    default:
      return n(v, 1);
  }
}

/** NLCD land-cover classes in MRLC's colors: [color, English, Spanish]. */
export const LAND_COVER_CLASSES: [string, string, string][] = [
  ["#466b9f", "Open water", "Agua"],
  ["#dec5c5", "Developed, open space", "Urbanizado, espacios abiertos"],
  ["#d99282", "Developed, low intensity", "Urbanizado, baja densidad"],
  ["#eb0000", "Developed, medium intensity", "Urbanizado, densidad media"],
  ["#ab0000", "Developed, high intensity", "Urbanizado, alta densidad"],
  ["#b3ac9f", "Barren land", "Suelo desnudo"],
  ["#68ab5f", "Deciduous forest", "Bosque caducifolio"],
  ["#1c5f2c", "Evergreen forest", "Bosque perennifolio"],
  ["#b5c58f", "Mixed forest", "Bosque mixto"],
  ["#ccb879", "Shrubland", "Matorral"],
  ["#dfdfc2", "Grassland", "Pastizal"],
  ["#dcd939", "Pasture / hay", "Pasto / heno"],
  ["#ab6c28", "Cultivated crops", "Cultivos"],
  ["#b8d9eb", "Woody wetlands", "Humedales arbolados"],
  ["#6c9fb8", "Emergent wetlands", "Humedales herbáceos"],
];

/** The most common Cropland Data Layer classes in USDA's colors (not all ~130). */
export const CROP_CLASSES: [string, string, string][] = [
  ["#ffd300", "Corn", "Maíz"],
  ["#267000", "Soybeans", "Soya"],
  ["#a57000", "Winter wheat", "Trigo de invierno"],
  ["#ff2626", "Cotton", "Algodón"],
  ["#00a8e2", "Rice", "Arroz"],
  ["#ffa5e2", "Alfalfa", "Alfalfa"],
  ["#00a582", "Almonds", "Almendras"],
  ["#704489", "Grapes", "Uvas"],
  ["#e8d6af", "Walnuts", "Nueces"],
  ["#bfbf7a", "Fallow / idle", "En descanso"],
  ["#e8ffbf", "Grassland / pasture", "Pastizal / pasto"],
  ["#9c9c9c", "Developed", "Urbanizado"],
];

/** A MapLibre color expression for catalog classes: match the property (or its
 *  first character, upper-cased) against each item's values. Duplicate values
 *  keep their first color (MapLibre rejects repeated match labels). */
export function classesColor(c: ClassesSpec, fallback: string): unknown {
  const raw = ["to-string", ["get", c.field]];
  const key = c.prefix ? ["upcase", ["slice", raw, 0, 1]] : raw;
  const seen = new Set<string>();
  const arms: unknown[] = [];
  for (const it of c.items) {
    const vals = it.values.map((v) => (c.prefix ? v.slice(0, 1).toUpperCase() : v)).filter((v) => v && !seen.has(v));
    vals.forEach((v) => seen.add(v));
    if (vals.length) arms.push(vals.length === 1 ? vals[0] : vals, it.color);
  }
  return arms.length ? ["match", key, ...arms, c.other ?? fallback] : c.other ?? fallback;
}

/** The legend label of a feature's value in a categorical layer ("2" -> "2 Moderate"),
 *  or the raw value when it isn't one of the classes. */
export function classLabel(c: ClassesSpec | null | undefined, value: unknown, lang: "en" | "es"): string {
  const v = value == null ? "" : String(value).trim();
  if (!c || !v) return v;
  const key = c.prefix ? v.slice(0, 1).toUpperCase() : v;
  const it = c.items.find((i) => i.values.some((x) => (c.prefix ? x.slice(0, 1).toUpperCase() : x) === key));
  return it ? (lang === "es" ? it.label_es : it.label) : v;
}
