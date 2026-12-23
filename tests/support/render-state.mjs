// Prints what the whole site looks like in the state chosen by offer-state.mjs, as JSON.
import { purchasableItems } from "../../assets/catalog.js";
import { SITE } from "../../src/site.js";
import { pages, pageByPath, temporaryRedirect } from "../../src/pages.js";
import { renderPage } from "../../src/layout.js";
import { siteKnowledge } from "../../lib/site-knowledge.js";
import { llmsTxt, sitemapXml } from "../../scripts/seo-files.mjs";

process.stdout.write(
  JSON.stringify({
    paths: pages.map((page) => page.path),
    html: Object.fromEntries([...pageByPath.values()].map((page) => [page.path, renderPage(page)])),
    onSale: purchasableItems().map((item) => item.slug),
    redirect: temporaryRedirect("/new-year-offer"),
    sitemap: sitemapXml(SITE.origin),
    llms: llmsTxt(SITE.origin),
    chat: siteKnowledge(),
  }),
);
