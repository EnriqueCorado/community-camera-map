// Unit tests for how the weekly Help link check judges answers (no network).
import { test, expect } from "@playwright/test";
import { describe, isBotBlockingHost, retryAsBrowser, verdict } from "./link-hosts";

const HOSTS = ["leginfo.legislature.ca.gov", "csd.ca.gov", "plannedparenthood.org"];
const LEG = "https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=827";
const OTHER = "https://www.courts.ca.gov/selfhelp.htm";
const TIMEOUT = { status: 0, error: "apiRequestContext.get: Timeout 30000ms exceeded." };
const DNS = { status: 0, error: "apiRequestContext.get: getaddrinfo ENOTFOUND gone.example" };

test("listed hosts match exactly or as a parent domain", () => {
  expect(isBotBlockingHost(LEG, HOSTS)).toBe(true);
  expect(isBotBlockingHost("https://www.csd.ca.gov/Pages/LIHEAP.aspx", HOSTS)).toBe(true);
  expect(isBotBlockingHost("https://www.plannedparenthood.org/x", HOSTS)).toBe(true);
  expect(isBotBlockingHost("https://notcsd.ca.gov/", HOSTS)).toBe(false); // not a subdomain
  expect(isBotBlockingHost("https://csd.ca.gov.evil.example/", HOSTS)).toBe(false);
  expect(isBotBlockingHost(OTHER, HOSTS)).toBe(false);
  expect(isBotBlockingHost("not a url", HOSTS)).toBe(false);
});

test("bot walls and timeouts on listed hosts are verify-by-hand, not failures", () => {
  for (const status of [401, 403, 429, 500, 503]) expect(verdict(LEG, { status }, HOSTS)).toBe("by-hand");
  expect(verdict("https://www.csd.ca.gov/Pages/x.aspx", TIMEOUT, HOSTS)).toBe("by-hand");
  expect(verdict(LEG, { status: 200 }, HOSTS)).toBe("ok");
  expect(verdict(LEG, { status: 301 }, HOSTS)).toBe("ok");
});

test("404, 410 and dead domains fail on every host", () => {
  for (const url of [LEG, OTHER]) {
    expect(verdict(url, { status: 404 }, HOSTS)).toBe("broken");
    expect(verdict(url, { status: 410 }, HOSTS)).toBe("broken");
    expect(verdict(url, DNS, HOSTS)).toBe("broken");
  }
});

test("any error on an unlisted host fails", () => {
  for (const a of [{ status: 403 }, { status: 429 }, { status: 500 }, TIMEOUT]) {
    expect(verdict(OTHER, a, HOSTS)).toBe("broken");
  }
  // A temporary DNS hiccup is not a dead domain, but still fails off the list.
  expect(verdict(OTHER, { status: 0, error: "getaddrinfo EAI_AGAIN x" }, HOSTS)).toBe("broken");
  expect(verdict(LEG, { status: 0, error: "getaddrinfo EAI_AGAIN x" }, HOSTS)).toBe("by-hand");
});

test("retry as a browser only when it could change the answer", () => {
  expect(retryAsBrowser(OTHER, { status: 403 }, HOSTS)).toBe(true);
  expect(retryAsBrowser(LEG, { status: 403 }, HOSTS)).toBe(true);
  expect(retryAsBrowser(OTHER, TIMEOUT, HOSTS)).toBe(true);
  expect(retryAsBrowser("https://csd.ca.gov/x", TIMEOUT, HOSTS)).toBe(false); // known to hang
  expect(retryAsBrowser(OTHER, { status: 200 }, HOSTS)).toBe(false);
  expect(retryAsBrowser(OTHER, { status: 404 }, HOSTS)).toBe(false);
  expect(retryAsBrowser(OTHER, DNS, HOSTS)).toBe(false);
});

test("report lines keep the workflow's grep format", () => {
  expect(describe(OTHER, { status: 404 })).toBe(`404 ${OTHER}`);
  expect(describe(OTHER, DNS)).toBe(`DNS ${OTHER}`);
  expect(describe(OTHER, TIMEOUT)).toBe(`no answer ${OTHER}`);
});
