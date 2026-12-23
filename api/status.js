import { OFFER } from "../assets/offer.js";
import { googleConfigured } from "../lib/google-calendar.js";
import { leadsConfigured } from "../lib/leads.js";
import { hasIntake } from "./inquiry.js";
export default function status(req, res) {
  res.setHeader("Cache-Control", "no-store");
  // With the New Year offer off, its page is not built, so vercel.json sends the address here and
  // old advert links go on to /pricing. Temporary, because the offer can come back.
  const url = new URL(req.url || "/", "http://localhost");
  if (url.pathname === OFFER.path || url.searchParams.has("offer-ended")) {
    url.searchParams.delete("offer-ended");
    res.setHeader("Location", `/pricing${url.search}`);
    return res.status(302).end();
  }
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ message: "Method not allowed." });
  }
  return res
    .status(200)
    .json({
      intakeAvailable: hasIntake() || leadsConfigured(),
      bookingAvailable: googleConfigured(),
    });
}
