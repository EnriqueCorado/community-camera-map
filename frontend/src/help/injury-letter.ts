// "I'm reporting my injury": a dated, written notice of a work injury to the
// employer (pure: values in -> text out; unit-tested). It gives the written
// notice Labor Code §5400 asks for and asks for the claim form §5401 says the
// employer must provide within one working day. It never threatens and never
// mentions immigration status. Nothing typed is stored or sent: LetterBuilder
// keeps it in memory and only copies, prints or downloads it on this device.
import type { Lang } from "../i18n";
import { longDate } from "./dates";
import { checked, val, type LetterDef, type LetterField, type LetterValues } from "./letter-types";

const LOCALE: Record<Lang, string> = { en: "en-US", es: "es-US" };

const join = (parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join("\n\n");

const YOU: LetterField = { id: "you", kind: "text", label: { en: "Your full name", es: "Su nombre completo" }, autoComplete: "name" };
const CONTACT: LetterField = { id: "contact", kind: "text", label: { en: "Phone or email to reach you", es: "Teléfono o correo para contactarle" } };
const EMPLOYER: LetterField = {
  id: "employer",
  kind: "text",
  label: { en: "Employer’s name", es: "Nombre del empleador" },
  hint: { en: "As it appears on your pay stub or check.", es: "Como aparece en su talón de pago o cheque." },
};
const TO: LetterField = {
  id: "to",
  kind: "text",
  label: { en: "Who you are giving it to (optional)", es: "A quién se la entrega (opcional)" },
  hint: { en: "Your supervisor or the person in charge, by name or title.", es: "Su supervisor o la persona encargada, por nombre o puesto." },
};
const JOB: LetterField = { id: "job", kind: "text", label: { en: "Your job", es: "Su trabajo" }, hint: { en: "Example: “a field worker”, “a cook”.", es: "Ejemplo: “trabajador del campo”, “cocinero”." } };
const WHEN: LetterField = { id: "when", kind: "date", label: { en: "Date of the injury", es: "Fecha de la lesión" } };
const WHERE: LetterField = {
  id: "where",
  kind: "text",
  label: { en: "Where it happened", es: "Dónde pasó" },
  hint: { en: "Example: “in the packing shed at the Turlock site”.", es: "Ejemplo: “en el empaque del sitio de Turlock”." },
};
const WHAT: LetterField = {
  id: "what",
  kind: "multiline",
  label: { en: "What happened, and what part of your body was hurt", es: "Qué pasó, y qué parte del cuerpo se lastimó" },
  hint: {
    en: "In a few words. Include every part of your body that hurts. If it built up over time (like back pain from lifting), say so.",
    es: "En pocas palabras. Incluya cada parte del cuerpo que le duele. Si fue poco a poco (como dolor de espalda por cargar), dígalo.",
  },
};
const TOLD: LetterField = {
  id: "told",
  kind: "text",
  label: { en: "Who you already told, and when (optional)", es: "A quién ya le avisó, y cuándo (opcional)" },
};
const ASK: LetterField = {
  id: "ask",
  kind: "checks",
  label: { en: "Ask for", es: "Pedir" },
  options: [
    { id: "form", label: { en: "The claim form (DWC 1)", es: "El formulario de reclamo (DWC 1)" } },
    { id: "doctor", label: { en: "Where to get medical care", es: "Dónde recibir atención médica" } },
    { id: "insurer", label: { en: "The name of your workers’ comp insurance company", es: "El nombre de su compañía de seguro de compensación de trabajadores" } },
  ],
};

export const INJURY_LETTER_FIELDS: LetterField[] = [YOU, CONTACT, EMPLOYER, TO, JOB, WHEN, WHERE, WHAT, TOLD, ASK];

const has = (v: LetterValues, opt: string) => Array.isArray(v.ask) && v.ask.includes(opt);

export const injuryLetter: LetterDef = {
  id: "injury",
  title: { en: "Letter to report your injury in writing", es: "Carta para avisar de su lesión por escrito" },
  blurb: {
    en: "A dated, written notice of your work injury, asking for the claim form. Give it to your employer, keep a copy, and write down when and to whom you gave it.",
    es: "Un aviso por escrito y con fecha de su lesión en el trabajo, que pide el formulario de reclamo. Entréguelo a su empleador, guarde una copia, y anote cuándo y a quién se lo dio.",
  },
  fields: INJURY_LETTER_FIELDS,
  filename: "work-injury-notice",
  render(v: LetterValues, lang: Lang, today: string) {
    const es = lang === "es";
    const loc = LOCALE[lang];
    const whenRaw = String(v.when ?? "");
    const when = whenRaw ? longDate(whenRaw, loc) : val(v, WHEN, lang);
    const to = String(v.to ?? "").trim();
    const told = String(v.told ?? "").trim();
    const asks = checked(v, ASK, lang);
    const wantForm = has(v, "form");
    const wantDoctor = has(v, "doctor");
    const wantInsurer = has(v, "insurer");
    const asksText = asks.length
      ? es
        ? [
            wantForm && "Le pido que me dé el formulario de reclamo de compensación de trabajadores (DWC 1) y el aviso de posibles beneficios, que el Código Laboral, sección 5401, exige entregar dentro de un día hábil.",
            wantDoctor && "Por favor, dígame a qué médico o clínica debo ir para recibir tratamiento por esta lesión.",
            wantInsurer && "Por favor, deme el nombre y la información de contacto de su compañía de seguro de compensación de trabajadores.",
          ]
            .filter(Boolean)
            .join(" ")
        : [
            wantForm && "Please give me the workers’ compensation claim form (DWC 1) and the notice of potential eligibility, which Labor Code section 5401 requires the employer to provide within one working day.",
            wantDoctor && "Please tell me which doctor or clinic to go to for treatment of this injury.",
            wantInsurer && "Please give me the name and contact information of your workers’ compensation insurance company.",
          ]
            .filter(Boolean)
            .join(" ")
      : "";
    if (es)
      return join([
        longDate(today, loc),
        `${to ? `${to}\n` : ""}${val(v, EMPLOYER, lang)}`,
        "Asunto: Aviso por escrito de una lesión en el trabajo",
        `Estimado/a ${to || val(v, EMPLOYER, lang)}:`,
        `Trabajo para usted como ${val(v, JOB, lang)}. Le aviso que me lesioné en el trabajo el ${when}, ${val(v, WHERE, lang)}.`,
        `Qué pasó y qué parte del cuerpo se lastimó: ${val(v, WHAT, lang)}`,
        told && `Ya le avisé a: ${told}.`,
        "Esta carta es mi aviso por escrito de la lesión, según el Código Laboral, sección 5400.",
        asksText,
        `Puede comunicarse conmigo al ${val(v, CONTACT, lang)}. Guardo una copia de esta carta.`,
        `Atentamente,\n\n\n${val(v, YOU, lang)}`,
      ]);
    return join([
      longDate(today, loc),
      `${to ? `${to}\n` : ""}${val(v, EMPLOYER, lang)}`,
      "Re: Written notice of a work injury",
      `Dear ${to || val(v, EMPLOYER, lang)}:`,
      `I work for you as ${val(v, JOB, lang)}. I am letting you know that I was injured at work on ${when}, ${val(v, WHERE, lang)}.`,
      `What happened and what part of my body was hurt: ${val(v, WHAT, lang)}`,
      told && `I already told: ${told}.`,
      "This letter is my written notice of the injury under Labor Code section 5400.",
      asksText,
      `You can reach me at ${val(v, CONTACT, lang)}. I am keeping a copy of this letter.`,
      `Sincerely,\n\n\n${val(v, YOU, lang)}`,
    ]);
  },
};
