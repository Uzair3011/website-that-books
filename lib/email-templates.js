// Booking, payment and client-journey emails, sent from the business mailbox instead of relying on
// Google Calendar's own guest-invite email (which always comes from the connected personal account).
import { MEETING_TYPES, REPLY_TIME, meetingType } from "../assets/journey.js";
import { SITE } from "../src/site.js";

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function formatDateLabel(iso, timezone) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: timezone,
    weekday: "long",
  }).format(new Date(iso));
}

export function formatTimeLabel(iso, timezone) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: timezone,
  }).format(new Date(iso));
}

function origin(env = process.env) {
  try {
    const url = new URL(env.SITE_URL);
    if (url.protocol === "https:" || url.hostname === "localhost") return url.origin;
  } catch {
    /* production address below */
  }
  return SITE.origin;
}

const BRAND = { ink: "#071313", lime: "#C9FF4A", paper: "#f4f5ef", muted: "#4b5753" };

/** A big, thumb-sized link that renders as a button in every mail app. */
export function emailButton(label, href) {
  return `<p style="margin:22px 0"><a href="${escapeHtml(href)}" style="display:inline-block;background:${BRAND.ink};color:${BRAND.lime};padding:14px 24px;border-radius:999px;font-weight:700;text-decoration:none">${escapeHtml(label)}</a></p>`;
}

/**
 * The footer on every email a client receives: the two call types, every way to reach us and
 * how quickly we reply. `reference` pre-fills the order reference on the booking page.
 */
export function emailFooter({ reference } = {}, env = process.env) {
  const ref = reference ? `&ref=${encodeURIComponent(reference)}` : "";
  const book = (type) => `${origin(env)}/book-a-call?type=${type}${ref}`;
  const link = `color:${BRAND.ink};font-weight:700`;
  return `<div style="padding:20px 8px 0;font-size:14px;line-height:1.6;color:${BRAND.muted}">
    <p style="margin:0 0 8px"><strong style="color:${BRAND.ink}">Book a 15-minute call:</strong>
      <a href="${escapeHtml(book("kickoff"))}" style="${link}">${MEETING_TYPES.kickoff.name}</a> ·
      <a href="${escapeHtml(book("help"))}" style="${link}">${MEETING_TYPES.help.name}</a></p>
    <p style="margin:0 0 8px">
      <a href="${escapeHtml(SITE.whatsapp)}" style="${link}">WhatsApp</a> ·
      <a href="mailto:${SITE.email}" style="${link}">${SITE.email}</a> ·
      <a href="tel:${SITE.phone}" style="${link}">${SITE.phoneLabel}</a></p>
    <p style="margin:0 0 8px">${escapeHtml(REPLY_TIME)}</p>
    <p style="margin:0">Veltra Media · <a href="${origin(env)}" style="color:${BRAND.muted}">veltramedia.com</a></p>
  </div>`;
}

/** Wraps an email body: readable on a phone, plain styling, footer for client emails. */
export function emailLayout(body, { footer = true, reference } = {}) {
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
<body style="margin:0;padding:0;background:${BRAND.paper}">
  <div style="max-width:580px;margin:0 auto;padding:24px 12px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:${BRAND.ink}">
    <div style="background:#ffffff;border-radius:14px;padding:26px 22px">${body}</div>
    ${footer ? emailFooter({ reference }) : ""}
  </div>
</body></html>`;
}

export function bookingConfirmationEmail(payload) {
  const dateLabel = formatDateLabel(payload.bookedStart, payload.timezone);
  const timeLabel = formatTimeLabel(payload.bookedStart, payload.timezone);
  const type = meetingType(payload.meetingType);
  return emailLayout(`
    <h2 style="margin-top:0">Your ${escapeHtml(type ? type.name.toLowerCase() : "strategy call")} is booked</h2>
    <p>Hi ${escapeHtml(payload.name)},</p>
    <p>Your ${type ? `${type.minutes}-minute ` : ""}call with Veltra Media is confirmed.</p>
    <p><strong>Date:</strong> ${escapeHtml(dateLabel)}<br />
    <strong>Time:</strong> ${escapeHtml(timeLabel)} (${escapeHtml(payload.timezone)})</p>
    ${
      payload.meetLink
        ? `${emailButton("Join the Google Meet call", payload.meetLink)}<p style="font-size:14px">Or copy this link: ${escapeHtml(payload.meetLink)}</p>`
        : `<p>We will send you the joining link before the call.</p>`
    }
    <p>Need to move it? Just reply to this email.</p>
    <p>Talk soon,<br />Veltra Media</p>
  `, { reference: payload.reference });
}

// The lead's own details, shared by the booking and enquiry notifications.
function leadDetails(payload) {
  return `
    <p><strong>Name:</strong> ${escapeHtml(payload.name)}</p>
    ${payload.email ? `<p><strong>Email:</strong> ${escapeHtml(payload.email)}</p>` : ""}
    <p><strong>Phone:</strong> <a href="tel:${escapeHtml(payload.phone)}">${escapeHtml(payload.phone)}</a></p>
    ${payload.business ? `<p><strong>Business:</strong> ${escapeHtml(payload.business)}</p>` : ""}
    ${payload.service ? `<p><strong>Service needed:</strong> ${escapeHtml(payload.service)}</p>` : ""}`;
}

export function bookingAdminEmail(payload) {
  const dateLabel = formatDateLabel(payload.bookedStart, payload.timezone);
  const timeLabel = formatTimeLabel(payload.bookedStart, payload.timezone);
  const type = meetingType(payload.meetingType);
  return `
    <h2>New ${escapeHtml(type ? type.name.toLowerCase() : "strategy call")} booked</h2>
    ${leadDetails(payload)}
    ${payload.reference ? `<p><strong>Order reference:</strong> ${escapeHtml(payload.reference)}</p>` : ""}
    <p><strong>Date:</strong> ${escapeHtml(dateLabel)}</p>
    <p><strong>Time:</strong> ${escapeHtml(timeLabel)} (${escapeHtml(payload.timezone)})</p>
    ${payload.htmlLink ? `<p><strong>Calendar event:</strong> <a href="${escapeHtml(payload.htmlLink)}">Open in Google Calendar</a></p>` : ""}
    ${payload.meetLink ? `<p><strong>Meet link:</strong> <a href="${escapeHtml(payload.meetLink)}">${escapeHtml(payload.meetLink)}</a></p>` : ""}
    <p><strong>Reference:</strong> ${escapeHtml(payload.requestId)}</p>
  `;
}

export function inquiryAdminEmail(payload, heading = "New website enquiry") {
  return `
    <h2>${escapeHtml(heading)}</h2>
    ${leadDetails(payload)}
    ${payload.summary ? `<p><strong>What they need:</strong> ${escapeHtml(payload.summary)}</p>` : ""}
    ${payload.page ? `<p><strong>Sent from:</strong> ${escapeHtml(payload.page)}</p>` : ""}
    <p><strong>Reference:</strong> ${escapeHtml(payload.requestId)}</p>
  `;
}

// Online payments. Sent once, when the verified Stripe webhook first marks a payment paid.
export const money = (minor, currency = "gbp") =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: currency.toUpperCase() }).format(
    minor / 100,
  );
export const paymentReference = (payment) => payment.id.slice(0, 8).toUpperCase();
export const charged = (payment) => money(payment.amount_total ?? payment.amount, payment.currency);

export function paymentConfirmationEmail(payment) {
  return emailLayout(`
    <h2 style="margin-top:0">Thank you, your payment is confirmed</h2>
    <p>Hi ${escapeHtml(payment.customer_name || "there")},</p>
    <p>We've received your payment for <strong>${escapeHtml(payment.service_name)}</strong>.</p>
    <p><strong>Amount paid:</strong> ${escapeHtml(charged(payment))}<br />
    <strong>Reference:</strong> ${escapeHtml(paymentReference(payment))}</p>
    ${payment.livemode ? "" : "<p><strong>This was a test payment. No real money was taken.</strong></p>"}
    <h3>What happens next</h3>
    <p>We'll be in touch to confirm the written scope and a start date. Then you send what we need,
    such as logins, photos and wording, and we build a private preview for you to review before
    anything goes live.</p>
    <p>Any questions? Just reply to this email.</p>
    <p>Thanks for choosing us,<br />Veltra Media</p>
  `, { reference: paymentReference(payment) });
}

export function paymentAdminEmail(payment) {
  const dashboard = `https://dashboard.stripe.com${payment.livemode ? "" : "/test"}/payments/${payment.stripe_payment_intent_id || ""}`;
  return `
    <h2>New order: ${escapeHtml(payment.service_name)} (${escapeHtml(charged(payment))})</h2>
    ${payment.livemode ? "" : "<p><strong>TEST payment (Stripe test mode), no real money.</strong></p>"}
    <p><strong>Name:</strong> ${escapeHtml(payment.customer_name || "")}</p>
    <p><strong>Email:</strong> ${escapeHtml(payment.customer_email || "")}</p>
    ${payment.customer_phone ? `<p><strong>Phone:</strong> <a href="tel:${escapeHtml(payment.customer_phone)}">${escapeHtml(payment.customer_phone)}</a></p>` : ""}
    ${payment.business_name ? `<p><strong>Business:</strong> ${escapeHtml(payment.business_name)}</p>` : ""}
    <p><strong>Paid:</strong> ${escapeHtml(charged(payment))}</p>
    <p><strong>Reference:</strong> ${escapeHtml(paymentReference(payment))}</p>
    ${payment.stripe_payment_intent_id ? `<p><a href="${escapeHtml(dashboard)}">Open in Stripe</a></p>` : ""}
    <p>Reply to this email to contact the customer.</p>
  `;
}
