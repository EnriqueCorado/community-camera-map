// "Ready to evacuate" facts, checked 2026-12-04:
//  - Stanislaus County Emergency Services (oes.stancounty.gov: StanAware
//    alerts, the public information map, address and phone). The site blocks
//    automated reads; it was read in a browser.
//  - Cal OES's standard statewide evacuation terminology (CalAlerts site),
//    and CalAlerts' county sign-up list (Stanislaus links to StanAware's
//    Everbridge sign-up).
//  - Ready.gov (FEMA) "Build a Kit" and "Make a Plan", English and Spanish.
//  - The county's public information map (ArcGIS web map "Stanislaus County
//    Emergency Information Map"): it has Evacuation Order Area and Evacuation
//    Warning Area layers. We found no sign that Stanislaus uses Genasys
//    Protect pre-planned zones, so the tool doesn't mention it.
//
// Spanish: the go-bag items follow Ready.gov's Spanish page (ready.gov/es/kit);
// the Cal OES terms are our own translation (Cal OES publishes them in English).
import type { Fact } from "./facts";
import type { PlaceInfo } from "../landing/tools";
import type { SourceRef } from "../components/help/ui";

export const EVAC_CHECKED = "2026-12-04";

export const OES_URL = "https://oes.stancounty.gov/";
export const STANAWARE_URL = "https://oes.stancounty.gov/stanemergency/register-for-alerts";
export const COUNTY_MAP_URL = "https://experience.arcgis.com/experience/a449f23a5a194455be92e3585e7f17e5";

export const EVAC_FACTS = {
  /** Cal OES standard terms: what an alert means. */
  terms: [
    {
      id: "order",
      cite: "Cal OES standard evacuation terminology",
      en: "Evacuation Order: an immediate threat to life. This is a lawful order to leave now. The area is closed to the public.",
      es: "Orden de evacuación (Evacuation Order): una amenaza inmediata a la vida. Es una orden legal de salir ahora. El área está cerrada al público.",
    },
    {
      id: "warning",
      cite: "Cal OES standard evacuation terminology",
      en: "Evacuation Warning: a possible threat to life or property. People who need more time to leave, and people with pets or livestock, should leave now.",
      es: "Aviso de evacuación (Evacuation Warning): una posible amenaza a la vida o a la propiedad. Las personas que necesitan más tiempo para salir, y las que tienen mascotas o ganado, deben salir ahora.",
    },
    {
      id: "shelter",
      cite: "Cal OES standard evacuation terminology",
      en: "Shelter in Place: go indoors. Shut and lock doors and windows. Be ready to manage on your own until further notice, or until emergency workers tell you what to do.",
      es: "Refugiarse en el lugar (Shelter in Place): entre a un edificio. Cierre las puertas y ventanas con llave. Esté listo para arreglárselas solo hasta nuevo aviso, o hasta que el personal de emergencia le diga qué hacer.",
    },
    {
      id: "lifted",
      cite: "Cal OES standard evacuation terminology",
      en: "Evacuation Order Lifted: the official announcement that people may return to an area that was under evacuation.",
      es: "Orden de evacuación levantada (Evacuation Order Lifted): el anuncio oficial de que se puede regresar a un área que estaba bajo evacuación.",
    },
  ] satisfies Fact[],

  alerts: [
    {
      id: "stanaware",
      cite: "Stanislaus County Emergency Services",
      en: "StanAware is the county’s emergency alert system. In a large emergency, the county can reach homes and businesses in the affected area by phone call, text or email. Sign up to add your cell phone and email.",
      es: "StanAware es el sistema de alertas de emergencia del condado. En una emergencia grande, el condado puede comunicarse con las casas y negocios del área afectada por llamada, mensaje de texto o correo electrónico. Inscríbase para agregar su celular y su correo.",
    },
    {
      id: "supplement",
      cite: "Stanislaus County Emergency Services",
      en: "The county says its alerts add to, and don’t replace, TV, radio, social media and other sources, and that sometimes it may not be able to reach you directly. Have more than one way to get alerts.",
      es: "El condado dice que sus alertas se suman a la televisión, la radio, las redes sociales y otras fuentes, y no las reemplazan, y que a veces quizás no pueda comunicarse con usted directamente. Tenga más de una forma de recibir alertas.",
    },
    {
      id: "work-county",
      cite: "Cal OES (CalAlerts)",
      en: "If you work in a different county than you live in, you can sign up for alerts in both.",
      es: "Si trabaja en un condado distinto al condado donde vive, puede inscribirse para recibir alertas en los dos.",
    },
    {
      id: "map",
      cite: "Stanislaus County Emergency Services",
      en: "During an emergency, the county’s public information map shows evacuation order and warning areas, shelters, sandbag sites and road closures.",
      es: "Durante una emergencia, el mapa de información pública del condado muestra las áreas con orden o aviso de evacuación, los refugios, los lugares de costales de arena y los cierres de caminos.",
    },
  ] satisfies Fact[],

  plan: [
    {
      id: "meet",
      cite: "Ready.gov: Make a plan",
      en: "Choose a family meeting place that is familiar and easy to find.",
      es: "Establezca un lugar de encuentro de la familia que sea conocido y fácil de encontrar.",
    },
    {
      id: "questions",
      cite: "Ready.gov: Make a plan",
      en: "Decide how you will get alerts, where you will shelter, your evacuation route, and how your household will stay in touch.",
      es: "Decida cómo recibirá las alertas, dónde se refugiará, cuál es su ruta de evacuación y cómo se comunicará su familia.",
    },
    {
      id: "needs",
      cite: "Ready.gov: Make a plan",
      en: "Plan for each person’s needs: medicines and medical equipment, disabilities and the devices they use, the languages they speak, and pets.",
      es: "Planee según las necesidades de cada persona: medicamentos y equipo médico, discapacidades y los aparatos que usan, los idiomas que hablan, y las mascotas.",
    },
    {
      id: "meds",
      cite: "Ready.gov: Build a kit",
      en: "In an emergency it can be hard to refill a prescription or find an open pharmacy. Keep your prescriptions, other medicines and vitamins organized and ready to take.",
      es: "En una emergencia puede ser difícil volver a surtir una receta o encontrar una farmacia abierta. Tenga sus recetas, otros medicamentos y vitaminas organizados y listos para llevar.",
    },
    {
      id: "practice",
      cite: "Ready.gov: Make a plan",
      en: "Practice your plan with your household.",
      es: "Practique su plan con su familia.",
    },
  ] satisfies Fact[],

  county: {
    name: { en: "Stanislaus County Emergency Services (Office of Emergency Services)", es: "Servicios de Emergencia del Condado de Stanislaus (Oficina de Servicios de Emergencia)" },
    phone: "(209) 552-3600",
    address: "3705 Oakdale Rd., Modesto, CA 95357",
    url: OES_URL,
  } satisfies PlaceInfo,

  sources: [
    { label: "Stanislaus County Emergency Services", url: OES_URL },
    { label: "StanAware: register for alerts (Stanislaus County)", url: STANAWARE_URL },
    { label: "Stanislaus County public information map (evacuation areas, shelters, road closures)", url: COUNTY_MAP_URL },
    { label: "Cal OES: standard statewide evacuation terminology", url: "https://www.calalerts.caloes.ca.gov/evacuations.html" },
    { label: "Cal OES: sign up for alerts in your county", url: "https://www.calalerts.caloes.ca.gov/signup.html" },
    { label: "Ready.gov: Build a kit", url: "https://www.ready.gov/kit" },
    { label: "Ready.gov: Prepare un kit (en español)", url: "https://www.ready.gov/es/kit" },
    { label: "Ready.gov: Make a plan", url: "https://www.ready.gov/plan" },
    { label: "Ready.gov: Haga un plan (en español)", url: "https://www.ready.gov/es/haga-un-plan" },
  ] satisfies SourceRef[],
};
