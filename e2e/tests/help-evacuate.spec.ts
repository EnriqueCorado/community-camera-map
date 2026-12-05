// End-to-end: Health care tab → "Ready to evacuate" in a real browser: county
// alerts and terms, map layer buttons, the household plan (typing, adding and
// removing entries, the go-bag checklist), printing only the plan (filled,
// blank, Spanish), erasing, accessibility (light, dark, Spanish, 320px) and the
// privacy promise (nothing typed is sent or stored).
import { test, expect, type Page, type Request } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function openEvac(page: Page, lang: "en" | "es" = "en") {
  await page.goto("about:blank");
  await page.goto(`./#help=medical&hv=evacuate${lang === "es" ? "&lang=es" : ""}`);
  const dialog = page.getByRole("dialog", { name: /Free help|Ayuda gratis/ });
  await expect(dialog.getByRole("heading", { name: lang === "es" ? "Haga un plan de evacuación para su hogar" : "Make a household evacuation plan" })).toBeVisible();
  return dialog;
}

async function expectNoA11yViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).include(".help__card").analyze();
  const summary = violations.map((v) => `${v.impact} ${v.id}: ${v.help} — ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`);
  expect(summary, summary.join("\n")).toEqual([]);
}

async function stubPrint(page: Page) {
  await page.evaluate(() => {
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => {
      (window as unknown as { printed: number }).printed++;
    };
  });
}

const section = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

test("the chip opens the tool: StanAware, the county map, Cal OES terms and the county office", async ({ page }) => {
  await page.goto("./#help=medical");
  const dialog = page.getByRole("dialog", { name: /Free help/ });
  await dialog.getByRole("button", { name: "Ready to evacuate" }).click();
  await expect(dialog.getByRole("link", { name: /Sign up for StanAware/ })).toHaveAttribute("href", "https://oes.stancounty.gov/stanemergency/register-for-alerts");
  await expect(dialog.getByRole("link", { name: /County map: evacuation areas/ })).toHaveAttribute("href", /experience\.arcgis\.com/);
  await expect(dialog.getByText(/lawful order to leave now/)).toBeVisible();
  await expect(dialog.getByRole("link", { name: "Call 911" })).toHaveAttribute("href", "tel:911");
  const county = section(page, "Stanislaus County Emergency Services");
  await expect(county.getByRole("link", { name: "(209) 552-3600" })).toHaveAttribute("href", "tel:2095523600");
  await expect(county.getByText(/3705 Oakdale Rd\., Modesto, CA 95357/)).toBeVisible();
  await dialog.getByText("Where this information comes from").click();
  await expect(dialog.locator("a[data-report]")).toHaveAttribute("href", /Ready%20to%20evacuate/);
});

test("a map layer button closes the panel", async ({ page }) => {
  const dialog = await openEvac(page);
  await dialog.getByRole("button", { name: "Open emergency shelters" }).click();
  await expect(dialog).toBeHidden();
});

test("fill in a plan, print only the plan, then the page goes back to normal", async ({ page }) => {
  const dialog = await openEvac(page);
  const people = section(page, "Who lives here");
  await people.getByRole("group", { name: "Person 1" }).getByLabel("Name", { exact: true }).fill("Rosa");
  await people.getByRole("group", { name: "Person 1" }).getByLabel("Phone").fill("(209) 555-0100");
  await section(page, "Where we meet").getByLabel("Near home").fill("The corner store");
  await section(page, "Medicines").getByLabel("Medicine and dose").fill("Insulin, 10 units");
  await section(page, "Go-bag").getByRole("checkbox", { name: /^Water:/ }).check();

  await stubPrint(page);
  await dialog.getByRole("button", { name: "Print or save as PDF" }).click();
  const paper = page.locator(".plan-print");
  await expect(paper).toHaveAttribute("lang", "en");
  await expect(paper.locator("h1")).toHaveText("Our household evacuation plan");
  await expect(paper).toContainText("Rosa");
  await expect(paper).toContainText("(209) 555-0100");
  await expect(paper).toContainText("The corner store");
  await expect(paper).toContainText("Insulin, 10 units");
  await expect(paper).toContainText("☑ Water: one gallon per person per day");
  await expect(paper).toContainText("☐ First aid kit");
  await expect(paper).toContainText("Evacuation Order: leave now.");
  await expect(paper.getByRole("heading", { name: "How we leave, and where we go" })).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);

  await page.emulateMedia({ media: "print" });
  await expect(paper).toBeVisible();
  await expect(dialog).toBeHidden();
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  await page.emulateMedia({ media: "screen" });
  await expect(paper).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await expect(page.locator("html")).not.toHaveClass(/printing-plan/);
});

test("print in Spanish, and print a blank plan to fill by hand", async ({ page }) => {
  const dialog = await openEvac(page);
  await section(page, "How we leave, and where we go").getByLabel("Main way out").fill("Carretera 99 al norte");
  await stubPrint(page);
  await dialog.getByRole("group", { name: "Language of the printed plan" }).getByRole("button", { name: "Español" }).click();
  await dialog.getByRole("button", { name: "Print or save as PDF" }).click();
  const paper = page.locator(".plan-print");
  await expect(paper).toHaveAttribute("lang", "es");
  await expect(paper.locator("h1")).toHaveText("Nuestro plan de evacuación del hogar");
  await expect(paper).toContainText("Salida principal");
  await expect(paper).toContainText("Carretera 99 al norte");
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));

  await dialog.getByRole("group", { name: "Language of the printed plan" }).getByRole("button", { name: "English" }).click();
  await dialog.getByRole("button", { name: "Print a blank plan to fill by hand" }).click();
  await expect(paper.locator("h2")).toHaveCount(7);
  await expect(paper).toContainText("Fill this in by hand");
  await expect(paper).not.toContainText("Carretera 99");
  await expect(paper.locator(".plan-print__todo li").first()).toContainText("☐");
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
});

test("add and remove people: focus follows and it's announced; erase asks first", async ({ page }) => {
  const dialog = await openEvac(page);
  const people = section(page, "Who lives here");
  await people.getByRole("button", { name: "Add another (person)" }).click();
  await expect(people.getByRole("group", { name: "Person 2" }).getByLabel("Name", { exact: true })).toBeFocused();
  await expect(dialog.getByRole("status").filter({ hasText: "Person 2 added." })).toHaveCount(1);
  await people.getByRole("group", { name: "Person 2" }).getByLabel("Name", { exact: true }).fill("Second");
  await people.getByRole("button", { name: "Remove person 1" }).click();
  await expect(people.getByRole("group", { name: /^Person \d$/ })).toHaveCount(1);
  await expect(people.getByRole("group", { name: "Person 1" }).getByLabel("Name", { exact: true })).toHaveValue("Second");
  await expect(people.getByRole("button", { name: "Add another (person)" })).toBeFocused();

  await dialog.getByRole("button", { name: "Erase everything" }).click();
  await expect(dialog.getByRole("button", { name: "No, keep it" })).toBeFocused();
  await dialog.getByRole("button", { name: "No, keep it" }).click();
  await expect(people.getByRole("group", { name: "Person 1" }).getByLabel("Name", { exact: true })).toHaveValue("Second");
  await dialog.getByRole("button", { name: "Erase everything" }).click();
  await dialog.getByRole("button", { name: "Yes, erase" }).click();
  await expect(people.getByRole("group", { name: "Person 1" }).getByLabel("Name", { exact: true })).toHaveValue("");
  await expect(dialog.getByRole("heading", { name: "Make a household evacuation plan" })).toBeFocused();
});

test("privacy: what is typed is never sent or stored, and fields don't autofill", async ({ page }) => {
  const seen: Request[] = [];
  page.on("request", (r) => seen.push(r));
  const dialog = await openEvac(page);
  const secrets = { name: "Zyxwv Qutsr", meet: "Blorf Park", med: "Qwopzamine 5 mg" };
  const people = section(page, "Who lives here");
  const name = people.getByRole("group", { name: "Person 1" }).getByLabel("Name", { exact: true });
  await expect(name).toHaveAttribute("autocomplete", "off");
  await name.fill(secrets.name);
  await section(page, "Where we meet").getByLabel("Near home").fill(secrets.meet);
  await section(page, "Medicines").getByLabel("Medicine and dose").fill(secrets.med);
  await stubPrint(page);
  await dialog.getByRole("button", { name: "Print or save as PDF" }).click();
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  for (const r of seen) {
    for (const s of Object.values(secrets)) {
      expect(decodeURIComponent(r.url()), `leaked in a URL: ${r.url()}`).not.toContain(s);
      expect(r.postData() ?? "", `leaked in a body to ${r.url()}`).not.toContain(s);
    }
  }
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie);
  for (const s of Object.values(secrets)) expect(stored).not.toContain(s);
});

for (const scheme of ["light", "dark"] as const) {
  test.describe(`a11y (${scheme})`, () => {
    test.use({ colorScheme: scheme });
    for (const lang of ["en", "es"] as const) {
      test(`evacuation tool (${lang}, ${scheme}) has no WCAG 2.2 AA violations`, async ({ page }) => {
        await openEvac(page, lang);
        await expectNoA11yViolations(page);
      });
    }
  });
}

test.describe("320 CSS px wide", () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test("the tool reflows without sideways scrolling", async ({ page }) => {
    await openEvac(page);
    const overflow = await page.evaluate(() => {
      const b = document.querySelector(".help__body") as HTMLElement;
      return b.scrollWidth - b.clientWidth;
    });
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
