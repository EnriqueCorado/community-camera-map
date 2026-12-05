// "Is my water safe?": how to find your water system and its test results,
// what the State Water Board's Failing / At-Risk ratings mean (and don't),
// what boil-water and do-not-drink notices mean, private wells (free testing,
// nitrate, renters' rights under AB 2454), and who to call. Researched
// 2026-12-04, every fact from the State Water Board, Stanislaus County or the
// programs' listings in the State Water Board's Well Testing Program Directory
// (June 2026). Not legal advice.
//
// RE-CHECK by WATER_RECHECK (upkeep.ts tracks it):
//  - the Well Testing Program Directory (docs/well-testing-program-directory.xlsx):
//    Stanislaus programs, phones and emails (Valley Water Collaborative and
//    Self-Help Enterprises);
//  - the DDW district office map (Stockton District 10 phone and address);
//  - the boil-water and do-not-use notice templates and the Unsafe Water
//    Notice Guidance; the AB 2454 page; the yearly report (CCR) deadline.
// Unverified and left out: the county's USGS well-sampling flyer (a research
// study; staff names, no date), the Valley Water Collaborative's own site
// (it refuses automated readers; its listing in the state's directory is used).
import type { Fact } from "./facts";
import type { Bilingual } from "./letter-types";
import type { SourceRef } from "../components/help/ui";

export const WATER_CHECKED = "2026-12-04";
export const WATER_RECHECK = "2027-06-04";

const DIRECTORY = "https://www.waterboards.ca.gov/drinking_water/certlic/drinkingwater/docs/well-testing-program-directory.xlsx";
const AB2454 = "https://www.waterboards.ca.gov/drinking_water/certlic/drinkingwater/private-domestic-well-testing.html";
const CCR = "https://www.waterboards.ca.gov/drinking_water/certlic/drinkingwater/CCR.html";
const LOOKUP = "https://gispublic.waterboards.ca.gov/portal/apps/experiencebuilder/experience/?id=7f249a13de9f48e084167e1ed783278b";
const DWW = "https://sdwis.waterboards.ca.gov/PDWW/";
const NEEDS_2026 =
  "https://publish.data.ca.gov/dataset/ef20c688-98b6-4243-81b1-0aa42e940433/resource/05f23e58-820c-4f86-abc4-f873192c99d4/download/2026-drinking-water-needs-assessment.pdf";
const SAFER_DATA = "https://data.ca.gov/dataset/safer-failing-and-at-risk-drinking-water-systems";
const NOTICE_GUIDE = "https://www.waterboards.ca.gov/drinking_water/certlic/drinkingwater/docs/2023/guidance-unsafe-water-notices.pdf";
const NOTICES = "https://www.waterboards.ca.gov/drinking_water/certlic/drinkingwater/Notices.html";
const BOIL = "https://www.waterboards.ca.gov/drinking_water/certlic/drinkingwater/documents/notices/boil_water_notice.docx";
const DO_NOT_USE = "https://www.waterboards.ca.gov/drinking_water/certlic/drinkingwater/documents/notices/donotusenotice.docx";
const NITRATE = "https://www.waterboards.ca.gov/water_issues/programs/gama/docs/coc_nitrate.pdf";
const DISTRICTS = "https://www.waterboards.ca.gov/drinking_water/programs/documents/ddwem/DDWdistrictofficesmap.pdf";
const COUNTY_EH = "https://www.stancounty.com/er/environmentalhealth/";
const COUNTY_WATER = "https://www.stancounty.com/er/environmentalhealth/water-program.shtm";
const COUNTY_LABS = "https://www.stancounty.com/er/environmentalhealth/pdf/Water-Analyses-Labs.pdf";
const COUNTY_ER = "https://www.stancounty.com/er/";
const MZ = "https://www.waterboards.ca.gov/cvsalts/nitrate_mz/modesto_turlock_mz/";
const SHE = "https://www.selfhelpenterprises.org/programs/community-development/safe-drinking-water/";
const SAFER = "https://www.waterboards.ca.gov/safer/";

export const WATER_FACTS = {
  /** City water or a water company: which system, and its test results. */
  find: [
    {
      id: "find-bill",
      cite: "Self-Help Enterprises: How to know if my water is safe?",
      en: "First find out where your water comes from: a public water system (a city, district, water company, mobile home park or school system) or a private well. If you pay a water bill, the system's name is on it. Renters can ask the landlord or manager. People on a public water system get water quality information from their water provider.",
      es: "Primero averigüe de dónde viene su agua: de un sistema público de agua (una ciudad, distrito, compañía de agua, parque de casas móviles o el sistema de una escuela) o de un pozo privado. Si paga una factura de agua, el nombre del sistema aparece en ella. Si renta, pregunte al dueño o al administrador. Quienes reciben agua de un sistema público obtienen la información sobre la calidad del agua de su proveedor.",
    },
    {
      id: "find-lookup",
      cite: "State Water Board: Drinking Water Supply Service Area Lookup Tool",
      en: "Not sure which system serves an address? The State Water Board's service area lookup tool shows it on a map. On this map, turn on “Water system service areas”.",
      es: "¿No sabe qué sistema le da servicio a una dirección? La herramienta de búsqueda de áreas de servicio de la Junta Estatal del Agua lo muestra en un mapa. En este mapa, active “Áreas de servicio de agua potable”.",
    },
    {
      id: "find-ccr",
      cite: "State Water Board: Consumer Confidence Reports",
      en: "Every year by July 1, your water system must give its customers a water quality report (a “Consumer Confidence Report”) for the year before: what was found in the water and how it compares with the limits. If you didn't get it, ask your water system for it.",
      es: "Cada año, a más tardar el 1 de julio, su sistema de agua tiene que dar a sus clientes un informe de la calidad del agua (un “Consumer Confidence Report”) del año anterior: qué se encontró en el agua y cómo se compara con los límites. Si no lo recibió, pídaselo a su sistema de agua.",
    },
    {
      id: "find-dww",
      cite: "State Water Board: Drinking Water Watch",
      en: "Drinking Water Watch, the State Water Board's public database, lets you search for any public water system by name or county and see its sample (test) results.",
      es: "Drinking Water Watch, la base de datos pública de la Junta Estatal del Agua, le permite buscar cualquier sistema público de agua por nombre o por condado y ver los resultados de sus muestras (pruebas).",
    },
  ],
  /** The State Water Board's SAFER ratings, and what they don't mean. */
  risk: [
    {
      id: "risk-failing",
      cite: "State Water Board: 2026 Drinking Water Needs Assessment (glossary)",
      en: "Failing: the State Water Board's SAFER program puts a water system on its Failing list when it is out of compliance or keeps failing to meet drinking water standards. The list covers community water systems and water systems that serve schools and daycares.",
      es: "Falla: el programa SAFER de la Junta Estatal del Agua pone un sistema de agua en su lista de sistemas que fallan cuando no cumple o no cumple una y otra vez las normas del agua potable. La lista incluye los sistemas comunitarios de agua y los sistemas que dan agua a escuelas y guarderías.",
    },
    {
      id: "risk-at-risk",
      cite: "State Water Board: 2026 Drinking Water Needs Assessment",
      en: "At-Risk: the system's scores in the state's yearly Risk Assessment are among the highest. The scores look at water quality, having enough water, how affordable the water is, and how well the system is run and funded. The state also marks some systems “Potentially At-Risk”.",
      es: "En riesgo: los puntajes del sistema en la Evaluación de Riesgos anual del estado están entre los más altos. Los puntajes miden la calidad del agua, si alcanza el agua, qué tan accesible es su costo, y qué tan bien se maneja y financia el sistema. El estado también marca algunos sistemas como “Posiblemente en riesgo”.",
    },
    {
      id: "risk-not-a-test",
      cite: "State Water Board: SAFER program",
      en: "A Failing or At-Risk rating is not a test of the water at your tap today. It means higher risk. Ask your water system for its latest test results and any notices, and read its yearly water quality report. If you are worried, you can also have your tap water tested by a certified lab.",
      es: "Un nivel de “falla” o “en riesgo” no es una prueba del agua de su llave hoy. Quiere decir que hay más riesgo. Pida a su sistema de agua sus resultados más recientes y cualquier aviso, y lea su informe anual de calidad del agua. Si le preocupa, también puede hacer analizar el agua de su llave en un laboratorio certificado.",
    },
    {
      id: "risk-help",
      cite: "State Water Board: SAFER program",
      en: "For people facing water quality problems, temporary replacement water, such as bottled or hauled water, may be available while the water system works on a lasting fix.",
      es: "Para las personas con problemas de calidad del agua, puede haber agua de reemplazo temporal, como agua embotellada o acarreada, mientras el sistema de agua trabaja en una solución duradera.",
    },
  ],
  /** Boil water, do not drink, do not use. */
  notices: [
    {
      id: "notice-boil",
      cite: "State Water Board: Unsafe Water Notice Guidance (Feb. 2023); Boil Water Notice template",
      en: "Boil Water Notice: there may be germs (like bacteria) in the water, and boiling makes it safe. Bring the water to a rolling boil for 1 minute and let it cool, or use bottled water, for drinking, brushing teeth and preparing food until the system says it's over.",
      es: "Aviso de hervir el agua: puede haber microbios (como bacterias) en el agua, y hervirla la hace segura. Hierva el agua a borbotones durante 1 minuto y déjela enfriar, o use agua embotellada, para tomar, lavarse los dientes y preparar comida hasta que el sistema diga que ya pasó.",
    },
    {
      id: "notice-bleach",
      cite: "State Water Board: Boil Water Notice template",
      en: "Can't boil water? For clear water, mix 8 drops (1/8 teaspoon) of unscented household liquid bleach into 1 gallon of water. For cloudy water, filter it through a clean cloth first and use 16 drops (1/4 teaspoon). Mix well and let it stand 30 minutes before using.",
      es: "¿No puede hervir el agua? Para agua clara, mezcle 8 gotas (1/8 de cucharadita) de cloro líquido de uso doméstico sin olor en 1 galón de agua. Para agua turbia, primero cuélela con un trapo limpio y use 16 gotas (1/4 de cucharadita). Mezcle bien y déjela reposar 30 minutos antes de usarla.",
    },
    {
      id: "notice-do-not-drink",
      cite: "State Water Board: Unsafe Water Notice Guidance (Feb. 2023)",
      en: "Do Not Drink Notice: something is in the water that boiling or disinfecting can't make safe. Don't drink it and don't try to fix it by boiling: use bottled water. A boil-water notice is never used for high nitrate, because boiling doesn't remove it.",
      es: "Aviso de no tomar el agua: hay algo en el agua que no se quita hirviéndola ni desinfectándola. No la tome ni trate de arreglarla hirviéndola: use agua embotellada. Para el nitrato alto nunca se da un aviso de hervir el agua, porque hervirla no lo quita.",
    },
    {
      id: "notice-do-not-boil",
      cite: "State Water Board: Unsafe Water Notice Guidance (Feb. 2023)",
      en: "Do Not Drink / Do Not Boil: don't drink the water and don't boil it, because the water or the steam from boiling it can harm your health.",
      es: "No tomar / no hervir: no tome el agua ni la hierva, porque el agua o el vapor al hervirla pueden dañar su salud.",
    },
    {
      id: "notice-do-not-use",
      cite: "State Water Board: Do Not Use notice template",
      en: "Do Not Use Notice: don't use tap water for anything. Use only bottled water for drinking (including baby formula and juice), brushing teeth, washing dishes, making ice, cooking and bathing. Boiling, freezing, filtering, adding bleach or letting the water stand will not make it safe.",
      es: "Aviso de no usar el agua: no use el agua de la llave para nada. Use solo agua embotellada para tomar (también para la fórmula del bebé y los jugos), lavarse los dientes, lavar los trastes, hacer hielo, cocinar y bañarse. Hervirla, congelarla, filtrarla, echarle cloro o dejarla reposar no la hace segura.",
    },
    {
      id: "notice-until",
      cite: "22 CCR §64463.1; State Water Board: Unsafe Water Notice Guidance",
      en: "A water system must notify the people it serves within 24 hours of learning about a problem that is an immediate risk to health. Follow the notice until the system sends a cancellation (“problem corrected”) notice. Share it with neighbors who may not have gotten it.",
      es: "Un sistema de agua tiene que avisar a las personas a las que da servicio dentro de las 24 horas después de enterarse de un problema que es un riesgo inmediato para la salud. Siga el aviso hasta que el sistema mande un aviso de cancelación (“problema corregido”). Compártalo con los vecinos que quizá no lo recibieron.",
    },
  ],
  /** A home with its own private well. */
  wells: [
    {
      id: "well-owner",
      cite: "State Water Board: Rental Property Domestic Well Testing (AB 2454)",
      en: "Private household wells have been largely unregulated: no agency tests your well water for you. A state-certified lab can test it (the county keeps a list), or you may qualify for free testing.",
      es: "Los pozos privados de las casas casi no han estado regulados: ninguna agencia analiza por usted el agua de su pozo. Un laboratorio certificado por el estado puede analizarla (el condado tiene una lista), o quizá califique para pruebas gratis.",
    },
    {
      id: "well-free-vwc",
      cite: "State Water Board: Well Testing Program Directory (June 2026)",
      en: "Free well testing: the Valley Water Collaborative tests private household wells in Stanislaus County's Modesto, Turlock, Delta-Mendota and Eastern San Joaquin groundwater basins, and offers replacement drinking water if the test finds a problem it covers. Call (209) 750-3867 or email contact@valleywaterc.org.",
      es: "Pruebas gratis del pozo: el Valley Water Collaborative analiza pozos privados de casas en las cuencas de agua subterránea de Modesto, Turlock, Delta-Mendota y Eastern San Joaquin del condado de Stanislaus, y ofrece agua potable de reemplazo si la prueba encuentra un problema que el programa cubre. Llame al (209) 750-3867 o escriba a contact@valleywaterc.org.",
    },
    {
      id: "well-free-she",
      cite: "State Water Board: Well Testing Program Directory (June 2026)",
      en: "Self-Help Enterprises offers well testing anywhere in Stanislaus County (559-802-1289, waterwells@selfhelpenterprises.org), and help with bottled water (559-802-1284), water filters or treatment (559-802-1285), and a dry or broken well (559-802-1685). Most programs give replacement water only if a specific contaminant is found: ask what you qualify for.",
      es: "Self-Help Enterprises ofrece pruebas del pozo en todo el condado de Stanislaus (559-802-1289, waterwells@selfhelpenterprises.org), y ayuda con agua embotellada (559-802-1284), filtros o tratamiento del agua (559-802-1285), y con un pozo seco o descompuesto (559-802-1685). La mayoría de los programas dan agua de reemplazo solo si se encuentra un contaminante específico: pregunte para qué califica.",
    },
    {
      id: "well-nitrate",
      cite: "State Water Board: Groundwater Fact Sheet, Nitrate",
      en: "Nitrate is a common problem in well water. The limit for drinking water is 10 mg/L (as nitrogen). Babies under 6 months are at the most risk (“blue baby” syndrome): a baby with shortness of breath or blue skin around the eyes and mouth needs medical care right away. Pregnant women should also make sure their water is below the limit.",
      es: "El nitrato es un problema común en el agua de pozo. El límite para el agua potable es 10 mg/L (como nitrógeno). Los bebés de menos de 6 meses corren el mayor riesgo (síndrome del “bebé azul”): un bebé con falta de aire o la piel azulada alrededor de los ojos y la boca necesita atención médica de inmediato. Las mujeres embarazadas también deben asegurarse de que su agua esté por debajo del límite.",
    },
    {
      id: "well-nitrate-boil",
      cite: "State Water Board: Groundwater Fact Sheet, Nitrate",
      en: "Boiling, water softeners and ordinary filters do not lower nitrate. Use bottled water, or ask about a treatment system that removes it, such as reverse osmosis.",
      es: "Hervir el agua, los suavizadores de agua y los filtros comunes no bajan el nitrato. Use agua embotellada, o pregunte por un sistema de tratamiento que lo quite, como la ósmosis inversa.",
    },
    {
      id: "well-flood",
      cite: "Stanislaus County Environmental Resources",
      en: "If your well was flooded, don't use the water: people who drink or wash with water from a flooded well risk getting sick. Have it tested first.",
      es: "Si su pozo se inundó, no use el agua: las personas que toman o se lavan con agua de un pozo inundado pueden enfermarse. Primero hágala analizar.",
    },
  ],
  /** Renting a home with a private well (AB 2454). Not legal advice. */
  renters: [
    {
      id: "well-renters",
      cite: "State Water Board: Rental Property Domestic Well Testing (AB 2454, 2024)",
      en: "Renting a home that gets water from a private well? If the well is inside the area of a free testing program funded or regulated by the State Water Board, the owner must test it through that program, share the results with tenants within 10 days, and provide safe drinking water if the results are over a drinking water standard and the program offers free replacement water. The owner can't charge you, or raise the rent or any fee, for the testing or the safe water.",
      es: "¿Renta una casa que recibe agua de un pozo privado? Si el pozo está dentro del área de un programa de pruebas gratis financiado o regulado por la Junta Estatal del Agua, el dueño tiene que analizarlo por medio de ese programa, compartir los resultados con los inquilinos dentro de 10 días, y dar agua potable segura si los resultados pasan una norma del agua potable y el programa ofrece agua de reemplazo gratis. El dueño no puede cobrarle, ni subirle la renta ni ningún cargo, por las pruebas o el agua segura.",
    },
  ],
} satisfies Record<string, Fact[]>;

export interface WaterContact {
  name: Bilingual;
  phone?: string;
  email?: string;
  address?: string;
  hours?: Bilingual;
  note?: Bilingual;
  url: string;
}

export const WATER_CONTACTS = {
  vwc: {
    name: { en: "Valley Water Collaborative (free well testing: Modesto, Turlock, Delta-Mendota and Eastern San Joaquin basins)", es: "Valley Water Collaborative (pruebas gratis del pozo: cuencas de Modesto, Turlock, Delta-Mendota y Eastern San Joaquin)" },
    phone: "(209) 750-3867",
    email: "contact@valleywaterc.org",
    url: MZ,
  },
  she: {
    name: { en: "Self-Help Enterprises (well testing, bottled water, filters, dry wells)", es: "Self-Help Enterprises (pruebas del pozo, agua embotellada, filtros, pozos secos)" },
    phone: "559-802-1289",
    email: "waterwells@selfhelpenterprises.org",
    note: { en: "Bottled water: 559-802-1284. Filters and treatment: 559-802-1285. Dry or broken well: 559-802-1685.", es: "Agua embotellada: 559-802-1284. Filtros y tratamiento: 559-802-1285. Pozo seco o descompuesto: 559-802-1685." },
    url: SHE,
  },
  ddw: {
    name: { en: "State Water Board, Division of Drinking Water, Stockton District (oversees larger water systems in Stanislaus County)", es: "Junta Estatal del Agua, División de Agua Potable, Distrito de Stockton (supervisa los sistemas de agua más grandes del condado de Stanislaus)" },
    phone: "(209) 948-7696",
    address: "3021 Reynolds Ranch Pkwy., Suite 260, Lodi, CA 95240",
    url: DISTRICTS,
  },
  county: {
    name: { en: "Stanislaus County Environmental Health (small water systems, wells, list of certified labs)", es: "Salud Ambiental del Condado de Stanislaus (sistemas de agua pequeños, pozos, lista de laboratorios certificados)" },
    phone: "(209) 525-6700",
    address: "3800 Cornucopia Way, Suite C, Modesto, CA 95358",
    hours: { en: "Mon–Fri 8 a.m.–4:30 p.m.", es: "lunes a viernes 8 a. m.–4:30 p. m." },
    url: COUNTY_WATER,
  },
  safer: {
    name: { en: "State Water Board SAFER program (help for communities and well owners)", es: "Programa SAFER de la Junta Estatal del Agua (ayuda para comunidades y dueños de pozos)" },
    phone: "(916) 445-5615",
    email: "SAFER@waterboards.ca.gov",
    url: AB2454,
  },
} satisfies Record<string, WaterContact>;

/** Lookups the tool links to (not facts). */
export const WATER_LINKS = {
  lookup: LOOKUP,
  dww: DWW,
  ccr: CCR,
  labs: COUNTY_LABS,
  directory: DIRECTORY,
} as const;

/** Map layers the tool can turn on (backend names). */
export const WATER_LAYERS = ["water-systems", "drinking-water-violations", "ca-water-systems-at-risk", "ca-dry-wells"] as const;
export type WaterLayer = (typeof WATER_LAYERS)[number];

export const WATER_SOURCES: SourceRef[] = [
  { label: "State Water Board: Well Testing Program Directory (Stanislaus programs; last updated June 2026; Excel)", url: DIRECTORY },
  { label: "State Water Board: Rental Property Domestic Well Testing Requirements (AB 2454)", url: AB2454 },
  { label: "State Water Board: Consumer Confidence Reports (yearly water quality reports)", url: CCR },
  { label: "State Water Board: Drinking Water Supply Service Area Lookup Tool", url: LOOKUP },
  { label: "State Water Board: Drinking Water Watch", url: DWW },
  { label: "State Water Board: 2026 Drinking Water Needs Assessment (PDF)", url: NEEDS_2026 },
  { label: "State Water Board: SAFER Failing and At-Risk Drinking Water Systems (data.ca.gov)", url: SAFER_DATA },
  { label: "State Water Board: SAFER program", url: SAFER },
  { label: "State Water Board: Unsafe Water Notice Guidance, February 2023 (PDF)", url: NOTICE_GUIDE },
  { label: "State Water Board: Templates for Public Notification (boil water, do not drink, do not use)", url: NOTICES },
  { label: "State Water Board: Boil Water Notice template (Word)", url: BOIL },
  { label: "State Water Board: Do Not Use notice template (Word)", url: DO_NOT_USE },
  { label: "State Water Board: Groundwater Fact Sheet, Nitrate (PDF)", url: NITRATE },
  { label: "State Water Board: Division of Drinking Water district offices (effective December 2026; PDF)", url: DISTRICTS },
  { label: "Central Valley Water Board: Modesto and Turlock (Valley Water Collaborative) Management Zone", url: MZ },
  { label: "Self-Help Enterprises: Safe drinking water", url: SHE },
  { label: "Stanislaus County Environmental Health", url: COUNTY_EH },
  { label: "Stanislaus County Environmental Health: Water program", url: COUNTY_WATER },
  { label: "Stanislaus County: Water analysis labs for private water systems (PDF)", url: COUNTY_LABS },
  { label: "Stanislaus County Environmental Resources (flooded wells)", url: COUNTY_ER },
];
