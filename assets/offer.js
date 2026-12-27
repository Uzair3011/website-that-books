// The New Year offer's settings: the only place to change its name, price, end date or switch it
// off. The catalogue, every page, the checkout page and the payment API all read this file, so
// they always agree. After a change: run `npm run db:setup` if the name or price changed (checkout
// charges from the database copy and refuses if the two differ), then deploy.
//
// While the offer is on it replaces the Growth Launch Package everywhere, checkout included. Off,
// or once the end date has passed, the package returns at its own price. Imported by the browser
// too, so nothing here may be secret.
export const OFFER = Object.freeze({
  // The switch: true = on, false = off.
  enabled: true,
  // The offer's last day in the UK, as "YYYY-MM-DD" (it ends at midnight that night). Leave it
  // blank for no end date: then no date is shown anywhere.
  endDate: "2027-01-31",
  name: "New Year Digital Upgrade",
  // Whole pounds, excluding VAT. The "bought separately" price is not set here: it is always the
  // sum of the four services' own prices in assets/catalog.js.
  price: 199,
  slug: "new-year-digital-upgrade",
  path: "/new-year-offer",
  // The catalogue item this offer stands in for.
  replaces: "growth-launch-package",
});

/** Whether a value is a real calendar date written YYYY-MM-DD. */
export function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
// A mistyped date stops the build instead of shipping an offer that never ends.
if (OFFER.endDate && !validDate(OFFER.endDate))
  throw new Error(`assets/offer.js: endDate "${OFFER.endDate}" must be YYYY-MM-DD, or blank.`);

/** Today's date in the UK, as YYYY-MM-DD. */
export const ukDate = (now = Date.now()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

export const offerActive = (now = Date.now(), offer = OFFER) =>
  offer.enabled === true && (!offer.endDate || ukDate(now) <= offer.endDate);

/** "31 January 2027", or "" when there is no end date. */
export const offerEndLabel = (offer = OFFER) =>
  offer.endDate
    ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
        new Date(`${offer.endDate}T12:00:00Z`),
      )
    : "";

/**
 * What a slug buys today: while the offer is on, the package it replaces becomes the offer; once
 * it is over, the offer becomes the package again. Every other slug is returned as it is.
 */
export function currentSlug(slug, now = Date.now(), offer = OFFER) {
  const active = offerActive(now, offer);
  if (slug === offer.replaces && active) return offer.slug;
  if (slug === offer.slug && !active) return offer.replaces;
  return slug;
}
