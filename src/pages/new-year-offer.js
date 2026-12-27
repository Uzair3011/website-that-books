// The New Year offer's landing page, where the Facebook and Instagram adverts send people. It is
// only published while the offer is on (src/pages.js); afterwards the address gives a temporary
// redirect to /pricing. Name, price and end date come from assets/offer.js.
import { catalogItem } from "../../assets/catalog.js";
import { OFFER } from "../../assets/offer.js";
import {
  CARE_TERMS,
  EXTRAS_TEXT,
  OFFER_EXTRAS,
  OFFER_HEADING,
  OFFER_ITEMS,
  OFFER_TEXT,
  buyHref,
  buyLabel,
  endLabel,
  gbp,
  offerSaving,
  priceTag,
} from "../offer.js";
import { projectCard } from "../project-cards.js";
import { PROJECTS } from "../projects.js";
import { REVIEWS } from "../reviews.js";
import { SITE, breadcrumbJsonLd, faqJsonLd, faqSection, finalCta, icon, serviceJsonLd } from "../site.js";
import { reviewsSection } from "./home.js";
import { STEPS } from "./how-it-works.js";

const AUDIENCES = [
  {
    icon: "pin",
    title: "Local business",
    text: "You serve customers in your area and want to be easy to find, contact and book.",
  },
  {
    icon: "star",
    title: "New business",
    text: "Your business is new and needs a website, a Google profile and one place for enquiries.",
  },
  {
    icon: "smartphone",
    title: "Online business",
    text: "You sell or work online and want a clear website and quick answers for customers.",
  },
];

const FAQS = [
  {
    q: `Is ${gbp(OFFER.price)} the full price?`,
    a: "<p>It’s a one-off price for everything listed. VAT is added if it applies. You own your domain name and business email, so you pay the provider for the domain and the mailbox. AI usage is charged at cost. We confirm these costs in writing before we start.</p>",
  },
  {
    q: "Do I have to pay every month?",
    a: `<p>No. ${CARE_TERMS.replace("Website Care", '<a href="/website-care">Website Care</a>')} AI usage is charged at cost.</p>`,
  },
  {
    q: "Do I own the website?",
    a: "<p>Yes. Once it’s paid for, the website and its original content are yours.</p>",
  },
  {
    q: "I only sell online. Is this for me?",
    a: "<p>Yes. Google usually only gives Business Profiles to businesses that meet customers in person, so an online-only shop may not qualify. You still get the website, search setup, AI receptionist and dashboard.</p>",
  },
  {
    q: "I already have a website. Can I still get this?",
    a: "<p>Yes. We’ll build you a new one as part of the package.</p>",
  },
  {
    q: "What if I already have a logo, social pages or email?",
    a: "<p>We’ll use what you have and only set up what’s missing.</p>",
  },
];

// Client work only: a live site on the client's own address. Concepts and our own demo stay on /work.
const clientWork = PROJECTS.filter((project) => !project.concept && /^https:/.test(project.url || ""));
const work = clientWork.length
  ? `
      <section class="section" id="work">
        <div class="container">
          <div class="section-head">
            <p class="eyebrow">Our work</p>
            <h2>Real client work you can open</h2>
            <p>This site is live. Click through and read it the way a customer would, or <a class="text-link" href="/work">see all our work</a>.</p>
          </div>
          <div class="work-list reveal">
${clientWork.map((project) => projectCard(project, { wide: true })).join("\n")}
          </div>
        </div>
      </section>
`
  : "";

const body = `      <section class="hero offer-hero">
        <div class="container">
          <div class="hero-grid">
            <div class="hero-copy">
              <p class="eyebrow">${OFFER.name}</p>
              <h1>${OFFER_HEADING}</h1>
              <p class="lede">${OFFER_TEXT}</p>
              <div class="button-row">
                <a class="btn" href="${buyHref}">${buyLabel}${icon("arrow-up")}</a>
                <a class="btn secondary" href="${SITE.whatsapp}" target="_blank" rel="noopener">${icon("whatsapp")}Ask us a question</a>
              </div>
            </div>
          ${priceTag()}
          </div>
        </div>
      </section>

      <section class="section band-light" id="included">
        <div class="container">
          <div class="section-head">
            <p class="eyebrow">What you get</p>
            <h2>Four services, set up together</h2>
            <p>The price beside each one is what it costs bought separately.</p>
          </div>
          <ul class="offer-items reveal">
${OFFER_ITEMS.map(
  (item) => `            <li>
              <span class="card-icon" aria-hidden="true">${icon(item.icon)}</span>
              <div><h3>${item.name}</h3><p>${item.text}</p></div>
              <p class="offer-item-price"><b>${gbp(item.price)}</b> <span>separately</span></p>
            </li>`,
).join("\n")}
          </ul>
          <div class="offer-extras">
            <h3>Also included at no extra cost</h3>
            <ul>
${OFFER_EXTRAS.map((extra) => `              <li>${icon("check")}<p><b>${extra.name}</b><span>${extra.text}</span></p></li>`).join("\n")}
            </ul>
          </div>
          <p class="offer-sum"><span>All four bought separately</span><b>${gbp(offerSaving.separately)}</b></p>
          <p class="offer-sum is-offer"><span>${OFFER.name}</span><b>${gbp(OFFER.price)}</b></p>
        </div>
      </section>

      <section class="section" id="who">
        <div class="container">
          <div class="section-head">
            <p class="eyebrow">Who it’s for</p>
            <h2>We help businesses get online and manage enquiries</h2>
          </div>
          <div class="card-grid cols-3 reveal">
${AUDIENCES.map(
  (item) => `            <article class="card">
              <span class="card-icon" aria-hidden="true">${icon(item.icon)}</span>
              <h3>${item.title}</h3>
              <p>${item.text}</p>
            </article>`,
).join("\n")}
          </div>
        </div>
      </section>

      <section class="section band-light" id="process">
        <div class="container">
          <div class="section-head">
            <p class="eyebrow">How it works</p>
            <h2>Four steps, and you always know which one you are in.</h2>
          </div>
          <ol class="steps reveal">
${STEPS.map(([title, text]) => `            <li><h3>${title}</h3><p>${text}</p></li>`).join("\n")}
          </ol>
        </div>
      </section>
${work}${reviewsSection(REVIEWS)}
${faqSection(FAQS, { heading: "Questions about the offer", eyebrow: "Offer FAQ" })}

${finalCta({
  heading: "Ready to get online?",
  body: `Your website, Google Business Profile, AI receptionist and dashboard, for ${gbp(OFFER.price)} one-off. ${EXTRAS_TEXT}`,
  primary: buyLabel,
  href: buyHref,
})}

      <section class="section tight" aria-label="Small print">
        <div class="container">
          <p class="disclosure offer-small-print">Price excludes VAT. You own your domain name and business email, so you pay the provider for the domain and the mailbox. AI usage is charged at cost. These costs are confirmed in writing before work starts. Google verifies Business Profiles before they go live. ${CARE_TERMS}${endLabel ? ` Offer ends ${endLabel}.` : ""}</p>
        </div>
      </section>`;

export default {
  path: OFFER.path,
  title: `New Year Offer: Website, Google & AI for ${gbp(OFFER.price)} | Veltra Media`,
  description: `Website, Google Business Profile, AI receptionist and dashboard for ${gbp(OFFER.price)} ex VAT. Logo, social pages, business email and 3 months of website care included.`,
  // Drawn from the same settings by scripts/offer-card.mjs; run it again if the price changes.
  ogImage: {
    src: "/assets/offer-card.png",
    width: 1200,
    height: 630,
    alt: `Get online this New Year for ${gbp(OFFER.price)}: website, Google Business Profile, AI receptionist and one dashboard, with logo, social pages, business email and 3 months of website care included. ${gbp(offerSaving.separately)} bought separately.`,
  },
  // The bar would only link to this page; the phone bar carries the offer's own button instead.
  offerBar: false,
  mobileCta: { href: buyHref, label: buyLabel },
  jsonLd: [
    {
      ...serviceJsonLd({
        name: OFFER.name,
        serviceType: ["Web design", "Local SEO", "AI receptionist", "Booking automation"],
        description: `${catalogItem(OFFER.slug).description} One-off price, excluding VAT.`,
        path: OFFER.path,
      }),
      offers: {
        "@type": "Offer",
        name: OFFER.name,
        price: OFFER.price,
        priceCurrency: "GBP",
        availability: "https://schema.org/InStock",
        url: SITE.origin + OFFER.path,
        ...(OFFER.endDate && { priceValidUntil: OFFER.endDate }),
      },
    },
    faqJsonLd(FAQS),
    breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "New Year offer", path: OFFER.path },
    ]),
  ],
  body,
};
