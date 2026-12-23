// Runs the site's own code with the New Year offer in a chosen state, whatever assets/offer.js
// says today:  OFFER_STATE='{"enabled":false}' node --import ./tests/support/offer-state.mjs …
// It rewrites the two settings as the file is loaded; nothing on disk changes.
import { registerHooks } from "node:module";

const state = JSON.parse(process.env.OFFER_STATE || "{}");
registerHooks({
  load(url, context, next) {
    const loaded = next(url, context);
    if (!url.endsWith("/assets/offer.js")) return loaded;
    let source = loaded.source.toString();
    for (const [key, pattern] of [
      ["enabled", /^( {2}enabled: )(?:true|false)(,)$/m],
      ["endDate", /^( {2}endDate: )"[^"]*"(,)$/m],
    ]) {
      if (!(key in state)) continue;
      if (!pattern.test(source)) throw new Error(`assets/offer.js: no "${key}" setting to change.`);
      source = source.replace(pattern, `$1${JSON.stringify(state[key])}$2`);
    }
    return { ...loaded, source };
  },
});
