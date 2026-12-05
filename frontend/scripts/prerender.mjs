// Writes the public "Free help" pages (src/landing) into dist/ as static
// HTML, after `vite build`. Uses Vite only to load the TypeScript/JSX source;
// nothing here runs in visitors' browsers.
//
//   node scripts/prerender.mjs            (after vite build)
//   SITE_ORIGIN=https://example.org node scripts/prerender.mjs
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
// Links between pages follow this build's base; flyer QR codes and canonical
// links always point at the public site, even from a local build.
const base = process.env.VITE_BASE ?? "/";
const origin = (process.env.SITE_ORIGIN ?? "https://enriquecorado.github.io").replace(/\/$/, "");
const publicBase = process.env.SITE_BASE ?? "/community-camera-map/";
const repo = "https://github.com/EnriqueCorado/community-camera-map";
// The anonymous usage counter (relay/api/count.ts), the same variable the app
// build reads. Empty = no counting, and the pages may connect to nothing.
const counter = process.env.VITE_COUNTER_URL ?? "";
if (counter && !/^https:\/\/[a-z0-9.-]+(:\d+)?\/api\/count$/i.test(counter)) {
  throw new Error(`prerender: VITE_COUNTER_URL must be https://<host>/api/count (got "${counter}")`);
}

// Every link must be https, a phone or email link, or a path on this site: a
// bad edit to a facts file fails the build instead of shipping.
const SAFE_HREF = /^(https:\/\/|tel:\+1\d{10}$|mailto:[^\s@<>"]+@[^\s@<>"]+$|\/(?!\/)|#)/;

function checkLinks(path, html) {
  for (const [, href] of html.matchAll(/\shref="([^"]*)"/g)) {
    if (!SAFE_HREF.test(href.replaceAll("&amp;", "&"))) throw new Error(`prerender: unsafe link "${href}" on ${path}`);
  }
}

const cspHash = (text) => `'sha256-${createHash("sha256").update(text).digest("base64")}'`;

/** What a page may run or style with: this site's shared file (only if the page
 *  uses one) plus its exact inline blocks, by hash; 'none' when it has neither. */
function sources(html, inlineTag, external) {
  const list = [...(external.test(html) ? ["'self'"] : []), ...[...html.matchAll(inlineTag)].map(([, body]) => cspHash(body))];
  return list.join(" ") || "'none'";
}

/** A Content-Security-Policy that lets the page load nothing but itself and the
 *  shared stylesheet and script (and, when the build has one, send to the usage
 *  counter): the browser enforces the "no requests" promise, and only these
 *  exact inline blocks can run. */
function withCsp(html) {
  const policy = [
    "default-src 'none'",
    `style-src ${sources(html, /<style>([\s\S]*?)<\/style>/g, /<link rel="stylesheet" href="[^"]+"/)}`,
    `script-src ${sources(html, /<script>([\s\S]*?)<\/script>/g, /<script src="[^"]+"/)}`,
    "worker-src 'self'", // the folder's offline service worker (help/sw.js, ayuda/sw.js)
    "img-src 'self'", // the tab icon (favicon.svg, icons/icon-32.png)
    // Only pages that count (not flyers) may reach the counter.
    ...(counter && /<body[^>]*\sdata-counter="/.test(html) ? [`connect-src ${new URL(counter).origin}`] : []),
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
  return html.replace('<meta charSet="utf-8"/>', `<meta charSet="utf-8"/><meta http-equiv="Content-Security-Policy" content="${policy}"/>`);
}

// Each language folder gets its own service worker, so it never touches the
// map app (outside its scope). Flyers live under help/ but aren't in "Save all",
// nor is the partners page (offline: false).
const SW_FOLDERS = ["help/", "ayuda/"];
const savedPages = (pages, folder) =>
  pages.filter((p) => p.path.startsWith(folder) && !p.path.startsWith("help/flyers/") && p.offline !== false);

const sha256 = (text) => createHash("sha256").update(text, "utf8").digest("hex");

/** `pages` hold the final HTML as written: the worker only keeps or shows a
 *  saved page (or shared file) whose bytes have exactly this hash. */
async function writeServiceWorker(folder, pages, shared) {
  const list = savedPages(pages, folder).map((p) => [`${base}${p.path}`, sha256(p.html)]);
  const assets = shared.map((a) => [a.href, sha256(a.text)]);
  const version = sha256(JSON.stringify([list, assets])).slice(0, 12);
  const template = await readFile(join(root, "src/landing/sw.js"), "utf8");
  const code = template
    .replace('"__SCOPE__"', JSON.stringify(`${base}${folder}`))
    .replace('"__CACHE__"', JSON.stringify(`scm-${folder.replace("/", "")}-pages`))
    .replace('"__LANG__"', JSON.stringify(folder === "ayuda/" ? "es" : "en"))
    .replace("__PAGES__", JSON.stringify(list))
    .replace("__ASSETS__", JSON.stringify(assets));
  if (/__(SCOPE|CACHE|LANG|PAGES|ASSETS)__/.test(code)) throw new Error(`prerender: unfilled token in ${folder}sw.js`);
  // The version line changes the file when pages change, so browsers update the worker.
  await writeFile(join(dist, folder, "sw.js"), `// pages ${version}\n${code}`);
}

/** The shared stylesheet and page script, once per build, under names that
 *  change with their content (so browsers and the offline worker can keep them
 *  for good), with Subresource Integrity hashes. */
async function writeSharedAssets() {
  const files = [
    ["css", "src/landing/landing.css"],
    ["js", "src/landing/client.js"],
  ];
  const out = {};
  const list = [];
  await mkdir(join(dist, "help-assets"), { recursive: true });
  for (const [kind, source] of files) {
    const text = await readFile(join(root, source), "utf8");
    const name = `help-assets/site.${sha256(text).slice(0, 12)}.${kind}`;
    await writeFile(join(dist, name), text);
    out[kind] = { href: `${base}${name}`, integrity: `sha384-${createHash("sha384").update(text, "utf8").digest("base64")}` };
    list.push({ href: `${base}${name}`, text });
  }
  return { assets: out, shared: list };
}

const vite = await createServer({ root, logLevel: "error", server: { middlewareMode: true, hmr: false }, appType: "custom" });
try {
  const { renderSite } = await vite.ssrLoadModule("/src/landing/render.tsx");
  const legalHelp = JSON.parse(await readFile(join(root, "public/data/layers/legal-help.geojson"), "utf8"));
  const { assets, shared } = await writeSharedAssets();
  const pages = renderSite({ origin, base, publicBase, repo, legalHelp, counter, assets });
  // "Save all pages (about N KB)": what saving really downloads (compressed):
  // the folder's pages plus the shared stylesheet and script, once.
  const sharedBytes = shared.reduce((n, a) => n + gzipSync(a.text).length, 0);
  for (const folder of SW_FOLDERS) {
    const bytes = savedPages(pages, folder).reduce((n, p) => n + gzipSync(p.html).length, sharedBytes);
    const kb = String(Math.ceil(bytes / 1024 / 10) * 10);
    for (const p of pages) if (p.path.startsWith(folder)) p.html = p.html.replaceAll("__SAVE_KB__", kb);
  }
  const seen = new Set();
  for (const page of pages) {
    const { path, html: raw } = page;
    if (raw.includes("__SAVE_KB__")) throw new Error(`prerender: unfilled size on ${path}`);
    checkLinks(path, raw);
    const html = withCsp(raw);
    if (!html.includes("Content-Security-Policy")) throw new Error(`prerender: no CSP on ${path}`);
    const file = resolve(dist, path, "index.html");
    if (!file.startsWith(dist + sep) || seen.has(file)) throw new Error(`prerender: bad or duplicate page path "${path}"`);
    seen.add(file);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, html);
    page.html = html; // the published bytes (the service worker hashes these)
  }
  for (const folder of SW_FOLDERS) await writeServiceWorker(folder, pages, shared);
  // Search engines: the map plus every indexable help page, at its public address.
  const { sitemapUrls, sitemapXml, robotsTxt } = await vite.ssrLoadModule("/scripts/sitemap.ts");
  const urls = sitemapUrls(pages, origin, publicBase);
  await writeFile(join(dist, "sitemap.xml"), sitemapXml(urls));
  await writeFile(join(dist, "robots.txt"), robotsTxt(`${origin}${publicBase}sitemap.xml`));
  console.log(`prerender: wrote ${pages.length} pages, ${SW_FOLDERS.length} service workers and a sitemap of ${urls.length} URLs`);
} finally {
  await vite.close();
}
