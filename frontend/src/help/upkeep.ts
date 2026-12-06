// Every date by which a Help tool fact needs a human to re-check or update
// it, gathered from the facts files themselves (so a new table or period is
// tracked without editing this list). e2e/tests/unit-upkeep.spec.ts fails when
// one is overdue; the weekly help-links workflow opens an issue 45 days ahead.
import { LEGAL_FACTS, MEDICAL_FACTS, RENT_FACTS } from "./facts";
import { EVICTION_FACTS } from "./eviction-facts";
import { AB747_FROM } from "./eviction";
import { COURT_HOLIDAYS_SOURCE, COVERED_TO } from "./court-days";
import { LAB_226_7_RECHECK, MIN_WAGE, WAGE_FACTS } from "./wages-facts";
import { HEAT_FACTS, LAB_226_7_RECHECK as HEAT_226_7_RECHECK } from "./heat-facts";
import { BENEFITS_CHECKED, TABLES, TAX, type IncomeTable } from "./benefits-facts";
import { MCW_CHECKED, MCW_IMMIGRANT_RECHECK, MCW_RECHECK } from "./medi-cal-work-facts";
import { RIGHTS_CHECKED, RIGHTS_RECHECK } from "./rights-facts";
import { CIVICS_CHECKED, CIVICS_OFFICIALS_RECHECK } from "./civics-facts";
import { PLAN_CHECKED } from "./family-plan-facts";
import { DACA_CHECKED, DACA_RECHECK } from "./daca-facts";
import { COURT_CHECKED, COURT_RECHECK } from "./court-facts";
import { TAXES_CHECKED, TAXES_RECHECK } from "./taxes-facts";
import { UTIL_CHECKED, UTIL_RECHECK } from "./utilities-facts";
import { LANGUAGES_CHECKED, LANGUAGES_REVIEW_BY } from "./languages-facts";
import { CLINICS_CHECKED, CLINICS_RECHECK } from "./clinics-facts";
import { SMOKE_CHECKED } from "./smoke-facts";
import { INJURY_CHECKED } from "./injury-facts";
import { EVAC_CHECKED } from "./evacuate-facts";
import { WATER_CHECKED, WATER_RECHECK } from "./water-facts";
import { addDays } from "./dates";

export interface UpkeepItem {
  id: string;
  /** The first day the facts are out of date (ISO). */
  due: string;
  /** What to do, in a sentence. */
  task: string;
  /** Where the new figures come from. */
  source?: string;
}

/** Facts are re-read at least once a year, even when no figure changes (the
 *  unit tests fail once a "checked" date is 366 days old). */
const YEARLY = 366;
/** unit-eviction.spec.ts wants the holiday table to reach 60+ days ahead. */
const HOLIDAY_LEAD = 60;

const after = (iso: string, days: number) => {
  const d = addDays(iso, days);
  if (!d) throw new Error(`upkeep: bad date "${iso}"`);
  return d;
};

export function upkeepItems(): UpkeepItem[] {
  const lastCap = RENT_FACTS.periods.reduce((a, b) => (a.to > b.to ? a : b));
  const lastWageYear = Math.max(...MIN_WAGE.map((m) => m.year));
  const items: UpkeepItem[] = [
    {
      id: "rent-cap",
      due: after(lastCap.to, 1),
      task: "Add the next Aug–Jul rent cap to RENT_FACTS.periods (DIR's April California CPI, out mid-June; cross-check the AG's “All other counties” line).",
      source: "https://oag.ca.gov/rentcaps",
    },
    {
      id: "poverty-guidelines",
      due: `${MEDICAL_FACTS.fpl.year + 1}-03-01`,
      task: "Update MEDICAL_FACTS.fpl to this year's HHS poverty guidelines (published each January).",
      source: MEDICAL_FACTS.fpl.source,
    },
    {
      id: "minimum-wage",
      due: `${lastWageYear + 1}-01-01`,
      task: `Add the ${lastWageYear + 1} California minimum wage to MIN_WAGE (DIR announces it each August).`,
      source: "https://www.dir.ca.gov/dlse/minimum_wage.htm",
    },
    {
      id: "court-holidays",
      due: after(COVERED_TO, -HOLIDAY_LEAD),
      task: `Add the next year's Judicial Council court holidays to court-days.ts and move COVERED_TO (the table must reach ${HOLIDAY_LEAD}+ days ahead).`,
      source: COURT_HOLIDAYS_SOURCE.url,
    },
    {
      id: "lab-226-7",
      // The same date is kept in wages-facts.ts and heat-facts.ts; the earlier one counts.
      due: LAB_226_7_RECHECK < HEAT_226_7_RECHECK ? LAB_226_7_RECHECK : HEAT_226_7_RECHECK,
      task: "Re-read Labor Code §226.7 (version operative 2027-01-01), update the break-premium facts, then move LAB_226_7_RECHECK in wages-facts.ts and heat-facts.ts.",
    },
    {
      id: "ab-747",
      due: AB747_FROM,
      task: "Confirm the AB 747 service rules (CCP §415.20, §415.45) and teach eviction.ts to count those cases again, then move AB747_FROM.",
    },
    {
      id: "tax-credits",
      due: after(TAX.recheckBy, 1),
      task: `Post the tax year ${TAX.year + 1} CalEITC, YCTC and federal EITC figures (TAX in benefits-facts.ts).`,
    },
    {
      id: "medi-cal-work-start",
      due: MCW_RECHECK,
      task: "Before Medi-Cal's work rules start: check whether CMS approved California's hold-harmless plan (fix or remove the \"hold-harmless\" fact) and the request to delay to July 1, 2027; check Massachusetts v. Oz (D. Mass.) for an appeal of the Oct. 29, 2026 ruling on CMS's rule, new DHCS county letters (medically frail list, verification), and when current members are first checked (DHCS: March 2027); update medi-cal-work-facts.ts and move MCW_RECHECK.",
      source: "https://www.dhcs.ca.gov/medi-cal/updates/medi-cal-changes/",
    },
    {
      id: "medi-cal-immigrants-2027",
      due: MCW_IMMIGRANT_RECHECK,
      task: "Update the state-funded Medi-Cal premium amount (2027-28 May Revision) and the July 1, 2027 changes (dental, refugees' state coverage) in medi-cal-work-facts.ts, then move MCW_IMMIGRANT_RECHECK.",
      source: "https://www.dhcs.ca.gov/medi-cal/updates/medi-cal-changes/",
    },
    {
      id: "rights-monthly",
      due: RIGHTS_RECHECK,
      task: "Monthly re-check of the know-your-rights page (ICE warrant memo: Gibson Brown v. Mullin, D.D.C., and whether DHS's May 2026 pause on I-205 home entries still stands; SB 627/SB 805/AB 450 rulings, ICE locator, hotline still live, detention centers); update rights-facts.ts and move RIGHTS_RECHECK a month ahead.",
      source: "https://www.ilrc.org/community-resources/know-your-rights",
    },
    {
      id: "civics-officials",
      due: CIVICS_OFFICIALS_RECHECK,
      task: "Update the citizenship test's current officials (new governor 2027-01-04; Speaker and the new congressional districts 2027-01-03) in make_civics.py, and USCIS's official Spanish name lists (#30, #38, #39, #57) in research/civics-es-study.json from uscis.gov/es; regenerate civics-questions.ts and move CIVICS_OFFICIALS_RECHECK.",
      source: "https://www.uscis.gov/citizenship/testupdates",
    },
    {
      id: "daca-monthly",
      due: DACA_RECHECK,
      task: "Monthly re-check of the DACA renewal tool (uscis.gov/DACA alerts on renewals and initial requests, any order from Judge Hanen in Texas v. United States, a final version of the June 2026 work-permit rule RIN 1615-AC98, G-1055 fees, the 120–150 day window, the advance parole alert); update daca-facts.ts and move DACA_RECHECK a month ahead.",
      source: "https://www.uscis.gov/DACA",
    },
    {
      id: "court-monthly",
      due: COURT_RECHECK,
      task: "Monthly re-check of the immigration court guide (court-facts.ts): the courthouse-arrest case (Pablo Sequen v. Albarran, N.D. Cal. 25-cv-06487-PCP, on appeal), expedited removal (Make the Road New York v. Mullin, D.C. Cir.), EOIR court changes near Stanislaus (Concord, Sacramento, the Sansome Street hearing location), EOIR's interpreter policy, and the court phone numbers; then move COURT_RECHECK a month ahead.",
      source: "https://www.justice.gov/eoir/immigration-court-operational-status",
    },
    {
      id: "taxes-season",
      due: TAXES_RECHECK,
      task: "Before tax season: add FTB's 2026 CalEITC table by number of children (CA_CREDITS.caleitcMax in taxes-facts.ts and TAX.caleitc.maxCredit/maxCreditYear in benefits-facts.ts), this season's VITA / AARP Tax-Aide sites and dates in Stanislaus (TAX_PLACES; IRS locator, United Way, 211), the IRS opening day, and the latest in Center for Taxpayer Rights v. IRS (IRS-ICE sharing); then move TAXES_RECHECK.",
      source: "https://www.ftb.ca.gov/file/personal/credits/caleitc/eligibility-and-credit-information.html",
    },
    {
      id: "utilities-winter",
      due: UTIL_RECHECK,
      task: "Re-check the utility-bill tool (utilities-facts.ts): whether PG&E's posted Electric Rule 11 now carries CPUC Resolution E-5468 (90°F for electric) and its CalHeatScore switch (around 2027-01-16), PG&E Gas Rule 11's heat rule (100°F), the winter 32°F rule, AMP terms, CVOC's address and hours on CSD's provider list, CSD's 2027 LIHEAP table and federal LIHEAP funding (benefits-facts.ts TABLES.liheap), and TID's $30 CARES charge discount from Jan 1, 2027; then move UTIL_RECHECK.",
      source: "https://www.pge.com/tariffs/assets/pdf/tariffbook/ELEC_RULES_11.pdf",
    },
    {
      id: "languages-review",
      due: LANGUAGES_REVIEW_BY,
      task: "Get a native speaker to review the Punjabi and Dari pages and flyers (landing/languages.ts; reviewers in research/languages.md). Remove the “not yet checked” note only after a review; otherwise move LANGUAGES_REVIEW_BY.",
      source: "https://github.com/EnriqueCorado/community-camera-map/blob/main/frontend/src/landing/languages.ts",
    },
    {
      id: "clinics-sites",
      due: CLINICS_RECHECK,
      task: "Re-check the clinic finder (clinics-facts.ts CLINICS): every site's address, phone and hours on gvhc.org and lumirahealthcare.com, new or closed sites in HRSA's data for Stanislaus (FIPS 06099), Planned Parenthood Modesto, the county IHCP and immunization pages; then move CLINICS_RECHECK six months ahead.",
      source: "https://gisportal.hrsa.gov/server/rest/services/HealthCareFacilities/HealthCareFacilities/MapServer/18",
    },
    {
      id: "water-programs",
      due: WATER_RECHECK,
      task: "Re-check the drinking water tool (water-facts.ts): the State Water Board's Well Testing Program Directory for Stanislaus (Valley Water Collaborative and Self-Help Enterprises phones, emails and areas), the DDW district office map (Stockton District 10), the boil-water and do-not-use templates and Unsafe Water Notice Guidance, the AB 2454 rental well page, and the yearly report (CCR) deadline; then move WATER_RECHECK six months ahead.",
      source: "https://www.waterboards.ca.gov/drinking_water/certlic/drinkingwater/private-domestic-well-testing.html",
    },
    ...(Object.entries(TABLES) as [string, IncomeTable][]).map(([id, t]) => ({
      id: `benefits-${id}`,
      due: after(t.graceUntil ?? t.to, 1),
      task: `${t.toIsRecheck ? "Re-check" : "Update"} the ${id} income limits in benefits-facts.ts TABLES (${t.toIsRecheck ? "re-check date" : "period ends"} ${t.to}).`,
      source: t.source.url,
    })),
    ...(
      [
        ["renters", RENT_FACTS.checked],
        ["legal-aid", LEGAL_FACTS.checked],
        ["medical", MEDICAL_FACTS.checked],
        ["eviction", EVICTION_FACTS.checked],
        ["wages", WAGE_FACTS.checked],
        ["heat", HEAT_FACTS.checked],
        ["benefits", BENEFITS_CHECKED],
        ["medi-cal-work", MCW_CHECKED],
        ["know-your-rights", RIGHTS_CHECKED],
        ["citizenship", CIVICS_CHECKED],
        ["family-plan", PLAN_CHECKED],
        ["daca", DACA_CHECKED],
        ["court", COURT_CHECKED],
        ["taxes", TAXES_CHECKED],
        ["utilities", UTIL_CHECKED],
        ["languages", LANGUAGES_CHECKED],
        ["clinics", CLINICS_CHECKED],
        ["smoke", SMOKE_CHECKED],
        ["injury", INJURY_CHECKED],
        ["evacuate", EVAC_CHECKED],
        ["water", WATER_CHECKED],
      ] as const
    ).map(([id, checked]) => ({
      id: `yearly-${id}`,
      due: after(checked, YEARLY),
      task: `Yearly re-check of the ${id} facts, phone numbers and links (last checked ${checked}); then update its “checked” date.`,
    })),
  ];
  return items.sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
}

/** Items whose due date is on or before `today + withinDays`. */
export function dueSoon(items: readonly UpkeepItem[], today: string, withinDays: number): UpkeepItem[] {
  const horizon = after(today, withinDays);
  return items.filter((i) => i.due <= horizon);
}
