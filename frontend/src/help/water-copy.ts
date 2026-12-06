// Wording for "Is my water safe?" (WaterTool.tsx), per language. The cited
// facts, contacts and sources are in water-facts.ts.
import type { Lang } from "../i18n";
import type { WaterLayer } from "./water-facts";

export type WaterSource = "system" | "well" | "unsure";

export interface WaterCopy {
  title: string;
  lead: string;
  sourceLegend: string;
  sourceHint: string;
  sources: Record<WaterSource, string>;
  private: string;
  emergencyTitle: string;
  emergencyText: string;
  findTitle: string;
  riskTitle: string;
  noticesTitle: string;
  wellsTitle: string;
  rentersTitle: string;
  callTitle: string;
  mapTitle: string;
  mapLead: string;
  layers: Record<WaterLayer, string>;
  lookup: string;
  dww: string;
  ccr: string;
  labs: string;
  website: string;
  emailLabel: string;
  notAdvice: string;
  legalButton: string;
}

const en: WaterCopy = {
  title: "Is my water safe?",
  lead: "How to find your water system and its test results, what “failing” and “at risk” ratings mean, what to do about a boil-water or do-not-drink notice, and free testing for private wells in Stanislaus County.",
  sourceLegend: "Where does your water come from?",
  sourceHint: "This only picks what to show first. Nothing is saved or sent.",
  sources: {
    system: "A city, district or water company (I get a water bill, or my rent includes water)",
    well: "A private well at my home",
    unsure: "I’m not sure",
  },
  private: "Your choice stays on this device and isn’t saved or sent anywhere.",
  emergencyTitle: "Got a notice about your water today?",
  emergencyText: "Follow what it says until your water system tells you the problem is fixed. If a baby under 6 months drank well water and has trouble breathing or blue skin around the lips, get medical care right away.",
  findTitle: "Find your water system and its test results",
  riskTitle: "“Failing” and “at risk”: what the ratings mean",
  noticesTitle: "Boil water, do not drink, do not use: what each notice means",
  wellsTitle: "Private wells: testing and nitrate",
  rentersTitle: "Renting a home with a well",
  callTitle: "Who to call",
  mapTitle: "See it on the map",
  mapLead: "Turn on a layer and close this window to see it:",
  layers: {
    "water-systems": "Which water system serves an area",
    "drinking-water-violations": "Water systems with a current violation (EPA)",
    "ca-water-systems-at-risk": "Water systems failing or at risk (state)",
    "ca-dry-wells": "Dry well reports by area",
  },
  lookup: "Look up your water system",
  dww: "Search test results (Drinking Water Watch)",
  ccr: "About yearly water quality reports",
  labs: "County list of certified labs (PDF)",
  website: "Website",
  emailLabel: "Email",
  notAdvice: "General information, not legal or medical advice. If you have a health concern, talk to a doctor or clinic.",
  legalButton: "Free legal help for renters",
};

const es: WaterCopy = {
  title: "¿Es segura mi agua?",
  lead: "Cómo encontrar su sistema de agua y sus resultados de pruebas, qué quieren decir los niveles de “falla” y “en riesgo”, qué hacer con un aviso de hervir el agua o de no tomarla, y pruebas gratis para pozos privados en el condado de Stanislaus.",
  sourceLegend: "¿De dónde viene su agua?",
  sourceHint: "Esto solo elige qué mostrar primero. No se guarda ni se envía nada.",
  sources: {
    system: "De una ciudad, distrito o compañía de agua (recibo una factura de agua, o mi renta incluye el agua)",
    well: "De un pozo privado en mi casa",
    unsure: "No estoy seguro",
  },
  private: "Su elección se queda en este aparato y no se guarda ni se envía a ninguna parte.",
  emergencyTitle: "¿Recibió hoy un aviso sobre su agua?",
  emergencyText: "Siga lo que dice hasta que su sistema de agua le avise que el problema se arregló. Si un bebé de menos de 6 meses tomó agua de pozo y le cuesta respirar o tiene la piel azulada alrededor de los labios, busque atención médica de inmediato.",
  findTitle: "Encuentre su sistema de agua y sus resultados de pruebas",
  riskTitle: "“Falla” y “en riesgo”: qué quieren decir",
  noticesTitle: "Hervir el agua, no tomarla, no usarla: qué quiere decir cada aviso",
  wellsTitle: "Pozos privados: pruebas y nitrato",
  rentersTitle: "Si renta una casa con pozo",
  callTitle: "A quién llamar",
  mapTitle: "Véalo en el mapa",
  mapLead: "Active una capa y cierre esta ventana para verla:",
  layers: {
    "water-systems": "Qué sistema de agua da servicio a un área",
    "drinking-water-violations": "Sistemas de agua con una infracción actual (EPA)",
    "ca-water-systems-at-risk": "Sistemas de agua que fallan o en riesgo (estado)",
    "ca-dry-wells": "Reportes de pozos secos por área",
  },
  lookup: "Busque su sistema de agua",
  dww: "Busque resultados de pruebas (Drinking Water Watch)",
  ccr: "Sobre los informes anuales de calidad del agua",
  labs: "Lista del condado de laboratorios certificados (PDF)",
  website: "Sitio web",
  emailLabel: "Correo",
  notAdvice: "Información general, no es consejo legal ni médico. Si le preocupa su salud, hable con un doctor o una clínica.",
  legalButton: "Ayuda legal gratis para inquilinos",
};

export const WATER_COPY: Record<Lang, WaterCopy> = { en, es };
