// Pages are static files, so when the offer's end date passes the site has to be built again to
// show the Growth Launch Package. The hourly job (api/journey.js) calls this: if the offer is over
// but the published sitemap still lists its page, it asks Vercel for one new build. Checkout does
// not wait for it: the API stops selling the offer the moment it ends.
// Needs VERCEL_DEPLOY_HOOK_URL (Vercel → Settings → Git → Deploy Hooks); does nothing without it,
// or when the offer has no end date.
import { OFFER, offerActive } from "../assets/offer.js";
import { siteUrl } from "./journey.js";

export async function rebuildIfOfferEnded({
  now = Date.now(),
  offer = OFFER,
  env = process.env,
  request = fetch,
} = {}) {
  const hook = env.VERCEL_DEPLOY_HOOK_URL || "";
  if (!hook.startsWith("https://api.vercel.com/v1/integrations/deploy/")) return false;
  if (!offer.enabled || !offer.endDate || offerActive(now, offer)) return false;
  const options = { signal: AbortSignal.timeout(8000) };
  const sitemap = await request(`${siteUrl(env)}/sitemap.xml`, options);
  if (!sitemap.ok || !(await sitemap.text()).includes(`${offer.path}</loc>`)) return false;
  return (await request(hook, { ...options, method: "POST" })).ok;
}
