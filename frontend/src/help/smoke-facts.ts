// Smoke-at-work facts with their citations, checked 2026-12-04 against the
// official Cal/OSHA regulation text (8 CCR §5141.1 and its Appendix B, and
// §5144 for required respirator use, on dir.ca.gov/title8), Cal/OSHA's
// wildfire page and its worker fact sheets (English and Spanish), and the
// Labor Code (read on california.public.law, which mirrors leginfo; leginfo
// blocks automated reads). Reused contacts (Cal/OSHA line, Modesto office,
// complaint page) were re-opened the same day.
//
// Spanish: the PM2.5 and AQI wording follows Cal/OSHA's Spanish worker fact
// sheet; the rest is our own translation.
import type { Fact } from "./facts";
import type { SourceRef } from "../components/help/ui";
import { HEAT_FACTS } from "./heat-facts";
import { factsById } from "./facts-by-id";

const DIR_5141_1 = "https://www.dir.ca.gov/title8/5141_1.html";
const DIR_5141_1B = "https://www.dir.ca.gov/title8/5141_1b.html";

export const SMOKE_CHECKED = "2026-12-04";

/** The two numbers the rule turns on (§5141.1(a)(1)(A), (f)(3)(A)-(B)). */
export const SMOKE_THRESHOLDS = {
  /** The rule covers a worksite when the current AQI for PM2.5 is 151 or greater. */
  coveredAt: 151,
  /** Above 500, respirator use is required (not only offered). */
  requiredOver: 500,
} as const;

/** The AQI categories in §5141.1(b) (from 40 CFR Part 58, App. G, Table 2). */
export const AQI_BANDS = [
  { max: 50, en: "Good", es: "Buena" },
  { max: 100, en: "Moderate", es: "Moderada" },
  { max: 150, en: "Unhealthy for sensitive groups", es: "Dañina para grupos sensibles" },
  { max: 200, en: "Unhealthy", es: "Dañina" },
  { max: 300, en: "Very unhealthy", es: "Muy dañina" },
  { max: 500, en: "Hazardous", es: "Peligrosa" },
] as const;

export const SMOKE_FACTS = {
  /** When the rule applies at all. */
  scope: [
    {
      id: "scope-aqi",
      cite: "8 CCR §5141.1(a)(1)",
      en: "The wildfire smoke rule applies when the current Air Quality Index (AQI) for PM2.5 (fine smoke particles) where you work is 151 or more, and your employer should expect that workers may be exposed to wildfire smoke. Only the AQI for PM2.5 counts, not the AQI for other pollutants.",
      es: "La regla del humo de incendios aplica cuando el Índice Actual de Calidad del Aire (AQI, por sus siglas en inglés) de PM2.5 (partículas finas del humo) donde usted trabaja es 151 o más, y su empleador debe anticipar que los trabajadores podrían estar expuestos al humo de incendios. Solo cuenta el AQI de PM2.5, no el de otros contaminantes.",
    },
    {
      id: "scope-check",
      cite: "8 CCR §5141.1(c)",
      en: "Your employer must check the AQI for PM2.5 at the start of each shift and again during the day as needed, for example on AirNow, the California Air Resources Board or the local air district, or by measuring at the worksite.",
      es: "Su empleador debe revisar el AQI de PM2.5 al inicio de cada turno y otra vez durante el día según sea necesario, por ejemplo en AirNow, en la Junta de Recursos del Aire de California o en el distrito local del aire, o midiendo en el lugar de trabajo.",
    },
  ] satisfies Fact[],

  /** Workplaces the rule doesn't cover (§5141.1(a)(2)). */
  exemptions: [
    {
      id: "x-building",
      cite: "8 CCR §5141.1(a)(2)(A)",
      en: "Enclosed buildings where the air is filtered by a mechanical ventilation system, and the employer keeps windows, doors and other openings closed (except to go in and out).",
      es: "Edificios cerrados donde el aire se filtra con un sistema de ventilación mecánico, y el empleador mantiene cerradas las ventanas, puertas y otras aberturas (excepto para entrar y salir).",
    },
    {
      id: "x-vehicle",
      cite: "8 CCR §5141.1(a)(2)(B)",
      en: "Enclosed vehicles where the air is filtered by a cabin air filter, with windows and doors kept closed (except to get in and out).",
      es: "Vehículos cerrados donde el aire se filtra con un filtro de cabina, con las ventanas y puertas cerradas (excepto para subir y bajar).",
    },
    {
      id: "x-measured",
      cite: "8 CCR §5141.1(a)(2)(C)",
      en: "The employer measures PM2.5 at the worksite (following the rule’s Appendix A) and shows it is below an AQI of 151.",
      es: "El empleador mide el PM2.5 en el lugar de trabajo (según el Apéndice A de la regla) y demuestra que está por debajo de un AQI de 151.",
    },
    {
      id: "x-hour",
      cite: "8 CCR §5141.1(a)(2)(D)",
      en: "Workers exposed to an AQI for PM2.5 of 151 or more for a total of one hour or less during a shift.",
      es: "Trabajadores expuestos a un AQI de PM2.5 de 151 o más por un total de una hora o menos durante el turno.",
    },
    {
      id: "x-firefighters",
      cite: "8 CCR §5141.1(a)(2)(E)",
      en: "Firefighters fighting wildland fires.",
      es: "Bomberos que combaten incendios forestales.",
    },
    {
      id: "x-emergency",
      cite: "8 CCR §5141.1(f)(4)",
      en: "Emergency work (rescue and evacuation, and utilities, communications and medical work directly helping emergency work or firefighting): only the rule about offering respirators applies, at any AQI of 151 or more.",
      es: "Trabajo de emergencia (rescate y evacuación, y servicios públicos, comunicaciones y trabajo médico que apoya directamente el trabajo de emergencia o el combate de incendios): solo aplica la regla de ofrecer respiradores, con cualquier AQI de 151 o más.",
    },
  ] satisfies Fact[],

  /** What the employer must do at AQI 151 or more. */
  at151: [
    {
      id: "tell",
      cite: "8 CCR §5141.1(d)(1)",
      en: "Tell workers the current AQI for PM2.5 and what protection is available, in a language and way they understand.",
      es: "Informar a los trabajadores el AQI actual de PM2.5 y qué protección hay disponible, en un idioma y de una manera que entiendan.",
    },
    {
      id: "speak-up",
      cite: "8 CCR §5141.1(d)(2)",
      en: "Encourage workers to report worse air, or symptoms like asthma attacks, trouble breathing or chest pain, without fear of punishment.",
      es: "Animar a los trabajadores a avisar si el aire empeora, o si tienen síntomas como ataques de asma, dificultad para respirar o dolor de pecho, sin temor a represalias.",
    },
    {
      id: "train",
      cite: "8 CCR §5141.1(e); Appendix B",
      en: "Training on the health effects of smoke, how to find the AQI, the employer’s protections, and how to use a respirator, in a language and way workers understand.",
      es: "Capacitación sobre los efectos del humo en la salud, cómo encontrar el AQI, las protecciones del empleador y cómo usar un respirador, en un idioma y de una manera que los trabajadores entiendan.",
    },
    {
      id: "filtered",
      cite: "8 CCR §5141.1(f)(1)",
      en: "When possible, lower the smoke workers breathe to below an AQI of 151, for example by moving work into buildings or vehicles with filtered air.",
      es: "Cuando sea posible, bajar el humo que respiran los trabajadores a menos de un AQI de 151, por ejemplo pasando el trabajo a edificios o vehículos con aire filtrado.",
    },
    {
      id: "work-changes",
      cite: "8 CCR §5141.1(f)(2)",
      en: "If that isn’t possible or isn’t enough: change the work when practical, like moving it to a place with cleaner air, changing schedules, lighter work, or more rest breaks.",
      es: "Si eso no es posible o no es suficiente: cambiar el trabajo cuando sea práctico, como pasarlo a un lugar con aire más limpio, cambiar los horarios, hacer el trabajo menos pesado, o dar más descansos.",
    },
    {
      id: "n95",
      cite: "8 CCR §5141.1(f)(3)(A)",
      en: "Give every worker enough respirators, such as N95 masks, and encourage workers to use them. They must be NIOSH-approved, and kept clean or replaced. At this level, wearing one is your choice, and no fit test or medical exam is required.",
      es: "Darle a cada trabajador suficientes respiradores, como mascarillas N95, y animarlos a usarlos. Deben estar aprobados por NIOSH, y mantenerse limpios o cambiarse. A este nivel, usarlo es su decisión, y no se requiere prueba de ajuste ni examen médico.",
    },
    {
      id: "not-masks",
      cite: "8 CCR §5141.1 Appendix B(g)(1)",
      en: "Surgical masks, scarves, T-shirts and bandanas don’t protect against wildfire smoke. An N95 is the minimum.",
      es: "Las mascarillas quirúrgicas, bufandas, camisetas y pañuelos no protegen contra el humo de incendios. Una N95 es lo mínimo.",
    },
  ] satisfies Fact[],

  /** Above AQI 500. */
  over500: [
    {
      id: "required",
      cite: "8 CCR §5141.1(f)(3)(B)",
      en: "Respirators are required, not only offered. The employer must provide respirators strong enough that the air inside them is below an AQI of 151.",
      es: "Los respiradores son obligatorios, no solo ofrecidos. El empleador debe dar respiradores con la protección suficiente para que el aire dentro de ellos esté por debajo de un AQI de 151.",
    },
    {
      id: "program",
      cite: "8 CCR §5141.1(f)(3)(B); §5144(c), (e), (f)",
      en: "Required respirators must be used under a written respiratory protection program, with a medical evaluation and a fit test with the same make, model and size of respirator.",
      es: "Los respiradores obligatorios se deben usar bajo un programa escrito de protección respiratoria, con una evaluación médica y una prueba de ajuste con la misma marca, modelo y tamaño de respirador.",
    },
  ] satisfies Fact[],

  /** Health effects (Appendix B(a)). */
  health: [
    {
      id: "h-effects",
      cite: "8 CCR §5141.1 Appendix B(a)",
      en: "Fine particles in smoke can irritate the lungs and cause coughing, phlegm, wheezing or trouble breathing. They can also cause worse problems, such as bronchitis, worse asthma and heart failure.",
      es: "Las partículas finas del humo pueden irritar los pulmones y causar tos, flema, silbido al respirar o dificultad para respirar. También pueden causar problemas más graves, como bronquitis, agudización del asma y insuficiencia cardíaca.",
    },
    {
      id: "h-risk",
      cite: "8 CCR §5141.1 Appendix B(a)",
      en: "People over 65 and people with heart or lung problems are the most likely to get seriously sick.",
      es: "Las personas mayores de 65 años y las que tienen problemas del corazón o de los pulmones tienen más probabilidad de enfermarse gravemente.",
    },
    {
      id: "h-doctor",
      cite: "8 CCR §5141.1 Appendix B(g)(5)",
      en: "If you have a heart or lung problem, ask your health care provider before using a respirator.",
      es: "Si tiene un problema del corazón o de los pulmones, consulte a su proveedor de salud antes de usar un respirador.",
    },
  ] satisfies Fact[],

  rights: [
    {
      id: "treatment",
      cite: "8 CCR §5141.1 Appendix B(b)",
      en: "If smoke makes you sick, your employer must let you get medical treatment and can’t punish you for it.",
      es: "Si el humo le enferma, su empleador debe dejarle buscar atención médica y no le puede castigar por eso.",
    },
    {
      id: "retaliation",
      cite: "Lab. Code §6310(a)",
      en: "It’s illegal to fire or punish you for complaining about safety, out loud or in writing, to your employer or to Cal/OSHA, or for using your safety rights.",
      es: "Es ilegal despedirle o castigarle por quejarse de la seguridad, en voz alta o por escrito, a su empleador o a Cal/OSHA, o por usar sus derechos de seguridad.",
    },
    {
      id: "one-year",
      cite: "Lab. Code §98.7(a)(1)",
      en: "If you are punished for complaining, you can file a retaliation complaint with the Labor Commissioner within 1 year.",
      es: "Si le castigan por quejarse, puede presentar una queja por represalias ante el Comisionado Laboral dentro de 1 año.",
    },
    ...factsById(HEAT_FACTS.rights, "status"),
  ] satisfies Fact[],

  /** Where Cal/OSHA says to look up the AQI (Appendix B(c)). */
  airNow: { url: "https://www.airnow.gov/", fireUrl: "https://fire.airnow.gov/" },

  sources: [
    { label: "8 CCR §5141.1: Protection from wildfire smoke (Cal/OSHA)", url: DIR_5141_1 },
    { label: "8 CCR §5141.1, Appendix B: information employees must get", url: DIR_5141_1B },
    { label: "8 CCR §5144: Respiratory protection", url: "https://www.dir.ca.gov/title8/5144.html" },
    { label: "Cal/OSHA: worker health and safety in wildfire regions", url: "https://www.dir.ca.gov/dosh/Worker-Health-and-Safety-in-Wildfire-Regions.html" },
    { label: "Cal/OSHA fact sheet: workers exposed to wildfire smoke (PDF)", url: "https://www.dir.ca.gov/dosh/wildfire/Protecting-workers-from-Wildfire-Smoke-Workers-fs.pdf" },
    { label: "Cal/OSHA hoja informativa: empleados expuestos al humo de incendios (PDF, en español)", url: "https://www.dir.ca.gov/dosh/wildfire/Spanish/Protecting-workers-from-Wildfire-Smoke-Workers-SPANISH-fs.pdf" },
    { label: "Cal/OSHA news release 2026-79 (bilingual line)", url: "https://dir.ca.gov/DIRNews/2026/2026-79.html" },
    { label: "Cal/OSHA: how to file a complaint", url: "https://www.dir.ca.gov/dosh/Complaint.htm" },
    { label: "Cal/OSHA district offices", url: "https://www.dir.ca.gov/dosh/districtoffices.htm" },
    { label: "Labor Code §6310 (safety retaliation)", url: "https://california.public.law/codes/labor_code_section_6310" },
    { label: "Labor Code §98.7 (retaliation complaints, 1 year)", url: "https://california.public.law/codes/labor_code_section_98.7" },
    { label: "Labor Code §1171.5 (immigration status)", url: "https://california.public.law/codes/labor_code_section_1171.5" },
    { label: "AirNow (U.S. EPA): current air quality", url: "https://www.airnow.gov/" },
    { label: "Air quality monitor readings: AirNow current monitors (Esri Living Atlas)", url: "https://services.arcgis.com/cJ9YHowT8TU7DUyn/arcgis/rest/services/Air_Now_Current_Monitors_Ozone_and_PM/FeatureServer/0" },
  ] satisfies SourceRef[],
};
