// Unit tests (no browser) for the build's sitemap.xml and robots.txt
// (frontend/scripts/sitemap.ts, written by prerender.mjs).
import { test, expect } from "@playwright/test";
import { robotsTxt, sitemapUrls, sitemapXml } from "../../frontend/scripts/sitemap";

const ORIGIN = "https://enriquecorado.github.io";
const BASE = "/community-camera-map/";
const page = (path: string, head = "") => ({ path, html: `<!doctype html><html><head>${head}</head><body></body></html>` });

test("lists the map first, then every indexable help/ayuda page at its public address", () => {
  const urls = sitemapUrls(
    [
      page("help/renters/"),
      page("ayuda/"),
      page("help/"),
      page("help/flyers/renters/"),
      page("ayuda/inquilinos/"),
      page("help/renters/"), // listed once
      page("h/renta/", '<meta name="robots" content="noindex"/>'), // short-link redirect
      page("help/old/", '<meta name="robots" content="noindex, follow"/>'),
      page("partners/"), // outside help/ and ayuda/
    ],
    ORIGIN,
    BASE,
  );
  expect(urls).toEqual([
    `${ORIGIN}${BASE}`,
    `${ORIGIN}${BASE}ayuda/`,
    `${ORIGIN}${BASE}ayuda/inquilinos/`,
    `${ORIGIN}${BASE}help/`,
    `${ORIGIN}${BASE}help/flyers/renters/`,
    `${ORIGIN}${BASE}help/renters/`,
  ]);
  // A trailing slash on the origin doesn't double up.
  expect(sitemapUrls([], `${ORIGIN}/`, BASE)).toEqual([`${ORIGIN}${BASE}`]);
});

test("sitemap.xml is a valid urlset with escaped locations", () => {
  const xml = sitemapXml([`${ORIGIN}${BASE}`, `${ORIGIN}${BASE}help/a&b/`]);
  expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')).toBe(true);
  expect(xml).toContain(`<url><loc>${ORIGIN}${BASE}</loc></url>`);
  expect(xml).toContain(`<loc>${ORIGIN}${BASE}help/a&amp;b/</loc>`);
  expect(xml.trimEnd().endsWith("</urlset>")).toBe(true);
  expect(xml.match(/<url>/g)).toHaveLength(2);
});

test("robots.txt allows everything and names the sitemap", () => {
  const txt = robotsTxt(`${ORIGIN}${BASE}sitemap.xml`);
  expect(txt).toContain("User-agent: *");
  expect(txt).toContain("Allow: /");
  expect(txt).not.toMatch(/Disallow/);
  expect(txt).toContain(`Sitemap: ${ORIGIN}${BASE}sitemap.xml`);
});
