// Campaign tags (utm_source and friends) from an advert's link. They travel in the address from
// page to page (assets/app.js), so nothing is stored in the browser, and are saved with the order
// at checkout. Shared with the server, which cleans them again before using them.
export const UTM_KEYS = Object.freeze([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "utm_id",
]);
const MAX_LENGTH = 100;

/** The campaign tags in a URLSearchParams or a plain object, trimmed and capped; {} if none. */
export function readUtm(source) {
  const get =
    source instanceof URLSearchParams
      ? (key) => source.get(key)
      : (key) => (source && typeof source === "object" && Object.hasOwn(source, key) ? source[key] : null);
  const tags = {};
  for (const key of UTM_KEYS) {
    const value = get(key);
    if (typeof value !== "string") continue;
    const clean = value.replace(/[\p{Cc}<>]/gu, "").trim().slice(0, MAX_LENGTH);
    if (clean) tags[key] = clean;
  }
  return tags;
}

/** Adds the tags to a link within the site, keeping its own query and #fragment. */
export function withUtm(href, tags) {
  const url = new URL(href, "https://site.invalid");
  for (const [key, value] of Object.entries(tags)) url.searchParams.set(key, value);
  return url.pathname + url.search + url.hash;
}
