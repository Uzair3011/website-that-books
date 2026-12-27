# Veltra Media

The website for a local web, SEO, conversion and enquiry-growth studio serving
Middlesbrough and Teesside. Five services — website design, local SEO and Google
Business Profile, landing pages and CRO, AI receptionist and website chat, and
CRM/booking/follow-up automation — each sold on its own, with a free website and
Google audit as the primary call to action.

Static HTML generated at build time from plain JavaScript modules, with CSS and
browser JavaScript; Node serverless handlers do real booking and lead delivery.
No production frontend framework and no runtime dependency.

`/med-spa-growth-system` is a specialist landing page for med spas and aesthetic
clinics, and carries the original bundled offer.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:4174. Node 22+ is required. `npm run build` writes static production assets into `dist/`; Vercel builds the root `api/` functions separately. The local server provides the same clean page routes, legacy redirects, and API behavior.

## Configuration

All configuration lives in environment variables: `.env` locally (copy `.env.example`) and **Vercel → Project → Settings → Environment Variables** in production. Nothing business-specific or secret is committed. Vercel builds read Vercel variables, not GitHub repository variables, so set them in Vercel. After changing a `PUBLIC_*` variable, redeploy, because those values are written into `/assets/config.js` at build time. A malformed value fails the build instead of shipping a broken page.

| Variable                                                                 | Scope            | Purpose                                                                  |
| ------------------------------------------------------------------------ | ---------------- | ------------------------------------------------------------------------ |
| `PUBLIC_CONTACT_EMAIL`, `PUBLIC_CONTACT_PHONE`, `PUBLIC_WHATSAPP_NUMBER` | Public           | Email, click-to-call, and WhatsApp buttons                               |
| `PUBLIC_BOOKING_URL`                                                     | Public, optional | External scheduler link, shown only when live booking is unavailable     |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`       | **Secret**       | Live booking in Google Calendar                                          |
| `GOOGLE_CALENDAR_ID`                                                     | Server           | Calendar that receives bookings (default `primary`)                      |
| `BOOKING_*`                                                              | Server           | Time zone, hours, duration, interval, buffer, notice, horizon, Meet link |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`        | **Secret**       | Booking confirmation and internal notification email (Zoho Mail SMTP)    |
| `SMTP_FROM_NAME`, `SMTP_FROM_EMAIL`                                      | Server           | Sender identity on booking emails                                        |
| `ADMIN_EMAIL`                                                            | Server, optional | Where the internal "new booking" email is sent (defaults to `SMTP_FROM_EMAIL`) |
| `LEAD_WEBHOOK_URL`, `LEAD_WEBHOOK_TOKEN`                                 | **Secret**       | CRM/automation webhook for inquiries and bookings                        |
| `SITE_URL`                                                               | Build + server   | Canonical URLs, social image URLs, sitemap, and the same-origin check on form POSTs |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`                             | **Secret**, build + server | Online payments; buy buttons only render when both (and Supabase) are set |
| `STRIPE_LIVE_PAYMENTS`                                                   | Build + server   | Must be `enabled` before a live (`sk_live_`) key does anything            |
| `STRIPE_TAX_RATE_ID`                                                     | Server, optional | Exclusive tax rate (e.g. VAT) added to every checkout                     |

Mark secrets as **Sensitive** in Vercel. Never prefix a secret with `PUBLIC_`.

`SITE_URL` is also what the form endpoints check POST `Origin` against. If it is
set to the production domain while you develop locally, the local server rejects
its own forms with "Please submit your request from the Veltra Media website."
Run the dev server with `SITE_URL=http://localhost:4174` when testing forms;
`playwright.config.js` already does this for the browser suite.

## Live booking (Google Calendar + email)

The booking picker appears on any page carrying the shared enquiry form — today `/`, `/contact` and `/free-website-audit`.

`/contact` and `/free-website-audit` show real open times from the business calendar. Visitors pick a date and time (shown in their own time zone), add their details, and get a booked call. The event lands in your calendar (Meet link included) with the lead details in its description, and two branded emails go out over SMTP: a confirmation to the client from `SMTP_FROM_EMAIL`, and an internal notification to `ADMIN_EMAIL`.

Google Calendar events are created with `sendUpdates: "none"`, so Google never sends its own guest-invite email — that email always comes from whichever account holds `GOOGLE_REFRESH_TOKEN` (your personal Google account, if that's who ran `npm run google:auth`), not the business address, and there was previously no separate internal notification at all. `lib/email.js` (a small hand-rolled SMTP client, in keeping with this project having no runtime dependency) and `lib/email-templates.js` own that instead.

How it works:

- `GET /api/availability` builds slots from `BOOKING_HOURS` in `BOOKING_TIMEZONE`. It handles daylight saving time, removes busy time from Google free/busy (including buffers), and applies minimum notice and the booking horizon.
- `POST /api/book` validates the form, then re-checks the chosen slot against live rules and busy time before creating the event, so the client is never trusted. The event ID is derived from a per-visit booking key, so a retry after a timeout can't double-book. If two visitors book the same slot at once, the earliest event wins and the other visitor is asked to choose again. Once confirmed, the booking is forwarded to `LEAD_WEBHOOK_URL` (when set) and both booking emails are sent; both are best effort, because the calendar is the system of record — a delivery failure never undoes a real booking or reports a false one.
- If Google isn't configured or is unreachable, the page falls back to the call-request form, and never shows a false confirmation. If SMTP isn't configured, the calendar event and CRM forwarding still happen; only the two emails are skipped.

One-time setup:

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project and enable the **Google Calendar API**.
2. Configure the **OAuth consent screen**. With Google Workspace, choose **Internal**. With a personal Google account, choose **External** and then **publish the app (In production)**. Refresh tokens for apps left in _Testing_ expire after 7 days, and booking would stop working.
3. Create an **OAuth client ID** of type **Desktop app**. Put its ID and secret in `.env` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
4. Run `npm run google:auth`, open the printed link, and sign in with the account that owns the booking calendar. Copy the printed `GOOGLE_REFRESH_TOKEN`.
5. Add the three `GOOGLE_*` values (Sensitive), plus any `BOOKING_*` overrides, in Vercel for Production (and Preview if wanted). Then redeploy.
6. In [Zoho Mail](https://mail.zoho.com/) → **Security** → **App Passwords**, create an app password for the mailbox that should send booking emails (e.g. `hello@veltramedia.com`). Set `SMTP_HOST` (`smtp.zoho.com`, or `smtp.zoho.eu` for an EU-hosted mailbox), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM_EMAIL`, `SMTP_FROM_NAME`, and `ADMIN_EMAIL` (Sensitive) in Vercel. Then redeploy.
7. Make a test booking on the live site and confirm the calendar event, the client confirmation email, and the internal notification email all arrive — and that the confirmation email's sender is `SMTP_FROM_EMAIL`, not a personal Gmail address.

Scopes requested: `calendar.events` and `calendar.freebusy` only. To revoke access, remove the app at myaccount.google.com/permissions.

## Lead intake

The request form validates on both client and server. An accepted request is forwarded with a UUID, timestamp, consent wording, and privacy-policy version. It is never logged or saved to browser storage. Unconfigured intake returns 503 and tells the visitor no request was sent. Upstream failure returns 502 without a fake success.

The endpoints accept same-origin JSON only, cap payload size, include a honeypot, time out upstream requests, and limit repeated requests. The in-memory limiter works per serverless instance, not as a global anti-abuse system; use host or provider protection for global limits.

## Structure

Pages are rendered from JavaScript modules at build time. `scripts/dev.mjs` and
`scripts/build.mjs` both call the same renderer, so a route cannot drift between
local development and production. There is no client-side framework: the output
is plain static HTML.

- `src/pages.js`: the route table, the redirect map, and the source of the sitemap.
- `src/pages/*.js`: one module per route, each exporting `{ path, title, description, jsonLd, body }`.
- `src/layout.js`: the document shell — head, metadata, Open Graph, structured data, header, footer.
- `src/site.js`: business facts, navigation, the five services, shared sections and JSON-LD builders.
- `src/service-page.js`: the shared layout behind the five service pages.
- `src/form.js`: the enquiry/audit form markup, whose element ids are a contract with `assets/app.js` and `api/`.
- `src/asset-version.js`: stamps `?v=<content hash>` on asset URLs and module imports, so a
  deploy never runs new HTML against a browser's cached old CSS or JavaScript.
- `assets/styles.css`: the design system — tokens, typography scale, layout primitives, reduced motion.
- `assets/work/*.svg`: the website mockups used as imagery. Items labelled "design example" are not client projects.
- `assets/app.js`: navigation, contact-link wiring, the med-spa calculator, and enquiry/booking states.
- `assets/catalog.js`: the one price list (services, the package and the £1 test payment).
- `assets/business.js`: the med-spa package figures (from the catalogue) and ROI math.
- `assets/checkout.js`: the checkout, payment-status and cancelled pages.
- `assets/validation.js`: shared field validation and normalization, used by the browser and the API.
- `lib/`: request guards, availability rules, Google Calendar client, SMTP client and templates, public config generation.
- `api/`: Vercel availability, booking, inquiry and readiness handlers.
- `scripts/`: dependency-free local server, production build, Google authorization helper.
- `tests/`: unit tests for business rules and endpoints, build/SEO tests, and desktop/mobile browser tests.
- `docs/positioning.md`: sourced niche research and rationale for the med-spa offer.

### Routes

`/` `/services` `/how-it-works` `/web-design-middlesbrough` `/local-seo-middlesbrough`
`/landing-page-design` `/ai-receptionist-middlesbrough` `/crm-booking-automation` `/work` `/about`
`/free-website-audit` `/contact` `/resources` `/pricing` `/med-spa-growth-system`
`/privacy` `/terms`, plus a `noindex` 404 and the `noindex` checkout routes
(`/checkout`, `/checkout/success`, `/checkout/cancelled`).

Adding a page means adding a module under `src/pages/` and listing it in
`src/pages.js`. The sitemap, the internal-link test and the SEO tests pick it up
automatically. Redirects live in `src/pages.js` for the dev server and in
`vercel.json` for production; keep the two in step.

## Brand assets

The palette is **measured, not estimated**: every value was sampled pixel-by-pixel
from screenshots of the approved homepage concept (`veltra-homepage-concept`).
It is declared once, as custom properties at the top of `assets/styles.css`.

| Role                              | Value     |
| --------------------------------- | --------- |
| Cream canvas                      | `#F4F5EF` |
| Dark canvas, ink, black buttons   | `#071313` |
| Dark card                         | `#112624` |
| Lime (action, numbering)          | `#C9FF4A` |
| Teal (panels, eyebrows, badges)   | `#83E7DA` |
| Body text on cream                | `#66706D` |
| Muted text on dark                | `#A7B6B3` |
| Borders (light / dark)            | `#D5D7D2` / `#263A38` |

Two accents with distinct jobs: lime is the action colour (primary buttons,
process numerals, ticks); teal is the atmosphere colour (the closing CTA panel,
eyebrows and footer headings on dark, the phone badge). Black pill buttons are
used for the header CTA and form submit, as on the concept.

**Contrast rule:** neither accent is ever used as *text* on the cream canvas
(1.07:1 and 1.33:1). There they appear only as fills carrying ink, or on dark
surfaces. `npm run test:browser` runs axe WCAG AA to enforce it.

Two values are derived, not sampled, and are marked as such in the stylesheet:
`--accent-lime-strong` (the button hover shade).

The logo is a near-black rounded square with a lime "V" (`.logo-mark`), also
rendered as `assets/favicon.svg`, `favicon.ico`, `apple-touch-icon.png` and the
social card. Manrope is self-hosted; `assets/logo-*.svg` are legacy and unused.
No external fonts, stock photos, tracking pixels or third-party widgets load.

### Imagery

`assets/work/` holds hand-built SVG website mockups. They are labelled on the
site as **design examples** — they show how a given kind of site is structured,
and they are not client projects. Replace them with real screenshots as client
permission allows, keeping the 1280×900 canvas so the portfolio grid stays
aligned, and update the `alt` text with it.

## Projects, reviews and card visuals

- **Projects** live in `src/projects.js` and are shown on `/work`. The live
  med-spa build is featured; the other three are concept designs for fictional
  businesses, labelled "Concept". Add real projects with a 1280×900 screenshot
  in `assets/work/`, `concept: false` and the live site's `url`.
- **Reviews** live in `src/reviews.js`. The section stays hidden while the list
  is empty. Only add real reviews, word for word, with a `source` saying where
  each can be checked; `npm test` fails without one.
- **Card visuals** are inline SVG illustrations in `src/visuals.js`, one per
  homepage card, drawn on an 800×400 canvas in the brand colours.

## Pricing maintenance

The site sells in **GBP only**. There is one price list, `assets/catalog.js`:
every service's slug, name, description, price, unit and features. `/pricing`,
the service pages, the med-spa package (`assets/business.js`), the checkout page
and the payment API all read it. After changing a price there, run
`npm run db:setup` (it copies the catalogue into Supabase's `services` table,
which checkout charges from) and deploy; checkout refuses to charge while the
two disagree. The list shown on `/pricing` is: website packages £99 / £179, individual
services priced separately, and an optional £499 Growth Launch Package. The
package's struck-through "bought separately" figure (£676) and saving are
computed from the included services' own prices; `npm test` fails if a
struck-through price is anything else.

### The New Year offer

`assets/offer.js` holds every setting: the switch, the last day, the name and the price. While the
offer is on it replaces the Growth Launch Package on every page and at checkout, adds the bar at the
top of the site and the homepage section, and publishes `/new-year-offer`. The "bought separately"
price, the saving and the percentage are worked out from the services' own prices.

| To do this | Change in `assets/offer.js` | Then |
| --- | --- | --- |
| Switch it off | `enabled: false` | deploy |
| Set the last day | `endDate: "2027-01-31"` (blank = no date shown anywhere) | deploy |
| Change the price or name | `price` / `name` | `npm run db:setup`, `node scripts/offer-card.mjs`, deploy |

The free extras (logo, social pages, business email, 3 months of Website Care) are listed once, as
`extras` on the offer's entry in `assets/catalog.js`. They have no price and never count towards the
saving. Checkout takes one payment and keeps no card, so Website Care cannot start charging by itself.

Off, or after the last day (UK time): the £499 package returns on the pages and at checkout, the bar
and homepage section go, `/new-year-offer` leaves the sitemap and gives a 302 to `/pricing`, and a
checkout that still asks for the offer is refused and shown the package instead.

Checkout and the bar switch at midnight on their own. The pages are static, so they need one new
build: add a Vercel deploy hook (Settings → Git → Deploy Hooks, branch `main`) as
`VERCEL_DEPLOY_HOOK_URL` and the hourly job asks for it, otherwise redeploy by hand that morning.
The AI phone assistant keeps its own copy of the prices: run `npm run voice:agent` after the offer
starts and again after it ends.

`/terms` and `/med-spa-growth-system` follow the switch too, including the offer's own terms.

`/med-spa-growth-system` has **no price of its own**. It is the New Year offer while that is on, otherwise the £499 Growth
Launch Package — multi-page website £179, local SEO + Google Business Profile
£99, AI receptionist + website chat £199, CRM/booking/follow-up £199 — defined
in `assets/business.js`, which is also what the opportunity calculator and the
`/terms` clauses read from. Optional website care is £49 a month; AI provider
usage is passed through at cost.

If a component price changes on `/pricing`, change it in `assets/business.js`
too. `npm test` fails if the two disagree, if any page shows a dollar amount or
the string "USD", or if the retired launch offer reappears in copy.

The previous USD bundle ($2,490 launch / $3,490 standard / $399 per month, with
a 31 October 2026 deadline, a client/admin dashboard line and 200 voice minutes
plus 500 SMS segments a month) has been retired. Reintroducing any of it means
reintroducing a second currency, so treat it as a commercial decision first.

## Validation

```sh
npm test
npx playwright install chromium webkit
npm run test:browser
npm run build
```

Browser tests cover desktop Chromium, mobile Chromium and mobile Safari: every route, internal links, 404 and legacy redirects, unique canonical/title/description per page, valid structured data, responsive widths from 320px to 1920px, menu, FAQs, ROI changes, form validation, success/error preservation, configured contact links, the no-JavaScript fallback, and WCAG AA automated checks. `npm test` additionally asserts the production build's canonicals, sitemap, robots file and one-H1-per-page rule, and fails if any structured data claims a rating, review count or street address. Form success tests use an intercepted provider response; the endpoint tests independently exercise accepted and rejected deliveries. An actual live destination still needs to be connected and verified before production use.

## Lead database and dashboard

Every lead lands in one Supabase Postgres table, `public.leads`, and appears on the
private dashboard at **`/admin`** the moment it is saved (Supabase Realtime, no refresh).

| Source | How it arrives | Stored as |
| --- | --- | --- |
| Enquiry forms (home, pricing) | `POST /api/inquiry` | `website` |
| Calendar bookings (contact, audit) | `POST /api/book` | `booking`, with the call time and Meet link |
| AI calling agent | `POST /api/leads` with `LEAD_INGEST_TOKEN` | `call`, with summary, transcript and recording link |
| Website chatbot | `POST /api/leads` with `LEAD_INGEST_TOKEN` | `chat` |

Each lead has: name, email, phone (stored as `+44…`), business name (optional),
service needed (optional), source, status (new → contacted → qualified → won/lost),
private notes, and a `details` JSON column for everything source-specific.

**Security.** The website writes with the service role key, server-side only. The
browser dashboard signs in with Supabase Auth and reads through row-level security,
which only answers an account whose `app_metadata.role` is `lead_admin`; only the
service role can set that. The public anon key can read nothing, and a database
trigger rejects every sign-up except the dashboard owner's email. The dashboard page
itself contains no data, is `noindex`, and is not in the sitemap.

**Setup (already done for production; re-runnable):**

```sh
vercel env pull .env.local          # Supabase variables from the Vercel integration
npm run db:setup                    # table, security rules, realtime, admin account
npm run db:setup -- --reset-password  # issue a new dashboard password
```

**AI agent payload** (`POST /api/leads`, `Authorization: Bearer $LEAD_INGEST_TOKEN`):

```json
{
  "source": "call",
  "name": "Jane Smith",
  "phone": "07123 456789",
  "email": "jane@example.com",
  "businessName": "Smith Plumbing",
  "service": "Website Design",
  "externalId": "provider-call-id",
  "summary": "Wants a quote for a new site.",
  "transcript": "…",
  "recordingUrl": "https://…",
  "durationSeconds": 184
}
```

`source` (`call` or `chat`) and `phone` are required; UK numbers may be written
locally. `externalId` makes provider retries safe: the same id is stored once.

Supabase pauses free projects after a week without activity. The daily Vercel cron
`/api/keepalive` (authorised by `CRON_SECRET`) prevents that.

### Contact options: phone, AI call, chat

Three separate routes, each with its own button:

- **Main phone number** (`PUBLIC_CONTACT_PHONE`, header, footer and mobile bar) rings the
  team's own phone directly. No AI is involved.
- **"Talk to AI"** (`assets/voice.js`, `/api/voice`) starts an in-browser voice call with the
  ElevenLabs agent. The agent only accepts signed URLs from `/api/voice` (same-origin, 4 calls
  per visitor per 10 minutes, 5-minute cap per call, concurrency and daily limits on the
  agent). Its `save_lead` tool posts to `/api/leads`, so callers appear on the dashboard as
  `call`; later saves in the same call (or chat) merge into that lead, and the team is emailed
  once per new lead. The agent reads phone numbers back before saving and hangs up after
  goodbye or 20 seconds of silence. The SDK and its audio worklets are self-hosted (`scripts/vendor.mjs`), keeping the
  CSP at `script-src 'self'`; `Permissions-Policy` allows the microphone for this origin only.
- **Chat** (`assets/chat.js`, `/api/chat`) is Gemini answering from the site's own pages
  (`lib/site-knowledge.js`, rebuilt from `src/pages.js` on every deploy). When a visitor asks
  to be contacted it calls `save_lead`, stored as `chat` with the transcript. 30 messages per
  visitor per 10 minutes; if the main model (`GEMINI_MODEL`) fails or takes over 9 seconds, a second model
  (`GEMINI_FALLBACK_MODEL`, default `gemini-3.1-flash-lite`) answers instead, then Groq's free
  `llama-3.3-70b-versatile` (`GROQ_API_KEY`, `lib/backup-llm.js`, given only the relevant pages) if Google is busy; if all fail, visitors
  get the phone number and email.

Each button is only rendered when its service is configured (`GEMINI_API_KEY`;
`ELEVENLABS_API_KEY` + `ELEVENLABS_AGENT_ID`). Set up or update the voice agent with
`npm run voice:agent` (needs `ELEVENLABS_API_KEY` and `LEAD_INGEST_TOKEN`), then put the
printed id in `ELEVENLABS_AGENT_ID`.

## Online payments (Stripe + Supabase)

Customers pay for fixed-price services on **Stripe Checkout** (Stripe's hosted page, so card
details never touch this site and the CSP stays `script-src 'self'`). Stripe is the source of
truth for money; Supabase keeps the site's record of what was bought. Like the rest of the
backend, it is plain `fetch` with no Stripe SDK.

| Piece | What it does |
| --- | --- |
| `/checkout?service=<slug>` | Order summary and customer details. The service picker lists what this build sells |
| `POST /api/checkout` | Takes only the slug and buyer details. Reads the price from `services` in Supabase, refuses if it differs from the catalogue, creates the Checkout Session (idempotency key, 60-minute expiry) and records a `pending` payment |
| `POST /api/stripe-webhook` | The **only** code that changes a payment's status. Verifies the `Stripe-Signature` over the raw body (5-minute tolerance), records each event id once in `stripe_events`, and moves statuses forward only (`lib/payments.js` `TRANSITIONS`), so duplicate, concurrent or late events are harmless. A failure returns 500 so Stripe retries |
| `GET /api/checkout-status` | Read-only status for `/checkout/success`, keyed by the unguessable session id, with the email masked |
| `/checkout/success`, `/checkout/cancelled` | Result pages: paid, processing, pending, failed, expired, refunded, not found. All three checkout routes are `noindex` and not in the sitemap |
| `/admin` → Payments | Payment history (live and test), live-updating, with links into the Stripe dashboard |

Handled events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
`checkout.session.async_payment_failed`, `checkout.session.expired`,
`payment_intent.payment_failed` and `charge.refunded`.

**Database** (created by `npm run db:setup`): `services` (the price list, in pence), `payments`
(one row per checkout: customer name, email, phone, business, service, amount, currency, status,
Checkout Session id, Payment Intent id, Stripe customer id, refund amount and timestamps) and
`stripe_events`. RLS: the public key reads nothing; the `lead_admin` account reads `services` and
`payments`; a customer account linked by `payments.user_id` (none exist yet) would read only its
own rows; no browser role can insert or update anything. Triggers refuse to record the £1 test
item as a live payment, and stop a payment's service, amount, currency, mode and session from
changing once recorded.

**Safety switches.** No buy button renders unless `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and
Supabase are all configured at build time. A live key does nothing without
`STRIPE_LIVE_PAYMENTS=enabled`. The **£1 test payment** (`/checkout?service=test-payment`) is only
listed and sold with a test key, and the database refuses it in live mode.

**New to Stripe or webhooks?** Follow [docs/stripe-setup.md](docs/stripe-setup.md), a
step-by-step guide from creating the account to a £1 test payment, and on to going live.

**Setup (test mode), short version:**

1. Stripe dashboard (test mode) → Developers → API keys: copy the secret key into `STRIPE_SECRET_KEY`.
2. Developers → Webhooks → Add endpoint: `https://<site>/api/stripe-webhook`, with the six events
   above. Copy its signing secret into `STRIPE_WEBHOOK_SECRET`. Locally, `stripe listen
   --forward-to localhost:4174/api/stripe-webhook` prints a secret to use instead.
3. Set both in Vercel (Preview first), redeploy, and buy the £1 test payment with card
   `4242 4242 4242 4242`. Decline: `4000 0000 0000 0002`. 3-D Secure: `4000 0025 0000 3155`.
4. Settings → Branding: logo, `#071313` and `#C9FF4A`, so Stripe's page matches the site.
   Settings → Emails: turn on successful-payment and refund receipts.

Going live means live keys, a live-mode webhook endpoint, and `STRIPE_LIVE_PAYMENTS=enabled`.

## After a purchase: the client journey

What a client sees and gets after paying, all from the business mailbox:

| When | What | Where it lives |
| --- | --- | --- |
| Straight after paying | **What happens next** page: package, order reference, the 5 steps, *Fill in your details*, *Book a call*, WhatsApp/email/phone and the reply time | `/checkout/success` (`src/pages/checkout-success.js`) |
| Straight after paying | Welcome email: confirmation, written scope, next steps, form link, booking link, contacts | `lib/journey-emails.js` → sent by the Stripe webhook |
| 24 hours later, form not sent | One friendly reminder (8am–8pm UK only) | hourly job → `GET /api/journey` |
| Form sent | "Got it" email with the expected go-live date; the team gets every answer plus 7-day file links | `/onboarding?t=TOKEN` → `POST /api/journey?action=submit` |
| Draft ready | Review link plus 5 simple review questions | `/admin` → Client projects → *Email the draft* |
| Go live | Handover: domain, logins (never passwords), ownership, running costs, how to get help | `/admin` → *Mark live and email the handover* |
| 7 days after go-live | Check-in plus a Google review request | hourly job |

- **The onboarding form** asks every package for business and contact details, logo, 5–10 job photos,
  services, towns, opening hours, reviews and current website/domain access, plus Google Business
  Profile access (Local SEO), AI receptionist answers, prices, handover rules and the forwarding
  mobile (AI Receptionist), and services with durations, gaps and bookable hours (CRM + Booking).
  The bundle gets all three. The mapping is in `assets/journey.js` (`sectionsFor`); the checks are
  in `assets/onboarding-validation.js`, shared by the browser and the server.
- **Files** go straight from the phone to the private Supabase Storage bucket `client-files` using
  one-time signed upload URLs, so large photos never pass through Vercel. The bucket is not public
  and has no storage policies: only `/api/journey` (service role) can sign links.
- **Passwords** are encrypted with `ONBOARDING_SECRET_KEY` (AES-256-GCM) before they are stored,
  and only the signed-in admin can reveal them in `/admin`.
- **Book a call**: `/book-a-call?type=kickoff|help` books a 15-minute Google Meet call into the
  same Google Calendar as the strategy call (`assets/journey.js` → `MEETING_TYPES`). It's linked
  from the "What happens next" page, every client email footer and the site footer.
- **Timed emails**: the Vercel Hobby plan only runs crons daily, so `npm run db:setup` schedules a
  Supabase `pg_cron` job (`client-journey-emails`, 7 minutes past each hour) that calls
  `GET /api/journey` with `JOURNEY_CRON_SECRET` from Supabase Vault. Vercel's daily cron calls the
  same endpoint as a backstop with `CRON_SECRET`. Each email has its own `*_sent_at` column and is
  claimed before sending, so nothing goes twice. Live and test orders are handled by the
  deployment whose Stripe key matches, so test orders never get emails from production.
- A full refund marks the project cancelled and stops the reminder and check-in.
- Wording to change in one place: `REPLY_TIME` and `STEPS` (`assets/journey.js`), build days per
  package (`BUILD_DAYS`), and the prefilled running costs (`RUNNING_COSTS`).

## Analytics and Search Console

**Vercel Web Analytics is installed.** `src/layout.js` loads
`/_vercel/insights/script.js` on every page. Vercel serves it from the site's own
domain, so the existing `'self'` Content-Security-Policy already allows it. It is
cookieless, and `/privacy` and `/cookie-policy` name it. The script only exists
on Vercel deployments, so it 404s harmlessly under `npm run dev`. Page views
appear in the Vercel project's Analytics tab.

There is no Google Analytics, no Google Tag Manager, no Search Console
verification tag and no third-party pixel. Search Console cannot be connected
from code alone. To do it:

1. **Search Console** — add `https://www.veltramedia.com` as a property. Prefer
   DNS (TXT record) verification, which needs no site change. If you use the
   HTML-tag method instead, add the `<meta name="google-site-verification">` tag
   to the `<head>` in `src/layout.js` so it ships on every page.
2. **Submit the sitemap** at `https://www.veltramedia.com/sitemap.xml`.
3. **Other analytics** — if you add GA4 or another third-party tool, the
   Content-Security-Policy in `vercel.json` must be widened to allow that origin
   in `script-src` and `connect-src`. Do not loosen the policy to a wildcard.
4. **Update `/privacy`** (`src/pages/privacy.js`) and `/cookie-policy` to name
   whatever else you connect.
5. **Conversion events** — the events worth tracking are
   primary CTA click, form start, form submit, booking confirmed, phone click and
   email click. `assets/app.js` already has the exact points in the submit and
   booking-confirmation paths where these should fire.

## Redesign notes

The site was previously a single-funnel med-spa offer across nine hand-written
HTML files that each duplicated roughly 200 lines of `<head>`, an inline SVG
sprite, header and footer. It is now fifteen routes rendered from one shared
layout, which is why `src/` exists.

What was kept unchanged: the booking pipeline (`api/`, `lib/`), the shared
validation used by both the browser and the server, the SMTP email templates,
the public-config build step, rate limiting, the honeypot, the same-origin POST
check and the security headers. The enquiry form's element ids are a deliberate
contract with `assets/app.js` and the API handlers — changing them silently
breaks booking.

The three former med-spa landing pages (`/ai-receptionist-for-med-spas`,
`/med-spa-website-design`, `/med-spa-online-booking`) now permanently redirect
into `/med-spa-growth-system`, which keeps their content, the bundled offer and
the ROI calculator. Earlier history retains the original design; the very first
homepage URL still redirects to `/`.
