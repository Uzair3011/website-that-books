import test from "node:test";
import assert from "node:assert/strict";
import { CATALOG } from "../assets/catalog.js";
import {
  MEETING_TYPES,
  STEPS,
  addWorkingDays,
  goLiveTarget,
  runningCostsFor,
  scopeFor,
  sectionsFor,
} from "../assets/journey.js";
import { validateOnboarding } from "../assets/onboarding-validation.js";
import { createAvailabilityHandler } from "../api/availability.js";
import { createCheckoutStatusHandler } from "../api/checkout-status.js";
import {
  checkLink,
  createJourneyHandler,
  daytime,
  publicProject,
  runDueEmails,
  startJourney,
} from "../api/journey.js";
import { notifyPaid } from "../api/stripe-webhook.js";
import { htmlToText } from "../lib/email.js";
import {
  checkinEmail,
  draftEmail,
  liveEmail,
  receivedEmail,
  reminderEmail,
  welcomeEmail,
} from "../lib/journey-emails.js";
import { cronAuthorized, openSecret, sealSecret, startsJourney } from "../lib/journey.js";
import { bookingSettings } from "../lib/schedule.js";

const KEY = { ONBOARDING_SECRET_KEY: Buffer.alloc(32, 7).toString("base64") };
const TOKEN = "A".repeat(43);
const PROJECT_ID = "11111111-2222-4333-8444-555555555555";
// Tuesday 17 November 2026, 10:00 UK time.
const NOW = Date.parse("2026-11-17T10:00:00Z");

function response() {
  return {
    headers: {},
    statusCode: 200,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}
const post = (action, body, headers = {}) => ({
  method: "POST",
  url: `/api/journey?action=${action}`,
  headers: { host: "localhost:4174", "content-type": "application/json", ...headers },
  body,
});

const baseProject = (patch = {}) => ({
  id: PROJECT_ID,
  payment_id: "99999999-2222-4333-8444-555555555555",
  token: TOKEN,
  reference: "ABCDEF12",
  livemode: true,
  package_slug: "growth-launch-package",
  package_name: "Growth Launch Package",
  customer_name: "Sam Owner",
  customer_email: "sam@example.com",
  business_name: "Sam's Plumbing",
  stage: "awaiting_details",
  onboarding: null,
  files: [],
  created_at: new Date(NOW - 2 * 3600e3).toISOString(),
  ...patch,
});

const fullAnswers = {
  business: "Sam's Plumbing",
  contactName: "Sam Owner",
  email: "Sam@Example.com",
  phone: "07123 456789",
  services: "Boiler repair",
  towns: "Middlesbrough",
  hours: "Mon to Fri 8 to 6",
  hasWebsite: "yes",
  loginPassword: "hunter2",
  gbpHas: "yes",
  aiFaqs: "Do you cover Redcar? Yes.",
  aiHandover: "Gas leaks",
  aiForwardNumber: "07123 456789",
  crmServices: [{ name: "Boiler service", duration: "1 hour" }],
  crmGap: "30 minutes",
  crmDays: { mon: { open: true, from: "09:00", to: "17:00" }, tue: { open: false } },
  consent: true,
};

function fakeDeps(project = baseProject(), patch = {}) {
  const db = { project: { ...project } };
  const sent = [];
  const deps = {
    rateLimit: false,
    configured: () => true,
    find: async (filters) =>
      Object.entries(filters).every(([k, v]) => db.project[k] === v) ? { ...db.project } : null,
    update: async (id, changes) => {
      db.project = { ...db.project, ...changes };
      return { ...db.project };
    },
    create: async () => ({ ...db.project }),
    claim: async (id, kind, env, { force } = {}) => {
      const column = `${kind}_sent_at`;
      if (db.project[column] && !force) return null;
      db.project[column] = new Date(NOW).toISOString();
      return { ...db.project };
    },
    release: async (id, kind) => {
      db.project[`${kind}_sent_at`] = null;
    },
    awaiting: async () => [{ ...db.project }],
    findPayment: async () => ({ id: db.project.payment_id, status: "paid", amount: 49900, currency: "gbp" }),
    files: async () => [{ path: `${PROJECT_ID}/photos/1-a.jpg`, kind: "photos" }],
    signUpload: async (path) => ({ path, uploadUrl: `https://storage.test/${path}?token=x` }),
    signDownloads: async (paths) => Object.fromEntries(paths.map((p) => [p, `https://storage.test/${p}`])),
    seal: (text) => sealSecret(text, KEY),
    open: (text) => openSecret(text, KEY),
    canSeal: () => true,
    admin: async (req) => (req.headers.authorization === "Bearer admin" ? { id: "admin" } : null),
    cron: (req) => req.headers.authorization === "Bearer cron",
    emailReady: () => true,
    send: async (to, email) => sent.push({ to, ...email }),
    adminAddress: () => "team@example.com",
    settings: () => ({ mode: "live" }),
    reviewUrl: () => "https://g.page/r/review",
    quietHours: () => true,
    checkLink: async (href) => (href.includes("broken") ? "That link doesn’t open." : null),
    now: () => NOW,
    ...patch,
  };
  return { db, sent, deps };
}

test("each package gets the right onboarding sections", () => {
  assert.deepEqual(sectionsFor("landing-page"), ["common"]);
  assert.deepEqual(sectionsFor("multi-page-website"), ["common"]);
  assert.deepEqual(sectionsFor("local-seo-google-business-profile"), ["common", "gbp"]);
  assert.deepEqual(sectionsFor("ai-receptionist-website-chat"), ["common", "ai"]);
  assert.deepEqual(sectionsFor("crm-booking-automation"), ["common", "crm"]);
  assert.deepEqual(sectionsFor("growth-launch-package"), ["common", "gbp", "ai", "crm"]);
  // Every package that can be bought starts a journey, the £1 check never does.
  for (const item of CATALOG.filter((i) => i.purchasable))
    assert.equal(startsJourney(item.slug), !item.testOnly, item.slug);
  assert.equal(STEPS.length, 5);
  assert.equal(MEETING_TYPES.kickoff.minutes, 15);
  assert.equal(MEETING_TYPES.help.minutes, 15);
});

test("the written scope and running costs come from the price list", () => {
  assert.deepEqual(scopeFor("landing-page")[0].features, [...CATALOG[0].features]);
  assert.equal(scopeFor("growth-launch-package").length, 4);
  assert.ok(runningCostsFor("multi-page-website").some((line) => line.startsWith("Domain name")));
  assert.ok(runningCostsFor("ai-receptionist-website-chat").some((line) => line.includes("at cost")));
  assert.ok(!runningCostsFor("local-seo-google-business-profile").some((line) => line.startsWith("Domain")));
});

test("go-live dates skip weekends", () => {
  // Friday + 1 working day is Monday.
  assert.equal(addWorkingDays(new Date("2026-11-20T10:00:00Z"), 1).toISOString().slice(0, 10), "2026-11-23");
  // Landing page: 3 build + 2 review working days from Tuesday 17 Nov → Tuesday 24 Nov.
  assert.equal(goLiveTarget("landing-page", new Date(NOW)).toISOString().slice(0, 10), "2026-11-24");
  assert.equal(goLiveTarget("growth-launch-package", new Date(NOW)).toISOString().slice(0, 10), "2026-11-26");
});

test("the onboarding form asks only what the package needs", () => {
  const empty = validateOnboarding({}, ["common"]);
  for (const name of ["business", "contactName", "email", "phone", "services", "towns", "hours", "hasWebsite", "consent"])
    assert.ok(empty.errors[name], name);
  assert.ok(!empty.errors.aiFaqs && !empty.errors.gbpHas && !empty.errors.crmServices);

  const all = validateOnboarding({}, sectionsFor("growth-launch-package"));
  for (const name of ["gbpHas", "aiFaqs", "aiHandover", "aiForwardNumber", "crmServices", "crmGap", "crmDays"])
    assert.ok(all.errors[name], name);

  const ok = validateOnboarding(fullAnswers, sectionsFor("growth-launch-package"));
  assert.equal(ok.valid, true, JSON.stringify(ok.errors));
  assert.equal(ok.data.email, "sam@example.com");
  assert.equal(ok.data.phone, "+447123456789");
  assert.deepEqual(ok.data.crmDays, { mon: { from: "09:00", to: "17:00" } });

  const badHours = validateOnboarding(
    { ...fullAnswers, crmDays: { mon: { open: true, from: "17:00", to: "09:00" } } },
    ["common", "crm"],
  );
  assert.ok(badHours.errors.crmDays);
});

test("passwords are sealed with AES-GCM and can't be read with another key", () => {
  const sealed = sealSecret("p@ss", KEY);
  assert.match(sealed, /^v1\./);
  assert.ok(!sealed.includes("p@ss"));
  assert.equal(openSecret(sealed, KEY), "p@ss");
  assert.equal(openSecret(sealed, { ONBOARDING_SECRET_KEY: Buffer.alloc(32, 8).toString("base64") }), null);
  assert.throws(() => sealSecret("x", {}));
});

test("the hourly job needs its own secret or Vercel's", () => {
  const env = { JOURNEY_CRON_SECRET: "j".repeat(40), CRON_SECRET: "c".repeat(40) };
  const req = (auth) => ({ headers: { authorization: auth } });
  assert.equal(cronAuthorized(req(`Bearer ${"j".repeat(40)}`), env), true);
  assert.equal(cronAuthorized(req(`Bearer ${"c".repeat(40)}`), env), true);
  assert.equal(cronAuthorized(req("Bearer nope"), env), false);
  assert.equal(cronAuthorized(req(""), env), false);
  assert.equal(cronAuthorized(req("Bearer short"), { JOURNEY_CRON_SECRET: "short" }), false);
});

test("the form loads only with a valid token and never returns the password", async () => {
  const { deps } = fakeDeps(baseProject({ onboarding: { business: "X", loginPasswordSealed: "v1.a.b.c" } }));
  const handler = createJourneyHandler(deps);
  const bad = response();
  await handler({ method: "GET", url: "/api/journey?action=project&t=short", headers: {} }, bad);
  assert.equal(bad.statusCode, 404);
  const res = response();
  await handler({ method: "GET", url: `/api/journey?action=project&t=${TOKEN}`, headers: {} }, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.project.sections, ["common", "gbp", "ai", "crm"]);
  assert.equal(res.body.project.hasPassword, true);
  assert.ok(!JSON.stringify(res.body).includes("v1.a.b.c"));
  assert.ok(!("token" in res.body.project));
});

test("uploads are checked for type, size and count before a URL is signed", async () => {
  const { deps } = fakeDeps();
  const call = async (body) => {
    const res = response();
    await createJourneyHandler(deps)(post("upload", { t: TOKEN, kind: "photos", name: "Job 1.HEIC", type: "image/heic", size: 3e6, ...body }), res);
    return res;
  };
  const ok = await call({});
  assert.equal(ok.statusCode, 200);
  assert.match(ok.body.path, new RegExp(`^${PROJECT_ID}/photos/\\d+-Job-1\\.HEIC$`));
  assert.equal((await call({ type: "application/zip" })).statusCode, 415);
  assert.equal((await call({ size: 25e6 })).statusCode, 413);
  assert.equal((await call({ kind: "other" })).statusCode, 400);
  assert.equal((await call({ t: "B".repeat(43) })).statusCode, 404);
  deps.files = async () => Array.from({ length: 3 }, (_, i) => ({ path: `x/logo/${i}`, kind: "logo" }));
  assert.equal((await call({ kind: "logo" })).statusCode, 409);
});

test("sending the form saves it, encrypts the password and emails the client once", async () => {
  const { db, sent, deps } = fakeDeps();
  const handler = createJourneyHandler(deps);
  const invalid = response();
  await handler(post("submit", { t: TOKEN, answers: { business: "x" } }), invalid);
  assert.equal(invalid.statusCode, 422);
  assert.equal(sent.length, 0);

  const res = response();
  await handler(post("submit", { t: TOKEN, answers: fullAnswers, files: [`${PROJECT_ID}/photos/1-a.jpg`, "someone-else/x.jpg"] }), res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.equal(db.project.stage, "details_received");
  assert.equal(db.project.go_live_target, "2026-11-26");
  assert.deepEqual(db.project.files.map((f) => f.path), [`${PROJECT_ID}/photos/1-a.jpg`]);
  assert.ok(!JSON.stringify(db.project.onboarding).includes("hunter2"));
  assert.equal(openSecret(db.project.onboarding.loginPasswordSealed, KEY), "hunter2");
  assert.deepEqual(sent.map((m) => m.to).sort(), ["sam@example.com", "team@example.com"]);
  assert.match(sent.find((m) => m.to === "sam@example.com").subject, /starting on your Growth Launch Package/);
  assert.ok(!sent.find((m) => m.to === "team@example.com").html.includes("hunter2"));

  // A second send updates the answers and tells the team, but doesn't re-send "Got it".
  sent.length = 0;
  await handler(post("submit", { t: TOKEN, answers: { ...fullAnswers, loginPassword: "" } }), response());
  assert.deepEqual(sent.map((m) => m.to), ["team@example.com"]);
  assert.match(sent[0].subject, /updated/);
  assert.equal(openSecret(db.project.onboarding.loginPasswordSealed, KEY), "hunter2");
});

test("without the encryption key a typed password is dropped, never stored", async () => {
  const { db, deps } = fakeDeps(baseProject(), { canSeal: () => false });
  const res = response();
  await createJourneyHandler(deps)(post("submit", { t: TOKEN, answers: fullAnswers }), res);
  assert.equal(res.body.passwordDropped, true);
  assert.ok(!JSON.stringify(db.project).includes("hunter2"));
  assert.ok(!db.project.onboarding.loginPasswordSealed);
});

test("dashboard actions need the signed-in lead admin", async () => {
  const { sent, db, deps } = fakeDeps(baseProject({ stage: "details_received" }));
  const handler = createJourneyHandler(deps);
  const anon = response();
  await handler(post("draft", { projectId: PROJECT_ID, draftUrl: "https://draft.test" }), anon);
  assert.equal(anon.statusCode, 401);
  const auth = { authorization: "Bearer admin" };
  const http = response();
  await handler(post("draft", { projectId: PROJECT_ID, draftUrl: "http://draft.test" }, auth), http);
  assert.equal(http.statusCode, 422);

  // A link that doesn't load is caught before anything is emailed, unless the admin insists.
  const broken = response();
  await handler(post("draft", { projectId: PROJECT_ID, draftUrl: "https://broken.test" }, auth), broken);
  assert.equal(broken.statusCode, 422);
  assert.equal(broken.body.code, "link_unreachable");
  assert.equal(sent.length, 0);
  const forced = response();
  await handler(post("draft", { projectId: PROJECT_ID, draftUrl: "https://broken.test", skipLinkCheck: true }, auth), forced);
  assert.equal(forced.statusCode, 200);
  sent.length = 0;

  const draft = response();
  await handler(post("draft", { projectId: PROJECT_ID, draftUrl: "https://draft.test/x" }, auth), draft);
  assert.equal(draft.statusCode, 200);
  assert.equal(db.project.stage, "draft_ready");
  assert.match(sent[0].html, /5 quick questions/);
  assert.match(sent[0].html, /https:\/\/draft\.test\/x/);

  const live = response();
  await handler(post("live", { projectId: PROJECT_ID, liveUrl: "https://sam.example", domain: "sam.example with IONOS", runningCosts: "Domain: £12 a year" }, auth), live);
  assert.equal(live.statusCode, 200);
  assert.equal(db.project.stage, "live");
  assert.ok(db.project.live_at);
  const handover = sent[1].html;
  for (const words of ["Your domain", "Your logins", "What you own", "Your running costs", "How to get help", "Domain: £12 a year"])
    assert.ok(handover.includes(words), words);

  db.project.onboarding = { loginPasswordSealed: sealSecret("s3cret", KEY) };
  const reveal = response();
  await handler(post("reveal", { projectId: PROJECT_ID }, auth), reveal);
  assert.equal(reveal.body.password, "s3cret");
});

test("the hourly job: welcome retries, one reminder after 24 hours, a check-in 7 days after launch", async () => {
  // Welcome never sent (e.g. mail was down during the webhook): retried, paid orders only.
  let { sent, db, deps } = fakeDeps(baseProject());
  assert.deepEqual(await runDueEmails(deps), { welcome: 1, reminder: 0, checkin: 0, failed: 0 });
  assert.match(sent[0].subject, /Thanks for your order/);
  assert.ok(db.project.welcome_sent_at);

  // 2 hours old: no reminder yet. 25 hours old: one reminder, then never again.
  ({ sent, db, deps } = fakeDeps(baseProject({ welcome_sent_at: "x" })));
  await runDueEmails(deps);
  assert.equal(sent.length, 0);
  db.project.created_at = new Date(NOW - 25 * 3600e3).toISOString();
  await runDueEmails(deps);
  await runDueEmails(deps);
  assert.equal(sent.length, 1);
  assert.match(sent[0].subject, /reminder/);

  // Form already sent: no reminder.
  ({ sent, deps } = fakeDeps(baseProject({ welcome_sent_at: "x", created_at: new Date(NOW - 48 * 3600e3).toISOString(), onboarding_submitted_at: "x", stage: "details_received" })));
  await runDueEmails(deps);
  assert.equal(sent.length, 0);

  // Live for 8 days: the check-in, with the review link.
  ({ sent, deps } = fakeDeps(baseProject({ welcome_sent_at: "x", reminder_sent_at: "x", stage: "live", live_at: new Date(NOW - 8 * 86400e3).toISOString() })));
  await runDueEmails(deps);
  assert.equal(sent.length, 1);
  assert.match(sent[0].html, /g\.page\/r\/review/);

  // At night nothing but welcome retries goes out.
  ({ sent, deps } = fakeDeps(baseProject({ welcome_sent_at: "x", created_at: new Date(NOW - 48 * 3600e3).toISOString() }), { now: () => Date.parse("2026-11-17T02:00:00Z") }));
  await runDueEmails(deps);
  assert.equal(sent.length, 0);
  assert.equal(daytime(Date.parse("2026-11-17T08:30:00Z")), true);
  assert.equal(daytime(Date.parse("2026-07-17T19:30:00Z")), false); // 20:30 BST

  // A failed send gives the claim back so the next run retries.
  ({ db, deps } = fakeDeps(baseProject({ welcome_sent_at: "x", created_at: new Date(NOW - 30 * 3600e3).toISOString() }), {
    send: async () => {
      throw new Error("smtp down");
    },
  }));
  const result = await runDueEmails(deps);
  assert.equal(result.failed, 1);
  assert.equal(db.project.reminder_sent_at, null);
});

test("the hourly job is refused without its secret", async () => {
  const { deps } = fakeDeps();
  const handler = createJourneyHandler(deps);
  const res = response();
  await handler({ method: "GET", url: "/api/journey", headers: {} }, res);
  assert.equal(res.statusCode, 401);
  const ok = response();
  await handler({ method: "GET", url: "/api/journey", headers: { authorization: "Bearer cron" } }, ok);
  assert.equal(ok.statusCode, 200);
});

test("a paid package starts the journey; the £1 check gets the plain confirmation", async () => {
  const { sent, deps } = fakeDeps(baseProject());
  const payment = { id: "p", service_slug: "landing-page", customer_email: "sam@example.com", amount: 9900, currency: "gbp", livemode: true };
  const project = await startJourney(payment, deps);
  assert.equal(project.reference, "ABCDEF12");
  assert.equal(sent.length, 1);
  assert.equal(await startJourney({ ...payment, service_slug: "test-payment" }, deps), null);

  const started = [];
  await notifyPaid({ ...payment, id: "11111111-2222-4333-8444-555555555555", service_name: "Simple Landing Page" }, { journey: async (p) => started.push(p) });
  // Supabase isn't configured in tests, so the journey can't start and nothing is created.
  assert.equal(started.length, 0);
});

test("every client email has the booking links, contacts and reply time; plain text too", () => {
  const project = baseProject({ onboarding_submitted_at: new Date(NOW).toISOString(), go_live_target: "2026-11-26" });
  const payment = { amount: 49900, amount_total: 49900, currency: "gbp" };
  const emails = [
    welcomeEmail(project, payment),
    reminderEmail(project),
    receivedEmail(project),
    draftEmail(project, { draftUrl: "https://draft.test" }),
    liveEmail(project, { liveUrl: "https://sam.example", runningCosts: "Domain" }),
    checkinEmail(project, {}),
  ];
  for (const email of emails) {
    assert.match(email.html, /book-a-call\?type=kickoff&amp;ref=ABCDEF12/);
    assert.match(email.html, /book-a-call\?type=help&amp;ref=ABCDEF12/);
    assert.match(email.html, /wa\.me\/447466539736/);
    assert.match(email.html, /mailto:hello@veltramedia\.com/);
    assert.match(email.html, /tel:\+447466539736/);
    assert.match(email.html, /We reply within/);
    assert.ok(!/undefined|NaN|\[object/.test(email.html), email.subject);
    assert.ok(htmlToText(email.html).length > 200);
  }
  const welcome = emails[0].html;
  for (const words of ["What’s included", "What happens next", "Fill in your details", "onboarding?t=", "£499.00", "ABCDEF12", "Rather send it on WhatsApp"])
    assert.ok(welcome.includes(words), words);
  assert.match(emails[2].html, /Expected go-live date:<br \/>Thursday 26 November/);
  assert.match(emails[5].html, /reply to this email and we’ll send you the link/i);
  // Customer text is escaped.
  assert.ok(!welcomeEmail(baseProject({ customer_name: "<b>x" }), payment).html.includes("<b>x"));
});

test("kickoff and help calls offer 15-minute slots", async () => {
  const settings = () => bookingSettings({ BOOKING_HOURS: "mon-fri 09:00-10:00", BOOKING_DURATION_MINUTES: "20", BOOKING_MIN_NOTICE_HOURS: "0" });
  const handler = createAvailabilityHandler({
    calendar: { busy: async () => [] },
    configured: () => true,
    settings,
    now: () => NOW,
    rateLimit: false,
  });
  const strategy = response();
  await handler({ method: "GET", url: "/api/availability", headers: {} }, strategy);
  assert.equal(strategy.body.duration, 20);
  const kickoff = response();
  await handler({ method: "GET", url: "/api/availability?type=kickoff", headers: {} }, kickoff);
  assert.equal(kickoff.body.duration, 15);
  const bogus = response();
  await handler({ method: "GET", url: "/api/availability?type=__proto__", headers: {} }, bogus);
  assert.equal(bogus.body.duration, 20);
});

test("the What happens next page gets the form link once the project exists", async () => {
  const payment = { id: "pay-1", service_slug: "landing-page", service_name: "Simple Landing Page", status: "paid", amount: 9900, currency: "gbp", livemode: false, customer_email: "a@b.co" };
  const handler = (project) =>
    createCheckoutStatusHandler({
      settings: () => ({ mode: "test" }),
      storageReady: () => true,
      find: async () => ({ ...payment, id: "abcdef12-0000-4000-8000-000000000000" }),
      stripe: async () => ({ status: "complete", payment_status: "paid" }),
      project: async () => project,
      rateLimit: false,
    });
  const req = { method: "GET", url: `/api/checkout-status?session_id=cs_test_${"a".repeat(20)}`, headers: {} };
  const waiting = response();
  await handler(null)(req, waiting);
  assert.equal(waiting.body.journey, true);
  assert.equal(waiting.body.project, null);
  const ready = response();
  await handler(baseProject())(req, ready);
  assert.equal(ready.body.project.onboardingUrl, `/onboarding?t=${TOKEN}`);
  assert.equal(ready.body.project.submitted, false);
});

test("publicProject shows file names without the upload timestamp", () => {
  const view = publicProject(baseProject({ files: [{ path: `${PROJECT_ID}/photos/1795-van.jpg`, kind: "photos" }] }));
  assert.equal(view.files[0].name, "van.jpg");
});

test("the link check names the problem a client would hit", async () => {
  assert.match(await checkLink("https://draft.example.invalid/preview"), /doesn’t open/);
  const server = (await import("node:http")).createServer((req, res) => {
    res.statusCode = req.url === "/ok" ? 200 : req.url === "/locked" ? 401 : 404;
    res.end();
  });
  await new Promise((resolve) => server.listen(0, resolve));
  const base = `http://localhost:${server.address().port}`;
  assert.equal(await checkLink(`${base}/ok`), null);
  assert.match(await checkLink(`${base}/locked`), /asks for a login/);
  assert.match(await checkLink(`${base}/missing`), /404/);
  server.close();
});
