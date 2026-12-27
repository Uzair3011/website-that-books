// Draws assets/offer-card.png, the picture shown when /new-year-offer is shared, from the
// settings in assets/offer.js and the site's own price tag styles. Run it again whenever the
// price or the services change:  node scripts/offer-card.mjs
import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { EXTRAS_TEXT, OFFER_HEADING, offerSaving, priceTag } from "../src/offer.js";

const file = (path) => new URL(`../${path}`, import.meta.url);
const font = (await readFile(file("assets/fonts/manrope-latin.woff2"))).toString("base64");
const css = (await readFile(file("assets/styles.css"), "utf8")).replace(
  /url\([^)]*manrope-latin\.woff2[^)]*\)/g,
  `url(data:font/woff2;base64,${font})`,
);
const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><style>${css}
body{width:1200px;height:630px;margin:0;overflow:hidden;background:var(--canvas);font-family:Manrope,sans-serif}
.card-out{display:grid;grid-template-columns:1fr 440px;gap:48px;align-items:center;box-sizing:border-box;height:630px;padding:0 72px}
.card-out .brand{display:flex;align-items:center;gap:16px;margin-bottom:44px;font-size:34px;font-weight:600;letter-spacing:-.03em;color:var(--ink)}
.card-out .brand i{display:grid;place-items:center;width:60px;height:60px;border-radius:16px;background:var(--bg-dark);color:var(--accent-lime);font-style:normal;font-weight:800;font-size:30px}
.card-out h1{margin:0;font-size:74px;line-height:1.08}
.card-out p.what{max-width:none;margin:24px 0 0;font-size:24px;line-height:1.4;color:var(--body)}
.price-tag-ends{display:none}
</style></head><body><div class="card-out"><div><div class="brand"><i>V</i>Veltra Media</div>
<h1>${OFFER_HEADING}</h1><p class="what">Website, Google Business Profile, AI receptionist and one dashboard. ${EXTRAS_TEXT}</p></div>
${priceTag()}</div></body></html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: new URL("../assets/offer-card.png", import.meta.url).pathname });
  console.log(`assets/offer-card.png drawn: ${OFFER_HEADING} (£${offerSaving.separately} bought separately)`);
} finally {
  await browser.close();
}
