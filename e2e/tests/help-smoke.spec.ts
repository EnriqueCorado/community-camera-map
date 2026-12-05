// End-to-end: Work tab → "Smoke at work" in a real browser, with the AirNow
// monitor list mocked so results are deterministic. Readings, tiers, retry,
// accessibility (light, dark, Spanish), a 320px layout, and the privacy
// promise (the typed AQI and the picked city never leave the page).
import { test, expect, type Page, type Request, type Route } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const AIRNOW = "https://services.arcgis.com/cJ9YHowT8TU7DUyn/arcgis/rest/services/Air_Now_Current_Monitors_Ozone_and_PM/FeatureServer/0/query**";

const monitor = (SiteName: string, PM25_AQI: number, Latitude: number, Longitude: number) => ({
  attributes: { SiteName, PM25_AQI, Latitude, Longitude, Status: "Active", LocalTimeString: "2026-12-04 15:00:00 GMT-8" },
});

function body(modestoAqi = 172) {
  return JSON.stringify({
    features: [monitor("Modesto - 14th Street", modestoAqi, 37.642, -120.994), monitor("Turlock - S. Minaret Street", 98, 37.4883, -120.8358)],
  });
}

async function mockAirNow(page: Page, modestoAqi?: number) {
  const calls: string[] = [];
  await page.route(AIRNOW, (route: Route) => {
    calls.push(route.request().url());
    return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: body(modestoAqi) });
  });
  return calls;
}

async function openSmoke(page: Page, lang: "en" | "es" = "en") {
  await page.goto(`./#help=work&hv=smoke${lang === "es" ? "&lang=es" : ""}`);
  const dialog = page.getByRole("dialog", { name: /Free help|Ayuda gratis/ });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { name: lang === "es" ? "1. El aire de hoy cerca de usted" : "1. Today’s air near you" })).toBeVisible();
  return dialog;
}

async function expectNoA11yViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).include(".help__card").analyze();
  const summary = violations.map((v) => `${v.impact} ${v.id}: ${v.help} — ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`);
  expect(summary, summary.join("\n")).toEqual([]);
}

test("the chip opens the tool, and a city shows the nearest monitor's PM2.5 AQI and the rules", async ({ page }) => {
  const calls = await mockAirNow(page);
  await page.goto("./#help=work");
  const dialog = page.getByRole("dialog", { name: /Free help/ });
  await dialog.getByRole("button", { name: "Smoke at work" }).click();
  await dialog.getByLabel("Your city").selectOption({ label: "Modesto" });
  await expect(dialog.getByText("PM2.5 air quality: 172 (Unhealthy)")).toBeVisible();
  await expect(dialog.getByText(/At the Modesto - 14th Street monitor, about 1 mile/)).toBeVisible();
  await expect(dialog.getByText("At an AQI of 172, your employer must:")).toBeVisible();
  await expect(dialog.getByText("Based on the nearest monitor. Check the AQI where you work.")).toBeVisible();
  await expect(dialog.getByText(/such as N95 masks/)).toBeVisible();
  await expect(dialog.getByText("(8 CCR §5141.1(f)(3)(A))")).toBeVisible();
  await expect(dialog.getByText(/Above 500, wearing a respirator becomes required/)).toBeVisible();
  // Another city reuses the same county-wide answer.
  await dialog.getByLabel("Your city").selectOption({ label: "Turlock" });
  await expect(dialog.getByText("PM2.5 air quality: 98 (Moderate)")).toBeVisible();
  await expect(dialog.getByText("At an AQI of 98, the wildfire smoke rule doesn’t apply yet")).toBeVisible();
  expect(calls).toHaveLength(1);
});

test("a typed AQI wins over the monitor; tiers change at 151 and above 500", async ({ page }) => {
  await mockAirNow(page);
  const dialog = await openSmoke(page);
  const aqi = dialog.getByLabel("AQI for PM2.5 at your worksite");
  await aqi.fill("150");
  await expect(dialog.getByText("At an AQI of 150, the wildfire smoke rule doesn’t apply yet")).toBeVisible();
  await expect(dialog.getByText("Based on the AQI you typed.")).toBeVisible();
  await aqi.fill("151");
  await expect(dialog.getByText("At an AQI of 151, your employer must:")).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "At an AQI of 151 or more" })).toBeVisible();
  await aqi.fill("500");
  await expect(dialog.getByRole("heading", { name: "Above an AQI of 500" })).toBeHidden();
  await aqi.fill("501");
  await expect(dialog.getByText("At an AQI of 501, respirators are required. Your employer must:")).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Above an AQI of 500" })).toBeVisible();
  await expect(dialog.getByText(/fit test with the same make, model and size/)).toBeVisible();
  await aqi.fill("lots");
  await expect(dialog.getByRole("alert")).toHaveText("Type the AQI as a whole number, like 172.");
});

test("errors are explained and Try again refetches", async ({ page }) => {
  let fail = true;
  await page.route(AIRNOW, (route) =>
    fail ? route.fulfill({ status: 503, body: "busy" }) : route.fulfill({ status: 200, contentType: "application/json", body: body() }),
  );
  const dialog = await openSmoke(page);
  await dialog.getByLabel("Your city").selectOption({ label: "Ceres" });
  await expect(dialog.getByText(/couldn’t get the air quality right now/)).toBeVisible();
  fail = false;
  await dialog.getByRole("button", { name: "Try again" }).click();
  await expect(dialog.getByText("PM2.5 air quality: 172 (Unhealthy)")).toBeVisible();
});

test("exemptions, how to find the AQI, reporting to Cal/OSHA, rights and sources", async ({ page }) => {
  await mockAirNow(page);
  const dialog = await openSmoke(page);
  await expect(dialog.getByText(/for a total of one hour or less during a shift/)).toBeVisible();
  await expect(dialog.getByRole("link", { name: /AirNow\.gov: air quality by ZIP code/ })).toHaveAttribute("href", "https://www.airnow.gov/");
  await expect(dialog.getByRole("link", { name: "833-579-0927" })).toHaveAttribute("href", "tel:8335790927");
  const office = dialog.getByRole("region", { name: /Modesto District Office/ });
  await expect(office.getByRole("link", { name: "(209) 545-7310" })).toHaveAttribute("href", "tel:2095457310");
  await expect(dialog.getByText(/protected regardless of immigration status/)).toBeVisible();
  await expect(dialog.getByText(/must let you get medical treatment and can’t punish you/)).toBeVisible();
  await expect(dialog.locator(".hf__hint").getByText(/not legal advice/)).toBeVisible();
  await dialog.getByText("Where this information comes from").click();
  await expect(dialog.getByRole("link", { name: /8 CCR §5141\.1: Protection from wildfire smoke/ })).toHaveAttribute("href", "https://www.dir.ca.gov/title8/5141_1.html");
  await expect(dialog.locator("a[data-report]")).toHaveAttribute("href", /Smoke%20at%20work/);
});

test("Spanish: the tool reads in Spanish", async ({ page }) => {
  await mockAirNow(page);
  const dialog = await openSmoke(page, "es");
  await dialog.getByLabel("Su ciudad").selectOption({ label: "Modesto" });
  await expect(dialog.getByText("Calidad del aire por PM2.5: 172 (Dañina)")).toBeVisible();
  await expect(dialog.getByText("Con un AQI de 172, su empleador debe:")).toBeVisible();
  await expect(dialog.getByText(/independientemente de su estatus migratorio/)).toBeVisible();
});

test("privacy: the typed AQI and the city are never sent or stored", async ({ page }) => {
  const seen: Request[] = [];
  page.on("request", (r) => seen.push(r));
  const calls = await mockAirNow(page);
  const dialog = await openSmoke(page);
  const secret = "487";
  await dialog.getByLabel("Your city").selectOption({ label: "Patterson" });
  await expect(dialog.getByText(/PM2\.5 air quality/)).toBeVisible();
  await dialog.getByLabel("AQI for PM2.5 at your worksite").fill(secret);
  await expect(dialog.getByText(`At an AQI of ${secret}, your employer must:`)).toBeVisible();
  await dialog.getByLabel("Your city").selectOption({ label: "Newman" });
  for (const r of seen) {
    expect(r.url(), `leaked in a URL: ${r.url()}`).not.toContain(secret);
    expect(r.url().toLowerCase(), `city in a URL: ${r.url()}`).not.toMatch(/patterson|newman/);
    expect(r.postData() ?? "", `leaked in a request body to ${r.url()}`).not.toContain(secret);
  }
  expect(calls).toHaveLength(1);
  expect(page.url()).not.toContain(secret);
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
  expect(stored).not.toContain(secret);
});

for (const scheme of ["light", "dark"] as const) {
  test.describe(`a11y (${scheme})`, () => {
    test.use({ colorScheme: scheme });
    for (const lang of ["en", "es"] as const) {
      test(`filled-in smoke tool (${lang}, ${scheme}) has no WCAG 2.2 AA violations`, async ({ page }) => {
        await mockAirNow(page, 520);
        const dialog = await openSmoke(page, lang);
        await dialog.getByLabel(lang === "es" ? "Su ciudad" : "Your city").selectOption({ label: "Modesto" });
        await expect(dialog.getByText(lang === "es" ? /Con un AQI de 520/ : /At an AQI of 520/)).toBeVisible();
        await expectNoA11yViolations(page);
      });
    }
  });
}

test.describe("320 CSS px wide", () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test("the filled-in tool reflows without sideways scrolling", async ({ page }) => {
    await mockAirNow(page);
    const dialog = await openSmoke(page);
    await dialog.getByLabel("Your city").selectOption({ label: "Modesto" });
    await expect(dialog.getByText("At an AQI of 172, your employer must:")).toBeVisible();
    const overflow = await page.evaluate(() => {
      const b = document.querySelector(".help__body") as HTMLElement;
      return b.scrollWidth - b.clientWidth;
    });
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
