import { TAB_LABELS } from "./tab-labels";
// Wording for "Hurt at work", written per language. Legal facts and their
// citations live in injury-facts.ts; the notice letter in injury-letter.ts.
import type { Lang } from "../i18n";

export interface InjuryCopy {
  /** The chip under the Work tab, and the tool's name. */
  view: string;
  lead: string;
  emergency: string;
  call911: string;
  notAdvice: string;
  legalButton: string;
  stepsTitle: string;
  formLink: string;
  formNote: string;
  medicalTitle: string;
  rightsTitle: string;
  helpTitle: string;
  helpText: string;
  address: string;
  letterNote: string;
}

const en: InjuryCopy = {
  view: TAB_LABELS.injury.en,
  lead: "If you got hurt or sick because of your job, workers’ compensation pays for your medical care and part of your lost wages. Here are the steps, the deadlines, and a letter to report your injury in writing.",
  emergency: "Badly hurt? Call 911 or go to the emergency room first. Report the injury after.",
  call911: "Call 911",
  notAdvice: "This is general information, not legal advice. For help with your own case, talk to a free legal service or a state Information & Assistance officer.",
  legalButton: "Find free legal help",
  stepsTitle: "What to do, step by step",
  formLink: "The claim form, DWC 1 (PDF, English and Spanish)",
  formNote: "Your employer must give it to you. If they don’t, you can get it from the state here.",
  medicalTitle: "Medical care and lost wages",
  rightsTitle: "Your rights",
  helpTitle: "Free help from the state",
  helpText: "Information & Assistance officers answer questions, give out forms and help solve problems with a claim, for free.",
  address: "Address",
  letterNote: "Keep a copy of everything you give your employer or get from them, with the date.",
};

const es: InjuryCopy = {
  view: TAB_LABELS.injury.es,
  lead: "Si se lastimó o se enfermó por su trabajo, la compensación de trabajadores paga su atención médica y parte de los sueldos que pierda. Aquí están los pasos, los plazos y una carta para avisar de su lesión por escrito.",
  emergency: "¿Está muy lastimado? Llame al 911 o vaya primero a la sala de emergencias. Avise de la lesión después.",
  call911: "Llamar al 911",
  notAdvice: "Esta es información general, no asesoría legal. Para ayuda con su caso, hable con un servicio legal gratis o con un oficial de Información y Asistencia del estado.",
  legalButton: "Buscar ayuda legal gratis",
  stepsTitle: "Qué hacer, paso a paso",
  formLink: "El formulario de reclamo, DWC 1 (PDF, en inglés y español)",
  formNote: "Su empleador se lo debe dar. Si no se lo da, puede obtenerlo del estado aquí.",
  medicalTitle: "Atención médica y sueldos perdidos",
  rightsTitle: "Sus derechos",
  helpTitle: "Ayuda gratis del estado",
  helpText: "Los oficiales de Información y Asistencia contestan preguntas, dan formularios y ayudan a resolver problemas con un reclamo, gratis.",
  address: "Dirección",
  letterNote: "Guarde una copia de todo lo que le dé a su empleador o reciba de él, con la fecha.",
};

export const INJURY_COPY: Record<Lang, InjuryCopy> = { en, es };
