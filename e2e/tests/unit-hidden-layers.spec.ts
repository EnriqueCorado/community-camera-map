// Unit tests for the self-healing catalog (no browser): state layers the weekly
// layer health check hid (frontend/src/hidden-layers.json) never reach the
// public catalog files, and come back when the list drops them.
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { catalogIndex, splitCatalog, withoutHidden } from "../../frontend/scripts/catalog-split.mjs";

const layers = [
  { name: "quakes", coverage: "usa", title: "Earthquakes" },
  { name: "tx-parks", coverage: "TX", title: "Parks" },
  { name: "tx-parcels", coverage: "TX", title: "Parcels" },
  { name: "ri-wards", coverage: "RI", title: "Wards" },
];

test("hidden state layers leave the catalog, its split and the search index", () => {
  const shown = withoutHidden(layers, ["tx-parcels", "ri-wards"]);
  expect(shown.map((l) => l.name)).toEqual(["quakes", "tx-parks"]);
  const { base, states } = splitCatalog(shown);
  expect(base.map((l) => l.name)).toEqual(["quakes"]);
  expect(Object.keys(states)).toEqual(["TX"]);
  expect(catalogIndex(states).map((e) => e.n)).toEqual(["tx-parks"]);
});

test("only state layers can be hidden, and a bad list hides nothing", () => {
  expect(withoutHidden(layers, ["quakes"]).length).toBe(4);
  expect(withoutHidden(layers, [])).toEqual(layers);
  for (const junk of [null, {}, "tx-parks", [1, null]]) expect(withoutHidden(layers, junk)).toEqual(layers);
});

test("a layer comes back once the health check drops it from the list", () => {
  expect(withoutHidden(layers, ["tx-parks"]).some((l) => l.name === "tx-parks")).toBe(false);
  expect(withoutHidden(layers, []).some((l) => l.name === "tx-parks")).toBe(true);
});

test("the committed hidden list is a sorted array of state-layer names", () => {
  const hidden = JSON.parse(readFileSync(join(__dirname, "../../frontend/src/hidden-layers.json"), "utf8"));
  expect(Array.isArray(hidden)).toBe(true);
  for (const n of hidden) expect(n).toMatch(/^[a-z]{2}-[a-z0-9-]+$/);
  expect([...hidden].sort()).toEqual(hidden);
});
