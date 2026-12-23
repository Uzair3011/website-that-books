import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { SETUP_TOTAL, SYSTEM } from "../assets/business.js";
import { catalogItem } from "../assets/catalog.js";
import { currentSlug } from "../assets/offer.js";
import { pages, redirects, utilityPages } from "../src/pages.js";
import { renderPage } from "../src/layout.js";

const ORIGIN = "https://www.veltramedia.com";

test("the production build emits every route with a correct canonical, and a matching sitemap and robots file", async () => {
  execFileSync(process.execPath, ["scripts/build.mjs"], {
    env: { ...process.env, SITE_URL: `${ORIGIN}/` },
    stdio: "pipe",
  });
  // Recursive, because articles are nested routes (dist/resources/<slug>.html).
  const files = (await readdir(resolve("dist"), { recursive: true })).map((file) => file.replaceAll("\\", "/"));
  assert.ok(files.includes("index.html"));
  assert.ok(files.includes("404.html"));

  for (const page of pages) {
    const file = page.path === "/" ? "index.html" : `${page.path.slice(1)}.html`;
    assert.ok(files.includes(file), `missing ${file}`);
    const html = await readFile(resolve("dist", file), "utf8");
    assert.ok(
      html.includes(`<link rel="canonical" href="${ORIGIN}${page.path}" />`),
      `${page.path} canonical`,
    );
    assert.ok(
      html.includes(`<meta property="og:image" content="${ORIGIN}/assets/`),
      `${page.path} absolute og:image`,
    );
    assert.equal(
      html.match(/<h1[\s>]/g)?.length,
      1,
      `${page.path} must have exactly one h1`,
    );
  }

  const notFound = await readFile(resolve("dist", "404.html"), "utf8");
  assert.match(notFound, /<meta name="robots" content="noindex" \/>/);

  const sitemap = await readFile(resolve("dist", "sitemap.xml"), "utf8");
  for (const page of pages)
    assert.ok(sitemap.includes(`<loc>${ORIGIN}${page.path}</loc>`), page.path);
  // Redirect sources and the 404 must never be advertised as canonical URLs.
  for (const from of Object.keys(redirects))
    assert.ok(!sitemap.includes(`<loc>${ORIGIN}${from}</loc>`), from);
  assert.ok(!sitemap.includes("/404"));
  // Checkout pages are built and noindex, but never advertised.
  for (const page of utilityPages) {
    const html = await readFile(resolve("dist", `${page.path.slice(1)}.html`), "utf8");
    assert.match(html, /<meta name="robots" content="noindex" \/>/, page.path);
    assert.equal(html.match(/<h1[\s>]/g)?.length, 1, `${page.path} must have exactly one h1`);
    assert.ok(!sitemap.includes(`<loc>${ORIGIN}${page.path}</loc>`), page.path);
  }

  // Every URL carries a real date and nothing search engines ignore.
  const entries = [...sitemap.matchAll(/<url>(.*?)<\/url>/g)].map((match) => match[1]);
  assert.equal(entries.length, pages.length);
  for (const entry of entries)
    assert.match(entry, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/, entry);
  assert.ok(!sitemap.includes("<priority>"));

  const robots = await readFile(resolve("dist", "robots.txt"), "utf8");
  assert.match(robots, /Disallow: \/api\//);
  assert.match(robots, new RegExp(`Sitemap: ${ORIGIN}/sitemap.xml`));
  // /admin stays crawlable so its noindex is seen.
  assert.ok(!/Disallow: \/admin/.test(robots));

  const llms = await readFile(resolve("dist", "llms.txt"), "utf8");
  assert.match(llms, /^# Veltra Media\n/);
  for (const [, url] of llms.matchAll(/\((https:\/\/[^)]+)\)/g))
    assert.ok(pages.some((page) => `${ORIGIN}${page.path}` === url), `llms.txt links to ${url}`);

  const home = await readFile(resolve("dist", "index.html"), "utf8");
  assert.match(home, /<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1" \/>/);
});

test("the build refuses a non-HTTPS or path-bearing SITE_URL", () => {
  for (const bad of ["http://example.com/", "https://example.com/sub/"])
    assert.throws(() =>
      execFileSync(process.execPath, ["scripts/build.mjs"], {
        env: { ...process.env, SITE_URL: bad },
        stdio: "pipe",
      }),
    );
});

test("every internal link resolves to a real route or a declared redirect", () => {
  const known = new Set([
    ...[...pages, ...utilityPages].map((page) => page.path),
    ...Object.keys(redirects),
  ]);
  const problems = [];
  for (const page of [...pages, ...utilityPages]) {
    const html = renderPage(page, { origin: ORIGIN });
    const ids = new Set(
      [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]),
    );
    for (const [, href] of html.matchAll(/href="(\/[^"]*)"/g)) {
      const [path, fragment] = href.split("?")[0].split("#");
      if (
        path &&
        !known.has(path) &&
        !path.startsWith("/assets/") &&
        path !== "/favicon.ico"
      )
        problems.push(`${page.path} → ${href}`);
      // A same-page fragment must exist on the page that links to it.
      if (!path && fragment && !ids.has(fragment))
        problems.push(`${page.path} → #${fragment} (no such id)`);
    }
  }
  assert.deepEqual(problems, []);
});

test("structured data on every page is valid JSON and claims nothing unverifiable", () => {
  const banned = /aggregateRating|reviewCount|ratingValue|streetAddress|openingHours/;
  for (const page of pages) {
    const html = renderPage(page, { origin: ORIGIN });
    const blocks = [
      ...html.matchAll(
        /<script type="application\/ld\+json">(.*?)<\/script>/gs,
      ),
    ].map((match) => match[1]);
    assert.ok(blocks.length > 0, `${page.path} has no structured data`);
    for (const block of blocks) {
      const data = JSON.parse(block.replace(/\\u003c/g, "<"));
      assert.ok(data["@context"], `${page.path} missing @context`);
      assert.ok(!banned.test(block), `${page.path} claims unverifiable data`);
    }
  }
});

test("prices are GBP everywhere, and the med-spa figures match the service list", () => {
  const rendered = pages.map((page) => ({
    path: page.path,
    html: renderPage(page, { origin: ORIGIN }),
  }));

  // No page may quote a dollar amount or name USD. The site sells in GBP.
  for (const { path, html } of rendered) {
    const text = html.replace(/<[^>]+>/g, " ");
    assert.equal(
      /\$\s?\d/.test(text),
      false,
      `${path} shows a dollar amount`,
    );
    assert.equal(/\bUSD\b/.test(text), false, `${path} mentions USD`);
  }

  const money = (amount) => `£${amount.toLocaleString("en-GB")}`;
  const medSpa = rendered.find((page) => page.path === "/med-spa-growth-system");
  const terms = rendered.find((page) => page.path === "/terms");
  const pricing = rendered.find((page) => page.path === "/pricing");

  // The package price and care plan must appear on the med-spa page, the terms
  // and /pricing; the terms and /pricing also name every component price.
  // /pricing shows the New Year offer instead while that is on.
  const onSale = catalogItem(currentSlug("growth-launch-package")).price;
  for (const [target, price] of [[medSpa, SETUP_TOTAL], [terms, SETUP_TOTAL], [pricing, onSale]]) {
    assert.ok(
      target.html.includes(money(price)),
      `${target.path} is missing the ${money(price)} package price`,
    );
    assert.ok(
      target.html.includes(`£${SYSTEM.care}`),
      `${target.path} is missing the £${SYSTEM.care} care plan`,
    );
  }
  // A struck-through "bought separately" figure must be the real sum of the
  // included services' published prices, never an invented reference price.
  const separately = SYSTEM.components.reduce((total, c) => total + c.price, 0);
  for (const target of [medSpa, pricing]) {
    const was = [...target.html.matchAll(/<s class="price-was">[\s\S]*?£([\d,]+)<\/s>/g)];
    assert.ok(was.length > 0, `${target.path} shows no bought-separately figure`);
    for (const [, amount] of was)
      assert.equal(Number(amount.replace(",", "")), separately, `${target.path} strikes through £${amount}`);
  }
  for (const target of [terms, pricing])
    for (const component of SYSTEM.components)
      assert.ok(
        target.html.includes(money(component.price)),
        `${target.path} is missing ${component.name} at ${money(component.price)}`,
      );

  // The retired launch offer must not resurface in copy anywhere.
  for (const { path, html } of rendered)
    assert.equal(
      /launch (offer|price|setup)|voice minutes|SMS segments/i.test(html),
      false,
      `${path} still references the retired bundle offer`,
    );
});

test("every SVG asset is well-formed XML with no HTML-only entities", async () => {
  // XML defines only these five. A stray &middot; or &ndash; makes the whole
  // file fail to parse, and the browser silently shows alt text instead.
  const allowed = new Set(["amp", "lt", "gt", "quot", "apos"]);
  const dir = resolve("assets/work");
  const files = [
    ...(await readdir(dir)).map((name) => resolve(dir, name)),
    resolve("assets/social-card.svg"),
    resolve("assets/favicon.svg"),
  ].filter((file) => file.endsWith(".svg"));
  assert.ok(files.length > 0, "no SVG assets found");
  for (const file of files) {
    const svg = await readFile(file, "utf8");
    for (const [, name] of svg.matchAll(/&([a-zA-Z][a-zA-Z0-9]*);/g))
      assert.ok(
        allowed.has(name),
        `${file} uses &${name}; which is undefined in XML`,
      );
    assert.match(svg.trimStart(), /^<svg[\s>]/, `${file} is not an svg root`);
    assert.match(svg.trimEnd(), /<\/svg>$/, `${file} is truncated`);
  }
});

test("the privacy policy names every provider that receives visitor data, and the ICO", () => {
  // If a new provider or data flow is added, the privacy page must say so.
  const privacy = pages.find((page) => page.path === "/privacy");
  const html = renderPage(privacy, { origin: ORIGIN });
  for (const name of ["Supabase", "Gemini", "Groq", "ElevenLabs", "Vercel", "Google Calendar"])
    assert.ok(html.includes(name), `/privacy does not mention ${name}`);
  for (const section of ["controller", "lawful basis", "Transfers outside the UK", "Your rights", "ico.org.uk"])
    assert.ok(html.includes(section), `/privacy is missing "${section}"`);
});

test("homepage card visuals are all present, with no clashing SVG ids", async () => {
  const { existsSync } = await import("node:fs");
  const home = pages.find((page) => page.path === "/");
  const html = renderPage(home, { origin: ORIGIN });
  // Nine illustrations, two cards showing real screenshots of our pages, and
  // the live website health panel in place of a website care picture.
  assert.equal((html.match(/class="card-visual"/g) || []).length, 9);
  assert.equal((html.match(/class="health"/g) || []).length, 1);
  for (const name of ["service-web-design", "service-landing-pages"]) {
    assert.ok(html.includes(`src="/assets/img/${name}.webp"`), `${name} screenshot is not on the homepage`);
    assert.ok(existsSync(`assets/img/${name}.webp`), `${name}.webp is missing`);
  }
  const ids = [...html.matchAll(/<(?:radialGradient|linearGradient|clipPath) id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, "duplicate SVG ids on the homepage");
});

test("/work lists every project, labels concepts, and its images exist", async () => {
  const { existsSync } = await import("node:fs");
  const { PROJECTS } = await import("../src/projects.js");
  const work = pages.find((page) => page.path === "/work");
  const html = renderPage(work, { origin: ORIGIN });
  for (const [, src] of html.matchAll(/<img[^>]+src="(\/assets\/[^"]+)"/g))
    assert.ok(existsSync(`.${src}`), `${src} is missing`);
  for (const project of PROJECTS) {
    assert.ok(html.includes(project.name), `${project.name} is not on /work`);
    assert.equal(typeof project.concept, "boolean", `${project.name} must say whether it is a concept`);
    assert.ok(project.imageAlt?.trim(), `${project.name} needs a description of its image`);
  }
  const concepts = PROJECTS.filter((project) => project.concept).length;
  assert.equal((html.match(/class="project-flag">Concept</g) || []).length, concepts);
  assert.equal(PROJECTS.filter((project) => project.featured).length, 1, "exactly one featured project");
});

test("the homepage shows real projects only and links to /work", async () => {
  const { PROJECTS } = await import("../src/projects.js");
  const home = pages.find((page) => page.path === "/");
  const html = renderPage(home, { origin: ORIGIN });
  const block = html.slice(html.indexOf('id="work"'), html.indexOf('id="explore"'));
  assert.ok(block.length > 0, "the homepage has no work section");
  assert.ok(!block.includes("project-flag\">Concept"), "a concept is on the homepage");
  for (const project of PROJECTS.filter((project) => !project.concept))
    assert.ok(block.includes(project.name), `${project.name} is not on the homepage`);
  assert.ok(html.includes('href="/work"'), "the homepage does not link to /work");
});

test("reviews stay hidden until there are real ones, and each says where it came from", async () => {
  const { REVIEWS } = await import("../src/reviews.js");
  const { reviewsSection } = await import("../src/pages/home.js");
  assert.equal(reviewsSection([]), "");
  // Every review must be checkable: invented reviews are illegal in the UK.
  for (const review of REVIEWS) {
    for (const field of ["name", "text", "source"])
      assert.ok(review[field]?.trim(), `a review is missing its ${field}`);
    // A rating is optional (not every client gives one), but never a made-up one.
    if (review.rating !== undefined) assert.ok(Number.isInteger(review.rating) && review.rating >= 1 && review.rating <= 5);
    assert.notEqual(review.source, "preview", "a preview review was left in src/reviews.js");
  }
  const sample = { name: "Ann Lee", business: "Lee Florist, Redcar", rating: 4, text: "Quick and clear.", source: "Email" };
  const html = reviewsSection([sample]);
  assert.match(html, /Rated 4 out of 5/);
  assert.match(html, /Ann Lee/);
  // One review still fills the strip, but screen readers hear it once, and it drifts left to right.
  const single = reviewsSection([{ name: "Ann Lee", text: "Quick and clear.", source: "Email" }]);
  assert.equal(single.match(/<li>/g).length, 2, "the visible list should hold the review once per copy");
  assert.equal(single.match(/<li aria-hidden="true">/g).length, 14, "filler copies must be hidden from assistive tech");
  assert.match(single, /dir-right/);
  assert.ok(!single.includes("review-stars"), "stars appeared without a rating");
});

test("every deploy gets fresh asset URLs, including imported modules", async () => {
  // Versioned assets are cached for a year, so stale CSS or JS must never pair with new HTML.
  const { ASSET_VERSION } = await import("../src/asset-version.js");
  execFileSync(process.execPath, ["scripts/build.mjs"], {
    env: { ...process.env, SITE_URL: `${ORIGIN}/` },
    stdio: "pipe",
  });
  const index = await readFile(resolve("dist", "index.html"), "utf8");
  assert.ok(index.includes(`/assets/styles.css?v=${ASSET_VERSION}`));
  assert.ok(index.includes(`/assets/app.js?v=${ASSET_VERSION}`));
  assert.ok(!/(src|href)="\/assets\/[\w-]+\.(js|css)"/.test(index), "an unversioned asset URL remains");
  for (const name of ["app.js", "business.js", "checkout.js"]) {
    const source = await readFile(resolve("dist", "assets", name), "utf8");
    for (const [, specifier] of source.matchAll(/\bfrom\s*"(\.\/[^"]+)"/g))
      assert.match(specifier, new RegExp(`\\?v=${ASSET_VERSION}$`), `${name} imports ${specifier}`);
  }
});

test("the stylesheet ships minified, and only versioned assets get a long cache", async () => {
  const { minifyCss } = await import("../scripts/minify-css.mjs");
  assert.equal(
    minifyCss('a  >  b { color : red ; /* note */ width: calc(100% - 2px); }\n.x::before { content: "/* a ; b */"; }'),
    'a > b{color : red;width: calc(100% - 2px)}.x::before{content: "/* a ; b */"}',
  );
  execFileSync(process.execPath, ["scripts/build.mjs"], {
    env: { ...process.env, SITE_URL: `${ORIGIN}/` },
    stdio: "pipe",
  });
  const source = await readFile(resolve("assets", "styles.css"), "utf8");
  const built = await readFile(resolve("dist", "assets", "styles.css"), "utf8");
  assert.ok(built.length < source.length * 0.8, "styles.css is not minified");
  assert.equal(built, minifyCss(source));

  // Images and vendor files are referenced without ?v=, so a year-long cache
  // must apply only to requests that carry a version.
  const { headers } = JSON.parse(await readFile("vercel.json", "utf8"));
  for (const rule of headers) {
    const cache = rule.headers.find((header) => header.key === "Cache-Control")?.value || "";
    if (!/immutable/.test(cache) || rule.source === "/assets/fonts/(.*)") continue;
    assert.deepEqual(rule.has, [{ type: "query", key: "v" }], `${rule.source} is immutable without ?v=`);
  }
});
