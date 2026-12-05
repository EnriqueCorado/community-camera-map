// How the weekly Help link check (help-links.spec.ts) judges one answer. Kept
// separate so a unit test (unit-link-hosts.spec.ts) can check it offline.

// Sites that refuse automated requests (403 bot walls, or no answer at all to
// cloud servers) but work in a browser. Their links are listed "verify by hand"
// instead of failing the run, unless the answer is a real 404/410 or the name
// no longer resolves. Subdomains count (www.x.gov matches x.gov). Add a host
// only after opening its links in a browser.
export const BOT_BLOCKING_HOSTS = [
  "aspe.hhs.gov",
  "benefitscal.com",
  "californialifeline.com",
  "csd.ca.gov", // times out from GitHub's runners
  "dmc-modesto.com",
  "emanuelmedicalcenter.org",
  "leginfo.legislature.ca.gov",
  "oes.stancounty.gov", // Akamai bot wall; opened in a browser 2026-12-04
  "plannedparenthood.org",
  "tas.turlock.k12.ca.us",
];

// Sent on the retry: some bot walls only let browser-looking requests through.
export const BROWSER_HEADERS = {
  "user-agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "accept-language": "en-US,en;q=0.9,es;q=0.8",
};

export function isBotBlockingHost(url: string, hosts: readonly string[] = BOT_BLOCKING_HOSTS): boolean {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return false;
  }
  return hosts.some((h) => host === h || host.endsWith(`.${h}`));
}

/** What a request came back with: an HTTP status, or 0 and the error text. */
export type Answer = { status: number; error?: string };
export type Verdict = "ok" | "broken" | "by-hand";

/** The name doesn't resolve: the site is gone (a temporary EAI_AGAIN is not). */
export const isDnsFailure = (a: Answer) => a.status === 0 && /ENOTFOUND|EAI_NONAME/.test(a.error ?? "");

/** 404 / 410 / DNS failure: broken wherever it is. */
export const isDefinitelyGone = (a: Answer) => a.status === 404 || a.status === 410 || isDnsFailure(a);

export function verdict(url: string, a: Answer, hosts: readonly string[] = BOT_BLOCKING_HOSTS): Verdict {
  if (a.status >= 200 && a.status < 400) return "ok";
  if (isDefinitelyGone(a)) return "broken";
  return isBotBlockingHost(url, hosts) ? "by-hand" : "broken";
}

/** Try again as a browser? Not for a definite answer, nor for a listed host
 *  that didn't answer at all (another 30 s wait would change nothing). */
export function retryAsBrowser(url: string, a: Answer, hosts: readonly string[] = BOT_BLOCKING_HOSTS): boolean {
  if (verdict(url, a, hosts) === "ok" || isDefinitelyGone(a)) return false;
  return !(a.status === 0 && isBotBlockingHost(url, hosts));
}

/** One report line: "404 https://...", "DNS https://...", "no answer https://...". */
export function describe(url: string, a: Answer): string {
  if (a.status) return `${a.status} ${url}`;
  return `${isDnsFailure(a) ? "DNS" : "no answer"} ${url}`;
}
