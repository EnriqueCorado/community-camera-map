// Weekly upkeep check for the Help tools (run by .github/workflows/help-links.yml,
// or locally with LINKS=1): every link they cite still answers, and the CA
// Attorney General's rent-cap page still shows the cap we use. Skipped in the
// normal suite (it needs the network).
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { HOSPITALS } from "../../frontend/src/help/hospitals";
import {
  DEPOSIT_FACTS, LEGAL_FACTS, MEDICAL_FACTS, MOBILE_FACTS, RENT_FACTS, RENT_SOURCES, REPAIR_FACTS,
} from "../../frontend/src/help/facts";
import { WAGE_FACTS, WAGE_SOURCES } from "../../frontend/src/help/wages-facts";
import { EVICTION_SOURCES } from "../../frontend/src/help/eviction-facts";
import { BENEFITS_SOURCES, PROGRAMS } from "../../frontend/src/help/benefits-facts";
import { HEAT_FACTS } from "../../frontend/src/help/heat-facts";
import { MCW_CONTACTS, MCW_SOURCES } from "../../frontend/src/help/medi-cal-work-facts";
import * as RIGHTS from "../../frontend/src/help/rights-facts";
import * as CIVICS from "../../frontend/src/help/civics-facts";
import * as PLAN from "../../frontend/src/help/family-plan-facts";
import * as DACA from "../../frontend/src/help/daca-facts";
import * as COURT from "../../frontend/src/help/court-facts";
import * as TAXES from "../../frontend/src/help/taxes-facts";
import * as UTIL from "../../frontend/src/help/utilities-facts";
import * as LANGUAGES from "../../frontend/src/help/languages-facts";
import * as CLINICS from "../../frontend/src/help/clinics-facts";
import * as SMOKE from "../../frontend/src/help/smoke-facts";
import * as INJURY from "../../frontend/src/help/injury-facts";
import * as EVACUATE from "../../frontend/src/help/evacuate-facts";
import * as WATER from "../../frontend/src/help/water-facts";

import { BROWSER_HEADERS, describe, isBotBlockingHost, retryAsBrowser, verdict, type Answer } from "./link-hosts";

test.skip(!process.env.LINKS, "network check; run with LINKS=1");

// Sites that block automated requests are listed in link-hosts.ts
// (BOT_BLOCKING_HOSTS): their 401/403/429s and timeouts are "verify by hand",
// not failures. Everywhere else any error fails the run, and a 404/410 or a
// name that no longer resolves fails it on every site.

function links(): string[] {
  const legal = JSON.parse(readFileSync(join(__dirname, "../../backend/app/layers/data/legal_help.json"), "utf8"));
  const all = [
    ...HOSPITALS.flatMap((h) => [h.pageUrl, h.policyUrl, h.policyUrlEs, h.applicationUrl, h.applicationUrlEs]),
    ...RENT_SOURCES.map((s) => s.url),
    ...MEDICAL_FACTS.sources.map((s) => s.url),
    ...LEGAL_FACTS.sources.map((s) => s.url),
    ...LEGAL_FACTS.verify.map((s) => s.url),
    ...REPAIR_FACTS.codeEnforcement.map((c) => c.url),
    ...MOBILE_FACTS.contacts.map((c) => c.url),
    DEPOSIT_FACTS.smallClaims.url,
    MEDICAL_FACTS.complaint.url,
    MEDICAL_FACTS.freeHelp.url,
    ...WAGE_SOURCES.map((s) => s.url),
    WAGE_FACTS.office.url,
    WAGE_FACTS.statewide.online,
    ...Object.values(WAGE_FACTS.forms),
    WAGE_FACTS.legalAidAtWork.url,
    ...EVICTION_SOURCES.map((s) => s.url),
    ...BENEFITS_SOURCES.map((s) => s.url),
    ...JSON.stringify(PROGRAMS).match(/https:\/\/[^"\s]+/g) ?? [],
    ...JSON.stringify(HEAT_FACTS).match(/https:\/\/[^"\s]+/g) ?? [],
    ...MCW_SOURCES.map((s) => s.url),
    ...Object.values(MCW_CONTACTS).flatMap((c) => ("url" in c ? [c.url] : [])),
    ...JSON.stringify(RIGHTS).match(/https:\/\/[^"\s]+/g) ?? [],
    ...JSON.stringify(CIVICS).match(/https:\/\/[^"\s]+/g) ?? [],
    ...JSON.stringify(PLAN).match(/https:\/\/[^"\s]+/g) ?? [],
    ...JSON.stringify(DACA).match(/https:\/\/[^"\s]+/g) ?? [],
    ...JSON.stringify(COURT).match(/https:\/\/[^"\s]+/g) ?? [],
    ...JSON.stringify(TAXES).match(/https:\/\/[^"\s]+/g) ?? [],
    ...JSON.stringify(UTIL).match(/https:\/\/[^"\s]+/g) ?? [],
    ...JSON.stringify(CLINICS).match(/https:\/\/[^"\s]+/g) ?? [],
    ...JSON.stringify(LANGUAGES).match(/https:\/\/[^"\s]+/g) ?? [],
    ...JSON.stringify(SMOKE).match(/https:\/\/[^"\s]+/g) ?? [],
    ...JSON.stringify(INJURY).match(/https:\/\/[^"\s]+/g) ?? [],
    ...JSON.stringify(EVACUATE).match(/https:\/\/[^"\s]+/g) ?? [],
    ...JSON.stringify(WATER).match(/https:\/\/[^"\s]+/g) ?? [],
    ...legal.offices.flatMap((o: { website: string; sources: string[] }) => [o.website, ...o.sources]),
  ];
  return [...new Set(all.filter((u): u is string => !!u && u.startsWith("https://")))].sort();
}

test("every cited link still answers", async ({ request }) => {
  test.setTimeout(15 * 60_000);
  const get = async (url: string, headers: Record<string, string>): Promise<Answer> => {
    try {
      const res = await request.get(url, { timeout: 30_000, maxRedirects: 10, headers });
      return { status: res.status() };
    } catch (err) {
      return { status: 0, error: String(err) };
    }
  };
  const broken: string[] = [];
  const byHand: string[] = [];
  const answeredAgain = new Set<string>();
  for (const url of links()) {
    // First as ourselves, then (unless the answer was final) as a browser.
    let answer = await get(url, { "user-agent": "Mozilla/5.0 (help-links check)" });
    if (retryAsBrowser(url, answer)) answer = await get(url, BROWSER_HEADERS);
    const v = verdict(url, answer);
    if (v === "broken") broken.push(describe(url, answer));
    else if (v === "by-hand") byHand.push(`  by hand: ${describe(url, answer)}`);
    else if (isBotBlockingHost(url)) answeredAgain.add(new URL(url).hostname);
  }
  if (byHand.length) {
    console.log(`Verify by hand: ${byHand.length} links on sites that block automated checks:\n${byHand.join("\n")}`);
  }
  if (answeredAgain.size) {
    console.log(`These listed hosts answered this time (drop from BOT_BLOCKING_HOSTS if they keep answering): ${[...answeredAgain].sort().join(", ")}`);
  }
  expect(broken, `Broken links:\n${broken.join("\n")}`).toEqual([]);
});

test("the Attorney General's rent-cap page still shows our current cap", async ({ request }) => {
  const latest = RENT_FACTS.periods.at(-1)!;
  const html = await (await request.get("https://oag.ca.gov/rentcaps", { timeout: 30_000 })).text();
  // A boolean, so a failure prints only this message, never the fetched page.
  expect(html.includes(`${latest.maxPct}%`), `oag.ca.gov/rentcaps no longer shows ${latest.maxPct}%`).toBe(true);
});
