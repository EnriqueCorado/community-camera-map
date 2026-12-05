// Unit tests for "Ready to evacuate" (no browser): the household plan's pure
// helpers (typing, adding and removing entries, limits, ticking), what goes on
// paper (filled and blank, English and Spanish), the wiring of the three new
// tools into the shared lists, and data integrity of the facts.
import { test, expect } from "@playwright/test";
import {
  addEvacEntry,
  emptyEvac,
  EVAC_SECTIONS,
  evacHasContent,
  evacPrintSections,
  MULTILINE_MAX,
  removeEvacEntry,
  setEvacField,
  TEXT_MAX,
  toggleEvacTodo,
} from "../../frontend/src/help/evacuate";
import { EVAC_CHECKED, EVAC_FACTS, STANAWARE_URL } from "../../frontend/src/help/evacuate-facts";
import { EVACUATE_COPY } from "../../frontend/src/help/evacuate-copy";
import { daysBetween, todayIso } from "../../frontend/src/help/dates";
import { TOOLS } from "../../frontend/src/landing/tools";
import { FLYERS } from "../../frontend/src/landing/flyers";
import { PAGES, SHORT_LINKS, START_CHOICES } from "../../frontend/src/help/start";
import { MEDICAL_VIEWS, WORK_VIEWS } from "../../frontend/src/help/target";
import { upkeepItems } from "../../frontend/src/help/upkeep";
import { PRESETS } from "../../frontend/src/presets";
import { APP_IDS, PAGE_IDS } from "../../relay/src/counter";

test.describe("plan helpers", () => {
  test("a new plan has one blank person and one blank medicine, nothing ticked", () => {
    const p = emptyEvac();
    expect(p.entries.people).toHaveLength(1);
    expect(p.entries.meds).toHaveLength(1);
    expect(p.entries.gobag).toHaveLength(0); // checklist only
    expect(evacHasContent(p)).toBe(false);
  });

  test("typing, length limits and unknown fields", () => {
    let p = emptyEvac();
    p = setEvacField(p, "people", 0, "name", "Rosa");
    expect(p.entries.people[0]!.name).toBe("Rosa");
    expect(evacHasContent(p)).toBe(true);
    p = setEvacField(p, "people", 0, "phone", "9".repeat(500));
    expect(p.entries.people[0]!.phone).toHaveLength(TEXT_MAX);
    p = setEvacField(p, "animals", 0, "pets", "x".repeat(5000));
    expect(p.entries.animals[0]!.pets).toHaveLength(MULTILINE_MAX);
    expect(setEvacField(p, "people", 0, "ssn", "123")).toBe(p);
    expect(setEvacField(p, "people", 5, "name", "x")).toBe(p);
  });

  test("add and remove keep the minimum and maximum, with stable keys", () => {
    let p = emptyEvac();
    const people = EVAC_SECTIONS.find((s) => s.id === "people")!;
    expect(removeEvacEntry(p, "people", 0)).toBe(p); // at the minimum
    for (let i = 0; i < 20; i++) p = addEvacEntry(p, "people");
    expect(p.entries.people).toHaveLength(people.repeat!.max);
    expect(new Set(p.keys.people).size).toBe(p.keys.people.length);
    p = setEvacField(p, "people", 1, "name", "Second");
    const keep = p.keys.people[1];
    p = removeEvacEntry(p, "people", 0);
    expect(p.entries.people[0]!.name).toBe("Second");
    expect(p.keys.people[0]).toBe(keep);
    expect(addEvacEntry(p, "meet")).toBe(p); // not a list
  });

  test("ticking a box counts as content", () => {
    const p = toggleEvacTodo(emptyEvac(), "water");
    expect(p.done.water).toBe(true);
    expect(evacHasContent(p)).toBe(true);
    expect(toggleEvacTodo(p, "water").done.water).toBe(false);
  });
});

test.describe("on paper", () => {
  test("filled: only what was written, numbered; every checklist box with its tick", () => {
    let p = emptyEvac();
    p = addEvacEntry(p, "people");
    p = setEvacField(p, "people", 1, "name", "Luis");
    p = setEvacField(p, "meet", 0, "near", "Corner store");
    p = toggleEvacTodo(p, "meds");
    const out = evacPrintSections(p, "en", "filled");
    const people = out.find((s) => s.id === "people")!;
    expect(people.entries).toEqual([{ heading: "Person 1", lines: [{ label: "Name", value: "Luis" }] }]);
    expect(out.find((s) => s.id === "routes")).toBeUndefined();
    const bag = out.find((s) => s.id === "gobag")!;
    expect(bag.todo.length).toBe(EVAC_SECTIONS.find((s) => s.id === "gobag")!.todo!.length);
    expect(bag.todo.filter((t) => t.done).map((t) => t.label)).toEqual(["Prescription medicines, and other medicines you use"]);
  });

  test("blank: room to write in every field, two entries per list, nothing ticked, in Spanish too", () => {
    const p = toggleEvacTodo(setEvacField(emptyEvac(), "people", 0, "name", "Not printed"), "water");
    const out = evacPrintSections(p, "es", "blank");
    expect(out.map((s) => s.id)).toEqual(EVAC_SECTIONS.map((s) => s.id));
    const people = out.find((s) => s.id === "people")!;
    expect(people.title).toBe("Quién vive aquí");
    expect(people.entries.map((e) => e.heading)).toEqual(["Persona 1", "Persona 2"]);
    expect(JSON.stringify(out)).not.toContain("Not printed");
    expect(out.flatMap((s) => s.todo).some((t) => t.done)).toBe(false);
    expect(out.find((s) => s.id === "animals")!.entries[0]!.lines[0]!.multiline).toBe(true);
  });

  test("every section, field and box is labeled in both languages", () => {
    for (const s of EVAC_SECTIONS) {
      expect(s.title.es, s.id).not.toBe(s.title.en);
      for (const f of s.fields) expect(f.label.es.length, `${s.id}.${f.id}`).toBeGreaterThan(3);
      for (const t of s.todo ?? []) expect(t.label.es.length, `${s.id}.${t.id}`).toBeGreaterThan(3);
    }
    const ids = EVAC_SECTIONS.flatMap((s) => (s.todo ?? []).map((t) => t.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

test.describe("facts", () => {
  test("Cal OES terms, county alerts and plan advice: cited and bilingual", () => {
    const all = [...EVAC_FACTS.terms, ...EVAC_FACTS.alerts, ...EVAC_FACTS.plan];
    expect(new Set(all.map((f) => f.id)).size).toBe(all.length);
    for (const f of all) {
      expect(f.cite.length, f.id).toBeGreaterThan(3);
      expect(f.es.length, f.id).toBeGreaterThan(15);
    }
    expect(EVAC_FACTS.terms.find((f) => f.id === "order")!.en).toContain("lawful order to leave now");
    expect(EVAC_FACTS.terms.find((f) => f.id === "warning")!.en).toContain("pets or livestock");
    expect(EVAC_FACTS.alerts.find((f) => f.id === "stanaware")!.en).toContain("StanAware");
  });

  test("county contact and sources", () => {
    expect(EVAC_FACTS.county.phone).toBe("(209) 552-3600");
    expect(EVAC_FACTS.county.address).toBe("3705 Oakdale Rd., Modesto, CA 95357");
    for (const s of EVAC_FACTS.sources) expect(s.url, s.label).toMatch(/^https:\/\//);
    expect(EVAC_FACTS.sources.map((s) => s.url)).toContain(STANAWARE_URL);
    // Genasys Protect isn't verified for Stanislaus: it must not be named.
    expect(JSON.stringify(EVAC_FACTS).toLowerCase()).not.toContain("genasys");
  });

  test("checked within the last year; wording in both languages", () => {
    const age = daysBetween(EVAC_CHECKED, todayIso());
    expect(age).not.toBeNull();
    expect(age!).toBeLessThanOrEqual(365);
    expect(Object.keys(EVACUATE_COPY.es).sort()).toEqual(Object.keys(EVACUATE_COPY.en).sort());
  });
});

test("the three new tools are wired into every shared list", () => {
  const ids = ["smoke", "injury", "evacuate"] as const;
  const targets = { smoke: ["work", "smoke"], injury: ["work", "injury"], evacuate: ["medical", "evacuate"] } as const;
  expect(WORK_VIEWS).toEqual(expect.arrayContaining(["smoke", "injury"]));
  expect(MEDICAL_VIEWS).toContain("evacuate");
  for (const id of ids) {
    const tool = TOOLS.find((t) => t.id === id)!;
    expect(tool, id).toBeTruthy();
    expect([tool.target.tab, tool.target.view]).toEqual(targets[id]);
    expect(PAGES[id].slug).toEqual(tool.slug);
    expect(START_CHOICES.filter((c) => c.page === id)).toHaveLength(1);
    expect(SHORT_LINKS.filter((s) => s.page === id).map((s) => s.lang).sort()).toEqual(["en", "es"]);
    expect(PAGE_IDS as readonly string[]).toContain(id);
    expect(APP_IDS as readonly string[]).toContain(targets[id].join("/"));
    expect(FLYERS.find((f) => f.id === id)?.to).toEqual({ tool: id });
    expect(upkeepItems().map((u) => u.id)).toContain(`yearly-${id}`);
  }
  const evac = PRESETS.find((p) => p.id === "evacuate")!;
  expect(evac.overlays).toEqual(expect.arrayContaining(["open-shelters", "lane-closures", "river-gauges"]));
  // road-incidents has no California feeds: it would show nothing in Stanislaus.
  expect(evac.overlays).not.toContain("road-incidents");
  expect(evac.stateLayers!.test("ca-san-joaquin-evacuation-zones")).toBe(true);
});
