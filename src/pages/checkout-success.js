// /checkout/success?session_id=cs_…: where Stripe returns a customer after paying. The page asks
// /api/checkout-status for the real outcome, so it shows "paid" only when Stripe says so, and
// otherwise the true state: processing, still waiting, failed, expired or refunded. Once paid, it
// becomes the "What happens next" page: the five steps, the onboarding form, the kickoff call and
// every way to reach us.
import { MEETING_TYPES, REPLY_TIME, STEPS } from "../../assets/journey.js";
import { SITE, icon } from "../site.js";

const steps = STEPS.map(
  (step, index) => `<li${index === 0 ? ' class="is-current"' : ""}>
                  <span class="next-step-number" aria-hidden="true">${index + 1}</span>
                  <span><b>${step.title}</b><span>${step.text}</span></span>
                </li>`,
).join("\n                ");

const body = `      <section class="checkout checkout-result">
        <div class="container narrow">
          <div class="result-card" id="result" data-state="loading">
            <span class="result-icon" id="result-icon" data-tone="neutral" aria-hidden="true">
              <span class="result-spinner"></span>
            </span>
            <p class="eyebrow center" id="result-eyebrow">Payment</p>
            <h1 id="result-title" tabindex="-1">Confirming your payment…</h1>
            <p class="lede" id="result-text" role="status" aria-live="polite">This only takes a moment.</p>
            <dl class="checkout-lines result-order" id="result-order" hidden>
              <div><dt>Package</dt><dd id="order-service"></dd></div>
              <div><dt>Amount</dt><dd id="order-amount"></dd></div>
              <div><dt>Order reference</dt><dd id="order-reference"></dd></div>
              <div id="order-email-row"><dt>Receipt to</dt><dd id="order-email"></dd></div>
              <div><dt>Status</dt><dd><span class="status-pill" id="order-status"></span></dd></div>
            </dl>

            <div class="next-journey" id="result-next" hidden>
              <h2>What happens next</h2>
              <ol class="next-steps">
                ${steps}
              </ol>

              <div class="next-actions">
                <a class="btn dark block next-primary" id="next-form" href="#" aria-disabled="true">
                  ${icon("pen")}<span id="next-form-label">Getting your form ready…</span>
                </a>
                <p class="next-form-note" id="next-form-note">Takes about 15 minutes. Works on your phone, photos included. The link is in your email too.</p>
                <a class="btn secondary block" id="next-book" href="/book-a-call?type=kickoff">
                  ${icon("calendar")}Book a call (${MEETING_TYPES.kickoff.minutes} min, optional)
                </a>
              </div>

              <div class="next-contact">
                <h3>Questions? Get in touch</h3>
                <p>Rather send your details on WhatsApp? That’s fine too.</p>
                <ul class="next-contact-list">
                  <li><a href="${SITE.whatsapp}" target="_blank" rel="noopener">${icon("whatsapp")}WhatsApp</a></li>
                  <li><a href="mailto:${SITE.email}">${icon("mail")}${SITE.email}</a></li>
                  <li><a href="tel:${SITE.phone}">${icon("phone")}${SITE.phoneLabel}</a></li>
                </ul>
                <p class="next-reply">${icon("check")}${REPLY_TIME}</p>
              </div>
            </div>

            <div class="button-row" id="result-actions">
              <a class="btn secondary" href="${SITE.whatsapp}" target="_blank" rel="noopener">${icon("whatsapp")}Message us on WhatsApp</a>
            </div>
            <noscript><p class="form-message error">Please enable JavaScript to see your payment status, or message us and we will confirm it.</p></noscript>
          </div>
        </div>
      </section>
      <template id="result-icons">
        <span data-icon="paid">${icon("check")}</span>
        <span data-icon="failed">${icon("x")}</span>
        <span data-icon="waiting">${icon("refresh")}</span>
        <span data-icon="info">${icon("doc")}</span>
        <span data-icon="arrow">${icon("arrow-up")}</span>
      </template>`;

export default {
  path: "/checkout/success",
  title: "What happens next | Veltra Media",
  description: "Your Veltra Media order: what happens next, your onboarding form and how to reach us.",
  noindex: true,
  bodyClass: "page-checkout",
  offerBar: false,
  scripts: ["/assets/checkout.js"],
  body,
};
