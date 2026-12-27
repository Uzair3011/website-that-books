import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";
import { CATALOG, catalogItem, packageSaving, purchasableItems } from "../assets/catalog.js";
import { OFFER, currentSlug, offerActive, offerEndLabel, ukDate, validDate } from "../assets/offer.js";
import { readUtm, withUtm } from "../assets/utm.js";
import { validateCheckout } from "../assets/validation.js";
import { createCheckoutHandler } from "../api/checkout.js";
import status from "../api/status.js";
import { runningCostsFor, scopeFor } from "../assets/journey.js";
import { voiceKnowledge } from "../lib/site-knowledge.js";
import { rebuildIfOfferEnded } from "../lib/offer-rebuild.js";
import { paymentSettings } from "../lib/stripe.js";

const run = promisify(execFile);
const ON = { ...OFFER, enabled: true, endDate: "" };
const OFF = { ...ON, enabled: false };
const PAYMENTS = {
  STRIPE_SECRET_KEY: "sk_test_abc123",
  STRIPE_WEBHOOK_SECRET: "whsec_testsecret",
  SUPABASE_URL: "https://x.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "k",
};
const day = (offset) => ukDate(Date.now() + offset * 86_400_000);
const text = (html) => html.replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

// Pages read the switch when they are built, so each state renders in its own process.
const rendered = {};
const site = (name) =>
  (rendered[name] ??= run(
    process.execPath,
    ["--import", "./tests/support/offer-state.mjs", "tests/support/render-state.mjs"],
    {
      env: { PATH: process.env.PATH, ...PAYMENTS, OFFER_STATE: JSON.stringify(STATES[name]) },
      maxBuffer: 64 * 1024 * 1024,
    },
  ).then(({ stdout }) => JSON.parse(stdout)));
const STATES = {
  on: { enabled: true, endDate: "" },
  dated: { enabled: true, endDate: day(20) },
  off: { enabled: false, endDate: "" },
  ended: { enabled: true, endDate: day(-1) },
};
// All four at once: each takes a couple of seconds.
for (const name of Object.keys(STATES)) site(name).catch(() => {});
const PACKAGE_WORDS = /£499|Growth Launch Package|save 26%/i;
const OFFER_WORDS = /New Year|£477|save 70%/i;

// ── Settings ───────────────────────────────────────────────────────────────

test("the offer is £199 for four services that cost £676 separately", () => {
  const item = catalogItem(OFFER.slug);
  assert.equal(OFFER.slug, "new-year-digital-upgrade");
  assert.equal(item.name, "New Year Digital Upgrade");
  assert.equal(item.price, 199);
  assert.deepEqual(item.includes.map((slug) => catalogItem(slug).price), [179, 99, 199, 199]);
  assert.deepEqual(item.includes, catalogItem("growth-launch-package").includes);
  const { separately, saving, percent } = packageSaving(item);
  assert.deepEqual([separately, saving, percent], [676, 477, 70]);
  assert.equal(packageSaving(catalogItem("growth-launch-package")).percent, 26);
});

test("the switch and the end date decide whether the offer is on", () => {
  const dated = { ...ON, endDate: "2027-01-31" };
  assert.equal(offerActive(Date.now(), ON), true);
  assert.equal(offerActive(Date.now(), OFF), false);
  assert.equal(offerActive(Date.parse("2027-01-31T23:59:00Z"), dated), true);
  assert.equal(offerActive(Date.parse("2027-02-01T00:00:00Z"), dated), false);
  assert.equal(offerActive(Date.parse("2027-01-01T00:00:00Z"), { ...dated, enabled: false }), false);
  // In summer, midnight in the UK is an hour ahead of UTC.
  const june = { ...ON, endDate: "2027-06-30" };
  assert.equal(offerActive(Date.parse("2027-06-30T22:59:00Z"), june), true);
  assert.equal(offerActive(Date.parse("2027-06-30T23:00:00Z"), june), false);
  assert.equal(offerEndLabel(dated), "31 January 2027");
  assert.equal(offerEndLabel(ON), "");
  for (const bad of ["31/01/2027", "2027-02-30", "2027-1-31", "soon"]) assert.equal(validDate(bad), false, bad);
});

test("only one of the offer and the package is ever on sale", () => {
  assert.equal(currentSlug("growth-launch-package", Date.now(), ON), OFFER.slug);
  assert.equal(currentSlug(OFFER.slug, Date.now(), ON), OFFER.slug);
  assert.equal(currentSlug(OFFER.slug, Date.now(), OFF), "growth-launch-package");
  assert.equal(currentSlug("growth-launch-package", Date.now(), OFF), "growth-launch-package");
  for (const slug of ["landing-page", "nope", "", null]) assert.equal(currentSlug(slug, Date.now(), ON), slug);
  const packages = purchasableItems().filter((item) => item.package);
  assert.deepEqual(packages.map((item) => item.slug), [currentSlug("growth-launch-package")]);
  // Both stay in the catalogue, so past orders and the services table keep their names.
  for (const slug of [OFFER.slug, OFFER.replaces]) assert.ok(CATALOG.some((item) => item.slug === slug));
});

// ── Pages while the offer is on ────────────────────────────────────────────

test("while on, no page shows the £499 package", async () => {
  const { html, onSale, llms } = await site("on");
  for (const [path, page] of Object.entries(html)) {
    assert.doesNotMatch(text(page), PACKAGE_WORDS, path);
    assert.ok(!page.includes("service=growth-launch-package"), `${path} links to the old checkout item`);
    assert.doesNotMatch(text(page), /normally £|was £|£700|only \d+ left/i, path);
  }
  assert.ok(onSale.includes(OFFER.slug) && !onSale.includes(OFFER.replaces));
  assert.doesNotMatch(llms, PACKAGE_WORDS);
});

test("the terms and the med-spa page follow the offer, and go back when it ends", async () => {
  const on = (await site("on")).html;
  const terms = text(on["/terms"]);
  for (const line of [
    "The New Year Digital Upgrade is £199 as a one-off project fee",
    "The first 3 months of Website Care are free with this offer. It ends after that unless you choose to continue.",
    "you own your domain and business email, and pay the provider for both.",
  ]) assert.ok(terms.includes(line), line);
  const dated = text((await site("dated")).html["/terms"]);
  assert.match(dated, /This price applies to orders paid for by \d+ \w+ \d{4}\./);
  assert.ok(text(on["/med-spa-growth-system"]).includes("The New Year Digital Upgrade, £199 one-off"));
  assert.match(text(on["/med-spa-growth-system"]), /Save 70%.*Logo, social pages, business email and 3 months of free website care/);
  for (const state of ["off", "ended"]) {
    const { html } = await site(state);
    assert.ok(text(html["/terms"]).includes("The Growth Launch Package is £499 as a one-off project fee"));
    assert.ok(text(html["/med-spa-growth-system"]).includes("The Growth Launch Package, £499 one-off"));
    for (const path of ["/terms", "/med-spa-growth-system"]) assert.doesNotMatch(text(html[path]), OFFER_WORDS, path);
  }
});

test("while on, /pricing sells the offer and leaves the other prices alone", async () => {
  const { html } = await site("on");
  const page = html["/pricing"];
  const words = text(page);
  assert.ok(page.includes(`href="/checkout?service=${OFFER.slug}"`));
  for (const part of ["New Year Digital Upgrade", "£676", "£199", "Save 70%", "Get it for £199"])
    assert.ok(words.includes(part), part);
  for (const slug of ["landing-page", "multi-page-website", "local-seo-google-business-profile", "ai-receptionist-website-chat", "crm-booking-automation"])
    assert.ok(page.includes(`href="/checkout?service=${slug}"`), slug);
});

test("the bar is on every page except the offer page and checkout", async () => {
  const { html } = await site("on");
  const hidden = ["/new-year-offer", "/checkout", "/checkout/success", "/checkout/cancelled"];
  for (const [path, page] of Object.entries(html)) {
    const bars = page.split('class="offer-bar"').length - 1;
    assert.equal(bars, hidden.includes(path) ? 0 : 1, path);
    if (!bars) continue;
    // Part of the page's own HTML, ahead of the header, so nothing moves when it shows.
    assert.ok(page.indexOf('class="offer-bar"') < page.indexOf("<header"), path);
    assert.match(page, /class="offer-bar"[\s\S]{0,80}<a href="\/new-year-offer">/, path);
  }
});

test("the homepage gains one section and keeps its title, description and heading", async () => {
  const [on, off] = [await site("on"), await site("off")];
  const parts = (page) => [
    /<title>(.*?)<\/title>/.exec(page)[1],
    /name="description" content="(.*?)"/.exec(page)[1],
    /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(page)[1],
    /rel="canonical" href="(.*?)"/.exec(page)[1],
  ];
  assert.deepEqual(parts(on.html["/"]), parts(off.html["/"]));
  assert.equal(on.html["/"].split('id="new-year-offer"').length, 2);
  // Take the bar and the section out and the page is exactly the one without the offer.
  const without = on.html["/"]
    .replace(/<aside class="offer-bar"[\s\S]*?<\/aside>/, "")
    .replace(/<section class="section tight offer-home"[\s\S]*?<\/section>/, "");
  const squash = (page) => page.replace(/\s+/g, " ").replace(/> </g, "><");
  assert.equal(squash(without), squash(off.html["/"]));
});

test("/new-year-offer carries the agreed copy, buttons and structured data", async () => {
  const { html, paths, sitemap, llms } = await site("on");
  const page = html["/new-year-offer"];
  const words = text(page);
  for (const part of [
    "Get online this New Year for £199",
    "A professional website, your Google Business Profile, an AI receptionist and one dashboard for every enquiry. Logo, social pages, business email and 3 months of website care included.",
    "Also included at no extra cost",
    "No. Your first 3 months of Website Care are free. After that it’s optional, from £49 a month, and we won’t charge you unless you choose to continue. AI usage is charged at cost.",
    "What if I already have a logo, social pages or email?",
    "We’ll use what you have and only set up what’s missing.",
    "You save £477. One-off price.",
    "Local business",
    "New business",
    "Online business",
    "Is £199 the full price?",
    "Do I have to pay every month?",
    "Do I own the website?",
    "I only sell online. Is this for me?",
    "I already have a website. Can I still get this?",
    "Price excludes VAT. You own your domain name and business email, so you pay the provider for the domain and the mailbox. AI usage is charged at cost. These costs are confirmed in writing before work starts. Google verifies Business Profiles before they go live. Your first 3 months of Website Care are free. After that it’s optional, from £49 a month, and we won’t charge you unless you choose to continue.",
  ])
    assert.ok(words.includes(part), part);
  assert.ok(!words.includes("Offer ends"));
  assert.equal(page.split("<h1").length, 2);
  assert.ok(page.split(`href="/checkout?service=${OFFER.slug}"`).length > 3, "main button at top, end and phone bar");
  assert.ok(page.includes('href="https://wa.me/447466539736"'));
  assert.doesNotMatch(words, /start a business|open a business|page one|first page of google|guarantee/i);

  const data = [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const { offers } = data.find((entry) => entry["@type"] === "Service");
  assert.equal(offers["@type"], "Offer");
  assert.equal(offers.price, 199);
  assert.equal(offers.priceCurrency, "GBP");
  assert.ok(!("priceValidUntil" in offers));

  const image = /property="og:image" content="[^"]*(\/assets\/[^"?]+)/.exec(page)[1];
  const png = await readFile(new URL(`..${image}`, import.meta.url));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  assert.ok(png.length < 300_000);
  assert.ok(paths.includes("/new-year-offer"));
  assert.ok(sitemap.includes("/new-year-offer</loc>"));
  assert.ok(llms.includes("/new-year-offer"));
});

test("an end date appears on the offer page, in its data and nowhere as a countdown", async () => {
  const { html } = await site("dated");
  const page = html["/new-year-offer"];
  const label = offerEndLabel({ endDate: STATES.dated.endDate });
  assert.ok(text(page).includes(`Offer ends ${label}.`));
  assert.ok(page.includes(`"priceValidUntil":"${STATES.dated.endDate}"`));
  assert.ok(html["/"].includes(`data-offer-ends="${STATES.dated.endDate}"`));
  assert.doesNotMatch(text(page), /countdown|hurry|hours left|days left/i);
});

test("the four extras are the same everywhere, unpriced, and only in this offer", async () => {
  const offer = catalogItem(OFFER.slug);
  assert.deepEqual(offer.extras.map((extra) => extra.name), ["Logo", "Social pages", "Business email", "3 months of Website Care free"]);
  assert.deepEqual(CATALOG.filter((item) => item.extras.length).map((item) => item.slug), [OFFER.slug]);
  // The only price near them is what optional care costs later.
  for (const { name, text: line, label } of offer.extras)
    assert.deepEqual(`${name} ${line} ${label}`.match(/£\d+/g) || [], name.includes("Care") ? ["£49", "£49"] : []);

  const { html, chat } = await site("on");
  const page = text(html["/new-year-offer"]);
  for (const { name, text: line } of offer.extras) assert.ok(page.includes(name) && page.includes(line), name);
  const [services, extras, totals] = ["Professional website, up to five pages", "Also included at no extra cost", "All four bought separately"].map((part) => page.indexOf(part));
  assert.ok(services < extras && extras < totals);
  const summary = "Logo, social pages, business email and 3 months of website care included.";
  for (const path of ["/", "/new-year-offer"]) assert.ok(text(html[path]).includes(summary), path);
  const pricing = text(html["/pricing"]);
  for (const { label } of offer.extras) assert.ok(pricing.includes(label), label);
  for (const path of Object.keys(html).filter((path) => path.startsWith("/resources/") && text(html[path]).includes(OFFER.name)))
    assert.ok(text(html[path]).includes("plus a logo, social pages, business email and 3 months of free website care"), path);
  assert.ok(html["/new-year-offer"].includes(`content="Website, Google Business Profile, AI receptionist and dashboard for £199 ex VAT. ${summary}"`));
  assert.ok(html["/new-year-offer"].includes(`"description":"${offer.description} One-off price, excluding VAT."`));
  // What the chat and voice assistants know, and what the order email lists.
  for (const knowledge of [chat, voiceKnowledge()]) if (offerActive()) for (const { name } of offer.extras) assert.ok(knowledge.includes(name), name);
  assert.deepEqual(scopeFor(OFFER.slug).at(-1), { name: "Also included at no extra cost", features: offer.extras.map((extra) => extra.label) });
  assert.equal(scopeFor(OFFER.replaces).length, 4);
  assert.match(runningCostsFor(OFFER.slug).join(" "), /Business email: you pay the mailbox provider/);
  assert.match(runningCostsFor(OFFER.slug).join(" "), /free for your first 3 months.*won’t charge you unless you choose to continue/);
  assert.doesNotMatch(runningCostsFor(OFFER.replaces).join(" "), /first 3 months/);
  for (const state of ["off", "ended"])
    for (const [path, off] of Object.entries((await site(state)).html))
      assert.doesNotMatch(text(off), /3 months of (free )?website care|at no extra cost .*Logo/i, `${state} ${path}`);
});

test("free Website Care can never turn into a charge", async () => {
  // One payment, no subscription, and no card kept for later.
  const { calls } = await buy({ service: OFFER.replaces });
  const session = calls.stripe[0];
  assert.equal(session.mode, "payment");
  assert.equal(session.line_items.length, 1);
  assert.doesNotMatch(JSON.stringify(session), /setup_future_usage|subscription|recurring|save_payment_method/);
});

// ── Pages once it is off ───────────────────────────────────────────────────

for (const state of ["off", "ended"])
  test(`offer ${state}: the £499 package is back and every trace of the offer is gone`, async () => {
    const { html, paths, onSale, redirect, sitemap, llms, chat } = await site(state);
    for (const [path, page] of Object.entries(html)) {
      assert.ok(!/"(offer-bar|price-tag)"|offer-home|data-offer-ends|new-year/.test(page), path);
      // The cookie policy describes the bar's own storage entry, which outlives the offer.
      if (path !== "/cookie-policy") assert.doesNotMatch(text(page), OFFER_WORDS, path);
    }
    const pricing = html["/pricing"];
    assert.ok(pricing.includes('href="/checkout?service=growth-launch-package"'));
    for (const part of ["Growth Launch Package", "£499", "Save 26%", "£676"]) assert.ok(text(pricing).includes(part), part);
    assert.ok(onSale.includes(OFFER.replaces) && !onSale.includes(OFFER.slug));
    assert.ok(!paths.includes("/new-year-offer"));
    assert.equal(redirect, "/pricing");
    for (const file of [sitemap, llms, chat]) assert.ok(!file.includes("new-year"));
  });

test("the ended offer's address sends a temporary redirect to /pricing, tags included", async () => {
  const answer = (url) => {
    const res = {
      headers: {},
      setHeader(key, value) { this.headers[key] = value; },
      status(code) { this.code = code; return this; },
      end() { return this; },
      json(body) { this.body = body; return this; },
    };
    status({ method: "GET", url }, res);
    return [res.code, res.headers.Location];
  };
  assert.deepEqual(answer("/new-year-offer?utm_source=facebook"), [302, "/pricing?utm_source=facebook"]);
  assert.deepEqual(answer("/api/status?offer-ended=1&utm_source=ig"), [302, "/pricing?utm_source=ig"]);
  assert.deepEqual(answer("/api/status"), [200, undefined]);
  const { rewrites, redirects } = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8"));
  assert.ok(rewrites.some((rule) => rule.source === "/new-year-offer" && rule.destination.startsWith("/api/status")));
  assert.ok(!redirects.some((rule) => rule.source === "/new-year-offer"), "a redirect rule would hide the live page");
});

// ── Checkout ───────────────────────────────────────────────────────────────

const response = () => ({
  headers: {},
  setHeader(key, value) { this.headers[key] = value; },
  status(code) { this.statusCode = code; return this; },
  json(body) { this.body = body; return this; },
});
async function buy(body, { env = PAYMENTS } = {}) {
  const calls = { stripe: [], records: [] };
  const handler = createCheckoutHandler({
    settings: () => paymentSettings(env),
    storageReady: () => true,
    lookup: async (slug) => {
      const item = catalogItem(slug);
      return { slug, name: item.name, description: item.description, amount: item.price * 100, currency: "gbp", purchasable: true, test_only: false };
    },
    record: async (row) => calls.records.push(row),
    stripe: async (path, { params }) => {
      calls.stripe.push(params);
      return { id: "cs_test_abc", url: "https://checkout.stripe.com/c/pay/cs_test_abc", livemode: false, expires_at: 2_000_000_000 };
    },
    origin: () => "https://www.veltramedia.com",
    rateLimit: false,
  });
  const res = response();
  await handler(
    {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://www.veltramedia.com", host: "www.veltramedia.com" },
      body: { name: "Ann Buyer", email: "ann@example.com", business: "", terms: true, fax: "", ...body },
    },
    res,
  );
  return { res, calls };
}

test("the server charges its own price for whichever package is on sale", async () => {
  const sold = currentSlug(OFFER.replaces);
  const amount = catalogItem(sold).price * 100;
  // An old link, and a request carrying its own price, both get the price on the server.
  const { res, calls } = await buy({ service: OFFER.replaces, price: 1, amount: 100, unit_amount: 100 });
  assert.equal(res.statusCode, 200);
  assert.equal(calls.stripe[0].line_items[0].price_data.unit_amount, amount);
  assert.equal(calls.records[0].amount, amount);
  assert.equal(calls.records[0].service_slug, sold);
  // VAT is added the same way as for every other service: by the configured Stripe tax rate.
  const taxed = await buy({ service: OFFER.replaces }, { env: { ...PAYMENTS, STRIPE_TAX_RATE_ID: "txr_vat20" } });
  const other = await buy({ service: "landing-page" }, { env: { ...PAYMENTS, STRIPE_TAX_RATE_ID: "txr_vat20" } });
  assert.deepEqual(taxed.calls.stripe[0].line_items[0].tax_rates, ["txr_vat20"]);
  assert.deepEqual(other.calls.stripe[0].line_items[0].tax_rates, ["txr_vat20"]);
});

test("checkout switches with the offer, whatever the pages still say", async () => {
  const script = `
    const { createCheckoutHandler } = await import("./api/checkout.js");
    const { catalogItem } = await import("./assets/catalog.js");
    const { paymentSettings } = await import("./lib/stripe.js");
    const out = {};
    for (const service of ["new-year-digital-upgrade", "growth-launch-package"]) {
      let charged = null;
      const res = { setHeader() {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
      await createCheckoutHandler({
        settings: () => paymentSettings(process.env), storageReady: () => true, rateLimit: false, origin: () => "https://www.veltramedia.com",
        lookup: async (slug) => ({ slug, name: slug, description: "", amount: catalogItem(slug).price * 100, currency: "gbp", purchasable: true, test_only: false }),
        record: async () => {},
        stripe: async (path, { params }) => { charged = params.line_items[0].price_data.unit_amount; return { id: "cs_test_a", url: "https://x.test/", livemode: false, expires_at: 2e9 }; },
      })({ method: "POST", headers: { "content-type": "application/json", origin: "https://www.veltramedia.com", host: "www.veltramedia.com" }, body: { service, name: "Ann Buyer", email: "ann@example.com", terms: true, fax: "" } }, res);
      out[service] = [res.code, res.body.code ?? null, charged];
    }
    process.stdout.write(JSON.stringify(out));`;
  const results = await Promise.all(
    Object.entries(STATES).map(async ([name, state]) => {
      const { stdout } = await run(
        process.execPath,
        ["--import", "./tests/support/offer-state.mjs", "--input-type=module", "-e", script],
        { env: { PATH: process.env.PATH, ...PAYMENTS, SITE_URL: "https://www.veltramedia.com", OFFER_STATE: JSON.stringify(state) } },
      );
      return [name, JSON.parse(stdout)];
    }),
  );
  for (const [name, result] of results) {
    const active = ["on", "dated"].includes(name);
    assert.deepEqual(result["growth-launch-package"], [200, null, active ? 19900 : 49900], name);
    assert.deepEqual(result[OFFER.slug], active ? [200, null, 19900] : [409, "offer_ended", null], name);
  }
});

// ── Campaign tags ──────────────────────────────────────────────────────────

test("campaign tags are cleaned, carried between pages and saved with the order", async () => {
  const tags = readUtm(new URLSearchParams("utm_source=facebook&utm_campaign=new-year&fbclid=abc&price=1"));
  assert.deepEqual(tags, { utm_source: "facebook", utm_campaign: "new-year" });
  assert.deepEqual(readUtm({ utm_source: "<b>x</b>\u0000", utm_medium: 5, utm_term: " ", __proto__: { utm_id: "x" } }), { utm_source: "bx/b" });
  assert.equal(readUtm({ utm_source: "a".repeat(500) }).utm_source.length, 100);
  for (const nothing of [null, undefined, "utm_source=x", 3]) assert.deepEqual(readUtm(nothing), {});
  assert.equal(
    withUtm("/checkout?service=new-year-digital-upgrade#top", tags),
    "/checkout?service=new-year-digital-upgrade&utm_source=facebook&utm_campaign=new-year#top",
  );
  const { data } = validateCheckout({ service: "landing-page", name: "Ann", email: "a@b.co", terms: true, utm: { ...tags, other: "x" } });
  assert.deepEqual(data.utm, tags);

  const { calls } = await buy({ service: OFFER.replaces, utm: tags });
  assert.deepEqual(calls.records[0].details.utm, tags);
  assert.equal(calls.stripe[0].metadata.utm_source, "facebook");
  const plain = await buy({ service: OFFER.replaces });
  assert.ok(!("utm" in plain.calls.records[0].details));
});

// ── Rebuild once the end date passes ───────────────────────────────────────

test("the hourly job asks for one new build after the last day, and only then", async () => {
  const hook = "https://api.vercel.com/v1/integrations/deploy/prj_x/y";
  const env = { VERCEL_DEPLOY_HOOK_URL: hook, SITE_URL: "https://www.veltramedia.com" };
  const offer = { ...ON, endDate: "2027-01-31" };
  const after = Date.parse("2027-02-01T00:10:00Z");
  const ask = async (options, sitemap = "<loc>https://www.veltramedia.com/new-year-offer</loc>") => {
    const calls = [];
    const request = async (url, { method = "GET" } = {}) => {
      calls.push(`${method} ${url}`);
      return { ok: true, text: async () => sitemap };
    };
    const result = await rebuildIfOfferEnded({ now: after, offer, env, request, ...options });
    return [result, calls.filter((call) => call.startsWith("POST")).length];
  };
  assert.deepEqual(await ask(), [true, 1]);
  assert.deepEqual(await ask({}, "<loc>https://www.veltramedia.com/pricing</loc>"), [false, 0], "already rebuilt");
  assert.deepEqual(await ask({ now: Date.parse("2027-01-31T12:00:00Z") }), [false, 0], "still on");
  assert.deepEqual(await ask({ offer: ON }), [false, 0], "no end date");
  assert.deepEqual(await ask({ offer: { ...offer, enabled: false } }), [false, 0], "switched off");
  assert.deepEqual(await ask({ env: {} }), [false, 0], "no hook");
  assert.deepEqual(await ask({ env: { ...env, VERCEL_DEPLOY_HOOK_URL: "https://evil.example/" } }), [false, 0]);
});
