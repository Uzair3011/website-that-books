// Runs before first paint, so styles that depend on JS apply without a flash.
document.documentElement.classList.add("js");
// The New Year offer: hide its bar if this visitor closed it, and hide everything about it once its
// last day (UK time) is over, even in a page built before then.
{
  const root = document.documentElement;
  const { offerEnds, offerPath } = root.dataset;
  const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format();
  if (offerEnds && today() > offerEnds) {
    root.classList.add("offer-over");
    if (location.pathname === offerPath) location.replace(`/pricing${location.search}`);
  }
  try {
    if (localStorage.getItem("veltra-offer-bar") === "closed") root.classList.add("offer-bar-closed");
  } catch {
    /* Storage may be blocked: the bar simply shows. */
  }
}
try {
  // Clear the old light/dark preference; the site is light only.
  localStorage.removeItem("veltra-theme");
} catch {
  /* Storage access may be blocked in private contexts. */
}
