// Unit tests for "Hurt at work" (no browser): the injury notice letter (filled,
// blank, Spanish, only what was asked for, never immigration status) and data
// integrity of the workers' comp facts and contacts.
import { test, expect } from "@playwright/test";
import { injuryLetter, INJURY_LETTER_FIELDS } from "../../frontend/src/help/injury-letter";
import { DWC1_URL, INJURY_CHECKED, INJURY_FACTS } from "../../frontend/src/help/injury-facts";
import { INJURY_COPY } from "../../frontend/src/help/injury-copy";
import { daysBetween, todayIso } from "../../frontend/src/help/dates";

const TODAY = "2026-12-04";
const filled = {
  you: "Ana Pérez",
  contact: "209-555-0100",
  employer: "Valley Packing LLC",
  to: "Supervisor Lee",
  job: "a line worker",
  when: "2026-12-01",
  where: "in the packing shed",
  what: "I slipped on a wet floor and hurt my right wrist and lower back.",
  told: "Supervisor Lee, on December 1",
  ask: ["form", "doctor"],
};

test.describe("notice letter", () => {
  test("filled in English: dated, cites §5400 and §5401, no placeholders", () => {
    const t = injuryLetter.render(filled, "en", TODAY);
    expect(t.startsWith("December 4, 2026")).toBe(true);
    expect(t).toContain("I was injured at work on December 1, 2026, in the packing shed.");
    expect(t).toContain("I slipped on a wet floor and hurt my right wrist and lower back.");
    expect(t).toContain("written notice of the injury under Labor Code section 5400");
    expect(t).toContain("claim form (DWC 1)");
    expect(t).toContain("section 5401 requires the employer to provide within one working day");
    expect(t).toContain("which doctor or clinic");
    expect(t).not.toContain("insurance company");
    expect(t).toContain("Dear Supervisor Lee:");
    expect(t).toContain("I already told: Supervisor Lee, on December 1.");
    expect(t).not.toMatch(/\[/);
    expect(t).toMatch(/Sincerely,\n\n\nAna Pérez$/);
  });

  test("Spanish letter uses the Spanish date and code sections", () => {
    const t = injuryLetter.render(filled, "es", TODAY);
    expect(t.startsWith("4 de diciembre de 2026")).toBe(true);
    expect(t).toContain("me lesioné en el trabajo el 1 de diciembre de 2026");
    expect(t).toContain("Código Laboral, sección 5400");
    expect(t).toContain("sección 5401");
    expect(t).not.toMatch(/\[/);
  });

  test("blank fields become [label] placeholders; nothing asked, no request paragraph", () => {
    const t = injuryLetter.render({}, "en", TODAY);
    expect(t).toContain("[Your full name]");
    expect(t).toContain("[Date of the injury]");
    expect(t).toContain("[What happened, and what part of your body was hurt]");
    expect(t).toContain("Dear [Employer’s name]:");
    expect(t).not.toContain("DWC 1");
    expect(t).not.toContain("I already told");
    const es = injuryLetter.render({}, "es", TODAY);
    expect(es).toContain("[Su nombre completo]");
  });

  test("never mentions immigration status, and never threatens", () => {
    for (const lang of ["en", "es"] as const) {
      const t = injuryLetter.render({ ...filled, ask: ["form", "doctor", "insurer"] }, lang, TODAY).toLowerCase();
      for (const word of ["immigra", "migratori", "status", "estatus", "lawyer", "abogado", "sue ", "demand"]) expect(t, word).not.toContain(word);
    }
  });

  test("every field is labeled in both languages; the only autofill is the name", () => {
    for (const f of INJURY_LETTER_FIELDS) {
      expect(f.label.en.length).toBeGreaterThan(3);
      expect(f.label.es.length).toBeGreaterThan(3);
    }
    expect(INJURY_LETTER_FIELDS.filter((f) => f.autoComplete).map((f) => f.id)).toEqual(["you"]);
    expect(injuryLetter.filename).toMatch(/^[a-z-]+$/);
  });
});

test.describe("facts", () => {
  const all = [...INJURY_FACTS.steps, ...INJURY_FACTS.medical, ...INJURY_FACTS.rights];

  test("every fact has a unique id, a citation, and both languages", () => {
    expect(new Set(all.map((f) => f.id)).size).toBe(all.length);
    for (const f of all) {
      expect(f.cite.length, f.id).toBeGreaterThan(3);
      expect(f.en.length, f.id).toBeGreaterThan(20);
      expect(f.es.length, f.id).toBeGreaterThan(20);
    }
  });

  test("the key deadlines and protections are cited to their sections", () => {
    const by = (id: string) => all.find((f) => f.id === id)!;
    expect(by("tell").cite).toBe("Lab. Code §5400");
    expect(by("tell").en).toContain("30 days");
    expect(by("form").cite).toBe("Lab. Code §5401(a)");
    expect(by("form").en).toContain("one working day");
    expect(by("treatment").en).toContain("$10,000");
    expect(by("status").en).toContain("whether lawfully or unlawfully employed");
    expect(by("status").cite).toContain("§3351");
    expect(by("no-asking").cite).toBe("Lab. Code §1171.5");
    expect(by("retaliation").cite).toBe("Lab. Code §132a");
  });

  test("contacts: the DWC I&A line and the nearest offices, with full phone numbers", () => {
    expect(INJURY_FACTS.iaLine.phone).toBe("1-800-736-7401");
    for (const o of INJURY_FACTS.offices) {
      expect(o.phone!.replace(/\D/g, "")).toHaveLength(10);
      expect(o.address).toMatch(/, CA \d{5}$/);
      expect(o.name.es.length).toBeGreaterThan(10);
    }
    expect(INJURY_FACTS.offices[0]!.name.en).toContain("Lodi");
  });

  test("sources are https and include the claim form", () => {
    for (const s of INJURY_FACTS.sources) expect(s.url, s.label).toMatch(/^https:\/\//);
    expect(INJURY_FACTS.sources.map((s) => s.url)).toContain(DWC1_URL);
  });

  test("checked within the last year; wording in both languages", () => {
    const age = daysBetween(INJURY_CHECKED, todayIso());
    expect(age).not.toBeNull();
    expect(age!).toBeLessThanOrEqual(365);
    expect(Object.keys(INJURY_COPY.es).sort()).toEqual(Object.keys(INJURY_COPY.en).sort());
  });
});
