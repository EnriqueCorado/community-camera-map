// Household evacuation plan: what the form asks, and the pure helpers the tool
// and its tests share. Kept free of React. Nothing here is stored anywhere:
// the tool holds an EvacState in memory and only prints it.
// The go-bag list follows Ready.gov's "Build a Kit" (English and Spanish pages).
import type { Lang } from "../i18n";
import type { Bilingual } from "./letter-types";

export type EvacFieldKind = "text" | "tel" | "multiline";

export interface EvacField {
  id: string;
  kind: EvacFieldKind;
  label: Bilingual;
  hint?: Bilingual;
}

export type EvacSectionId = "people" | "meet" | "routes" | "meds" | "animals" | "alerts" | "gobag";

export interface EvacSection {
  id: EvacSectionId;
  title: Bilingual;
  lead?: Bilingual;
  repeat?: { min: number; max: number; item: Bilingual };
  fields: readonly EvacField[];
  /** Boxes to tick; printed as ☐ / ☑. */
  todo?: readonly { id: string; label: Bilingual }[];
}

export type Entry = Record<string, string>;

export interface EvacState {
  entries: Record<EvacSectionId, Entry[]>;
  /** A stable key per entry, so focus stays put when another one is removed. Never printed. */
  keys: Record<EvacSectionId, number[]>;
  done: Record<string, boolean>;
}

export const TEXT_MAX = 200;
export const MULTILINE_MAX = 600;

let lastKey = 0;
const newKey = () => ++lastKey;

const f = (id: string, kind: EvacFieldKind, en: string, es: string, hint?: Bilingual): EvacField => ({ id, kind, label: { en, es }, hint });
const t = (id: string, en: string, es: string) => ({ id, label: { en, es } });

export const EVAC_SECTIONS: readonly EvacSection[] = [
  {
    id: "people",
    title: { en: "Who lives here", es: "Quién vive aquí" },
    lead: {
      en: "Everyone in the home, with a phone number and anything they need to leave safely.",
      es: "Todos los que viven en la casa, con un teléfono y lo que necesitan para salir con seguridad.",
    },
    repeat: { min: 1, max: 8, item: { en: "Person", es: "Persona" } },
    fields: [
      f("name", "text", "Name", "Nombre"),
      f("phone", "tel", "Phone", "Teléfono"),
      f("needs", "text", "Needs to leave safely (optional)", "Lo que necesita para salir con seguridad (opcional)", {
        en: "For example: a wheelchair, oxygen, help walking, a car seat, a language.",
        es: "Por ejemplo: silla de ruedas, oxígeno, ayuda para caminar, silla para el carro, un idioma.",
      }),
    ],
  },
  {
    id: "meet",
    title: { en: "Where we meet", es: "Dónde nos encontramos" },
    lead: {
      en: "Pick places everyone knows and can find, in case you are apart when an alert comes.",
      es: "Elija lugares que todos conozcan y puedan encontrar, por si están separados cuando llegue una alerta.",
    },
    fields: [
      f("near", "text", "Near home", "Cerca de la casa", { en: "For example: a neighbor’s house or the corner store.", es: "Por ejemplo: la casa de un vecino o la tienda de la esquina." }),
      f("away", "text", "Outside the neighborhood, if we can’t get home", "Fuera del vecindario, si no podemos llegar a casa"),
      f("contact", "text", "A contact out of the area who everyone calls (name and phone)", "Un contacto fuera del área a quien todos llaman (nombre y teléfono)"),
    ],
  },
  {
    id: "routes",
    title: { en: "How we leave, and where we go", es: "Cómo salimos, y a dónde vamos" },
    fields: [
      f("route1", "text", "Main way out", "Salida principal"),
      f("route2", "text", "Second way out, if that road is closed", "Segunda salida, si ese camino está cerrado"),
      f("stay", "text", "Where we can stay (family, friends, or a shelter)", "Dónde nos podemos quedar (familia, amigos o un refugio)"),
      f("ride", "text", "Ride, if we have no car (name and phone)", "Quién nos lleva, si no tenemos carro (nombre y teléfono)"),
    ],
  },
  {
    id: "meds",
    title: { en: "Medicines", es: "Medicamentos" },
    lead: {
      en: "Write the medicine and the dose so it can be replaced. Don’t write insurance, ID or card numbers.",
      es: "Escriba el medicamento y la dosis para poder reponerlo. No escriba números de seguro, de identificación ni de tarjetas.",
    },
    repeat: { min: 1, max: 10, item: { en: "Medicine", es: "Medicamento" } },
    fields: [
      f("who", "text", "For whom", "Para quién"),
      f("what", "text", "Medicine and dose", "Medicamento y dosis"),
      f("where", "text", "Pharmacy or doctor, and phone", "Farmacia o doctor, y teléfono"),
    ],
  },
  {
    id: "animals",
    title: { en: "Pets and animals", es: "Mascotas y animales" },
    lead: {
      en: "Under an Evacuation Warning, people with pets or livestock should already leave.",
      es: "Con un aviso de evacuación, las personas con mascotas o ganado ya deben salir.",
    },
    fields: [f("pets", "multiline", "Pets and animals: carriers, food, where they can stay", "Mascotas y animales: jaulas, comida, dónde se pueden quedar")],
  },
  {
    id: "alerts",
    title: { en: "Alerts", es: "Alertas" },
    fields: [],
    todo: [
      t("stanaware", "Everyone with a phone is signed up for StanAware, the county’s alerts.", "Todos los que tienen teléfono están inscritos en StanAware, las alertas del condado."),
      t("terms", "We know the difference between an Evacuation Warning and an Evacuation Order.", "Sabemos la diferencia entre un aviso y una orden de evacuación."),
      t("map", "We know where to find the county’s map of evacuation areas and shelters.", "Sabemos dónde encontrar el mapa del condado con las áreas de evacuación y los refugios."),
      t("paper", "Important phone numbers are written on paper, not only in a phone.", "Los teléfonos importantes están anotados en papel, no solo en el celular."),
      t("practice", "We practiced the plan together.", "Practicamos el plan juntos."),
    ],
  },
  {
    id: "gobag",
    title: { en: "Go-bag", es: "Mochila de emergencia" },
    lead: {
      en: "Ready.gov’s basic kit, in a bag or box that is easy to carry. Tick what you have.",
      es: "El kit básico de Ready.gov, en una mochila o caja fácil de llevar. Marque lo que tiene.",
    },
    fields: [],
    todo: [
      t("water", "Water: one gallon per person per day, for several days", "Agua: un galón por persona y día, para varios días"),
      t("food", "Food that won’t spoil, for several days, and a manual can opener", "Alimentos no perecederos para varios días, y un abrelatas manual"),
      t("meds", "Prescription medicines, and other medicines you use", "Medicamentos recetados, y otros medicamentos que usa"),
      t("glasses", "Prescription glasses, contact lens solution", "Anteojos recetados, solución para lentes de contacto"),
      t("radio", "Battery-powered or hand-crank radio", "Radio a pilas o de manivela"),
      t("light", "Flashlight and extra batteries", "Linterna y pilas o baterías de repuesto"),
      t("firstaid", "First aid kit", "Botiquín de primeros auxilios"),
      t("phone", "Cell phone with chargers and a backup battery", "Teléfono celular, cargadores y batería de repuesto"),
      t("whistle", "Whistle to signal for help", "Silbato para pedir ayuda"),
      t("mask", "Dust mask to help filter bad air", "Mascarilla para polvo para ayudar a filtrar el aire contaminado"),
      t("hygiene", "Wet wipes, garbage bags, soap, hand sanitizer, hygiene items", "Toallitas húmedas, bolsas de basura, jabón, desinfectante para manos, artículos de higiene"),
      t("docs", "Copies of important papers (IDs, insurance, bank records) in a waterproof bag, or saved electronically", "Copias de documentos importantes (identificaciones, seguros, registros bancarios) en un envase impermeable, o guardadas electrónicamente"),
      t("cash", "Cash", "Dinero en efectivo"),
      t("clothes", "A change of clothes, sturdy shoes, and a blanket for each person", "Una muda de ropa, calzado resistente, y una manta para cada persona"),
      t("maps", "Local maps", "Mapas del lugar"),
      t("baby", "Baby formula, bottles, diapers (if needed)", "Fórmula, biberones, pañales (si hace falta)"),
      t("petfood", "Pet food and extra water (if needed)", "Alimento y agua adicional para las mascotas (si hace falta)"),
    ],
  },
];

export const evacSection = (id: EvacSectionId): EvacSection => {
  const s = EVAC_SECTIONS.find((x) => x.id === id);
  if (!s) throw new Error(`evacuation plan: no section "${id}"`);
  return s;
};

const blankEntry = (s: EvacSection): Entry => Object.fromEntries(s.fields.map((x) => [x.id, ""]));
const count = (s: EvacSection) => (s.fields.length ? (s.repeat?.min ?? 1) : 0);

export function emptyEvac(): EvacState {
  const entries = Object.fromEntries(EVAC_SECTIONS.map((s) => [s.id, Array.from({ length: count(s) }, () => blankEntry(s))])) as EvacState["entries"];
  const keys = Object.fromEntries(EVAC_SECTIONS.map((s) => [s.id, Array.from({ length: count(s) }, newKey)])) as EvacState["keys"];
  return { entries, keys, done: {} };
}

const limit = (s: EvacSection, field: string) => (s.fields.find((x) => x.id === field)?.kind === "multiline" ? MULTILINE_MAX : TEXT_MAX);

export function setEvacField(st: EvacState, section: EvacSectionId, index: number, field: string, value: string): EvacState {
  const s = evacSection(section);
  const list = st.entries[section];
  if (!list[index] || !(field in list[index])) return st;
  const next = list.map((e, i) => (i === index ? { ...e, [field]: value.slice(0, limit(s, field)) } : e));
  return { ...st, entries: { ...st.entries, [section]: next } };
}

export function addEvacEntry(st: EvacState, section: EvacSectionId): EvacState {
  const s = evacSection(section);
  const list = st.entries[section];
  if (!s.repeat || list.length >= s.repeat.max) return st;
  return {
    ...st,
    entries: { ...st.entries, [section]: [...list, blankEntry(s)] },
    keys: { ...st.keys, [section]: [...st.keys[section], newKey()] },
  };
}

export function removeEvacEntry(st: EvacState, section: EvacSectionId, index: number): EvacState {
  const s = evacSection(section);
  const list = st.entries[section];
  if (!s.repeat || list.length <= s.repeat.min || !list[index]) return st;
  return {
    ...st,
    entries: { ...st.entries, [section]: list.filter((_, i) => i !== index) },
    keys: { ...st.keys, [section]: st.keys[section].filter((_, i) => i !== index) },
  };
}

export function toggleEvacTodo(st: EvacState, id: string): EvacState {
  return { ...st, done: { ...st.done, [id]: !st.done[id] } };
}

/** Has the person typed or ticked anything? (Used to warn before leaving.) */
export function evacHasContent(st: EvacState): boolean {
  return Object.values(st.entries).some((list) => list.some((e) => Object.values(e).some((v) => v.trim() !== ""))) || Object.values(st.done).some(Boolean);
}

export interface EvacPrintLine {
  label: string;
  value: string;
  multiline?: true;
}

export interface EvacPrintSection {
  id: EvacSectionId;
  title: string;
  entries: { heading?: string; lines: EvacPrintLine[] }[];
  /** Every box, ticked or not: a go-bag list is useful with its empty boxes. */
  todo: { label: string; done: boolean }[];
}

/** What goes on paper, in `lang`. "filled": only what the person wrote (empty
 *  fields and entries left out), with every checklist box and its tick.
 *  "blank": every field with room to write by hand, and every box unticked. */
export function evacPrintSections(st: EvacState, lang: Lang, mode: "filled" | "blank"): EvacPrintSection[] {
  const out: EvacPrintSection[] = [];
  for (const s of EVAC_SECTIONS) {
    const list = mode === "blank" ? Array.from({ length: s.fields.length ? (s.repeat ? Math.max(s.repeat.min, 2) : 1) : 0 }, () => blankEntry(s)) : st.entries[s.id];
    const entries = list
      .map((e) => ({
        lines: s.fields
          .map((x): EvacPrintLine => ({ label: x.label[lang], value: (e[x.id] ?? "").trim(), ...(x.kind === "multiline" ? { multiline: true as const } : {}) }))
          .filter((l) => mode === "blank" || l.value !== ""),
      }))
      .filter((e) => e.lines.length > 0)
      .map((e, i) => (s.repeat ? { heading: `${s.repeat.item[lang]} ${i + 1}`, ...e } : e));
    const todo = (s.todo ?? []).map((x) => ({ label: x.label[lang], done: mode === "filled" && !!st.done[x.id] }));
    if (entries.length || todo.length) out.push({ id: s.id, title: s.title[lang], entries, todo });
  }
  return out;
}
