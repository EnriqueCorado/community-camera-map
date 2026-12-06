// "Hurt at work" (workers' compensation) facts with their citations, checked
// 2026-12-04 against the Labor Code (read on california.public.law, which
// mirrors leginfo; leginfo blocks automated reads), the official DWC 1 claim
// form and notice (English and Spanish, Rev. 1/1/2016, from dir.ca.gov), and
// the DWC Information & Assistance page (office list dated January 2026).
//
// Spanish: the claim-form, medical-care, lost-wages and §132a lines follow the
// official Spanish text of the DWC 1; the rest is our own translation.
import type { Fact } from "./facts";
import type { PlaceInfo } from "../landing/tools";
import type { SourceRef } from "../components/help/ui";

const LAB = (s: string) => `https://california.public.law/codes/labor_code_section_${s}`;

export const INJURY_CHECKED = "2026-12-04";

export const DWC1_URL = "https://www.dir.ca.gov/dwc/DWCForm1.pdf";

export const INJURY_FACTS = {
  /** Step by step, in order. */
  steps: [
    {
      id: "tell",
      cite: "Lab. Code §5400",
      en: "Tell your employer about the injury right away, in writing if you can. The law sets 30 days after the injury for written, signed notice to the employer.",
      es: "Avísele a su empleador de la lesión de inmediato, por escrito si puede. La ley fija 30 días después de la lesión para darle al empleador un aviso por escrito y firmado.",
    },
    {
      id: "knowledge",
      cite: "Lab. Code §5402(a), §5403",
      en: "If your boss, a foreman or a supervisor already knows about the injury, that counts as notice. Missing the 30 days doesn’t end your claim if the employer wasn’t misled or harmed by the delay, but don’t wait.",
      es: "Si su jefe, un mayordomo o un supervisor ya sabe de la lesión, eso cuenta como aviso. No cumplir los 30 días no termina su reclamo si el empleador no fue engañado ni perjudicado por la demora, pero no espere.",
    },
    {
      id: "form",
      cite: "Lab. Code §5401(a)",
      en: "Within one working day after learning of an injury that needs more than first aid or causes you to miss work after that shift, your employer must give you (in person or by first-class mail) the claim form, DWC 1, with a notice about your possible benefits.",
      es: "Dentro de un día hábil después de saber de una lesión que necesita más que primeros auxilios o que le hace faltar al trabajo después de ese turno, su empleador debe darle (en persona o por correo de primera clase) el formulario de reclamo, DWC 1, con un aviso sobre sus posibles beneficios.",
    },
    {
      id: "file",
      cite: "DWC 1; Lab. Code §5401(c)",
      en: "To file a claim, complete the “Employee” section of the form, keep one copy and give the rest to your employer. Do it right away. If you mail it, use first-class or certified mail. Within one working day, your employer must complete the “Employer” section and give you a dated copy.",
      es: "Para presentar un reclamo, llene la sección del formulario para el “Empleado”, guarde una copia y dele el resto a su empleador. Hágalo de inmediato. Si lo envía por correo, use primera clase o correo certificado. Dentro de un día laboral, su empleador debe llenar la sección para el “Empleador” y darle una copia fechada.",
    },
    {
      id: "decision",
      cite: "DWC 1; Lab. Code §5402(b)",
      en: "The claims administrator must tell you within 14 days whether your claim is accepted or needs more investigation. If it isn’t denied within 90 days after you file the claim form, the injury is presumed to be covered.",
      es: "El administrador de reclamos debe notificarle dentro de 14 días si se acepta su reclamo o si se necesita más investigación. Si no lo rechazan dentro de 90 días después de presentar el formulario, se presume que la lesión está cubierta.",
    },
  ] satisfies Fact[],

  medical: [
    {
      id: "treatment",
      cite: "Lab. Code §5402(c); DWC 1",
      en: "Within one working day after you file the claim form, your employer or the claims administrator must authorize up to $10,000 in treatment for your injury until the claim is accepted or rejected.",
      es: "Dentro de un día laboral después de que usted presente el formulario de reclamo, su empleador o el administrador de reclamos debe autorizar hasta $10,000 en tratamiento para su lesión, hasta que el reclamo sea aceptado o rechazado.",
    },
    {
      id: "no-bill",
      cite: "DWC 1",
      en: "The claims administrator pays for all reasonable and necessary medical care for your work injury or illness, directly, so you should never see a bill.",
      es: "El administrador de reclamos paga toda la atención médica razonable y necesaria para su lesión o enfermedad del trabajo, directamente, así que usted nunca debería recibir una cuenta.",
    },
    {
      id: "not-authorized",
      cite: "DWC 1",
      en: "If treatment isn’t authorized right away, ask your supervisor, someone else in management, or the claims administrator. If they still won’t, use your own health insurance; without insurance, some doctors, clinics and hospitals will treat you without payment up front and bill the claims administrator.",
      es: "Si no autorizan el tratamiento de inmediato, hable con su supervisor, alguien más en la gerencia o el administrador de reclamos. Si aun así no lo autorizan, use su propio seguro médico; si no tiene seguro, hay médicos, clínicas u hospitales que lo tratarán sin pago inmediato y le cobrarán al administrador de reclamos.",
    },
    {
      id: "lost-wages",
      cite: "DWC 1",
      en: "If you can’t work while you recover, you may get temporary disability payments: two-thirds of your average weekly pay, within limits set by law, tax-free. They don’t cover the first 3 days off unless you are hospitalized overnight or can’t work for more than 14 days.",
      es: "Si no puede trabajar mientras se recupera, puede recibir pagos por incapacidad temporal: dos tercios de su pago semanal promedio, dentro de los límites de la ley, libres de impuestos. No cubren los primeros 3 días sin trabajar, a menos que lo hospitalicen una noche o no pueda trabajar durante más de 14 días.",
    },
  ] satisfies Fact[],

  rights: [
    {
      id: "status",
      cite: "Lab. Code §3351, §3351(a)",
      en: "Workers’ comp covers every employee “whether lawfully or unlawfully employed”, including people who are not U.S. citizens. Your immigration status doesn’t take away your right to benefits.",
      es: "La compensación de trabajadores cubre a todo empleado “con empleo legal o ilegal” (whether lawfully or unlawfully employed), incluidas las personas que no son ciudadanas de EE. UU. Su estatus migratorio no le quita el derecho a los beneficios.",
    },
    {
      id: "no-asking",
      cite: "Lab. Code §1171.5",
      en: "State law protections are for all workers regardless of immigration status, and in cases to enforce them nobody may ask about your status unless they show it’s necessary to comply with federal immigration law.",
      es: "Las protecciones de la ley estatal son para todos los trabajadores sin importar su estatus migratorio, y en los casos para hacerlas cumplir nadie puede preguntar por su estatus a menos que demuestre que es necesario para cumplir con la ley federal de inmigración.",
    },
    {
      id: "retaliation",
      cite: "Lab. Code §132a",
      en: "It is illegal for your employer to punish or fire you for having a job injury or illness, for filing a claim, or for testifying in another person’s workers’ comp case. If proven, you may get lost wages, your job back (federal law can limit getting your job back for some workers), increased benefits, and costs.",
      es: "Es ilegal que su empleador le castigue o despida por sufrir una lesión o enfermedad laboral, por presentar un reclamo o por testificar en el caso de compensación de trabajadores de otra persona. De ser probado, usted puede recibir pagos por pérdida de sueldos, reposición del trabajo (la ley federal puede limitar la reposición del trabajo para algunos trabajadores), aumento de beneficios y gastos.",
    },
    {
      id: "retaliation-deadline",
      cite: "Lab. Code §132a",
      en: "A retaliation case goes to the Workers’ Compensation Appeals Board, and must be started within 1 year of the firing or other punishment.",
      es: "Un caso por represalias se presenta ante la Junta de Apelaciones de Compensación de Trabajadores, y se debe iniciar dentro de 1 año del despido o del castigo.",
    },
    {
      id: "one-year",
      cite: "Lab. Code §5405",
      en: "If you have a dispute about benefits, the usual deadline to start a case at the Appeals Board is 1 year from the injury, or from the last payment or treatment you were given.",
      es: "Si tiene un desacuerdo sobre los beneficios, el plazo normal para iniciar un caso ante la Junta de Apelaciones es 1 año desde la lesión, o desde el último pago o tratamiento que le dieron.",
    },
  ] satisfies Fact[],

  /** Free state help: DWC Information & Assistance officers. */
  iaLine: {
    name: {
      en: "DWC Information & Assistance: free help from the state with your workers’ comp questions and forms (call on weekdays during business hours)",
      es: "Información y Asistencia de la DWC: ayuda gratis del estado con sus preguntas y formularios de compensación de trabajadores (llame en días hábiles, en horario de oficina)",
    },
    phone: "1-800-736-7401",
    url: "https://www.dir.ca.gov/dwc/ianda.html",
  } satisfies PlaceInfo,
  /** The I&A offices nearest Stanislaus County (DWC list, January 2026). */
  offices: [
    {
      name: { en: "DWC Information & Assistance, Lodi office (nearest to Stanislaus County)", es: "Información y Asistencia de la DWC, oficina de Lodi (la más cercana al condado de Stanislaus)" },
      phone: "(209) 948-7759",
      address: "3021 Reynolds Ranch Pkwy, Suite 130, Lodi, CA 95240",
      url: "https://www.dir.ca.gov/dwc/ianda.html",
    },
    {
      name: { en: "DWC Information & Assistance, Fresno office", es: "Información y Asistencia de la DWC, oficina de Fresno" },
      phone: "(559) 445-5355",
      address: "2550 Mariposa Mall, Room 5005, Fresno, CA 93721",
      url: "https://www.dir.ca.gov/dwc/ianda.html",
    },
  ] satisfies PlaceInfo[],

  sources: [
    { label: "DWC 1: Workers’ compensation claim form and notice of potential eligibility (PDF, English and Spanish)", url: DWC1_URL },
    { label: "DWC: Information and Assistance Unit (offices and phone)", url: "https://www.dir.ca.gov/dwc/ianda.html" },
    { label: "DWC: forms", url: "https://www.dir.ca.gov/dwc/forms.html" },
    { label: "Labor Code §5400 (30-day notice)", url: LAB("5400") },
    { label: "Labor Code §5401 (claim form within one working day)", url: LAB("5401") },
    { label: "Labor Code §5402 (knowledge of injury; $10,000 in treatment; 90 days)", url: LAB("5402") },
    { label: "Labor Code §5403 (late notice)", url: LAB("5403") },
    { label: "Labor Code §5405 (one year to start a case)", url: LAB("5405") },
    { label: "Labor Code §3351 (who is an employee)", url: LAB("3351") },
    { label: "Labor Code §1171.5 (immigration status)", url: LAB("1171.5") },
    { label: "Labor Code §132a (retaliation for a claim)", url: LAB("132a") },
  ] satisfies SourceRef[],
};
