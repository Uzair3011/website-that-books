import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { catalogItem } from "../../assets/catalog.js";
import { OFFER } from "../../assets/offer.js";
import { PACKAGE, offerOn } from "../../src/offer.js";

// These follow the switch in assets/offer.js: one set runs while the offer is on, the other while
// it is off.
const saveConsent = () => {
  if (sessionStorage.getItem("first-visit")) return;
  localStorage.setItem(
    "veltra-cookie-consent",
    JSON.stringify({ version: 1, analytics: false, updatedAt: new Date().toISOString() }),
  );
};
test.beforeEach(({ page }) => page.addInitScript(saveConsent));
const bar = (page) => page.locator(".offer-bar");

test.describe("offer on", () => {
  test.skip(!offerOn, "the offer is off");

  test("the bar links to the offer, stays closed once closed, and never moves the page", async ({ page, browserName }) => {
    await page.addInitScript(() => {
      window.shifts = [];
      try {
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.shifts.push(entry.value);
        }).observe({ type: "layout-shift", buffered: true });
      } catch {
        /* WebKit does not report layout shifts. */
      }
    });
    await page.goto("/");
    await expect(bar(page)).toBeVisible();
    await expect(bar(page).getByRole("link")).toHaveAttribute("href", OFFER.path);
    await page.waitForLoadState("networkidle");
    if (browserName === "chromium")
      expect(await page.evaluate(() => window.shifts.reduce((sum, value) => sum + value, 0))).toBeLessThan(0.02);
    // Slim: it leaves the page to the content, even on a phone.
    expect((await bar(page).boundingBox()).height).toBeLessThanOrEqual(52);

    await bar(page).getByRole("button", { name: "Close the New Year offer bar" }).click();
    await expect(bar(page)).toBeHidden();
    await page.goto("/pricing");
    await expect(page.locator("h1")).toBeVisible();
    await expect(bar(page)).toBeHidden();
  });

  test("a first visit on a small phone shows the main button without scrolling", async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem("first-visit", "1");
      localStorage.clear();
    });
    await page.setViewportSize({ width: 375, height: 667 });
    const errors = [];
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(OFFER.path);
    await expect(bar(page)).toHaveCount(0);
    const button = page.locator(".offer-hero .btn").first();
    await expect(page.getByRole("dialog", { name: "Your privacy choices" })).toBeVisible();
    const uncovered = await button.evaluate((element) => {
      const box = element.getBoundingClientRect();
      // Inside the rounded ends, along the top and bottom edges.
      return [0.15, 0.5, 0.85].every((x) =>
        [2, box.height - 2].every((y) => element.contains(document.elementFromPoint(box.left + box.width * x, box.top + y))),
      );
    });
    expect(uncovered).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test("£199 is the biggest thing in the price tag, at every width", async ({ page }) => {
    for (const width of [320, 375, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ["/", OFFER.path]) {
        await page.goto(path);
        const { now, others, inside } = await page.locator(".price-tag").evaluate((tag) => {
          const size = (element) => parseFloat(getComputedStyle(element).fontSize);
          const price = tag.querySelector(".price-tag-now");
          const [outer, inner] = [tag.getBoundingClientRect(), price.getBoundingClientRect()];
          return {
            now: size(price),
            others: Math.max(...[...tag.querySelectorAll("*")].filter((e) => e !== price && e.textContent.trim() && !e.contains(price)).map(size)),
            inside: inner.left >= outer.left && inner.right <= outer.right,
          };
        });
        expect(now, `${path} at ${width}`).toBeGreaterThan(others * 2.5);
        expect(inside, `${path} at ${width}`).toBe(true);
      }
    }
  });

  test("the offer page meets WCAG AA", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const path of [OFFER.path, "/", "/pricing"]) {
      await page.goto(path);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      expect(violations.map((v) => `${path} ${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
    }
  });

  test("campaign tags follow the visitor from the advert to checkout", async ({ page }) => {
    await page.goto(`${OFFER.path}?utm_source=facebook&utm_campaign=new-year`);
    const href = await page.locator(".offer-hero .btn").first().getAttribute("href");
    test.skip(!href.startsWith("/checkout"), "online checkout is not set up here");
    expect(href).toBe(`/checkout?service=${OFFER.slug}&utm_source=facebook&utm_campaign=new-year`);
    // Links to other sites are left alone.
    await expect(page.locator(".offer-hero .btn.secondary")).toHaveAttribute("href", "https://wa.me/447466539736");

    let sent;
    await page.route("**/api/checkout", async (route) => {
      sent = route.request().postDataJSON();
      await route.fulfill({ status: 503, json: { ok: false, message: "Stopped by the test." } });
    });
    await page.locator(".offer-hero .btn").first().click();
    await expect(page.locator("#summary-name")).toHaveText(OFFER.name);
    await expect(page.locator("#summary-total")).toHaveText("£199");
    await expect(bar(page)).toHaveCount(0);
    await page.locator("#checkout-name").fill("Test Buyer");
    await page.locator("#checkout-email").fill("buyer@example.com");
    await page.locator("#checkout-terms").check();
    await page.locator("#checkout-submit").click();
    await expect(page.locator("#checkout-message")).toHaveText("Stopped by the test.");
    expect(sent.service).toBe(OFFER.slug);
    expect(sent.utm).toEqual({ utm_source: "facebook", utm_campaign: "new-year" });
    expect(Object.keys(sent).join()).not.toMatch(/price|amount/);
  });

  test("the old package link opens the offer at checkout", async ({ page }) => {
    await page.goto("/checkout?service=growth-launch-package&price=1");
    test.skip(!(await page.locator("#checkout-form").count()), "online checkout is not set up here");
    await expect(page).toHaveURL(new RegExp(`service=${OFFER.slug}`));
    await expect(page.locator("#summary-total")).toHaveText("£199");
    await expect(page.locator("#checkout-service option")).not.toContainText(["Growth Launch Package"]);
    await expect(page.locator("#summary-extras li")).toHaveText(catalogItem(OFFER.slug).extras.map((extra) => extra.label));
    await expect(page.locator("#summary-features li")).toHaveCount(4);
    // The extras belong to this package only.
    await page.locator("#checkout-service").selectOption("multi-page-website");
    await expect(page.locator("#summary-extras")).toBeHidden();
    await expect(page.locator("#summary-total")).toHaveText("£179");
  });
});

test.describe("offer off", () => {
  test.skip(offerOn, "the offer is on");

  test("the £499 package is back, and the offer's address goes to /pricing", async ({ page, request }) => {
    const answer = await request.get(`${OFFER.path}?utm_source=facebook`, { maxRedirects: 0 });
    expect(answer.status()).toBe(302);
    expect(answer.headers().location).toBe("/pricing?utm_source=facebook");
    await page.goto("/");
    await expect(bar(page)).toHaveCount(0);
    await expect(page.locator(".offer-home")).toHaveCount(0);
    await page.goto(OFFER.path);
    await expect(page).toHaveURL(/\/pricing$/);
    await expect(page.locator(".bundle")).toContainText("£499");
    expect(PACKAGE.name).toBe("Growth Launch Package");
    await page.goto(`/checkout?service=${OFFER.slug}`);
    if (await page.locator("#checkout-form").count()) {
      await expect(page).toHaveURL(/service=growth-launch-package/);
      await expect(page.locator("#summary-total")).toHaveText("£499");
      await expect(page.locator("#checkout-message")).toContainText("The New Year offer has ended.");
    }
  });
});
