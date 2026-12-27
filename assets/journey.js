// What happens after someone buys: the five steps, which onboarding questions each package needs,
// how long the build takes, and the two client call types. Shared by the pages, the browser
// scripts and the server, so the "What happens next" page, the onboarding form and the emails
// always say the same thing. Imported by the browser, so nothing here may be secret.
import { catalogItem } from "./catalog.js";

// Shown wherever we promise a reply: the "What happens next" page, the onboarding form, every email.
export const REPLY_TIME = "We reply within 4 working hours (Monday to Friday, 9am to 5pm).";

export const STEPS = Object.freeze([
  { key: "details", title: "Fill in your details", text: "Tell us about your business and send your logo and photos. It takes about 15 minutes." },
  { key: "kickoff", title: "Kickoff call (optional)", text: "A 15-minute video call to go through your answers. Skip it if you’d rather not." },
  { key: "build", title: "We build it (3–5 days)", text: "We start as soon as we have your details. You don’t need to do anything." },
  { key: "review", title: "You review the draft", text: "We send you a private link. Tell us what to change and we’ll fix it." },
  { key: "live", title: "Go live and handover", text: "We switch it on and send you the logins, what you own and what it costs to run." },
]);

// Both are 15-minute Google Meet calls booked into the same calendar as the strategy call.
export const MEETING_TYPES = Object.freeze({
  kickoff: {
    key: "kickoff",
    name: "Kickoff call",
    minutes: 15,
    text: "For new clients. We go through your details, answer your questions and agree what happens next.",
  },
  help: {
    key: "help",
    name: "Help call",
    minutes: 15,
    text: "Stuck on the form, a login or the draft? Book 15 minutes and we’ll sort it out together.",
  },
});
export const meetingType = (key) =>
  (typeof key === "string" && Object.hasOwn(MEETING_TYPES, key) && MEETING_TYPES[key]) || null;

// Extra form sections on top of the questions every package gets ("common").
const SERVICE_SECTIONS = {
  "local-seo-google-business-profile": ["gbp"],
  "ai-receptionist-website-chat": ["ai"],
  "crm-booking-automation": ["crm"],
};

// Working days from "form received" to the draft. The page promises 3 to 5.
const BUILD_DAYS = {
  "landing-page": 3,
  "multi-page-website": 5,
  "local-seo-google-business-profile": 3,
  "ai-receptionist-website-chat": 5,
  "crm-booking-automation": 5,
  "growth-launch-package": 5,
};
// Time we allow for the client to look at the draft and for us to make their changes.
export const REVIEW_DAYS = 2;

/** Which form sections a package needs, e.g. ["common", "gbp", "ai", "crm"] for the bundle. */
export function sectionsFor(slug) {
  const item = catalogItem(slug);
  if (!item) return ["common"];
  const parts = item.package ? item.includes : [item.slug];
  return ["common", ...new Set(parts.flatMap((part) => SERVICE_SECTIONS[part] || []))];
}

export const buildDays = (slug) => BUILD_DAYS[slug] || 5;

/** Adds working days (Monday to Friday) to a date. UK bank holidays are not skipped. */
export function addWorkingDays(from, days) {
  const date = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate(), 12));
  let left = days;
  while (left > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    const day = date.getUTCDay();
    if (day !== 0 && day !== 6) left--;
  }
  return date;
}

/** The go-live date we aim for, from the day the form arrives: build, then review. */
export function goLiveTarget(slug, submittedAt = new Date()) {
  return addWorkingDays(submittedAt, buildDays(slug) + REVIEW_DAYS);
}

/** The written scope: what each package includes, in plain words, from the price list. */
export function scopeFor(slug) {
  const item = catalogItem(slug);
  if (!item) return [];
  if (!item.package) return [{ name: item.name, features: [...item.features] }];
  const scope = item.includes.map((part) => {
    const included = catalogItem(part);
    return { name: included.name, features: [...included.features] };
  });
  if (item.extras.length)
    scope.push({ name: "Also included at no extra cost", features: item.extras.map((extra) => extra.label) });
  return scope;
}

// Prefilled in the go-live form. The admin checks and edits these before the handover email goes.
const RUNNING_COSTS = {
  website: [
    "Domain name: renewed once a year with your domain company, at their price.",
    "Website care (optional): £49 a month for hosting, updates, backups and support. Cancel with 30 days’ notice.",
  ],
  "local-seo-google-business-profile": [
    "Google Business Profile: free from Google. No monthly fee from us.",
  ],
  "ai-receptionist-website-chat": [
    "AI usage: charged at cost by the AI provider, as agreed in writing before launch. We don’t add a markup.",
    "Call forwarding: your phone network’s normal charges for forwarded calls.",
  ],
  "crm-booking-automation": [
    "Booking and follow-up: no monthly fee from us. Any third-party tool we agreed in your scope is charged at cost.",
  ],
};

export function runningCostsFor(slug) {
  const item = catalogItem(slug);
  if (!item) return [];
  const parts = item.package ? item.includes : [item.slug];
  const lines = [];
  if (parts.some((part) => ["landing-page", "multi-page-website"].includes(part)))
    lines.push(...RUNNING_COSTS.website);
  for (const part of parts) lines.push(...(RUNNING_COSTS[part] || []));
  // The offer's free months, so the handover email never suggests care is already being charged.
  if (item.extras.length)
    return [
      ...lines.map((line) =>
        line.startsWith("Website care (optional)")
          ? `Website care: free for your first 3 months. After that it’s optional, from £${catalogItem("website-care").price} a month, and we won’t charge you unless you choose to continue.`
          : line,
      ),
      "Business email: you pay the mailbox provider directly, at their price.",
    ];
  return lines;
}

// Uploads, checked in the browser and again on the server.
export const UPLOADS = Object.freeze({
  logo: { max: 3, label: "Logo" },
  photos: { max: 15, label: "Photos of your work" },
  maxBytes: 20 * 1024 * 1024,
  // Phone photos are often HEIC; logos are sometimes a PDF or SVG.
  types: /^(image\/(jpeg|png|webp|gif|heic|heif|svg\+xml|avif)|application\/pdf)$/,
});

export const DAYS = Object.freeze([
  ["mon", "Monday"],
  ["tue", "Tuesday"],
  ["wed", "Wednesday"],
  ["thu", "Thursday"],
  ["fri", "Friday"],
  ["sat", "Saturday"],
  ["sun", "Sunday"],
]);

export const DURATIONS = Object.freeze([
  "15 minutes", "30 minutes", "45 minutes", "1 hour", "1 hour 30 minutes", "2 hours",
  "3 hours", "4 hours", "Half a day", "A full day", "Varies",
]);
export const GAPS = Object.freeze(["No gap", "15 minutes", "30 minutes", "45 minutes", "1 hour", "2 hours"]);
