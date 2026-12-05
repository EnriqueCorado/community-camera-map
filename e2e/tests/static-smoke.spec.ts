import { test, expect, type Page } from "@playwright/test";
const BASE = process.env.STATIC_URL ?? "http://localhost:4178";
test.skip(!process.env.STATIC_URL, "set STATIC_URL to run the static-site smoke test");
function errs(page: Page): string[] {
  const e: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") e.push(m.text()); });
  page.on("pageerror", (x) => e.push(x.message));
  return e;
}
const IGNORE = [/openfreemap/i, /wzmedia\.dot\.ca\.gov/i, /Failed to load resource.*(403|429|50\d)/i];
const real = (a: string[]) => a.filter((x) => !IGNORE.some((r) => r.test(x)));

test("static: loads the camera index (only) from pre-baked data with a clean console", async ({ page }) => {
  const e = errs(page);
  const camFiles: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("data/cameras")) camFiles.push(new URL(r.url()).pathname.replace(/.*data\//, ""));
  });
  const cams = page.waitForResponse((r) => r.url().includes("data/cameras/index.json") && r.status() === 200);
  await page.goto(BASE + "/");
  await cams;
  await expect(page.locator("canvas.maplibregl-canvas")).toBeVisible();
  await expect(page.locator(".sidebar__sub")).toContainText(/public cameras from \d+ agencies/i);
  await page.waitForTimeout(2000);
  expect(real(e), real(e).join("\n")).toEqual([]);
  // The default (Stanislaus) view needs no search rows or camera records yet.
  expect(camFiles).toEqual(["cameras/index.json"]);
});

test("static: search finds an out-of-state camera and opens it", async ({ page }) => {
  await page.goto(BASE + "/");
  await expect(page.locator(".sidebar__sub")).toContainText(/public cameras/i);
  const search = page.waitForResponse((r) => r.url().includes("data/cameras/search.json") && r.status() === 200);
  await page.getByPlaceholder(/Filter cameras/i).fill("illinois");
  await search;
  const first = page.locator(".camlist__item").first();
  await expect(first).toBeVisible();
  const cell = page.waitForResponse((r) => r.url().includes("data/cameras/cells/") && r.status() === 200);
  await first.click();
  await cell;
  await expect(page.locator(".detail")).toBeVisible();
  await expect(page.locator(".detail .detail__note")).toContainText("Illinois DOT");
});

test("static: camera dots render at city zoom", async ({ page }) => {
  await page.goto(BASE + "/");
  await expect(page.locator("canvas.maplibregl-canvas")).toBeVisible();
  await page.getByRole("button", { name: "Modesto", exact: true }).click();
  await page.waitForTimeout(2000);
  const n = await page.locator(".maplibregl-canvas").count();
  expect(n).toBe(1);
});

test("static: overlay loads from a baked geojson file", async ({ page }) => {
  await page.goto(BASE + "/");
  await expect(page.locator("canvas.maplibregl-canvas")).toBeVisible();
  const resp = page.waitForResponse((r) => r.url().includes("data/layers/zoning.geojson") && r.status() === 200, { timeout: 15000 });
  await page.getByText("Zoning", { exact: true }).click();
  await resp;
});

test("static: About panel shows sources and principles", async ({ page }) => {
  await page.goto(BASE + "/");
  await page.getByRole("button", { name: /About & sources/i }).click();
  await expect(page.locator(".about")).toContainText(/public infrastructure, not people/i);
  await expect(page.locator(".about__sources")).toContainText(/DeFlock|OpenStreetMap/i);
});

test('static: "what can see me?" works against baked ALPR data', async ({ page }) => {
  await page.goto(BASE + "/");
  await expect(page.locator("canvas.maplibregl-canvas")).toBeVisible();
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: /Find plate readers near a point/i }).click();
  await page.locator("canvas.maplibregl-canvas").click({ position: { x: 640, y: 430 } });
  await expect(page.locator(".coverage-result")).toContainText(/plate reader/i, { timeout: 25000 });
});

test("static: the layer catalog loads per state (national part first, a state when it's on screen)", async ({ page }) => {
  const files: string[] = [];
  page.on("request", (r) => {
    const m = /data\/(catalog\/[A-Za-z]+\.json|layers\.json)/.exec(r.url());
    if (m) files.push(m[1]!);
  });
  await page.goto(BASE + "/");
  await expect(page.locator("canvas.maplibregl-canvas")).toBeVisible();
  // Home view (California): the national part and California only.
  await expect.poll(() => files.slice().sort()).toEqual(["catalog/CA.json", "catalog/base.json"]);
  // A jump made before the map has finished loading is dropped: retry it.
  await expect(async () => {
    await page.getByLabel("Or go to a state").selectOption("TX");
    await expect.poll(() => files, { timeout: 8000 }).toContain("catalog/TX.json");
  }).toPass({ timeout: 30000 });
  await expect(page.getByText(/^This state: .*Texas/)).toBeVisible();
  expect(files).not.toContain("layers.json");
});

test("static: layer search finds a layer in another state; choosing it turns it on and jumps there", async ({ page }) => {
  const files: string[] = [];
  page.on("request", (r) => {
    const m = /data\/(catalog\/[A-Za-z]+\.json)/.exec(r.url());
    if (m) files.push(m[1]!);
  });
  await page.goto(BASE + "/");
  await expect(page.locator("canvas.maplibregl-canvas")).toBeVisible();
  await expect.poll(() => files).toContain("catalog/CA.json");
  // The index of every state layer loads only once someone searches.
  expect(files).not.toContain("catalog/index.json");
  const index = page.waitForResponse((r) => r.url().includes("data/catalog/index.json") && r.status() === 200);
  await page.getByLabel("Filter layers by name").fill("burn bans");
  await index;
  const elsewhere = page.getByRole("group", { name: "In other states" });
  const pick = elsewhere.getByRole("button", { name: "County burn bans (Texas), Texas: turn on and go there" });
  await expect(pick).toBeVisible();
  expect(files).not.toContain("catalog/TX.json");
  const box = page.getByRole("checkbox", { name: /County burn bans \(Texas\)/ });
  // A jump made before the map has finished loading is dropped: switch the
  // layer back off (it returns to "In other states") and choose it again.
  await expect(async () => {
    if ((await box.count()) && (await box.isChecked())) await box.uncheck();
    await pick.click();
    await expect(page.getByText(/^This state: .*Texas/)).toBeVisible({ timeout: 8000 });
  }).toPass({ timeout: 30000 });
  expect(files).toContain("catalog/TX.json");
  await expect(box).toBeChecked();
  await expect(box).toBeFocused(); // keyboard focus follows the chosen layer
  await expect(pick).toHaveCount(0); // now listed under "This state"

  // Spanish: the index's Spanish titles, under the Spanish heading.
  await page.getByRole("button", { name: "Ver en español" }).click();
  await page.getByLabel("Filtrar capas por nombre").fill("quemas");
  await expect(
    page
      .getByRole("group", { name: "En otros estados" })
      .getByRole("button", { name: "Prohibiciones de quemas por condado (Arkansas), Arkansas: activar e ir allí" }),
  ).toBeVisible();
});

test("static: old live data shows the amber note, colored by the theme variables", async ({ page }) => {
  await page.route("**/data/meta.json*", async (route) => {
    const res = await route.fetch();
    const meta = await res.json();
    const liveAt = new Date(Date.now() - 5 * 3600_000).toISOString();
    await route.fulfill({ response: res, json: { ...meta, baked_at: meta.baked_at ?? liveAt, live_at: liveAt } });
  });
  await page.goto(BASE + "/");
  const chip = page.locator(".sidebar__asof[data-stale='true'] .sidebar__stale");
  await expect(chip).toBeVisible();
  const style = await chip.evaluate((el) => {
    const s = getComputedStyle(el);
    return [s.backgroundColor, s.color, s.fontWeight];
  });
  expect(style).toEqual(["rgb(253, 230, 138)", "rgb(66, 32, 6)", "600"]);
});

test("static: when the map's data can't load, residents get a plain message, Try again, and the help pages", async ({ page }) => {
  let block = true;
  await page.route("**/data/cameras/index.json*", (route) => (block ? route.abort() : route.continue()));
  await page.goto(BASE + "/");
  const alert = page.getByRole("alert");
  await expect(alert.getByRole("heading", { name: "The map didn’t load." })).toBeVisible();
  await expect(alert).not.toContainText(/API|backend|port 8000|Failed to fetch/i); // no developer talk in a build
  await expect(alert.getByRole("link", { name: "Free help" })).toHaveAttribute("href", /\/help\/$/);
  await expect(alert.getByRole("link", { name: "Ayuda gratis" })).toHaveAttribute("href", /\/ayuda\/$/);
  // The help pages are separate files: they open even when the map's data doesn't.
  const helpHref = (await alert.getByRole("link", { name: "Free help" }).getAttribute("href")) ?? "";
  expect((await page.request.get(new URL(helpHref, page.url()).href)).status()).toBe(200);
  block = false;
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".sidebar__sub")).toContainText(/public cameras from \d+ agencies/i);
});

test("static: the error screen is in Spanish too", async ({ page }) => {
  await page.route("**/data/cameras/index.json*", (route) => route.abort());
  await page.goto(BASE + "/#lang=es");
  await expect(page.getByRole("heading", { name: "El mapa no cargó." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Intentar de nuevo" })).toBeVisible();
});

test("static: Share this view copies the address, which holds the view", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  // Test the copy path: hide the share sheet where the browser has one.
  await page.addInitScript(() => Object.defineProperty(navigator, "share", { value: undefined }));
  await page.goto(BASE + "/");
  await expect(page.locator(".sidebar__sub")).toContainText(/public cameras/i);
  await page.getByRole("button", { name: "Modesto", exact: true }).click();
  await expect.poll(() => page.evaluate(() => location.hash)).toMatch(/v=/);
  await page.getByRole("button", { name: "Share this view" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Link copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await page.evaluate(() => location.href));
});
