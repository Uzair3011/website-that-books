import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve, extname } from "node:path";
import availability from "../api/availability.js";
import book from "../api/book.js";
import chat from "../api/chat.js";
import checkout from "../api/checkout.js";
import checkoutStatus from "../api/checkout-status.js";
import { handleStripeWebhook } from "../api/stripe-webhook.js";
import voice from "../api/voice.js";
import inquiry from "../api/inquiry.js";
import journey from "../api/journey.js";
import leads from "../api/leads.js";
import status from "../api/status.js";
import { renderConfigScript } from "../lib/public-config.js";
import { renderAdminPage } from "../src/admin.js";
import { llmsTxt, sitemapXml } from "./seo-files.mjs";
import { vendorFiles } from "./vendor.mjs";
import { renderPage } from "../src/layout.js";
import { notFoundPage, pageByPath, resolveRedirect, temporaryRedirect } from "../src/pages.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const port = Number(process.env.PORT || 4174);
const origin = process.env.SITE_URL || "https://www.veltramedia.com";
const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
  ".xml": "application/xml",
};
const sitemap = sitemapXml(origin);
const llms = llmsTxt(origin);

const server = createServer(async (req, res) => {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (body) => {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(body));
  };
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const rawPath = decodeURIComponent(url.pathname);
    const pathname = rawPath.replace(/\/$/, "") || "/";
    if (pathname === "/api/status") return status(req, res);
    if (pathname === "/api/availability") return await availability(req, res);
    if (pathname === "/api/checkout-status") return await checkoutStatus(req, res);
    // Stripe signs the exact bytes it sends, so the webhook gets the raw body, as on Vercel.
    if (pathname === "/api/stripe-webhook") {
      if (req.method !== "POST") return res.status(405).json({ ok: false });
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const { status, body } = await handleStripeWebhook(
        Buffer.concat(chunks),
        req.headers["stripe-signature"],
      );
      return res.status(status).json(body);
    }
    if (pathname === "/assets/config.js") {
      res.setHeader("Content-Type", mime[".js"]);
      res.setHeader("Cache-Control", "no-store");
      return res.end(renderConfigScript());
    }
    const handler = {
      "/api/inquiry": inquiry,
      "/api/book": book,
      "/api/leads": leads,
      "/api/chat": chat,
      "/api/voice": voice,
      "/api/checkout": checkout,
      "/api/journey": journey,
    }[pathname];
    if (handler) {
      // AI-agent leads carry call transcripts, so they get more room than the forms.
      const limit =
        { "/api/leads": 256 * 1024, "/api/chat": 32 * 1024, "/api/journey": 96 * 1024 }[pathname] || 8192;
      let bytes = 0;
      const chunks = [];
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > limit)
          return res.status(413).json({
            ok: false,
            message: "Your request is too long. Please shorten your message.",
          });
        chunks.push(chunk);
      }
      req.body = Buffer.concat(chunks).toString();
      return await handler(req, res);
    }
    // The raw path, so `/x/` and `/x.html` get the same 308 they get on Vercel.
    const redirectTo = resolveRedirect(rawPath);
    if (redirectTo) {
      res.writeHead(308, { Location: redirectTo + url.search });
      return res.end();
    }
    const temporaryTo = temporaryRedirect(pathname);
    if (temporaryTo) {
      res.writeHead(302, { Location: temporaryTo + url.search });
      return res.end();
    }
    if (!["GET", "HEAD"].includes(req.method)) {
      res.setHeader("Allow", "GET, HEAD");
      return res.status(405).json({ message: "Method not allowed." });
    }
    res.setHeader("Cache-Control", "no-store");

    if (pathname === "/admin") {
      res.setHeader("Content-Type", mime[".html"]);
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
      return res.end(req.method === "HEAD" ? undefined : renderAdminPage());
    }
    if (vendorFiles[pathname]) {
      res.setHeader("Content-Type", mime[".js"]);
      return res.end(await readFile(resolve(root, vendorFiles[pathname])));
    }
    const page = pageByPath.get(pathname);
    if (page) {
      res.setHeader("Content-Type", mime[".html"]);
      return res.end(
        req.method === "HEAD" ? undefined : renderPage(page, { origin }),
      );
    }
    if (pathname === "/sitemap.xml") {
      res.setHeader("Content-Type", mime[".xml"]);
      return res.end(req.method === "HEAD" ? undefined : sitemap);
    }
    if (pathname === "/llms.txt") {
      res.setHeader("Content-Type", `${mime[".txt"]}; charset=utf-8`);
      return res.end(req.method === "HEAD" ? undefined : llms);
    }

    const file =
      (/^\/assets\/[a-zA-Z0-9_./-]+$/.test(pathname) &&
      !pathname.includes("..")
        ? pathname.slice(1)
        : null) ||
      (["/favicon.ico", "/robots.txt"].includes(pathname)
        ? pathname.slice(1)
        : null);
    if (file) {
      try {
        const data = await readFile(resolve(root, file));
        res.setHeader(
          "Content-Type",
          mime[extname(file)] || "application/octet-stream",
        );
        return res.end(req.method === "HEAD" ? undefined : data);
      } catch {
        /* Falls through to the 404 page below. */
      }
    }
    res.statusCode = 404;
    res.setHeader("Content-Type", mime[".html"]);
    res.end(
      req.method === "HEAD" ? undefined : renderPage(notFoundPage, { origin }),
    );
  } catch {
    res.status(400).json({ message: "Invalid request." });
  }
});
server.listen(port, "127.0.0.1", () =>
  console.log(`Veltra Media → http://localhost:${port}`),
);
