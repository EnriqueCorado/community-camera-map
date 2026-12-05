// Renders the map's link-preview card and home-screen icons from the SVG
// sources here into public/ (PNG). Run by hand after editing an SVG; the PNGs
// are committed, so the build doesn't need a browser.
//
//   NODE_PATH=../e2e/node_modules node scripts/art/render.cjs     (from frontend/)
//
// Name outputs to render only those (the others stay byte-for-byte as they are):
//   NODE_PATH=../e2e/node_modules node scripts/art/render.cjs help-card.png
const { chromium } = require("@playwright/test");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const art = __dirname;
const pub = join(__dirname, "..", "..", "public");
const svg = (name) => readFileSync(join(art, name), "utf8");
const favicon = readFileSync(join(pub, "favicon.svg"), "utf8");

const jobs = [
  // [svg text, width, height, output under public/]
  [svg("social-card.svg"), 1200, 630, "social-card.png"],
  // Link preview for the free help pages (/help/, /ayuda/): no cameras.
  [svg("help-card.svg"), 1200, 630, "help-card.png"],
  // PNG fallback for browsers that ignore SVG favicons (older Safari, some Android).
  [favicon, 32, 32, "icons/icon-32.png"],
  [favicon, 192, 192, "icons/icon-192.png"],
  [favicon, 512, 512, "icons/icon-512.png"],
  [svg("icon-maskable.svg"), 512, 512, "icons/icon-maskable-512.png"],
  // iOS rounds the corners itself: full-bleed square.
  [svg("icon-maskable.svg").replace("scale(0.62)", "scale(0.78)"), 180, 180, "icons/apple-touch-icon.png"],
];

(async () => {
  const browser = await chromium.launch();
  const only = process.argv.slice(2);
  for (const [text, w, h, out] of jobs) {
    if (only.length && !only.includes(out)) continue;
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const body = text.replace("<svg ", `<svg width="${w}" height="${h}" `);
    await page.setContent(`<!doctype html><style>html,body{margin:0;background:transparent}svg{display:block}</style>${body}`);
    await page.screenshot({ path: join(pub, out), omitBackground: true });
    await page.close();
    console.log(`wrote public/${out}`);
  }
  await browser.close();
})();
