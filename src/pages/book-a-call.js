// /book-a-call?type=kickoff|help&ref=ORDERREF: the two 15-minute client calls. Times come live
// from the Google Calendar (the same one as the strategy call), each booking gets a Google Meet
// link, and the confirmation email comes from the business mailbox. Linked from the "What happens
// next" page, every client email and the site footer.
import { REPLY_TIME } from "../../assets/journey.js";
import { inquiryForm } from "../form.js";
import { SITE, icon } from "../site.js";

const body = `      <section class="checkout book-call">
        <div class="container">
          <div class="checkout-head">
            <p class="eyebrow">Book a call</p>
            <h1>Book a 15-minute call</h1>
            <p class="lede">For Veltra Media clients. Choose a kickoff call to get started, or a help call if you’re stuck on anything. Both are free and on Google Meet.</p>
          </div>
          <div class="contact-split">
${inquiryForm({
  heading: "Book your kickoff call",
  intro: "Pick a day and time, then add your details. You’ll get an email with the Google Meet link straight away.",
  submitLabel: "Book my call",
  meetings: true,
})}
            <aside class="contact-intro book-call-aside">
              <h2>Rather not book?</h2>
              <p>Message us whenever suits you. ${REPLY_TIME}</p>
              <ul class="contact-methods">
                <li><a href="${SITE.whatsapp}" target="_blank" rel="noopener">${icon("whatsapp")}<span>WhatsApp<small>${SITE.phoneLabel}</small></span></a></li>
                <li><a href="mailto:${SITE.email}">${icon("mail")}<span>Email<small>${SITE.email}</small></span></a></li>
                <li><a href="tel:${SITE.phone}">${icon("phone")}<span>Phone<small>${SITE.phoneLabel}</small></span></a></li>
              </ul>
            </aside>
          </div>
        </div>
      </section>`;

export default {
  path: "/book-a-call",
  title: "Book a call | Veltra Media",
  description: "Book a free 15-minute kickoff or help call with Veltra Media on Google Meet.",
  noindex: true,
  body,
};
