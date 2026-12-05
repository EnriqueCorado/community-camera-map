// sitemap.xml and robots.txt for the static site, written by prerender.mjs
// after the help pages. Pure functions (unit-tested in e2e/tests/unit-sitemap).

export interface SitemapPage {
  /** Path under the site base, e.g. "help/renters/" ("" is the map). */
  path: string;
  /** The page's final HTML (pages marked noindex are left out). */
  html: string;
}

const NOINDEX = /<meta\s+name="robots"\s+content="[^"]*noindex/i;

/** The public URLs to list: the map, then every indexable /help/ and /ayuda/
 *  page (short-link redirects are noindex, so they drop out), in path order. */
export function sitemapUrls(pages: SitemapPage[], origin: string, publicBase: string): string[] {
  const root = `${origin.replace(/\/$/, "")}${publicBase}`;
  const listed = pages
    .filter((p) => /^(help|ayuda)\//.test(p.path) && !NOINDEX.test(p.html))
    .map((p) => p.path)
    .sort();
  return [root, ...[...new Set(listed)].map((path) => `${root}${path}`)];
}

const xmlEscape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export function sitemapXml(urls: string[]): string {
  const body = urls.map((u) => `  <url><loc>${xmlEscape(u)}</loc></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

/** Everything may be crawled; points crawlers at the sitemap. (On a GitHub
 *  Pages project site, crawlers read robots.txt only at the host root, so the
 *  sitemap is also worth submitting in search consoles directly.) */
export function robotsTxt(sitemapUrl: string): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${sitemapUrl}\n`;
}
