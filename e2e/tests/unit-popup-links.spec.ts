// Unit tests for the popup's tap-to-call and "Directions" links (no browser):
// popup-logic.ts telHref / directionsUrl / wantsDirections, and which service
// rows are marked as phones.
import { test, expect } from "@playwright/test";
import {
  directionsUrl,
  DIRECTIONS_HOSTS,
  safeUrl,
  telHref,
  tidy,
  wantsDirections,
} from "../../frontend/src/popup-logic";
import { servicePopup } from "../../frontend/src/services-pack";

test.describe("telHref", () => {
  test("US numbers in the usual shapes become tel:+1 and ten digits", () => {
    expect(telHref("(209) 491-2712")).toBe("tel:+12094912712");
    expect(telHref("209-491-2712")).toBe("tel:+12094912712");
    expect(telHref("209.491.2712")).toBe("tel:+12094912712");
    expect(telHref("2094912712")).toBe("tel:+12094912712");
    expect(telHref("1-800-772-1213")).toBe("tel:+18007721213");
    expect(telHref("+1 (209) 491-2712")).toBe("tel:+12094912712");
    expect(telHref(2094912712)).toBe("tel:+12094912712");
  });
  test("international numbers written with + keep their digits", () => {
    expect(telHref("+52 55 3686 5100")).toBe("tel:+525536865100");
    expect(telHref("+1234567")).toBeNull(); // too short
  });
  test("anything that isn't plainly one phone number stays text", () => {
    for (const v of [
      "",
      "211",
      "555-0100",
      "(209) 555-0100 ext. 12",
      "209-555-0100 x12",
      "(209) 555-0100 / (209) 555-0200",
      "Call 209-555-0100",
      "0123456789", // area codes never start with 0 or 1
      "1123456789",
      "javascript:alert(1)",
      "tel:2095550100",
      "209-555-0100\n<script>",
      "++12095550100",
    ]) {
      expect(telHref(v), v).toBeNull();
    }
    expect(telHref(null)).toBeNull();
    expect(telHref(undefined)).toBeNull();
    expect(telHref({})).toBeNull();
  });
  test("the result is only tel:+ and digits", () => {
    for (const v of ["(209) 491-2712", "+52 55 3686 5100", "1-800-772-1213"]) {
      expect(telHref(v)).toMatch(/^tel:\+\d{8,15}$/);
    }
  });
});

test.describe("directionsUrl", () => {
  test("builds a Google Maps directions link to the point (lat,lon) that passes the allowlist", () => {
    const u = directionsUrl(-120.9969, 37.6391);
    expect(u).toBe("https://www.google.com/maps/dir/?api=1&destination=37.639100,-120.996900");
    expect(safeUrl(u, DIRECTIONS_HOSTS)).toBe(u);
  });
  test("rejects impossible or non-numeric coordinates", () => {
    expect(directionsUrl(Number.NaN, 37)).toBeNull();
    expect(directionsUrl(-120, 91)).toBeNull();
    expect(directionsUrl(-181, 37)).toBeNull();
    expect(directionsUrl("-120", 37)).toBeNull();
    expect(directionsUrl(Infinity, 37)).toBeNull();
  });
  test("the directions allowlist holds only Google Maps' host", () => {
    expect(DIRECTIONS_HOSTS).toEqual(["www.google.com"]);
    expect(safeUrl("https://evil.example/maps/dir/", DIRECTIONS_HOSTS)).toBeNull();
    expect(safeUrl("http://www.google.com/maps/dir/", DIRECTIONS_HOSTS)).toBeNull();
  });
});

test.describe("wantsDirections", () => {
  test("help places get directions", () => {
    expect(wantsDirections("health-centers", "service", undefined, {})).toBe(true);
    expect(wantsDirections("food-banks", "poi", undefined, {})).toBe(true);
    expect(wantsDirections("legal-help", "legal", undefined, {})).toBe(true);
    expect(wantsDirections("cooling-centers", "info", undefined, {})).toBe(true);
    expect(wantsDirections("ca-fresno-county-cooling-centers", "point", "CA", {})).toBe(true);
    expect(wantsDirections("mn-minneapolis-food-shelves", "point", "MN", {})).toBe(true);
  });
  test("other layers, and approximate or area-only points, don't", () => {
    expect(wantsDirections("law-enforcement", "point", undefined, {})).toBe(false);
    expect(wantsDirections("bridges", "info", undefined, {})).toBe(false);
    expect(wantsDirections("ks-sedgwick-sirens", "point", "KS", {})).toBe(false); // "wic" inside a word
    expect(wantsDirections("ca-lacounty-historic-resources", "point", "CA", {})).toBe(false);
    expect(wantsDirections("ne-natural-resources-districts", "boundary", "NE", {})).toBe(false);
    expect(wantsDirections("job-centers", "service", undefined, { x: 1 })).toBe(false);
    expect(wantsDirections("marketplace-assisters", "service", undefined, { x: 2 })).toBe(false);
    // A national layer whose name merely looks like a state code isn't a state layer.
    expect(wantsDirections("va-food-thing", "point", undefined, {})).toBe(false);
  });
});

test("service popups mark exactly their phone rows as tap-to-call", () => {
  const sp = servicePopup(
    "health-centers",
    { n: "CLINIC", a: "1 MAIN ST", c: "MODESTO", s: "CA", p: "2095550100", rp: "800-555-0101" },
    "en",
    "en-US",
    tidy,
  );
  const tel = sp.rows.filter((r) => r[2] === "tel").map(([k, v]) => [k, v]);
  expect(tel).toEqual([
    ["Phone", "(209) 555-0100"],
    ["Enrollment phone", "(800) 555-0101"],
    ["24-hour help line", ""], // consulates only; empty rows are dropped when drawn
  ]);
  expect(sp.rows.find(([k]) => k === "Address")?.[2]).toBeUndefined();
});
