// /onboarding?t=TOKEN: the form a client fills in after buying. The link comes from the "What
// happens next" page and the welcome email; the token is the only key. Every section is rendered
// here, and assets/onboarding.js shows the ones the client's package needs (assets/journey.js).
// Files go straight from the phone to private Supabase Storage; answers are saved by /api/journey.
import { DAYS, DURATIONS, GAPS, REPLY_TIME } from "../../assets/journey.js";
import { SITE, esc, icon } from "../site.js";

const field = ({ name, label, hint = "", type = "text", optional = false, full = false, attrs = "", placeholder = "" }) => {
  const id = `ob-${name}`;
  const control =
    type === "textarea"
      ? `<textarea id="${id}" name="${name}" rows="4" placeholder="${esc(placeholder)}"${hint ? ` aria-describedby="${id}-hint"` : ""} ${attrs}></textarea>`
      : `<input id="${id}" name="${name}" type="${type}" placeholder="${esc(placeholder)}"${hint ? ` aria-describedby="${id}-hint"` : ""} ${attrs} />`;
  return `<div class="field${full ? " full" : ""}">
          <label for="${id}">${label}${optional ? " <span>(optional)</span>" : ""}</label>
          ${hint ? `<p class="field-hint" id="${id}-hint">${hint}</p>` : ""}
          ${control}
          <p class="field-error" id="${id}-error"></p>
        </div>`;
};

const radios = (name, legend, options, hint = "") => `<fieldset class="field full choice-group" id="ob-${name}">
          <legend>${legend}</legend>
          ${hint ? `<p class="field-hint">${hint}</p>` : ""}
          <div class="choice-options">
            ${options
              .map(
                ([value, label]) =>
                  `<label class="choice"><input type="radio" name="${name}" value="${value}" /><span>${label}</span></label>`,
              )
              .join("")}
          </div>
          <p class="field-error" id="ob-${name}-error"></p>
        </fieldset>`;

const upload = (kind, label, hint, multiple) => `<div class="field full upload-field" data-upload="${kind}">
          <span class="upload-label" id="ob-${kind}-label">${label}</span>
          <p class="field-hint" id="ob-${kind}-hint">${hint}</p>
          <label class="upload-drop" for="ob-${kind}">
            ${icon(kind === "logo" ? "pen" : "smartphone")}
            <span><b>${multiple ? "Add photos" : "Add your logo"}</b><small>From your phone’s photos, camera or files</small></span>
          </label>
          <input class="visually-hidden" id="ob-${kind}" type="file" accept="image/*,.heic,.heif,.pdf,application/pdf"${multiple ? " multiple" : ""} aria-labelledby="ob-${kind}-label" aria-describedby="ob-${kind}-hint" />
          <ul class="upload-list" id="ob-${kind}-list" aria-live="polite"></ul>
          <p class="field-error" id="ob-${kind}-error"></p>
        </div>`;

const section = (key, title, intro, content, hidden = false) => `<fieldset class="ob-section" data-section="${key}"${hidden ? " hidden" : ""}>
        <legend class="ob-section-title"><span class="ob-number" aria-hidden="true"></span>${title}</legend>
        ${intro ? `<p class="ob-section-intro">${intro}</p>` : ""}
        <div class="form-grid">
        ${content}
        </div>
      </fieldset>`;

const durationOptions = DURATIONS.map((d) => `<option>${d}</option>`).join("");
const gapOptions = GAPS.map((g) => `<option>${g}</option>`).join("");
const dayRows = DAYS.map(
  ([key, name], index) => `<div class="day-row" data-day="${key}">
            <label class="choice day-toggle"><input type="checkbox" name="crmDays.${key}.open"${index < 5 ? " checked" : ""} /><span>${name}</span></label>
            <label class="visually-hidden" for="ob-day-${key}-from">${name} start time</label>
            <input type="time" id="ob-day-${key}-from" name="crmDays.${key}.from" value="09:00" step="900" />
            <span class="day-to" aria-hidden="true">to</span>
            <label class="visually-hidden" for="ob-day-${key}-to">${name} finish time</label>
            <input type="time" id="ob-day-${key}-to" name="crmDays.${key}.to" value="17:00" step="900" />
          </div>`,
).join("\n          ");

const form = `<form class="onboarding-form" id="onboarding-form" novalidate hidden>
      <p class="ob-whatsapp">${icon("whatsapp")}<span><b>Rather send it on WhatsApp? That’s fine too.</b> Message <a href="${SITE.whatsapp}" target="_blank" rel="noopener">${SITE.phoneLabel}</a> with your order reference, and send photos the same way.</span></p>

      ${section(
        "common",
        "About you and your business",
        "",
        `${field({ name: "business", label: "Business name", attrs: 'autocomplete="organization" maxlength="150" required' })}
        ${field({ name: "contactName", label: "Your name", attrs: 'autocomplete="name" maxlength="100" required' })}
        ${field({ name: "email", label: "Your email", type: "email", attrs: 'autocomplete="email" maxlength="254" required' })}
        ${field({ name: "phone", label: "Your mobile number", type: "tel", attrs: 'autocomplete="tel" maxlength="30" required', placeholder: "07123 456789" })}
        ${field({ name: "publicContact", label: "Phone number and email customers should use", optional: true, full: true, hint: "Leave blank to use the ones above.", attrs: 'maxlength="300"' })}`,
      )}

      ${section(
        "common",
        "Your logo and photos",
        "Real photos of your work make the biggest difference. Phone photos are perfect.",
        `${upload("logo", "Your logo", "Optional. Don’t have one? Leave it and we’ll make a simple text logo.", false)}
        ${upload("photos", "5 to 10 photos of real jobs", "Finished work, your team, your van or your premises. Please don’t include photos where customers can be identified.", true)}`,
      )}

      ${section(
        "common",
        "What you do",
        "Write it the way you’d say it to a customer. Short lists are fine.",
        `${field({ name: "services", label: "Your services", type: "textarea", full: true, hint: "One per line. Add prices if you’re happy to show them.", placeholder: "Boiler repairs\nBoiler servicing from £80\nBathroom fitting", attrs: 'maxlength="3000" required' })}
        ${field({ name: "towns", label: "Towns and areas you cover", type: "textarea", full: true, placeholder: "Middlesbrough, Stockton, Redcar and up to 20 miles around", attrs: 'rows="2" maxlength="1000" required' })}
        ${field({ name: "hours", label: "Opening hours", type: "textarea", full: true, placeholder: "Mon to Fri 8am to 6pm\nSat 9am to 1pm\nEmergencies 24/7", attrs: 'rows="3" maxlength="1000" required' })}
        ${field({ name: "reviews", label: "Reviews you already have", type: "textarea", optional: true, full: true, hint: "Paste a few, or tell us where to find them (Google, Facebook, Checkatrade).", attrs: 'maxlength="6000"' })}`,
      )}

      ${section(
        "common",
        "Your current website and domain",
        "",
        `${radios("hasWebsite", "Do you already have a website or a domain name?", [["yes", "Yes"], ["no", "No"]])}
        <div class="field full ob-when" data-when="hasWebsite=yes" hidden>
          <p class="ob-tip">${icon("shield")}<span><b>Easiest and safest:</b> add <b>${SITE.email}</b> as a user in your domain or website account. Then you don’t need to give us a password at all.</span></p>
        </div>
        <div class="ob-when form-grid-span" data-when="hasWebsite=yes" hidden>
          <div class="form-grid">
          ${field({ name: "websiteAddress", label: "Website address", optional: true, placeholder: "www.yourbusiness.co.uk", attrs: 'inputmode="url" maxlength="300"' })}
          ${field({ name: "domainCompany", label: "Who is your domain with?", optional: true, hint: "For example GoDaddy, 123 Reg, IONOS or Wix.", attrs: 'maxlength="150"' })}
          ${field({ name: "loginEmail", label: "Login email or username", optional: true, attrs: 'autocomplete="off" maxlength="254"' })}
          ${field({ name: "loginPassword", label: "Password", type: "password", optional: true, hint: "Encrypted before it’s stored. Only we can see it.", attrs: 'autocomplete="new-password" maxlength="200"' })}
          ${field({ name: "accessNotes", label: "Anything else about access", type: "textarea", optional: true, full: true, hint: "Other logins, who built your current site, or “I’ve added you as a user”.", attrs: 'rows="3" maxlength="2000"' })}
          </div>
        </div>`,
      )}

      ${section(
        "gbp",
        "Google Business Profile",
        "Your Google Business Profile is the box that shows on Google Maps and search.",
        `${radios("gbpHas", "Do you have a Google Business Profile?", [["yes", "Yes"], ["no", "No"], ["not-sure", "Not sure"]])}
        <div class="field full ob-when" data-when="gbpHas=yes" hidden>
          <div class="ob-tip ob-steps">${icon("users")}<div><b>Please add us as a manager</b> (it takes 2 minutes):
            <ol>
              <li>On your phone or computer, search Google for your business name, or open the Google Maps app.</li>
              <li>On your profile, tap <b>⋮</b> (More), then <b>Business Profile settings</b>, then <b>People and access</b>.</li>
              <li>Tap <b>Add</b>, enter <b>${SITE.email}</b>, choose <b>Manager</b> and tap <b>Invite</b>.</li>
            </ol></div>
          </div>
          <label class="choice"><input type="checkbox" name="gbpManagerAdded" /><span>I’ve added ${SITE.email} as a manager</span></label>
        </div>
        ${field({ name: "gbpLink", label: "Link to your profile, or its exact name on Google", optional: true, full: true, attrs: 'maxlength="500"' })}
        ${field({ name: "gbpNotes", label: "Anything we should know", type: "textarea", optional: true, full: true, hint: "For example “I can’t get into it” or “it has the wrong address”.", attrs: 'rows="2" maxlength="1000"' })}`,
        true,
      )}

      ${section(
        "ai",
        "Your AI receptionist",
        "This is what your AI receptionist will say on the phone and in the website chat. It only says what you approve here.",
        `${field({ name: "aiFaqs", label: "Questions customers often ask, with your answers", type: "textarea", full: true, placeholder: "Do you cover Hartlepool? Yes, at no extra charge.\nDo you do free quotes? Yes, we visit within 2 days.", attrs: 'rows="6" maxlength="6000" required' })}
        ${field({ name: "aiPrices", label: "Price ranges the AI may tell callers", type: "textarea", optional: true, full: true, hint: "Leave blank if it shouldn’t give any prices.", placeholder: "Boiler service: £80 to £95\nCall-out: from £60", attrs: 'rows="3" maxlength="3000"' })}
        ${field({ name: "aiHandover", label: "What must it pass straight to you?", type: "textarea", full: true, hint: "For example emergencies, complaints, or jobs over a certain size.", placeholder: "Gas leaks and no heating: call me straight away.\nComplaints: take a message and text me.", attrs: 'rows="3" maxlength="3000" required' })}
        ${field({ name: "aiForwardNumber", label: "Mobile number for forwarded calls", type: "tel", hint: "When a caller needs a person, the call goes here.", placeholder: "07123 456789", attrs: 'autocomplete="tel" maxlength="30" required' })}`,
        true,
      )}

      ${section(
        "crm",
        "Your bookings",
        "We use this to set up online booking, so customers can only book times you can do.",
        `<div class="field full" id="ob-crmServices">
          <span class="upload-label">Each service and how long it takes</span>
          <div class="service-rows" id="service-rows"></div>
          <button class="btn secondary small" type="button" id="add-service">${icon("check")}Add another service</button>
          <p class="field-error" id="ob-crmServices-error"></p>
        </div>
        <template id="service-row">
          <div class="service-row">
            <label class="field"><span class="visually-hidden">Service</span><input name="crmServiceName" maxlength="120" placeholder="Service, e.g. Boiler service" /></label>
            <label class="field"><span class="visually-hidden">How long it takes</span><span class="select-wrap"><select name="crmServiceDuration"><option value="">How long?</option>${durationOptions}</select>${icon("chevron")}</span></label>
            <button class="icon-btn service-remove" type="button" aria-label="Remove this service">${icon("x")}</button>
          </div>
        </template>
        <div class="field">
          <label for="ob-crmGap">Gap you need between jobs</label>
          <p class="field-hint" id="ob-crmGap-hint">Time to travel, clean up or get ready.</p>
          <div class="select-wrap"><select id="ob-crmGap" name="crmGap" aria-describedby="ob-crmGap-hint"><option value="">Choose</option>${gapOptions}</select>${icon("chevron")}</div>
          <p class="field-error" id="ob-crmGap-error"></p>
        </div>
        <fieldset class="field full" id="ob-crmDays">
          <legend>Days and hours you take bookings</legend>
          <div class="day-rows">
          ${dayRows}
          </div>
          <p class="field-error" id="ob-crmDays-error"></p>
        </fieldset>
        ${field({ name: "crmNotes", label: "Anything else about bookings", type: "textarea", optional: true, full: true, hint: "For example a lunch break, or how far ahead people can book.", attrs: 'rows="2" maxlength="1000"' })}`,
        true,
      )}

      ${section(
        "common",
        "Anything else?",
        "",
        field({ name: "extra", label: "Anything else we should know", type: "textarea", optional: true, full: true, hint: "Websites you like, colours, things to avoid, or questions for us.", attrs: 'rows="3" maxlength="3000"' }),
      )}

      <div class="ob-privacy" id="ob-privacy">
        <h2>How we look after your information</h2>
        <ul>
          <li>We only use what you send to build and run the service you bought.</li>
          <li>It is stored securely with Supabase, our database provider (in the United States, under UK data-transfer safeguards). Your files are private. Passwords are encrypted.</li>
          <li>Only the Veltra Media team can see it. We never sell it or use it for marketing.</li>
          <li>We keep it while we work together, and business records for as long as the law requires. Ask us any time to see, correct or delete it.</li>
        </ul>
        <p>Full details are in our <a href="/privacy#onboarding">privacy policy</a>. Questions? Email <a href="mailto:${SITE.email}">${SITE.email}</a>.</p>
        <label class="consent" for="ob-consent">
          <input id="ob-consent" name="consent" type="checkbox" required />
          <span>I’ve read how my information is used, and I have the right to share these photos, reviews and logins.</span>
        </label>
        <p class="field-error" id="ob-consent-error"></p>
      </div>

      <button class="btn dark block form-submit ob-submit" type="submit" id="ob-submit">${icon("check")}<span id="ob-submit-label">Send my details</span></button>
      <p class="form-message" id="ob-message" role="status" aria-live="polite" tabindex="-1"></p>
      <p class="fine-print">Your answers are saved on this device as you type, so you can come back to finish. Stuck? <a href="/book-a-call?type=help" id="ob-help-link">Book a 15-minute help call</a> or <a href="${SITE.whatsapp}" target="_blank" rel="noopener">WhatsApp us</a>. ${REPLY_TIME}</p>
    </form>`;

const body = `      <section class="checkout onboarding">
        <div class="container narrow">
          <div class="checkout-head">
            <p class="eyebrow">Step 1 of 5</p>
            <h1>Tell us about your business</h1>
            <p class="lede">It takes about 15 minutes and works on your phone. We’ll start building as soon as it arrives.</p>
            <dl class="ob-order" id="ob-order" hidden>
              <div><dt>Package</dt><dd id="ob-package"></dd></div>
              <div><dt>Order reference</dt><dd id="ob-reference"></dd></div>
            </dl>
            <p class="checkout-test-badge" id="ob-test" hidden>Test order</p>
          </div>

          <div class="result-card ob-state" id="ob-loading" role="status">
            <span class="result-spinner" aria-hidden="true"></span>
            <p>Loading your form…</p>
          </div>

          <div class="result-card ob-state" id="ob-missing" hidden>
            <span class="result-icon" data-tone="error" aria-hidden="true">${icon("doc")}</span>
            <h2>We couldn’t open this form</h2>
            <p id="ob-missing-text">Please use the link in your email. If it still doesn’t work, message us and we’ll send a new one.</p>
            <div class="button-row">
              <a class="btn" href="${SITE.whatsapp}" target="_blank" rel="noopener">${icon("whatsapp")}Message us on WhatsApp</a>
              <a class="btn secondary" href="mailto:${SITE.email}">${icon("mail")}${SITE.email}</a>
            </div>
          </div>

          <div class="result-card ob-state" id="ob-done" tabindex="-1" hidden>
            <span class="result-icon" data-tone="success" aria-hidden="true">${icon("check")}</span>
            <p class="eyebrow center">Details received</p>
            <h2>Thank you. We have everything we need.</h2>
            <p class="lede" id="ob-done-text">We’re starting on your build now. We’ve emailed you a copy of the next steps.</p>
            <p class="ob-golive" id="ob-golive" hidden>Expected go-live date<b id="ob-golive-date"></b></p>
            <p id="ob-password-note" class="form-message" hidden>We couldn’t save the password securely, so we didn’t keep it. Please share it on a call or on WhatsApp instead.</p>
            <div class="button-row">
              <a class="btn" href="/book-a-call?type=kickoff" id="ob-done-book">${icon("calendar")}Book a kickoff call (optional)</a>
              <button class="btn secondary" type="button" id="ob-edit">Change my answers</button>
            </div>
          </div>

          ${form}
        </div>
      </section>`;

export default {
  path: "/onboarding",
  title: "Your details | Veltra Media",
  description: "Send Veltra Media the details we need to build your website and services.",
  noindex: true,
  bodyClass: "page-checkout page-onboarding",
  scripts: ["/assets/onboarding.js"],
  body,
};
