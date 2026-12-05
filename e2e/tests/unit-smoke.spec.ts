// Unit tests for "Smoke at work" (no browser): which parts of Cal/OSHA's
// wildfire smoke rule (8 CCR §5141.1) apply at each AQI for PM2.5, parsing a
// typed AQI and the AirNow monitor list, picking the nearest monitor, the
// fixed request (no city or location in it), and data integrity of the facts.
import { test, expect } from "@playwright/test";
import { aqiBand, MAX_MILES, milesBetween, nearestMonitor, parseAqi, parseMonitors, smokeTier } from "../../frontend/src/help/smoke";
import { AQI_BANDS, SMOKE_CHECKED, SMOKE_FACTS, SMOKE_THRESHOLDS } from "../../frontend/src/help/smoke-facts";
import { monitorsUrl, SMOKE_BBOX } from "../../frontend/src/help/smoke-airnow";
import { SMOKE_COPY } from "../../frontend/src/help/smoke-copy";
import { HEAT_CITIES } from "../../frontend/src/help/heat-forecast";
import { daysBetween, todayIso } from "../../frontend/src/help/dates";

test.describe("tiers (8 CCR §5141.1(a)(1), (f)(3))", () => {
  test("below 151 the rule doesn't apply; 151 is covered (\"151 or greater\")", () => {
    for (const a of [0, 100, 150]) expect(smokeTier(a), String(a)).toBe("below");
    for (const a of [151, 200, 499, 500]) expect(smokeTier(a), String(a)).toBe("covered");
  });
  test("respirators are required only when the AQI exceeds 500", () => {
    expect(smokeTier(500)).toBe("covered");
    expect(smokeTier(501)).toBe("required");
    expect(smokeTier(999)).toBe("required");
  });
  test("the thresholds are the regulation's numbers", () => {
    expect(SMOKE_THRESHOLDS).toEqual({ coveredAt: 151, requiredOver: 500 });
  });
});

test("AQI categories follow the §5141.1(b) table, with a label above 500", () => {
  expect(AQI_BANDS.map((b) => b.max)).toEqual([50, 100, 150, 200, 300, 500]);
  expect(aqiBand(50).en).toBe("Good");
  expect(aqiBand(51).en).toBe("Moderate");
  expect(aqiBand(151).en).toBe("Unhealthy");
  expect(aqiBand(301).en).toBe("Hazardous");
  expect(aqiBand(500).en).toBe("Hazardous");
  expect(aqiBand(501).en).toMatch(/Beyond/);
  for (const b of AQI_BANDS) expect(b.es.length).toBeGreaterThan(3);
});

test("parseAqi accepts whole numbers only", () => {
  expect(parseAqi("172")).toBe(172);
  expect(parseAqi(" 0 ")).toBe(0);
  expect(parseAqi("999")).toBe(999);
  for (const bad of ["", "abc", "-5", "1000", "17.5", "1,2", "151 aqi"]) expect(parseAqi(bad), bad).toBeNull();
});

test.describe("AirNow monitors", () => {
  const feature = (a: Record<string, unknown>) => ({ attributes: { Status: "Active", Latitude: 37.64, Longitude: -121.0, LocalTimeString: "2026-12-04 19:00:00 GMT-8", ...a } });

  test("keeps active monitors with a PM2.5 AQI, rounds it, drops the rest", () => {
    const list = parseMonitors({
      features: [
        feature({ SiteName: "Modesto - 14th Street", PM25_AQI: 172.4 }),
        feature({ SiteName: "Ozone only", PM25_AQI: null }),
        feature({ SiteName: "Inactive", PM25_AQI: 50, Status: "Inactive" }),
        feature({ SiteName: "Negative", PM25_AQI: -999 }),
        feature({ SiteName: "As text", PM25_AQI: "88" }),
        feature({ SiteName: "No place", PM25_AQI: 30, Latitude: null }),
        { nope: true },
      ],
    });
    expect(list.map((m) => [m.name, m.aqi])).toEqual([
      ["Modesto - 14th Street", 172],
      ["As text", 88],
    ]);
    expect(list[0]!.time).toBe("2026-12-04 19:00:00 GMT-8");
  });

  test("garbage in, nothing out", () => {
    for (const bad of [null, 0, "x", {}, { features: "x" }]) expect(parseMonitors(bad)).toEqual([]);
  });

  test("picks the nearest monitor within the distance limit", () => {
    const list = parseMonitors({
      features: [
        feature({ SiteName: "Turlock", PM25_AQI: 160, Latitude: 37.4883, Longitude: -120.8358 }),
        feature({ SiteName: "Modesto", PM25_AQI: 120, Latitude: 37.642, Longitude: -120.994 }),
        feature({ SiteName: "Far away", PM25_AQI: 400, Latitude: 38.98, Longitude: -120.0 }),
      ],
    });
    const turlock = HEAT_CITIES.find((c) => c.id === "turlock")!;
    expect(nearestMonitor(list, turlock.lat, turlock.lon)?.name).toBe("Turlock");
    const modesto = HEAT_CITIES.find((c) => c.id === "modesto")!;
    const m = nearestMonitor(list, modesto.lat, modesto.lon)!;
    expect(m.name).toBe("Modesto");
    expect(m.miles).toBeLessThan(1);
    // Nothing near: no reading rather than one from another valley.
    expect(nearestMonitor(list, 36.0, -118.0)).toBeNull();
    expect(milesBetween(37.64, -121, 37.64, -121)).toBe(0);
    expect(Math.round(milesBetween(37.64, -121.0, 37.49, -120.85))).toBe(13);
    expect(MAX_MILES).toBe(30);
  });

  test("the request is the same fixed box for everyone: no city, no location", () => {
    const u = new URL(monitorsUrl());
    expect(u.origin).toBe("https://services.arcgis.com");
    expect(u.searchParams.get("geometry")).toBe(SMOKE_BBOX);
    expect(u.searchParams.get("returnGeometry")).toBe("false");
    expect(u.searchParams.get("outFields")).toContain("PM25_AQI");
    for (const c of HEAT_CITIES) {
      expect(monitorsUrl()).not.toContain(c.lat.toFixed(2));
      expect(monitorsUrl().toLowerCase()).not.toContain(c.id);
    }
    // Every city is inside the box.
    const [w, s, e, n] = SMOKE_BBOX.split(",").map(Number) as [number, number, number, number];
    for (const c of HEAT_CITIES) expect(c.lon > w && c.lon < e && c.lat > s && c.lat < n, c.id).toBe(true);
  });
});

test.describe("facts", () => {
  const all = [...SMOKE_FACTS.scope, ...SMOKE_FACTS.exemptions, ...SMOKE_FACTS.at151, ...SMOKE_FACTS.over500, ...SMOKE_FACTS.health, ...SMOKE_FACTS.rights];

  test("every fact has a unique id, a citation, and both languages", () => {
    const groups = [SMOKE_FACTS.scope, SMOKE_FACTS.exemptions, SMOKE_FACTS.at151, SMOKE_FACTS.over500, SMOKE_FACTS.health, SMOKE_FACTS.rights];
    for (const g of groups) expect(new Set(g.map((f) => f.id)).size).toBe(g.length);
    for (const f of all) {
      expect(f.cite.length, f.id).toBeGreaterThan(3);
      expect(f.en.length, f.id).toBeGreaterThan(20);
      expect(f.es.length, f.id).toBeGreaterThan(20);
      expect(f.es, f.id).not.toBe(f.en);
    }
  });

  test("the rules cite §5141.1 and state the regulation's numbers", () => {
    expect(SMOKE_FACTS.scope[0]!.en).toContain("151");
    expect(SMOKE_FACTS.at151.find((f) => f.id === "n95")!.cite).toBe("8 CCR §5141.1(f)(3)(A)");
    expect(SMOKE_FACTS.over500.find((f) => f.id === "required")!.cite).toBe("8 CCR §5141.1(f)(3)(B)");
    expect(SMOKE_FACTS.exemptions.find((f) => f.id === "x-hour")!.en).toMatch(/one hour or less/);
    expect(SMOKE_FACTS.exemptions.map((f) => f.cite)).toEqual(expect.arrayContaining(["8 CCR §5141.1(a)(2)(A)", "8 CCR §5141.1(a)(2)(E)"]));
  });

  test("sources are https and cite the regulation itself", () => {
    for (const s of SMOKE_FACTS.sources) expect(s.url, s.label).toMatch(/^https:\/\//);
    expect(SMOKE_FACTS.sources.map((s) => s.url)).toContain("https://www.dir.ca.gov/title8/5141_1.html");
  });

  test("checked within the last year", () => {
    const age = daysBetween(SMOKE_CHECKED, todayIso());
    expect(age).not.toBeNull();
    expect(age!).toBeGreaterThanOrEqual(0);
    expect(age!).toBeLessThanOrEqual(365);
  });

  test("the wording exists in both languages, with the same keys", () => {
    expect(Object.keys(SMOKE_COPY.es).sort()).toEqual(Object.keys(SMOKE_COPY.en).sort());
    expect(SMOKE_COPY.en.resultCovered(172)).toContain("172");
    expect(SMOKE_COPY.es.readingWhere("Turlock", 1)).toContain("1 milla");
  });
});
