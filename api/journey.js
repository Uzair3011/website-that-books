// /api/journey: everything after a purchase, in one function (the Vercel Hobby plan allows 12).
//
//   GET  ?action=project&t=TOKEN    the onboarding form loads its order (the token is the key)
//   POST ?action=upload             a one-time upload URL for one file, straight to Supabase Storage
//   POST ?action=submit             saves the onboarding answers, then emails the client and the team
//   GET  (cron secret)              sends the timed emails that are due: welcome retries, the
//                                   24-hour reminder and the 7-day check-in
//   POST ?action=draft|live|reveal|files|resend|defaults   dashboard actions, lead admin only
import {
  UPLOADS,
  goLiveTarget,
  runningCostsFor,
  sectionsFor,
} from "../assets/journey.js";
import { validateOnboarding } from "../assets/onboarding-validation.js";
import { adminAddress, emailConfigured, sendEmail } from "../lib/email.js";
import {
  createRateLimiter,
  readJsonPost,
  sendRateLimited,
} from "../lib/http.js";
import {
  TOKEN,
  adminFromRequest,
  claimEmail,
  createProject,
  cronAuthorized,
  findProject,
  journeyConfigured,
  listFiles,
  openSecret,
  projectsAwaitingEmails,
  releaseEmail,
  sealSecret,
  secretsConfigured,
  signDownloads,
  signUpload,
  startsJourney,
  updateProject,
} from "../lib/journey.js";
import {
  OWNERSHIP_TEXT,
  checkinEmail,
  draftEmail,
  liveEmail,
  onboardingAdminEmail,
  receivedEmail,
  reminderEmail,
  welcomeEmail,
} from "../lib/journey-emails.js";
import { rebuildIfOfferEnded } from "../lib/offer-rebuild.js";
import { findPayment } from "../lib/payments.js";
import { paymentSettings } from "../lib/stripe.js";

export const MAX_BODY_BYTES = 96 * 1024;
const HOUR = 3600 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const formLimiter = createRateLimiter({ limit: 120, windowMs: 10 * 60 * 1000 });
const unavailable = {
  ok: false,
  message: "The form isn’t available right now. Please try again shortly, or send your details on WhatsApp.",
};

const send = (to, email, extra = {}) => sendEmail({ to, subject: email.subject, html: email.html, ...extra });

// ── Emails, each claimed first so retries and overlapping runs never send twice ──
async function sendOnce(project, kind, build, deps, { force = false } = {}) {
  if (!deps.emailReady()) return false;
  const claimed = await deps.claim(project.id, kind, undefined, { force });
  if (!claimed) return false;
  try {
    await deps.send(project.customer_email, await build(claimed));
    return true;
  } catch (error) {
    if (!force) await deps.release(project.id, kind).catch(() => {});
    throw error;
  }
}

/** Called by the Stripe webhook when a payment is first marked paid. */
export async function startJourney(payment, deps = defaultDeps()) {
  if (!startsJourney(payment.service_slug) || !payment.customer_email) return null;
  const project = await deps.create(payment);
  await sendOnce(project, "welcome", (p) => welcomeEmail(p, payment), deps).catch(() => {
    console.error(`Project ${project.reference}: the welcome email could not be sent; the hourly job will retry.`);
  });
  return project;
}

/** The journey stops if the order is fully refunded. */
export async function cancelJourney(paymentId, deps = defaultDeps()) {
  const project = await deps.find({ payment_id: paymentId });
  if (project) await deps.update(project.id, { stage: "cancelled" });
}

// Reminders and check-ins wait for daytime in the UK rather than arriving at 3am.
export function daytime(now) {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/London" }).format(now),
  );
  return hour >= 8 && hour < 20;
}

export async function runDueEmails(deps = defaultDeps()) {
  const now = deps.now();
  const live = deps.settings().mode === "live";
  const projects = await deps.awaiting(live);
  const sent = { welcome: 0, reminder: 0, checkin: 0, failed: 0 };
  for (const project of projects) {
    try {
      if (!project.welcome_sent_at) {
        const payment = await deps.findPayment({ id: project.payment_id });
        if (payment?.status === "paid" && (await sendOnce(project, "welcome", (p) => welcomeEmail(p, payment), deps)))
          sent.welcome++;
        continue;
      }
      if (deps.quietHours() && !daytime(now)) continue;
      if (
        project.stage === "awaiting_details" &&
        !project.onboarding_submitted_at &&
        !project.reminder_sent_at &&
        now - Date.parse(project.created_at) >= 24 * HOUR &&
        (await sendOnce(project, "reminder", reminderEmail, deps))
      )
        sent.reminder++;
      if (
        project.live_at &&
        !project.checkin_sent_at &&
        now - Date.parse(project.live_at) >= 7 * 24 * HOUR &&
        (await sendOnce(project, "checkin", (p) => checkinEmail(p, { reviewUrl: deps.reviewUrl() }), deps))
      )
        sent.checkin++;
    } catch {
      sent.failed++;
    }
  }
  return sent;
}

// ── What the onboarding page may see about its order ──
export function publicProject(project) {
  const answers = { ...(project.onboarding || {}) };
  const hasPassword = Boolean(answers.loginPasswordSealed);
  delete answers.loginPasswordSealed;
  return {
    reference: project.reference,
    package: { slug: project.package_slug, name: project.package_name },
    sections: sectionsFor(project.package_slug),
    stage: project.stage,
    submittedAt: project.onboarding_submitted_at,
    goLiveTarget: project.go_live_target,
    customer: {
      name: project.customer_name || "",
      email: project.customer_email || "",
      business: project.business_name || "",
    },
    answers,
    hasPassword,
    files: (project.files || []).map((file) => ({ path: file.path, kind: file.kind, name: file.path.split("/").pop().replace(/^\d+-/, "") })),
    testMode: project.livemode === false,
  };
}

const safeName = (name) =>
  String(name || "file")
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+/, "")
    .slice(-80) || "file";

const httpsUrl = (value) => {
  try {
    const url = new URL(String(value || "").trim());
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
};
/**
 * Opens a link the way the client will, so a draft or live address that doesn't load is caught
 * before it's emailed. Returns a plain-English problem, or null when the page loads.
 */
export async function checkLink(href) {
  try {
    const response = await fetch(href, {
      redirect: "follow",
      signal: AbortSignal.timeout(10000),
      headers: { "User-Agent": "VeltraMedia-link-check" },
    });
    if (response.status === 401 || response.status === 403)
      return `That link asks for a login (it returned ${response.status}), so the client won’t be able to see it. On a Vercel preview, turn off Deployment Protection or use the project’s public address.`;
    if (response.status >= 400) return `That link doesn’t load: it returned an error (${response.status}).`;
    return null;
  } catch {
    return "That link doesn’t open: the address doesn’t exist or didn’t answer.";
  }
}

const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

function defaultDeps() {
  return {
    configured: journeyConfigured,
    create: createProject,
    find: findProject,
    update: updateProject,
    awaiting: projectsAwaitingEmails,
    claim: claimEmail,
    release: releaseEmail,
    findPayment,
    files: listFiles,
    signUpload,
    signDownloads,
    seal: sealSecret,
    open: openSecret,
    canSeal: secretsConfigured,
    admin: adminFromRequest,
    cron: cronAuthorized,
    emailReady: emailConfigured,
    send,
    adminAddress,
    settings: paymentSettings,
    reviewUrl: () => httpsUrl(process.env.GOOGLE_REVIEW_URL),
    checkLink,
    rebuild: rebuildIfOfferEnded,
    // Local testing only: JOURNEY_QUIET_HOURS=off sends reminders at night. Ignored on Vercel.
    quietHours: () => Boolean(process.env.VERCEL) || process.env.JOURNEY_QUIET_HOURS !== "off",
    now: Date.now,
  };
}

export function createJourneyHandler(overrides = {}) {
  const deps = { ...defaultDeps(), ...overrides };
  const rateLimit = overrides.rateLimit ?? true;

  async function projectByToken(token) {
    if (!TOKEN.test(token || "")) return null;
    return deps.find({ token });
  }

  async function adminProject(req, res, body) {
    if (!(await deps.admin(req))) {
      res.status(401).json({ ok: false, message: "Please sign in again." });
      return null;
    }
    if (!UUID.test(body.projectId || "")) {
      res.status(400).json({ ok: false, message: "Unknown project." });
      return null;
    }
    const project = await deps.find({ id: body.projectId });
    if (!project) res.status(404).json({ ok: false, message: "Unknown project." });
    return project;
  }

  const actions = {
    // Onboarding form: load the order.
    async project(req, res, url) {
      const project = await projectByToken(url.searchParams.get("t"));
      if (!project)
        return res.status(404).json({ ok: false, message: "We couldn’t find this form. Please use the link in your email, or message us." });
      return res.status(200).json({ ok: true, project: publicProject(project) });
    },

    // Onboarding form: one upload URL per file. The browser sends the file to Supabase itself,
    // so large phone photos never pass through this function.
    async upload(req, res, url, body) {
      const project = await projectByToken(body.t);
      if (!project || project.stage === "cancelled")
        return res.status(404).json({ ok: false, message: "We couldn’t find this form." });
      const kind = ["logo", "photos"].includes(body.kind) ? body.kind : null;
      const size = Number(body.size);
      if (!kind) return res.status(400).json({ ok: false, message: "Unknown upload." });
      if (!UPLOADS.types.test(String(body.type || "")))
        return res.status(415).json({ ok: false, message: "Please send photos (JPG, PNG, HEIC) or a PDF." });
      if (!Number.isFinite(size) || size <= 0 || size > UPLOADS.maxBytes)
        return res.status(413).json({ ok: false, message: "That file is over 20 MB. Please send a smaller one, or send it on WhatsApp." });
      const existing = (await deps.files(project.id)).filter((file) => file.kind === kind);
      if (existing.length >= UPLOADS[kind].max)
        return res.status(409).json({ ok: false, message: `That’s the most we can take here (${UPLOADS[kind].max}). Send any others on WhatsApp.` });
      const path = `${project.id}/${kind}/${deps.now()}-${safeName(body.name)}`;
      return res.status(200).json({ ok: true, ...(await deps.signUpload(path)) });
    },

    // Onboarding form: save the answers.
    async submit(req, res, url, body) {
      const project = await projectByToken(body.t);
      if (!project) return res.status(404).json({ ok: false, message: "We couldn’t find this form." });
      if (project.stage === "cancelled")
        return res.status(409).json({ ok: false, message: "This order has been cancelled. Please message us if that’s not right." });
      const sections = sectionsFor(project.package_slug);
      const { data, errors, valid } = validateOnboarding(body.answers, sections);
      if (!valid) return res.status(422).json({ ok: false, errors, message: "Please check the highlighted questions." });

      // A password is never stored as plain text. Without the encryption key it is dropped.
      const { loginPassword, ...answers } = data;
      let passwordDropped = false;
      if (loginPassword) {
        if (deps.canSeal()) answers.loginPasswordSealed = deps.seal(loginPassword);
        else passwordDropped = true;
      } else if (project.onboarding?.loginPasswordSealed && body.keepPassword !== false) {
        answers.loginPasswordSealed = project.onboarding.loginPasswordSealed;
      }

      const stored = await deps.files(project.id);
      const keep = Array.isArray(body.files) ? new Set(body.files.filter((path) => typeof path === "string")) : null;
      const files = stored.filter((file) => !keep || keep.has(file.path));
      const first = !project.onboarding_submitted_at;
      const stamp = new Date(deps.now());
      const changes = {
        onboarding: { ...answers, submittedFrom: "form", consentAt: stamp.toISOString() },
        files,
        onboarding_submitted_at: project.onboarding_submitted_at || stamp.toISOString(),
        ...(first && { go_live_target: goLiveTarget(project.package_slug, stamp).toISOString().slice(0, 10) }),
        ...(project.stage === "awaiting_details" && { stage: "details_received" }),
        ...(!project.business_name && { business_name: answers.business }),
      };
      const saved = await deps.update(project.id, changes);

      // The answers are saved; the emails are best effort and never fail the form.
      await Promise.allSettled([
        first && sendOnce(saved, "received", receivedEmail, deps),
        deps.emailReady() &&
          deps.signDownloads(files.map((file) => file.path)).then((links) => {
            const email = onboardingAdminEmail(saved, links, { updated: !first });
            return deps.send(deps.adminAddress(), email, { replyTo: answers.email || saved.customer_email });
          }),
      ]);
      return res.status(200).json({ ok: true, project: publicProject(saved), passwordDropped });
    },

    // ── Dashboard actions ──
    async defaults(req, res, url, body) {
      const project = await adminProject(req, res, body);
      if (!project) return;
      return res.status(200).json({
        ok: true,
        runningCosts: runningCostsFor(project.package_slug).join("\n"),
        ownership: OWNERSHIP_TEXT,
        reviewUrlSet: Boolean(deps.reviewUrl()),
      });
    },

    async files(req, res, url, body) {
      const project = await adminProject(req, res, body);
      if (!project) return;
      const files = await deps.files(project.id);
      const links = await deps.signDownloads(files.map((file) => file.path), 3600);
      return res.status(200).json({ ok: true, files: files.map((file) => ({ ...file, url: links[file.path] || null })) });
    },

    async reveal(req, res, url, body) {
      const project = await adminProject(req, res, body);
      if (!project) return;
      const sealed = project.onboarding?.loginPasswordSealed;
      const password = sealed ? deps.open(sealed) : null;
      if (sealed && password === null)
        return res.status(500).json({ ok: false, message: "This password can’t be decrypted with the current key." });
      return res.status(200).json({ ok: true, password });
    },

    async resend(req, res, url, body) {
      const project = await adminProject(req, res, body);
      if (!project) return;
      if (!deps.emailReady()) return res.status(503).json({ ok: false, message: "Email isn’t configured." });
      const payment = await deps.findPayment({ id: project.payment_id });
      await sendOnce(project, "welcome", (p) => welcomeEmail(p, payment), deps, { force: true });
      return res.status(200).json({ ok: true, project: await deps.find({ id: project.id }) });
    },

    async draft(req, res, url, body) {
      const project = await adminProject(req, res, body);
      if (!project) return;
      const draftUrl = httpsUrl(body.draftUrl);
      if (!draftUrl) return res.status(422).json({ ok: false, message: "Please paste the draft’s https:// link." });
      if (!deps.emailReady()) return res.status(503).json({ ok: false, message: "Email isn’t configured." });
      const draftProblem = body.skipLinkCheck === true ? null : await deps.checkLink(draftUrl);
      if (draftProblem) return res.status(422).json({ ok: false, code: "link_unreachable", message: draftProblem });
      const saved = await deps.update(project.id, {
        draft_url: draftUrl,
        ...(["awaiting_details", "details_received"].includes(project.stage) && { stage: "draft_ready" }),
      });
      await sendOnce(saved, "draft", (p) => draftEmail(p, { draftUrl, note: text(body.note, 2000) }), deps, { force: true });
      return res.status(200).json({ ok: true, project: await deps.find({ id: project.id }) });
    },

    async live(req, res, url, body) {
      const project = await adminProject(req, res, body);
      if (!project) return;
      const liveUrl = body.liveUrl ? httpsUrl(body.liveUrl) : null;
      if (body.liveUrl && !liveUrl) return res.status(422).json({ ok: false, message: "Please use the full https:// address." });
      if (!deps.emailReady()) return res.status(503).json({ ok: false, message: "Email isn’t configured." });
      const liveProblem = liveUrl && body.skipLinkCheck !== true ? await deps.checkLink(liveUrl) : null;
      if (liveProblem) return res.status(422).json({ ok: false, code: "link_unreachable", message: liveProblem });
      const handover = {
        liveUrl,
        domain: text(body.domain, 2000),
        access: text(body.access, 3000),
        ownership: text(body.ownership, 2000) || OWNERSHIP_TEXT,
        runningCosts: text(body.runningCosts, 3000),
        note: text(body.note, 2000),
      };
      const saved = await deps.update(project.id, {
        live_url: liveUrl,
        handover,
        stage: "live",
        live_at: project.live_at || new Date(deps.now()).toISOString(),
      });
      await sendOnce(saved, "live", (p) => liveEmail(p, handover), deps, { force: true });
      return res.status(200).json({ ok: true, project: await deps.find({ id: project.id }) });
    },
  };

  return async function journey(req, res) {
    res.setHeader("Cache-Control", "no-store");
    const url = new URL(req.url, "http://localhost");
    const action = url.searchParams.get("action") || "";

    // The hourly email job: Supabase pg_cron, with Vercel's daily cron as a backstop.
    if (req.method === "GET" && !action) {
      if (!deps.cron(req)) return res.status(401).json({ ok: false });
      if (!deps.configured()) return res.status(503).json({ ok: false });
      try {
        // Also puts the £499 package back on the pages once the New Year offer's last day is over.
        const rebuilding = await deps.rebuild().catch(() => false);
        return res.status(200).json({ ok: true, sent: await runDueEmails(deps), ...(rebuilding && { rebuilding }) });
      } catch {
        return res.status(502).json({ ok: false });
      }
    }

    if (!deps.configured()) return res.status(503).json(unavailable);
    if (rateLimit && ["project", "upload", "submit"].includes(action)) {
      const { limited, retryAfter } = formLimiter(req, deps.now());
      if (limited) return sendRateLimited(res, retryAfter);
    }

    try {
      if (action === "project") {
        if (req.method !== "GET") {
          res.setHeader("Allow", "GET");
          return res.status(405).json({ ok: false });
        }
        return await actions.project(req, res, url);
      }
      if (!Object.hasOwn(actions, action)) return res.status(404).json({ ok: false, message: "Unknown action." });
      const body = readJsonPost(req, res, { maxBytes: MAX_BODY_BYTES });
      if (!body) return;
      return await actions[action](req, res, url, body);
    } catch {
      return res.status(502).json(unavailable);
    }
  };
}

export default createJourneyHandler();
