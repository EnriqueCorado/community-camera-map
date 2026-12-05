// End-to-end: Work tab → "Hurt at work" in a real browser: the steps, the
// injury notice letter (English and Spanish), the DWC contacts, the legal help
// button, accessibility (light, dark, Spanish, 320px), and the privacy promise
// (nothing typed in the letter is sent or stored).
import { test, expect, type Page, type Request } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function openInjury(page: Page, lang: "en" | "es" = "en") {
  await page.goto("about:blank");
  await page.goto(`./#help=work&hv=injury${lang === "es" ? "&lang=es" : ""}`);
  const dialog = page.getByRole("dialog", { name: /Free help|Ayuda gratis/ });
  await expect(dialog.getByRole("heading", { name: lang === "es" ? "Qué hacer, paso a paso" : "What to do, step by step" })).toBeVisible();
  return dialog;
}

async function expectNoA11yViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).include(".help__card").analyze();
  const summary = violations.map((v) => `${v.impact} ${v.id}: ${v.help} — ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`);
  expect(summary, summary.join("\n")).toEqual([]);
}

test("the chip opens the tool: steps, claim form, rights and contacts", async ({ page }) => {
  await page.goto("./#help=work");
  const dialog = page.getByRole("dialog", { name: /Free help/ });
  await dialog.getByRole("button", { name: "Hurt at work" }).click();
  await expect(dialog.getByText(/30 days after the injury/)).toBeVisible();
  await expect(dialog.getByText(/Within one working day after learning of an injury/)).toBeVisible();
  await expect(dialog.getByRole("link", { name: /The claim form, DWC 1/ })).toHaveAttribute("href", "https://www.dir.ca.gov/dwc/DWCForm1.pdf");
  await expect(dialog.getByText(/\$10,000/).first()).toBeVisible();
  await expect(dialog.getByText(/whether lawfully or unlawfully employed/)).toBeVisible();
  await expect(dialog.getByRole("link", { name: "1-800-736-7401" })).toHaveAttribute("href", "tel:18007367401");
  const lodi = dialog.getByRole("region", { name: /Lodi office/ });
  await expect(lodi.getByRole("link", { name: "(209) 948-7759" })).toHaveAttribute("href", "tel:2099487759");
  await expect(lodi.getByText(/3021 Reynolds Ranch Pkwy, Suite 130, Lodi, CA 95240/)).toBeVisible();
  await expect(dialog.locator(".hf__hint").getByText(/not legal advice/)).toBeVisible();
  await dialog.getByText("Where this information comes from").click();
  await expect(dialog.locator("a[data-report]")).toHaveAttribute("href", /Hurt%20at%20work/);
});

test("the letter fills in as you type, in English or Spanish, and never mentions status", async ({ page }) => {
  const dialog = await openInjury(page);
  await dialog.getByLabel("Your full name").fill("Ana López");
  await dialog.getByLabel("Employer’s name").fill("Valley Packing LLC");
  await dialog.getByLabel("Date of the injury").fill("2026-12-01");
  await dialog.getByLabel("Where it happened").fill("in the packing shed");
  await dialog.getByLabel("What happened, and what part of your body was hurt").fill("I slipped and hurt my wrist.");
  await dialog.getByRole("checkbox", { name: "The claim form (DWC 1)" }).check();
  const preview = dialog.getByLabel("Your letter");
  await expect(preview).toHaveValue(/Dear Valley Packing LLC:/);
  await expect(preview).toHaveValue(/I was injured at work on December 1, 2026, in the packing shed\./);
  await expect(preview).toHaveValue(/Labor Code section 5400/);
  await expect(preview).toHaveValue(/claim form \(DWC 1\)/);
  await expect(preview).not.toHaveValue(/immigra|status/i);
  await dialog.getByRole("group", { name: "Letter language" }).getByRole("button", { name: "Español" }).click();
  await expect(preview).toHaveValue(/Código Laboral, sección 5400/);
  await expect(preview).not.toHaveValue(/migratori|estatus/i);
});

test("the legal help button opens the Legal tab", async ({ page }) => {
  const dialog = await openInjury(page);
  await dialog.getByRole("button", { name: "Find free legal help" }).click();
  await expect(dialog.getByRole("tab", { name: "Legal help" })).toHaveAttribute("aria-selected", "true");
});

test("Spanish: the tool reads in Spanish", async ({ page }) => {
  const dialog = await openInjury(page, "es");
  await expect(dialog.getByRole("button", { name: "Lesión en el trabajo" })).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByText(/no asesoría legal/)).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Carta para avisar de su lesión por escrito" })).toBeVisible();
});

test("privacy: what is typed in the letter is never sent or stored", async ({ page }) => {
  const seen: Request[] = [];
  page.on("request", (r) => seen.push(r));
  const dialog = await openInjury(page);
  const secrets = { name: "Zyxwv Qutsr", employer: "Qwopz Farms", what: "Blorfed my left elbow" };
  await dialog.getByLabel("Your full name").fill(secrets.name);
  await dialog.getByLabel("Employer’s name").fill(secrets.employer);
  await dialog.getByLabel("What happened, and what part of your body was hurt").fill(secrets.what);
  await expect(dialog.getByLabel("Your letter")).toHaveValue(new RegExp(secrets.what));
  await dialog.getByRole("button", { name: "Copy letter" }).click().catch(() => undefined);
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
      test(`injury tool (${lang}, ${scheme}) has no WCAG 2.2 AA violations`, async ({ page }) => {
        await openInjury(page, lang);
        await expectNoA11yViolations(page);
      });
    }
  });
}

test.describe("320 CSS px wide", () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test("the tool reflows without sideways scrolling", async ({ page }) => {
    await openInjury(page);
    const overflow = await page.evaluate(() => {
      const b = document.querySelector(".help__body") as HTMLElement;
      return b.scrollWidth - b.clientWidth;
    });
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
