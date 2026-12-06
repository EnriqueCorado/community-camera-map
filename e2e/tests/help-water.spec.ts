// End-to-end: "Is my water safe?" (Health care tab) and its public pages, in a
// real browser: the chip, the "where does your water come from" choice
// reordering the sections (and nothing sent or put in the URL), "see it on the
// map", the legal-help link, Spanish, accessibility (light and dark), a 320px
// phone, and the public pages.
import { test, expect, type Page, type Request } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { unexpected } from "./requests";

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function open(page: Page, lang: "en" | "es" = "en") {
  await page.goto("about:blank"); // a hash-only change wouldn't reload the app
  await page.goto(`./#${lang === "es" ? "lang=es&" : ""}help=medical&hv=water`);
  await expect(page.locator("canvas.maplibregl-canvas")).toBeVisible();
  const dialog = page.getByRole("dialog", { name: /Free help|Ayuda gratis/ });
  await expect(dialog.getByRole("heading", { level: 3, name: lang === "es" ? "¿Es segura mi agua?" : "Is my water safe?" })).toBeVisible();
  return dialog;
}

async function expectNoA11yViolations(page: Page, include: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).include(include).analyze();
  const summary = violations.map((v) => `${v.impact} ${v.id}: ${v.help} — ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`);
  expect(summary, summary.join("\n")).toEqual([]);
}

test("the chip opens the water tool", async ({ page }) => {
  await page.goto("about:blank");
  await page.goto("./#help=medical");
  const dialog = page.getByRole("dialog", { name: "Free help" });
  await dialog.getByRole("button", { name: "Is my water safe?" }).click();
  await expect(page).toHaveURL(/help=medical&hv=water/);
  await expect(dialog.getByRole("heading", { level: 3, name: "Is my water safe?" })).toBeVisible();
});

test("one correction link, named for the tool, in each language", async ({ page }) => {
  for (const [lang, subject] of [
    ["en", /^Correction: Is my water safe\? \(checked December 4, 2026\)$/],
    ["es", /^Corrección: ¿Es segura mi agua\? \(revisado el 4 de diciembre de 2026\)$/],
  ] as const) {
    const dialog = await open(page, lang);
    const link = dialog.locator("a[data-report]");
    await expect(link).toHaveCount(1);
    const href = new URL((await link.getAttribute("href"))!.replace(/^mailto:/, "mailto://x/"));
    expect(href.searchParams.get("subject"), lang).toMatch(subject);
  }
});

test("a private well puts wells first; nothing sent or put in the URL", async ({ page }) => {
  const dialog = await open(page);
  const sent: Request[] = [];
  page.on("request", (r) => sent.push(r));
  const hash = await page.evaluate(() => location.hash);
  const order = () => dialog.locator("h4").allTextContents();
  const before = await order();
  expect(before.indexOf("Find your water system and its test results")).toBeLessThan(before.indexOf("Private wells: testing and nitrate"));
  await dialog.getByRole("radio", { name: "A private well at my home" }).check();
  const after = await order();
  expect(after.indexOf("Private wells: testing and nitrate")).toBeLessThan(after.indexOf("Find your water system and its test results"));
  // Everything is still there, just in another order.
  expect([...after].sort()).toEqual([...before].sort());
  await expect(dialog.getByRole("link", { name: "(209) 750-3867" })).toHaveAttribute("href", "tel:2097503867");
  expect(await page.evaluate(() => location.hash)).toBe(hash);
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length, cookie: document.cookie }))).toEqual({ local: 0, session: 0, cookie: "" });
  expect(unexpected(sent)).toEqual([]);
});

test("see it on the map closes the panel; free legal help opens the legal tab", async ({ page }) => {
  let dialog = await open(page);
  await dialog.getByRole("button", { name: "Water systems failing or at risk (state)" }).click();
  await expect(dialog).toBeHidden();
  dialog = await open(page);
  await dialog.getByRole("button", { name: "Free legal help for renters" }).click();
  await expect(page).toHaveURL(/help=legal/);
});

test("in Spanish, with the notices and who to call", async ({ page }) => {
  const dialog = await open(page, "es");
  await expect(dialog.getByRole("heading", { level: 4, name: "A quién llamar" })).toBeVisible();
  await expect(dialog.getByText(/Aviso de hervir el agua/)).toBeVisible();
  await expect(dialog.getByRole("link", { name: "(209) 948-7696" })).toHaveAttribute("href", "tel:2099487696");
  await expect(dialog.getByRole("link", { name: "(209) 525-6700" })).toHaveAttribute("href", "tel:2095256700");
});

test("WCAG 2.2 AA (light and dark) and a 320px phone", async ({ page }) => {
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const dialog = await open(page);
    await dialog.locator(".hsources summary").click();
    await expectNoA11yViolations(page, ".help__card");
  }
  await page.setViewportSize({ width: 320, height: 800 });
  for (const lang of ["en", "es"] as const) {
    await open(page, lang);
    const overflow = await page.locator(".help__body").evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow, lang).toBeLessThanOrEqual(0);
  }
});

test("public pages in English and Spanish", async ({ page }) => {
  for (const [path, h1, phone] of [
    ["help/drinking-water/", "Is my water safe?", "(209) 750-3867"],
    ["ayuda/agua-potable/", "¿Es segura mi agua?", "559-802-1289"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: h1 })).toBeVisible();
    await expect(page.getByText(phone).first()).toBeAttached();
    await expectNoA11yViolations(page, "body");
  }
});
