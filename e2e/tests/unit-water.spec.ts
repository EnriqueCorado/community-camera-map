// Unit tests for "Is my water safe?" and the new California water and heat
// layers (no browser): facts cited in both languages, only verified phone
// numbers, never calling a water system "unsafe" from a rating, the map layers
// it turns on exist, every place the tool registers, the heat quick view, and
// popup labels for categorical layers.
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as WATER_MODULE from "../../frontend/src/help/water-facts";
import { WATER_CHECKED, WATER_CONTACTS, WATER_FACTS, WATER_LAYERS, WATER_RECHECK, WATER_SOURCES } from "../../frontend/src/help/water-facts";
import { WATER_COPY } from "../../frontend/src/help/water-copy";
import { MEDICAL_VIEWS, isHelpView } from "../../frontend/src/help/target";
import { PAGES, START_CHOICES, SHORT_LINKS } from "../../frontend/src/help/start";
import { PAGE_IDS, APP_IDS } from "../../relay/src/counter";
import { upkeepItems } from "../../frontend/src/help/upkeep";
import { toolById } from "../../frontend/src/landing/tools";
import { FLYERS } from "../../frontend/src/landing/flyers";
import { PRESETS, applyPreset } from "../../frontend/src/presets";
import { OVERLAY_COLOR, classLabel } from "../../frontend/src/colors";
import type { ClassesSpec } from "../../frontend/src/api/client";

type CatalogLayer = { name: string; title: string; title_es?: string; classes?: ClassesSpec | null };
const CATALOG = JSON.parse(readFileSync(join(__dirname, "../../frontend/public/data/layers.json"), "utf8")) as CatalogLayer[];
const layer = (name: string) => CATALOG.find((l) => l.name === name);

test("facts are cited and complete in both languages; copy matches", () => {
  for (const [group, list] of Object.entries(WATER_FACTS)) {
    expect(list.length, group).toBeGreaterThan(0);
    for (const f of list) {
      expect(f.cite.length, `${group}/${f.id}`).toBeGreaterThan(3);
      expect(f.en.length, `${group}/${f.id}`).toBeGreaterThan(40);
      expect(f.es.length, `${group}/${f.id}`).toBeGreaterThan(40);
    }
  }
  const ids = Object.values(WATER_FACTS).flat().map((f) => f.id);
  expect(new Set(ids).size).toBe(ids.length);
  const keys = (o: object) => Object.keys(o).sort();
  expect(keys(WATER_COPY.es)).toEqual(keys(WATER_COPY.en));
  expect(keys(WATER_COPY.en.layers)).toEqual([...WATER_LAYERS].sort());
  for (const s of WATER_SOURCES) expect(s.url, s.label).toMatch(/^https:\/\//);
  expect(WATER_CHECKED < WATER_RECHECK).toBe(true);
});

test("a rating is a risk, never a verdict: no system is called unsafe", () => {
  // Only cites (document titles like "Unsafe Water Notice Guidance") may say it.
  const said = JSON.stringify([Object.values(WATER_FACTS).flat().map((f) => [f.en, f.es]), WATER_COPY]);
  expect(said).not.toMatch(/\bunsafe\b|\binsegur[ao]s?\b|no es segura|isn[’']t safe|is not safe/i);
  const notATest = WATER_FACTS.risk.find((f) => f.id === "risk-not-a-test")!;
  expect(notATest.en).toContain("not a test of the water at your tap");
  expect(notATest.en).toContain("higher risk");
  expect(notATest.es).toContain("más riesgo");
});

test("nitrate: boiling doesn't help, and never a boil-water notice for it", () => {
  expect(WATER_FACTS.wells.find((f) => f.id === "well-nitrate-boil")!.en).toMatch(/^Boiling, water softeners and ordinary filters do not lower nitrate/);
  expect(WATER_FACTS.notices.find((f) => f.id === "notice-do-not-drink")!.en).toContain("never used for high nitrate");
  expect(WATER_FACTS.wells.find((f) => f.id === "well-nitrate")!.en).toContain("10 mg/L");
});

test("only phone numbers verified on the source each one is cited to", () => {
  const verified = new Set([
    "2097503867", // Valley Water Collaborative (State Water Board well testing directory, June 2026)
    "5598021289", // Self-Help Enterprises: well testing (same directory)
    "5598021284", // Self-Help Enterprises: bottled water
    "5598021285", // Self-Help Enterprises: POU/POE treatment
    "5598021685", // Self-Help Enterprises: hauled water, well repair
    "2099487696", // DDW Stockton District 10 (district office map, Dec. 2026)
    "2095256700", // Stanislaus County Environmental Resources
    "9164455615", // SAFER program (AB 2454 page)
  ]);
  const text = JSON.stringify(WATER_MODULE);
  const found = [...text.matchAll(/\(?\b(\d{3})\)?[\s.-]?(\d{3})[\s.-](\d{4})\b/g)].map((m) => m[1]! + m[2]! + m[3]!);
  expect(new Set(found)).toEqual(verified);
  for (const p of Object.values(WATER_CONTACTS)) expect(p.url, p.phone).toMatch(/^https:\/\//);
});

test("the map layers it turns on exist, with Spanish titles", () => {
  for (const name of WATER_LAYERS) {
    const l = layer(name);
    expect(l, name).toBeTruthy();
    expect(l!.title_es, name).toBeTruthy();
  }
});

test("registered everywhere a tool must be", () => {
  expect(MEDICAL_VIEWS).toContain("water");
  expect(isHelpView("medical", "water")).toBe(true);
  expect(PAGES.water).toEqual({ target: { tab: "medical", view: "water" }, slug: { en: "drinking-water", es: "agua-potable" } });
  expect(toolById("water").slug).toEqual(PAGES.water.slug);
  expect(toolById("water").group).toBe("health");
  expect(START_CHOICES.some((c) => c.page === "water")).toBe(true);
  expect(SHORT_LINKS.filter((l) => l.page === "water").map((l) => l.slug)).toEqual(["water", "agua"]);
  expect(PAGE_IDS).toContain("water");
  expect(APP_IDS).toContain("medical/water");
  const flyer = FLYERS.find((f) => f.id === "water")!;
  expect(flyer.to).toEqual({ tool: "water" });
  expect(flyer.side.en.bullets.length).toBe(flyer.side.es.bullets.length);
  const ids = upkeepItems().map((i) => i.id);
  expect(ids).toContain("water-programs");
  expect(ids).toContain("yearly-water");
});

test("the heat quick view adds CalHeatScore where it covers the map", () => {
  const heat = PRESETS.find((p) => p.id === "heat")!;
  const known = ["heat-risk", "ca-heat-score", "ca-cooling-centers", "tx-cooling-centers", "ca-water-systems-at-risk"];
  const on = applyPreset(heat, known, ["CA"]);
  expect(on["ca-heat-score"]).toBe(true);
  expect(on["ca-cooling-centers"]).toBe(true);
  expect(on["tx-cooling-centers"]).toBeUndefined();
  expect(on["ca-water-systems-at-risk"]).toBeUndefined();
  expect(applyPreset(heat, known, ["TX"])["ca-heat-score"]).toBeUndefined();
});

test("new layers: colors, and popup labels from their classes", () => {
  for (const name of ["ca-water-systems-at-risk", "ca-dry-wells", "ca-wic-stores", "ca-heat-score"]) {
    expect(OVERLAY_COLOR[name], name).toMatch(/^#[0-9a-f]{6}$/);
    expect(layer(name), name).toBeTruthy();
  }
  const heat = layer("ca-heat-score")!.classes!;
  expect(heat.field).toBe("today");
  expect(classLabel(heat, 3, "en")).toBe("3 High");
  expect(classLabel(heat, "4", "es")).toBe("4 Severo");
  expect(classLabel(heat, "9", "en")).toBe("9");
  expect(classLabel(null, "x", "en")).toBe("x");
  expect(classLabel(heat, null, "en")).toBe("");
  const safer = layer("ca-water-systems-at-risk")!.classes!;
  expect(safer.items.map((i) => i.label)).toEqual(["Failing", "At-Risk", "Potentially At-Risk"]);
  expect(classLabel(safer, "At-Risk", "es")).toBe(safer.items[1]!.label_es);
});
