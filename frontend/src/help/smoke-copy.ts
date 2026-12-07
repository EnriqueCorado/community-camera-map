import { TAB_LABELS } from "./tab-labels";
// Wording for "Smoke at work", written per language. Legal facts and their
// citations live in smoke-facts.ts; shared strings (yes/no, sources, new
// tab…) come from HelpCopy.
import type { Lang } from "../i18n";

type Fn<A extends unknown[]> = (...args: A) => string;

export interface SmokeCopy {
  /** The chip under the Work tab, and the tool's name. */
  view: string;
  lead: string;
  step1: string;
  city: string;
  chooseCity: string;
  cityHint: string;
  reading: Fn<[number, string]>;
  readingWhere: Fn<[string, number]>;
  readingTime: Fn<[string]>;
  readingNone: string;
  readingError: string;
  retry: string;
  readingCaveat: string;
  attribution: string;
  step2: string;
  aqi: string;
  aqiHint: string;
  aqiInvalid: string;
  needMore: string;
  resultBelow: Fn<[number]>;
  resultCovered: Fn<[number]>;
  resultRequired: Fn<[number]>;
  basisMonitor: string;
  basisTyped: string;
  belowText: string;
  at151Title: string;
  over500Title: string;
  next500: string;
  exemptionsTitle: string;
  exemptionsLead: string;
  findTitle: string;
  findText: string;
  findAirNow: string;
  findFire: string;
  healthTitle: string;
  emergency: string;
  call911: string;
  reportTitle: string;
  reportLead: string;
  email: string;
  address: string;
  rightsTitle: string;
  notAdvice: string;
  legalButton: string;
}

const en: SmokeCopy = {
  view: TAB_LABELS.smoke.en,
  lead: "When wildfire smoke makes the air unhealthy, California has a rule for work. See what your employer must do at today’s air quality, and how to report a problem.",
  step1: "1. Today’s air near you",
  city: "Your city",
  chooseCity: "Choose a city",
  cityHint: "We get the readings for the whole county and pick the nearest air monitor on your device. Your city and your location are never sent.",
  reading: (n, band) => `PM2.5 air quality: ${n} (${band})`,
  readingWhere: (name, miles) => `At the ${name} monitor, about ${miles} ${miles === 1 ? "mile" : "miles"} from the city center.`,
  readingTime: (t) => `Reading time: ${t}.`,
  readingNone: "No air monitor near that city is reporting right now. Check AirNow.gov, or type the AQI below.",
  readingError: "We couldn’t get the air quality right now. You can still type the AQI below.",
  retry: "Try again",
  readingCaveat:
    "The rule goes by the current AQI for PM2.5 where you work (8 CCR §5141.1(a)). A monitor can be miles away, and smoke changes fast. Your employer must check at the start of each shift.",
  attribution: "Air quality data: U.S. EPA AirNow",
  step2: "2. The air quality at your work",
  aqi: "AQI for PM2.5 at your worksite",
  aqiHint: "Optional. If your employer or AirNow gives a number for where you work, type it here and we use it instead of the monitor.",
  aqiInvalid: "Type the AQI as a whole number, like 172.",
  needMore: "Choose a city or type the AQI for PM2.5 to see what your employer must do.",
  resultBelow: (n) => `At an AQI of ${n}, the wildfire smoke rule doesn’t apply yet`,
  resultCovered: (n) => `At an AQI of ${n}, your employer must:`,
  resultRequired: (n) => `At an AQI of ${n}, respirators are required. Your employer must:`,
  basisMonitor: "Based on the nearest monitor. Check the AQI where you work.",
  basisTyped: "Based on the AQI you typed.",
  belowText:
    "The rule starts when the AQI for PM2.5 is 151 or more. An N95 can still give you extra protection below that (8 CCR §5141.1 Appendix B(g)). People with asthma, heart or lung problems should take care at lower levels too.",
  at151Title: "At an AQI of 151 or more",
  over500Title: "Above an AQI of 500",
  next500: "Above 500, wearing a respirator becomes required, with a fit test and a medical evaluation.",
  exemptionsTitle: "Where the rule doesn’t apply",
  exemptionsLead: "Your employer doesn’t have to follow the rule for:",
  findTitle: "How to find the AQI for PM2.5",
  findText:
    "Cal/OSHA says the easiest way is AirNow.gov: type the ZIP code or city where you work. If you don’t have internet, ask your employer for the current AQI.",
  findAirNow: "AirNow.gov: air quality by ZIP code",
  findFire: "Fire and Smoke Map (AirNow)",
  healthTitle: "How smoke affects your health",
  emergency: "Trouble breathing or chest pain? Get medical help right away. In an emergency, call 911.",
  call911: "Call 911",
  reportTitle: "Report a smoke problem at work",
  reportLead: "File a complaint with the Cal/OSHA Modesto office by phone or email. Your name is kept confidential. The bilingual line answers questions.",
  email: "Email",
  address: "Address",
  rightsTitle: "Your rights",
  notAdvice: "This is general information, not legal advice. For help with your own situation, talk to a free legal service.",
  legalButton: "Find free legal help",
};

const es: SmokeCopy = {
  view: TAB_LABELS.smoke.es,
  lead: "Cuando el humo de los incendios hace que el aire no sea sano, California tiene una regla para el trabajo. Vea lo que su empleador debe hacer con la calidad del aire de hoy, y cómo reportar un problema.",
  step1: "1. El aire de hoy cerca de usted",
  city: "Su ciudad",
  chooseCity: "Elija una ciudad",
  cityHint: "Obtenemos las lecturas de todo el condado y elegimos en su aparato el monitor de aire más cercano. Su ciudad y su ubicación nunca se envían.",
  reading: (n, band) => `Calidad del aire por PM2.5: ${n} (${band})`,
  readingWhere: (name, miles) => `En el monitor de ${name}, a unas ${miles} ${miles === 1 ? "milla" : "millas"} del centro de la ciudad.`,
  readingTime: (t) => `Hora de la lectura: ${t}.`,
  readingNone: "Ningún monitor de aire cerca de esa ciudad está reportando ahora. Revise AirNow.gov, o escriba el AQI abajo.",
  readingError: "No pudimos obtener la calidad del aire en este momento. Todavía puede escribir el AQI abajo.",
  retry: "Intentar de nuevo",
  readingCaveat:
    "La regla se basa en el AQI actual de PM2.5 donde usted trabaja (8 CCR §5141.1(a)). Un monitor puede estar a varias millas, y el humo cambia rápido. Su empleador debe revisarlo al inicio de cada turno.",
  attribution: "Datos de calidad del aire: AirNow de la EPA de EE. UU.",
  step2: "2. La calidad del aire en su trabajo",
  aqi: "AQI de PM2.5 en su lugar de trabajo",
  aqiHint: "Opcional. Si su empleador o AirNow le da un número para donde trabaja, escríbalo aquí y lo usamos en lugar del monitor.",
  aqiInvalid: "Escriba el AQI como número entero, por ejemplo 172.",
  needMore: "Elija una ciudad o escriba el AQI de PM2.5 para ver lo que su empleador debe hacer.",
  resultBelow: (n) => `Con un AQI de ${n}, la regla del humo de incendios todavía no aplica`,
  resultCovered: (n) => `Con un AQI de ${n}, su empleador debe:`,
  resultRequired: (n) => `Con un AQI de ${n}, los respiradores son obligatorios. Su empleador debe:`,
  basisMonitor: "Según el monitor más cercano. Revise el AQI donde usted trabaja.",
  basisTyped: "Según el AQI que usted escribió.",
  belowText:
    "La regla empieza cuando el AQI de PM2.5 es 151 o más. Una N95 todavía le puede dar protección adicional por debajo de eso (8 CCR §5141.1 Apéndice B(g)). Las personas con asma o problemas del corazón o de los pulmones deben cuidarse también con niveles más bajos.",
  at151Title: "Con un AQI de 151 o más",
  over500Title: "Con un AQI de más de 500",
  next500: "Con más de 500, usar un respirador se vuelve obligatorio, con prueba de ajuste y evaluación médica.",
  exemptionsTitle: "Dónde no aplica la regla",
  exemptionsLead: "Su empleador no tiene que seguir la regla en estos casos:",
  findTitle: "Cómo encontrar el AQI de PM2.5",
  findText:
    "Cal/OSHA dice que la forma más fácil es AirNow.gov: escriba el código postal o la ciudad donde trabaja. Si no tiene internet, pídale a su empleador el AQI actual.",
  findAirNow: "AirNow.gov: calidad del aire por código postal",
  findFire: "Mapa de incendios y humo (AirNow)",
  healthTitle: "Cómo afecta el humo a su salud",
  emergency: "¿Dificultad para respirar o dolor de pecho? Busque atención médica de inmediato. En una emergencia, llame al 911.",
  call911: "Llamar al 911",
  reportTitle: "Reportar un problema de humo en el trabajo",
  reportLead: "Presente una queja ante la oficina de Cal/OSHA en Modesto por teléfono o correo electrónico. Su nombre se mantiene confidencial. La línea bilingüe contesta preguntas.",
  email: "Correo electrónico",
  address: "Dirección",
  rightsTitle: "Sus derechos",
  notAdvice: "Esta es información general, no asesoría legal. Para ayuda con su caso, hable con un servicio legal gratis.",
  legalButton: "Buscar ayuda legal gratis",
};

export const SMOKE_COPY: Record<Lang, SmokeCopy> = { en, es };
