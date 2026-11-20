// The enquiry / booking form. Markup contract is shared with assets/app.js,
// api/inquiry.js and api/book.js — element ids here must not change casually.
import { dialCodes, serviceOptions } from "../assets/validation.js";
import { MEETING_TYPES } from "../assets/journey.js";
import { CTA, SITE, icon } from "./site.js";

export function inquiryForm({
  heading = "Get my free website plan",
  intro = "Tell us about the business and what you want the website to achieve. We will reply with a practical starting point, the package that fits and any gaps worth fixing first.",
  submitLabel = "Get my free website plan",
  // The homepage form is a short plan request; it skips the calendar picker.
  booking = true,
  // 3 where the form sits under a section's own h2 (planSection below).
  level = 2,
  // /book-a-call: choose a kickoff or help call; no service list, and an optional order reference.
  meetings = false,
} = {}) {
  const services = serviceOptions
    .map((service) => `<option>${service}</option>`)
    .join("");
  // The open list names each country; the closed control shows only the dial
  // prefix (#dial-code-value, kept in step by assets/app.js).
  const countries = dialCodes
    .map(
      ([country, dial], index) =>
        `<option value="${dial}"${index === 0 ? " selected" : ""}>${country} (${dial})</option>`,
    )
    .join("");

  const meetingPicker = meetings
    ? `<fieldset class="meeting-types" id="meeting-types">
      <legend>Which call do you need?</legend>
      <div class="meeting-options">
        ${Object.values(MEETING_TYPES)
          .map(
            (type, index) => `<div class="meeting-option">
          <input type="radio" name="meetingType" id="meeting-${type.key}" value="${type.key}"${index === 0 ? " checked" : ""} />
          <label for="meeting-${type.key}"><b>${type.name}</b><span class="meeting-length">${type.minutes} minutes · Google Meet</span><span>${type.text}</span></label>
        </div>`,
          )
          .join("")}
      </div>
    </fieldset>`
    : "";
  const serviceField = meetings
    ? `<div class="field full">
        <label for="reference">Order reference <span>(optional, it’s in your email)</span></label>
        <input id="reference" name="reference" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="For example 3F2A9C1B" />
        <p class="field-error" id="reference-error"></p>
      </div>`
    : `<div class="field full">
        <label for="service">Service needed <span>(optional)</span></label>
        <div class="select-wrap">
          <select id="service" name="service">
            <option value="">Choose a service</option>
            ${services}
          </select>${icon("chevron")}
        </div>
        <p class="field-error" id="service-error"></p>
      </div>`;

  return `<div class="form-shell" id="audit-form">
  <div class="form-head">
    <h${level} id="form-heading">${heading}</h${level}>
    <p id="form-intro">${intro}</p>
  </div>
  <div class="booking-confirmed" id="booking-confirmed" tabindex="-1" hidden>
    <h2>Your call is booked.</h2>
    <p>We have you down for <strong id="booking-confirmed-time"></strong>. A calendar invitation is on its way to <strong id="booking-confirmed-email"></strong>, including the joining link.</p>
    <p>If that time stops working, reply to the invitation and we will move it.</p>
  </div>
  <form class="inquiry-form" id="inquiry-form" method="post" action="/api/inquiry"${booking ? "" : ' data-booking="off"'}${meetings ? " data-meetings" : ""} novalidate>
    <div class="honeypot" aria-hidden="true">
      <label for="fax">Leave this blank</label>
      <input id="fax" name="fax" tabindex="-1" autocomplete="off" />
    </div>
    ${meetingPicker}
    <fieldset class="slot-picker" id="slot-picker" aria-describedby="slot-timezone slot-error" hidden>
      <legend id="slot-legend">Choose a time for your call</legend>
      <p class="slot-timezone" id="slot-timezone"></p>
      <fieldset class="slot-group">
        <legend>Date</legend>
        <div class="slot-options slot-days" id="slot-days"></div>
      </fieldset>
      <fieldset class="slot-group" id="slot-time-group" hidden>
        <legend id="slot-time-legend">Time</legend>
        <div class="slot-options slot-times" id="slot-times"></div>
      </fieldset>
      <p class="field-error" id="slot-error"></p>
    </fieldset>
    <div class="form-main">
    <div class="form-grid">
      <div class="field">
        <label for="full-name">Your name</label>
        <input id="full-name" name="name" autocomplete="name" required maxlength="100" placeholder="First and last name" />
        <p class="field-error" id="full-name-error"></p>
      </div>
      <div class="field">
        <label for="email">Email</label>
        <input id="email" name="email" type="email" autocomplete="email" required maxlength="254" placeholder="you@yourbusiness.co.uk" />
        <p class="field-error" id="email-error"></p>
      </div>
      <div class="field">
        <label for="phone">Phone</label>
        <div class="phone-input">
          <div class="dial-code">
            <span class="dial-code-value" id="dial-code-value" aria-hidden="true">${dialCodes[0][1]}</span>${icon("chevron")}
            <select id="dial-code" name="dialCode" aria-label="Country code" autocomplete="tel-country-code">
              ${countries}
            </select>
          </div>
          <input id="phone" name="phone" type="tel" autocomplete="tel-national" required maxlength="30" placeholder="07123 456789" />
        </div>
        <p class="field-error" id="phone-error"></p>
      </div>
      <div class="field">
        <label for="business">Business name <span>(optional)</span></label>
        <input id="business" name="business" autocomplete="organization" maxlength="150" placeholder="Your business" />
        <p class="field-error" id="business-error"></p>
      </div>
      ${serviceField}
    </div>
    <label class="consent" for="consent">
      <input id="consent" name="consent" type="checkbox" required />
      <span>I agree to be contacted about this request and have read the <a href="/privacy">privacy policy</a>. This does not sign me up for marketing messages.</span>
    </label>
    <p class="field-error" id="consent-error"></p>
    <button class="btn dark form-submit block" type="submit" id="submit-inquiry" disabled>
      <span id="submit-label">${submitLabel}</span>${icon("arrow-up")}
    </button>
    <p class="form-message" id="form-message" role="status" aria-live="polite" tabindex="-1"></p>
    <ul class="form-reassurance">
      ${(meetings
        ? ["Free for clients", "Google Meet link by email", "Easy to move"]
        : ["No obligation", "No generic sales sequence", "A useful reply from a real person"]
      )
        .map((line) => `<li>${icon("check")}${line}</li>`)
        .join("")}
    </ul>
    <p class="fine-print">Business details only, please — no customer, patient or clinical information. Prefer to talk first? Message us on <a href="${SITE.whatsapp}" target="_blank" rel="noopener">WhatsApp</a>.</p>
    <noscript><p class="form-message error">Please enable JavaScript to send this request.</p></noscript>
    </div>
  </form>
</div>`;
}

// The free-plan band on the homepage and /pricing: the pitch first (so on a
// phone people read why before they reach the fields), then the short form.
export function planSection({ intro }) {
  return `      <section class="plan-band" id="plan">
        <div class="container">
          <div class="plan-split">
            <div class="plan-copy">
              <p class="eyebrow">Free website plan</p>
              <h2>Know what your website needs before you spend money on it</h2>
              <p class="lede">Tell us about your business and what you want the website to achieve. We will reply with a practical starting point, the package that fits and any gaps worth fixing first.</p>
              <div class="cta-contacts">
                <a href="${SITE.whatsapp}" target="_blank" rel="noopener">${icon("whatsapp")}WhatsApp Veltra on ${SITE.phoneLabel}</a>
                <a href="mailto:${SITE.email}">${icon("mail")}${SITE.email}</a>
              </div>
            </div>
${inquiryForm({
  heading: "Your details",
  intro,
  submitLabel: CTA.primary,
  booking: false,
  level: 3,
})}
          </div>
        </div>
      </section>`;
}
