// The six emails a client gets after buying, plus the team's "form received" notice. Plain
// English, short paragraphs, one clear button each. Every client email carries the booking and
// contact footer from emailLayout.
import {
  DAYS,
  STEPS,
  goLiveTarget,
  scopeFor,
} from "../assets/journey.js";
import {
  charged,
  emailButton,
  emailLayout,
  escapeHtml,
} from "./email-templates.js";
import { bookingLink, onboardingLink } from "./journey.js";

const first = (name) => escapeHtml(String(name || "").trim().split(/\s+/)[0] || "there");
const test = (project) => (project.livemode ? "" : "[TEST] ");
const testNote = (project) =>
  project.livemode ? "" : `<p style="background:#fff7d6;padding:10px 12px;border-radius:8px"><strong>Test order.</strong> No real money was taken.</p>`;
const longDate = (date) =>
  new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/London" }).format(
    new Date(date),
  );
const list = (items) => `<ul style="padding-left:20px;margin:8px 0 16px">${items.map((item) => `<li style="margin:4px 0">${item}</li>`).join("")}</ul>`;
const paragraphs = (text) =>
  String(text || "")
    .split(/\n{2,}/)
    .map((part) => `<p>${escapeHtml(part).replaceAll("\n", "<br />")}</p>`)
    .join("");

const NOT_INCLUDED =
  "Not included unless we agreed it in writing: domain registration, paid ads, premium third-party subscriptions and AI usage costs. If any of these apply, we show you the cost first and charge it at cost.";

function scopeHtml(slug) {
  return scopeFor(slug)
    .map(
      (part, _, all) =>
        `${all.length > 1 ? `<p style="margin:14px 0 0"><strong>${escapeHtml(part.name)}</strong></p>` : ""}${list(part.features.map(escapeHtml))}`,
    )
    .join("");
}

function stepsHtml(current) {
  return `<ol style="padding-left:22px;margin:8px 0 16px">${STEPS.map(
    (step, index) =>
      `<li style="margin:6px 0">${index === current ? "<strong>" : ""}${escapeHtml(step.title)}${index === current ? " ← you are here</strong>" : ""}</li>`,
  ).join("")}</ol>`;
}

// 1. Straight after purchase.
export function welcomeEmail(project, payment) {
  return {
    subject: `${test(project)}Thanks for your order: ${project.package_name} (ref ${project.reference})`,
    html: emailLayout(
      `
    <h2 style="margin-top:0">Thank you, ${first(project.customer_name)}. Your order is confirmed.</h2>
    ${testNote(project)}
    <p>We’ve received your payment for <strong>${escapeHtml(project.package_name)}</strong>.</p>
    <p><strong>Amount paid:</strong> ${escapeHtml(charged(payment))}<br />
    <strong>Order reference:</strong> ${escapeHtml(project.reference)}</p>

    <h3>What’s included</h3>
    ${scopeHtml(project.package_slug)}
    <p style="font-size:14px">${NOT_INCLUDED}</p>

    <h3>What happens next</h3>
    ${stepsHtml(0)}

    <h3>Your first step: fill in your details</h3>
    <p>Tell us about your business and send your logo and photos. It takes about 15 minutes and works fine on your phone.</p>
    ${emailButton("Fill in your details", onboardingLink(project))}
    <p>Rather send it on WhatsApp? That’s fine too.</p>

    <h3>Want to talk it through?</h3>
    <p>Book a free 15-minute kickoff call on Google Meet. It’s optional.</p>
    <p><a href="${escapeHtml(bookingLink("kickoff", project))}" style="color:#071313;font-weight:700">Book your kickoff call</a></p>

    <p>Any questions? Just reply to this email.</p>
    <p>Thanks for choosing us,<br />Veltra Media</p>`,
      { reference: project.reference },
    ),
  };
}

// 2. 24 hours later, if the form isn't done.
export function reminderEmail(project) {
  return {
    subject: `${test(project)}A quick reminder: we need a few details to start`,
    html: emailLayout(
      `
    <h2 style="margin-top:0">Hi ${first(project.customer_name)}, we’re ready when you are</h2>
    <p>We’re ready to start on your <strong>${escapeHtml(project.package_name)}</strong>. We just need a few details from you first.</p>
    <p>It takes about 15 minutes, and you can send photos straight from your phone.</p>
    ${emailButton("Fill in your details", onboardingLink(project))}
    <p>Rather send it on WhatsApp? That’s fine too. Or if you’re stuck, <a href="${escapeHtml(bookingLink("help", project))}" style="color:#071313;font-weight:700">book a 15-minute help call</a> and we’ll do it together.</p>
    <p>Thanks,<br />Veltra Media</p>`,
      { reference: project.reference },
    ),
  };
}

// 3. Form received.
export function receivedEmail(project) {
  const target = project.go_live_target || goLiveTarget(project.package_slug, new Date(project.onboarding_submitted_at));
  const photos = (project.files || []).filter((file) => file.kind === "photos").length;
  return {
    subject: `${test(project)}Got it, thanks: we’re starting on your ${project.package_name}`,
    html: emailLayout(
      `
    <h2 style="margin-top:0">Thanks, ${first(project.customer_name)}. We have your details.</h2>
    <p>We’re now building your <strong>${escapeHtml(project.package_name)}</strong>. You don’t need to do anything for now.</p>
    <p style="background:#f4f5ef;padding:14px 16px;border-radius:10px;font-size:18px"><strong>Expected go-live date:<br />${escapeHtml(longDate(target))}</strong></p>
    <p>Before then, we’ll email you a private link to the draft so you can check it. The date assumes you get back to us about the draft within a day or two. If anything changes, we’ll tell you straight away.</p>
    ${photos < 5 ? `<p>You sent ${photos} ${photos === 1 ? "photo" : "photos"}. If you have a few more of real jobs, just send them on WhatsApp or reply to this email.</p>` : ""}
    <h3>Where we are</h3>
    ${stepsHtml(2)}
    <p>Want to change something you sent? Reply to this email, or use the same form link again.</p>
    <p>Thanks,<br />Veltra Media</p>`,
      { reference: project.reference },
    ),
  };
}

export const REVIEW_QUESTIONS = Object.freeze([
  "Is everything correct? Check your services, prices, towns, opening hours and contact details.",
  "Is anything missing that customers often ask you about?",
  "Do the photos show your work well? Are there any you’d swap?",
  "Does it sound like you? Are there any words you’d change?",
  "Try the buttons on your phone. Do calling, messaging and booking work the way you expect?",
]);

// 4. Draft ready.
export function draftEmail(project, { draftUrl, note }) {
  return {
    subject: `${test(project)}Your draft is ready to review`,
    html: emailLayout(
      `
    <h2 style="margin-top:0">Hi ${first(project.customer_name)}, your draft is ready</h2>
    <p>Here’s the draft of your <strong>${escapeHtml(project.package_name)}</strong>. It’s private: only people with this link can see it.</p>
    ${emailButton("Open your draft", draftUrl)}
    ${note ? paragraphs(note) : ""}
    <h3>5 quick questions</h3>
    <p>Please look at it on your phone, then reply with your answers. A quick list is fine.</p>
    <ol style="padding-left:22px">${REVIEW_QUESTIONS.map((q) => `<li style="margin:8px 0">${escapeHtml(q)}</li>`).join("")}</ol>
    <p>Happy with it as it is? Just reply “Looks good” and we’ll get you live.</p>
    <p>Rather talk it through? <a href="${escapeHtml(bookingLink("help", project))}" style="color:#071313;font-weight:700">Book a 15-minute help call</a>.</p>
    <p>Thanks,<br />Veltra Media</p>`,
      { reference: project.reference },
    ),
  };
}

export const OWNERSHIP_TEXT =
  "The website and the original content we made for it are yours. You keep your domain and everything you sent us. You don’t need a care plan to keep your website.";

// 5. Go live.
export function liveEmail(project, { liveUrl, domain, access, ownership, runningCosts, note }) {
  const costs = String(runningCosts || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  return {
    subject: `${test(project)}You’re live! Your handover details`,
    html: emailLayout(
      `
    <h2 style="margin-top:0">You’re live, ${first(project.customer_name)}!</h2>
    <p>Your <strong>${escapeHtml(project.package_name)}</strong> is now live.</p>
    ${liveUrl ? emailButton("See it live", liveUrl) : ""}
    ${note ? paragraphs(note) : ""}
    <p>Please keep this email. It has everything you need.</p>
    <h3>Your domain</h3>
    ${paragraphs(domain || "We’ll confirm your domain details separately.")}
    <h3>Your logins</h3>
    ${paragraphs(access || "We’ll share your logins with you on a call or on WhatsApp, never in an email.")}
    <h3>What you own</h3>
    ${paragraphs(ownership || OWNERSHIP_TEXT)}
    <h3>Your running costs</h3>
    ${costs.length ? list(costs.map(escapeHtml)) : "<p>There are no running costs from us.</p>"}
    <h3>How to get help</h3>
    <p>Reply to this email, message us on WhatsApp, or <a href="${escapeHtml(bookingLink("help", project))}" style="color:#071313;font-weight:700">book a 15-minute help call</a>. We’ll check in with you in a week to see how it’s going.</p>
    <p>Thank you for working with us,<br />Veltra Media</p>`,
      { reference: project.reference },
    ),
  };
}

// 6. Seven days after go-live.
export function checkinEmail(project, { reviewUrl } = {}) {
  return {
    subject: `${test(project)}How’s it going? A quick check-in`,
    html: emailLayout(
      `
    <h2 style="margin-top:0">Hi ${first(project.customer_name)}, how’s it going?</h2>
    <p>It’s been a week since your <strong>${escapeHtml(project.package_name)}</strong> went live, so we wanted to check in.</p>
    <p>Is everything working? Are enquiries coming through? If anything needs a small change, just reply to this email and we’ll sort it.</p>
    <h3>Could you leave us a Google review?</h3>
    <p>If you’re happy with what we did, a short Google review would really help other local businesses find us. One or two sentences is plenty.</p>
    ${reviewUrl ? emailButton("Leave a Google review", reviewUrl) : "<p>Just reply to this email and we’ll send you the link.</p>"}
    <p>And if you’re not happy with something, please tell us first so we can put it right.</p>
    <p>Thanks again,<br />Veltra Media</p>`,
      { reference: project.reference },
    ),
  };
}

// ── For the team ───────────────────────────────────────────────────────────
const LABELS = {
  business: "Business name",
  contactName: "Contact name",
  email: "Email",
  phone: "Phone",
  publicContact: "Number and email to show customers",
  services: "Services",
  towns: "Towns covered",
  hours: "Opening hours",
  reviews: "Existing reviews",
  hasWebsite: "Has a website or domain",
  websiteAddress: "Website address",
  domainCompany: "Domain company",
  loginEmail: "Login email",
  accessNotes: "Access notes",
  extra: "Anything else",
  gbpHas: "Has a Google Business Profile",
  gbpLink: "Profile link or name",
  gbpManagerAdded: "Added us as a manager",
  gbpNotes: "Profile notes",
  aiFaqs: "Common questions and answers",
  aiPrices: "Prices the AI may quote",
  aiHandover: "What the AI must pass on",
  aiForwardNumber: "Call forwarding mobile",
  crmGap: "Gap between jobs",
  crmNotes: "Booking notes",
};

export function answerRows(answers) {
  const rows = [];
  for (const [key, label] of Object.entries(LABELS)) {
    const value = answers[key];
    if (value === undefined || value === "" || value === null) continue;
    rows.push([label, typeof value === "boolean" ? (value ? "Yes" : "No") : String(value)]);
  }
  if (answers.loginPasswordSealed) rows.push(["Password", "Given (encrypted): open the dashboard to see it"]);
  if (answers.crmServices?.length)
    rows.push(["Services and how long they take", answers.crmServices.map((s) => `${s.name}: ${s.duration}`).join("\n")]);
  if (answers.crmDays && Object.keys(answers.crmDays).length)
    rows.push([
      "Days and hours for bookings",
      DAYS.filter(([key]) => answers.crmDays[key])
        .map(([key, name]) => `${name}: ${answers.crmDays[key].from} to ${answers.crmDays[key].to}`)
        .join("\n"),
    ]);
  return rows;
}

export function onboardingAdminEmail(project, links, { updated = false } = {}) {
  const answers = project.onboarding || {};
  const rows = answerRows(answers)
    .map(
      ([label, value]) =>
        `<tr><th style="text-align:left;vertical-align:top;padding:6px 10px 6px 0;width:38%">${escapeHtml(label)}</th><td style="padding:6px 0">${escapeHtml(value).replaceAll("\n", "<br />")}</td></tr>`,
    )
    .join("");
  const files = (project.files || [])
    .map((file) => `<li><a href="${escapeHtml(links[file.path] || "#")}">${escapeHtml(file.path.split("/").pop())}</a> (${file.kind})</li>`)
    .join("");
  return {
    subject: `${test(project)}Onboarding form ${updated ? "updated" : "received"}: ${answers.business || project.business_name || project.customer_name} (${project.package_name}, ref ${project.reference})`,
    html: emailLayout(
      `
    <h2 style="margin-top:0">Onboarding form ${updated ? "updated" : "received"}</h2>
    ${testNote(project)}
    <p><strong>${escapeHtml(project.package_name)}</strong> · ref ${escapeHtml(project.reference)}<br />
    Go-live target: ${project.go_live_target ? escapeHtml(longDate(project.go_live_target)) : "not set"}</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px">${rows}</table>
    <h3>Files (${(project.files || []).length})</h3>
    ${files ? `<ul>${files}</ul><p style="font-size:13px">Download links work for 7 days. The files stay in Supabase Storage (bucket client-files).</p>` : "<p>No files uploaded. They may send them on WhatsApp.</p>"}
    <p>Next: build the draft, then send it from <a href="https://www.veltramedia.com/admin">the dashboard</a> (Client projects → Send draft).</p>`,
      { footer: false },
    ),
  };
}
