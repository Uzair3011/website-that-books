// The New Year offer's shared pieces: the bar on every page, the yellow price tag, the homepage
// section, and the figures for whichever package is on sale today. Every number comes from
// assets/offer.js and the services' own prices in assets/catalog.js.
import { catalogItem, packageSaving } from "../assets/catalog.js";
import { OFFER, currentSlug, offerActive, offerEndLabel } from "../assets/offer.js";
import { checkoutEnabled } from "../lib/payments.js";
import { CTA, icon } from "./site.js";

export const gbp = (amount) => `£${amount.toLocaleString("en-GB")}`;

export const offerOn = offerActive();
const offerItem = catalogItem(OFFER.slug);
export const offerSaving = packageSaving(offerItem);
export const endLabel = offerEndLabel();

// The four things in the offer, in the order the advert lists them.
export const OFFER_ITEMS = [
  {
    slug: "multi-page-website",
    icon: "layout",
    name: "Professional website, up to five pages",
    text: "A mobile-first website that says clearly what you do and makes it easy to get in touch.",
  },
  {
    slug: "local-seo-google-business-profile",
    icon: "pin",
    name: "Google Business Profile setup and optimisation, plus local SEO setup",
    text: "Your Google profile and website are set up with the same clear details about what you do and where.",
  },
  {
    slug: "ai-receptionist-website-chat",
    icon: "chat",
    name: "AI receptionist and website chat",
    text: "Answers questions on calls and on your website, using information you have approved, even after hours.",
  },
  {
    slug: "crm-booking-automation",
    icon: "flow",
    name: "One dashboard for every enquiry, with booking and follow-up automation",
    text: "Every enquiry lands in one place, customers can book a time, and reminders and follow-up go out for you.",
  },
].map((item) => ({ ...item, price: catalogItem(item.slug).price }));
if (OFFER_ITEMS.map((item) => item.slug).join() !== offerItem.includes.join())
  throw new Error("src/offer.js must describe exactly the services the offer includes.");

// Included on top at no added cost, from the catalogue. Never priced and never part of the saving.
export const OFFER_EXTRAS = offerItem.extras;
const carePrice = gbp(catalogItem("website-care").price);
export const EXTRAS_TEXT = "Logo, social pages, business email and 3 months of website care included.";
/** Website Care never starts charging by itself: checkout takes one payment and keeps no card. */
export const CARE_TERMS = `Your first 3 months of Website Care are free. After that it’s optional, from ${carePrice} a month, and we won’t charge you unless you choose to continue.`;

/**
 * The bundle on sale today: the offer while it is on, otherwise the Growth Launch Package.
 * /pricing and the articles that mention the package read it, so they switch together.
 */
const current = catalogItem(currentSlug(OFFER.replaces));
export const PACKAGE = {
  slug: current.slug,
  name: current.name,
  price: current.price,
  ...packageSaving(current),
  extras: current.extras,
  // Finishes an article's sentence listing the services: the offer's extras, or nothing.
  plusExtras: current.extras.length
    ? ", plus a logo, social pages, business email and 3 months of free website care"
    : "",
  // The name as it appears in an article: a link to the offer page while there is one.
  link: offerOn ? `<a href="${OFFER.path}">${current.name}</a>` : current.name,
};

/** The main button's target. Without online checkout in this build, it asks for a plan instead. */
export const buyHref = checkoutEnabled() ? `/checkout?service=${OFFER.slug}` : CTA.href;
export const buyLabel = `Get it for ${gbp(OFFER.price)}`;

// Both are the wording of the advert, so a visitor sees the same offer they clicked on.
export const OFFER_HEADING = `Get online this New Year for ${gbp(OFFER.price)}`;
export const OFFER_TEXT = `A professional website, your Google Business Profile, an AI receptionist and one dashboard for every enquiry. ${EXTRAS_TEXT}`;

/**
 * The slim bar above the header. It is part of the page's HTML, so nothing moves when it appears;
 * assets/init.js hides it before the first paint for anyone who has closed it.
 */
export const offerBar = () =>
  offerOn
    ? `<aside class="offer-bar" aria-label="New Year offer">
      <a href="${OFFER.path}">New Year offer: website, Google, AI receptionist and dashboard for ${gbp(OFFER.price)}. <span>See the offer</span></a>
      <button class="offer-bar-close" type="button" data-offer-close aria-label="Close the New Year offer bar">${icon("x")}</button>
    </aside>`
    : "";

/** Lets assets/init.js end the offer on time in a page built before its last day. */
export const offerHtmlAttributes =
  offerOn && OFFER.endDate ? ` data-offer-ends="${OFFER.endDate}" data-offer-path="${OFFER.path}"` : "";

/** The price block, drawn as the yellow price tag from the advert. */
export const priceTag = () => `<div class="price-tag">
            <div class="price-tag-shape">
              <span class="price-tag-hole" aria-hidden="true"></span>
              <p class="price-tag-was"><s class="price-was">${gbp(offerSaving.separately)}</s> <span>bought separately</span></p>
              <p class="price-tag-now">${gbp(OFFER.price)}</p>
              <p class="price-tag-saving"><b>You save ${gbp(offerSaving.saving)}.</b> One-off price.</p>${
                endLabel ? `\n              <p class="price-tag-ends">Offer ends ${endLabel}.</p>` : ""
              }
            </div>
          </div>`;

/** The homepage's offer section, directly below the hero. Nothing at all when the offer is off. */
export const homeOffer = () =>
  offerOn
    ? `      <section class="section tight offer-home" id="new-year-offer">
        <div class="container">
          <div class="offer-home-card">
            <div class="offer-home-copy">
              <p class="eyebrow">New Year offer</p>
              <h2>${OFFER_HEADING}</h2>
              <p>${OFFER_TEXT}</p>
              <a class="btn" href="${OFFER.path}">See the New Year offer${icon("arrow-up")}</a>
            </div>
          ${priceTag()}
          </div>
        </div>
      </section>

`
    : "";
