// Map popups for help places: organization phones are tap-to-call links and a
// "Directions" link goes to the dot. Needs the dev server (window.__map exists
// only in dev builds), e.g. VITE_STATIC=1 npx vite --port 5611 from frontend/:
//   BASE_URL=http://localhost:5611 npx playwright test popup-links
import { test, expect, type Page } from "@playwright/test";

/** Click the first rendered feature of `layer` that no camera dot covers. */
async function clickFirst(page: Page, layer: string) {
  await expect
    .poll(
      () =>
        page.evaluate((l) => {
          const m = (window as unknown as { __map?: any }).__map;
          return m && m.getLayer(l) ? m.queryRenderedFeatures({ layers: [l] }).length : 0;
        }, layer),
      { timeout: 20000 },
    )
    .toBeGreaterThan(0);
  const pt = await page.evaluate((l) => {
    const m = (window as unknown as { __map?: any }).__map;
    for (const f of m.queryRenderedFeatures({ layers: [l] })) {
      const p = m.project(f.geometry.coordinates);
      if (!m.queryRenderedFeatures([p.x, p.y], { layers: ["cam-points", "cam-clusters"] }).length) return { x: p.x, y: p.y };
    }
    return null;
  }, layer);
  expect(pt, `a clickable ${layer} dot`).not.toBeNull();
  await page.locator("canvas.maplibregl-canvas").click({ position: pt! });
}

/** Open the map with a shared-view hash (read once at startup, so a fresh load). */
async function open(page: Page, hash: string) {
  await page.goto(`/${hash}`);
  await expect(page.locator("canvas.maplibregl-canvas")).toBeVisible();
  test.skip(!(await page.evaluate(() => "__map" in window)), "window.__map exists only on the dev server");
}

for (const [layer, lang] of [
  ["cooling-centers", "en"],
  ["health-centers", "es"],
  ["legal-help", "en"],
] as const) {
  test(`${layer} popup (${lang}): phone is a tel: link and Directions goes to the dot`, async ({ page }) => {
    await open(page, `#v=-120.99,37.64,10.50&ov=${layer}${lang === "es" ? "&lang=es" : ""}`);
    await clickFirst(page, `ov-${layer}-circle`);
    const popup = page.locator(".maplibregl-popup .popup");
    await expect(popup).toBeVisible();
    const tel = popup.locator("a.popup__tel");
    await expect(tel).toHaveCount(1);
    expect(await tel.getAttribute("href")).toMatch(/^tel:\+1[2-9]\d{9}$/);
    // The link text is the number as shown; its digits match the href.
    const shown = (await tel.textContent())!.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
    expect(await tel.getAttribute("href")).toBe(`tel:+1${shown}`);
    const dir = popup.locator("a.popup__directions");
    await expect(dir).toContainText(lang === "es" ? "Cómo llegar" : "Directions");
    const href = new URL((await dir.getAttribute("href"))!);
    expect(href.origin + href.pathname).toBe("https://www.google.com/maps/dir/");
    const [lat, lon] = href.searchParams.get("destination")!.split(",").map(Number);
    expect(lat).toBeGreaterThan(36.5);
    expect(lat).toBeLessThan(38.5);
    expect(lon).toBeGreaterThan(-122);
    expect(lon).toBeLessThan(-120);
    await expect(dir).toHaveAttribute("rel", "noopener noreferrer");
    await expect(dir).toHaveAttribute("target", "_blank");
  });
}

test("layers that aren't help places get no Directions link", async ({ page }) => {
  await open(page, "#v=-120.99,37.64,10.50&ov=law-enforcement");
  await clickFirst(page, "ov-law-enforcement-circle");
  await expect(page.locator(".maplibregl-popup .popup")).toBeVisible();
  await expect(page.locator(".maplibregl-popup a.popup__directions")).toHaveCount(0);
});
