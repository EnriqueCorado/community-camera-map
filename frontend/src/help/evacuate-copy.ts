import { TAB_LABELS } from "./tab-labels";
// Wording for "Ready to evacuate", per language. What the plan asks is in
// evacuate.ts; the cited facts in evacuate-facts.ts.
import type { Lang } from "../i18n";

export interface EvacuateCopy {
  /** The chip under the Health care tab, and the tool's name. */
  view: string;
  title: string;
  lead: string;
  emergency: string;
  call911: string;
  private: string;
  alertsTitle: string;
  signUp: string;
  countyMap: string;
  countyMapHint: string;
  termsTitle: string;
  onMapTitle: string;
  onMapLead: string;
  showShelters: string;
  showRoads: string;
  showRivers: string;
  planTitle: string;
  planLead: string;
  todo: string;
  add: (item: string) => string;
  remove: (item: string, n: number) => string;
  entry: (item: string, n: number) => string;
  added: (item: string, n: number) => string;
  removed: (item: string, n: number) => string;
  doneTitle: string;
  printLang: string;
  print: string;
  printBlank: string;
  printHint: string;
  clear: string;
  clearAsk: string;
  clearYes: string;
  clearNo: string;
  cleared: string;
  countyTitle: string;
  address: string;
  // On paper
  paperTitle: string;
  paperMade: (date: string) => string;
  paperBlankLead: string;
  paperKeep: string;
  paperAlerts: string;
  paperFrom: string;
}

const en: EvacuateCopy = {
  view: TAB_LABELS.evacuate.en,
  title: "Make a household evacuation plan",
  lead: "Fire, flood or another emergency can mean leaving home fast. Sign up for alerts, know what an evacuation order means, and make a plan with meeting places, medicines and a go-bag list. Then print it. Free, with no sign-up.",
  emergency: "In danger right now? Call 911. If you are told to leave, leave.",
  call911: "Call 911",
  private: "What you type stays on this device and is never sent anywhere. It is erased when you leave this tool or close the page, so print it or save it as a PDF first.",
  alertsTitle: "Get emergency alerts",
  signUp: "Sign up for StanAware (Stanislaus County)",
  countyMap: "County map: evacuation areas, shelters and road closures",
  countyMapHint: "From Stanislaus County Emergency Services. Open it during an emergency.",
  termsTitle: "What the alerts mean",
  onMapTitle: "See it on this map",
  onMapLead: "These layers come from FEMA and the Red Cross, Caltrans and NOAA. Always follow official orders.",
  showShelters: "Open emergency shelters",
  showRoads: "Highway lane closures (Caltrans)",
  showRivers: "River levels and flooding",
  planTitle: "Your household plan",
  planLead: "Fill in what you can. Every part is optional.",
  todo: "Done so far",
  add: (item) => `Add another (${item.toLowerCase()})`,
  remove: (item, n) => `Remove ${item.toLowerCase()} ${n}`,
  entry: (item, n) => `${item} ${n}`,
  added: (item, n) => `${item} ${n} added.`,
  removed: (item, n) => `${item} ${n} removed.`,
  doneTitle: "Print your plan",
  printLang: "Language of the printed plan",
  print: "Print or save as PDF",
  printBlank: "Print a blank plan to fill by hand",
  printHint: "Keep one copy in your go-bag and one where everyone can find it. Update it when something changes.",
  clear: "Erase everything",
  clearAsk: "Erase everything you typed and ticked?",
  clearYes: "Yes, erase",
  clearNo: "No, keep it",
  cleared: "Everything was erased.",
  countyTitle: "Stanislaus County Emergency Services",
  address: "Address",
  paperTitle: "Our household evacuation plan",
  paperMade: (date) => `Made on ${date}.`,
  paperBlankLead: "Fill this in by hand and keep it with your go-bag.",
  paperKeep: "Evacuation Warning: get ready, and leave now if you need extra time or have pets or livestock. Evacuation Order: leave now. Shelter in Place: go inside, close and lock doors and windows.",
  paperAlerts: "Alerts: StanAware (Stanislaus County), oes.stancounty.gov. Emergencies: 911.",
  paperFrom: "Made with the free Community Camera Map help tools. Nothing you typed was saved or sent.",
};

const es: EvacuateCopy = {
  view: TAB_LABELS.evacuate.es,
  title: "Haga un plan de evacuación para su hogar",
  lead: "Un incendio, una inundación u otra emergencia puede obligarle a salir de su casa rápido. Inscríbase para recibir alertas, sepa qué significa una orden de evacuación, y haga un plan con lugares de encuentro, medicamentos y una lista para su mochila de emergencia. Luego imprímalo. Gratis, sin registrarse.",
  emergency: "¿Está en peligro ahora? Llame al 911. Si le dicen que salga, salga.",
  call911: "Llamar al 911",
  private: "Lo que escriba se queda en este aparato y nunca se envía a ningún lugar. Se borra cuando sale de esta herramienta o cierra la página, así que imprímalo o guárdelo como PDF antes.",
  alertsTitle: "Reciba alertas de emergencia",
  signUp: "Inscríbase en StanAware (condado de Stanislaus)",
  countyMap: "Mapa del condado: áreas de evacuación, refugios y cierres de caminos",
  countyMapHint: "De los Servicios de Emergencia del Condado de Stanislaus. Ábralo durante una emergencia.",
  termsTitle: "Qué significan las alertas",
  onMapTitle: "Véalo en este mapa",
  onMapLead: "Estas capas vienen de FEMA y la Cruz Roja, Caltrans y NOAA. Siga siempre las órdenes oficiales.",
  showShelters: "Refugios de emergencia abiertos",
  showRoads: "Cierres de carriles en carreteras (Caltrans)",
  showRivers: "Nivel de los ríos e inundaciones",
  planTitle: "El plan de su hogar",
  planLead: "Llene lo que pueda. Todo es opcional.",
  todo: "Hecho hasta ahora",
  add: (item) => `Agregar otro (${item.toLowerCase()})`,
  remove: (item, n) => `Quitar ${item.toLowerCase()} ${n}`,
  entry: (item, n) => `${item} ${n}`,
  added: (item, n) => `Se agregó: ${item} ${n}.`,
  removed: (item, n) => `Se quitó: ${item} ${n}.`,
  doneTitle: "Imprima su plan",
  printLang: "Idioma del plan impreso",
  print: "Imprimir o guardar como PDF",
  printBlank: "Imprimir un plan en blanco para llenar a mano",
  printHint: "Guarde una copia en su mochila de emergencia y otra donde todos la encuentren. Actualícelo cuando algo cambie.",
  clear: "Borrar todo",
  clearAsk: "¿Borrar todo lo que escribió y marcó?",
  clearYes: "Sí, borrar",
  clearNo: "No, conservarlo",
  cleared: "Se borró todo.",
  countyTitle: "Servicios de Emergencia del Condado de Stanislaus",
  address: "Dirección",
  paperTitle: "Nuestro plan de evacuación del hogar",
  paperMade: (date) => `Hecho el ${date}.`,
  paperBlankLead: "Llénelo a mano y guárdelo con su mochila de emergencia.",
  paperKeep: "Aviso de evacuación: prepárese, y salga ya si necesita más tiempo o tiene mascotas o ganado. Orden de evacuación: salga ahora. Refugiarse en el lugar: entre, cierre las puertas y ventanas con llave.",
  paperAlerts: "Alertas: StanAware (condado de Stanislaus), oes.stancounty.gov. Emergencias: 911.",
  paperFrom: "Hecho con las herramientas de ayuda gratis de Community Camera Map. Nada de lo que escribió se guardó ni se envió.",
};

export const EVACUATE_COPY: Record<Lang, EvacuateCopy> = { en, es };
