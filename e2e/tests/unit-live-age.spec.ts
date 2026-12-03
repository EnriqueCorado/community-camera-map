// Unit tests for the "Live layers updated … ago" stamp and the direct
// (browser-to-source) live layers (no browser).
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { liveAge, STALE_AFTER_MS } from "../../frontend/src/live-age";
import { ago } from "../../frontend/src/freshness";
import {
  DIRECT_SOURCES,
  allowedDirectUrl,
  directLoadedAt,
  isDirect,
  loadDirect,
  sanitizeDirect,
} from "../../frontend/src/direct-layers";

const NOW = Date.parse("2026-12-02T16:02:00Z");

test.describe("liveAge", () => {
  test("relative age, fresh and stale", () => {
    const fresh = liveAge("2026-12-02T15:50:00+00:00", NOW)!;
    expect(fresh.ageMs).toBe(12 * 60_000);
    expect(fresh.stale).toBe(false);
    expect(ago(fresh.epochSec, "en-US", NOW)).toMatch(/^12 min\.? ago$/);
    expect(ago(fresh.epochSec, "es-US", NOW)).toMatch(/hace 12 min/);
    // Just under / over 3 hours.
    expect(liveAge("2026-12-02T13:03:00Z", NOW)!.stale).toBe(false);
    expect(liveAge("2026-12-02T13:01:00Z", NOW)!.stale).toBe(true);
    expect(STALE_AFTER_MS).toBe(3 * 3600_000);
  });

  test("the October bug: a deploy shipping git's copy reads as out of date", () => {
    const oct = liveAge("2026-10-15T13:03:28+00:00", NOW)!;
    expect(oct.stale).toBe(true);
    expect(ago(oct.epochSec, "en-US", NOW)).toMatch(/48 days ago|7 wk/);
  });

  test("naive times are UTC; junk and missing are null; future is age 0", () => {
    expect(liveAge("2026-12-02T15:02:00", NOW)!.ageMs).toBe(3600_000);
    expect(liveAge("2026-12-02T08:02:00-07:00", NOW)!.ageMs).toBe(3600_000);
    expect(liveAge(null, NOW)).toBeNull();
    expect(liveAge("", NOW)).toBeNull();
    expect(liveAge("not a date", NOW)).toBeNull();
    const ahead = liveAge("2026-12-02T16:30:00Z", NOW)!;
    expect(ahead.ageMs).toBe(0);
    expect(ahead.stale).toBe(false);
  });

  test("the stamp's wording exists in both languages", () => {
    const i18n = readFileSync(join(__dirname, "../../frontend/src/i18n.tsx"), "utf8");
    for (const key of ["liveUpdatedAgo", "liveStale", "liveStaleDetail", "liveUpdatedAt"]) {
      expect(i18n.match(new RegExp(`^  ${key}: `, "gm")) ?? [], key).toHaveLength(2);
    }
  });
});

test.describe("direct live layers", () => {
  const quake = (props: Record<string, unknown>, geometry: unknown = { type: "Point", coordinates: [-121, 37.6, 8] }) => ({
    type: "Feature",
    id: "nc1",
    properties: props,
    geometry,
  });

  test("only keyless https sources on exact allowlisted hosts", () => {
    expect(Object.keys(DIRECT_SOURCES).sort()).toEqual(["quakes", "weather-alerts"]);
    for (const src of Object.values(DIRECT_SOURCES)) expect(allowedDirectUrl(src.url)).toBe(true);
    expect(allowedDirectUrl("http://earthquake.usgs.gov/x")).toBe(false);
    expect(allowedDirectUrl("https://earthquake.usgs.gov.evil.example/x")).toBe(false);
    expect(allowedDirectUrl("https://user@api.weather.gov/x")).toBe(false);
    expect(allowedDirectUrl("https://api.weather.gov:8443/x")).toBe(false);
    expect(allowedDirectUrl("not a url")).toBe(false);
    expect(isDirect("quakes")).toBe(true);
    expect(isDirect("flights")).toBe(false);
    expect(isDirect("toString")).toBe(false); // own keys only
  });

  test("keeps only allowlisted, plain properties and valid geometry", () => {
    const raw = {
      type: "FeatureCollection",
      metadata: { title: "USGS" },
      features: [
        quake({ mag: 2.4, place: '<img src=x onerror="alert(1)">', time: 1, url: "https://evil.example", detail: "x", nested: { a: 1 } }),
        quake({ mag: Number.NaN, place: "x".repeat(5000) }),
        quake({ mag: 1 }, { type: "Point", coordinates: ["-121", 37] }), // bad coordinates
        quake({ mag: 1 }, { type: "Polygon", coordinates: [[[0, 0], [1, 0], [0, 1], [0, 0]]] }), // wrong type
        quake({ mag: 1 }, null), // quakes need a point
        { type: "NotAFeature", properties: {}, geometry: null },
        null,
      ],
    };
    const fc = sanitizeDirect(raw, DIRECT_SOURCES.quakes)!;
    expect(fc.features).toHaveLength(2);
    // Strings are kept as text (popups escape them); unknown fields are dropped.
    expect(fc.features[0].properties).toEqual({ mag: 2.4, place: '<img src=x onerror="alert(1)">', time: 1 });
    expect(fc.features[0].id).toBe("nc1");
    expect(fc.features[1].properties!.mag).toBeUndefined();
    expect(String(fc.features[1].properties!.place).length).toBeLessThanOrEqual(2001);
    expect(Object.keys(fc)).toEqual(["type", "features"]); // no metadata passthrough
  });

  test("NWS alerts keep zone-only alerts (no shape) like the baked copy", () => {
    const fc = sanitizeDirect(
      {
        type: "FeatureCollection",
        features: [
          { type: "Feature", geometry: null, properties: { event: "Wind Advisory", areaDesc: "Stanislaus", parameters: { x: [1] }, "@id": "https://api.weather.gov/alerts/1" } },
          { type: "Feature", geometry: { type: "Polygon", coordinates: [[[-121, 37], [-120, 37], [-120, 38], [-121, 37]]] }, properties: { event: "Flood Warning", ends: null } },
        ],
      },
      DIRECT_SOURCES["weather-alerts"],
    )!;
    expect(fc.features.map((f) => f.properties)).toEqual([
      { event: "Wind Advisory", areaDesc: "Stanislaus" },
      { event: "Flood Warning", ends: null },
    ]);
    expect(fc.features[0].geometry).toBeNull();
  });

  test("rejects anything that isn't a FeatureCollection", () => {
    for (const bad of [null, "x", [], { type: "Feature" }, { type: "FeatureCollection" }, { type: "FeatureCollection", features: {} }]) {
      expect(sanitizeDirect(bad, DIRECT_SOURCES.quakes)).toBeNull();
    }
  });

  test("loadDirect: fixed URL, no credentials or referrer; failures reject (caller falls back)", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const ok = (async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ type: "FeatureCollection", features: [quake({ mag: 3 })] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;
    const fc = await loadDirect("quakes", ok, 1_000);
    expect(fc.features[0].properties).toEqual({ mag: 3 });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(DIRECT_SOURCES.quakes.url);
    expect(calls[0].init?.credentials).toBe("omit");
    expect(calls[0].init?.referrerPolicy).toBe("no-referrer");
    await new Promise((r) => setTimeout(r, 0));
    // The sidebar shows the age of this load (not "live": it isn't re-polled).
    expect(Math.abs(directLoadedAt("quakes")! - Date.now() / 1000)).toBeLessThan(5);
    expect(directLoadedAt("weather-alerts")).toBeUndefined();
    // Shared for a minute (the map and the home view may both ask).
    await loadDirect("quakes", ok, 30_000);
    expect(calls).toHaveLength(1);

    const down = (async () => new Response("busy", { status: 503 })) as unknown as typeof fetch;
    await expect(loadDirect("quakes", down, 120_000)).rejects.toThrow(/503/);
    await new Promise((r) => setTimeout(r, 0));
    expect(directLoadedAt("quakes")).toBeUndefined(); // fell back: the snapshot's time applies
    const junk = (async () => new Response(JSON.stringify({ error: "nope" }), { status: 200 })) as unknown as typeof fetch;
    await expect(loadDirect("quakes", junk, 240_000)).rejects.toThrow(/unexpected/);
    await expect(loadDirect("flights", ok, 360_000)).rejects.toThrow(/no direct source/);
  });

  test("loadDirect refuses an oversized body even without Content-Length", async () => {
    const big = new Uint8Array(16_000_001).fill(32); // > MAX_BYTES of spaces
    const chunked = (async () =>
      new Response(
        new ReadableStream({
          start(c) {
            c.enqueue(big);
            c.close();
          },
        }),
        { status: 200 },
      )) as unknown as typeof fetch;
    await expect(loadDirect("weather-alerts", chunked, 10_000_000)).rejects.toThrow(/too large/);
  });
});
