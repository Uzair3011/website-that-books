// Checks the onboarding form. The browser runs it before sending and /api/journey runs it again
// before saving, so both agree on what is required. Errors are keyed by the field's form name.
import { normalizePhone } from "./validation.js";
import { DAYS, DURATIONS, GAPS } from "./journey.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const str = (value, max) => (typeof value === "string" ? value.trim().slice(0, max + 1) : "");

export function validateOnboarding(raw, sections) {
  const errors = {};
  const data = {};
  const source = raw && typeof raw === "object" ? raw : {};
  const field = (name, max, { required, message } = {}) => {
    const value = str(source[name], max);
    if (value.length > max) errors[name] = `Please use ${max} characters or fewer.`;
    else if (required && !value) errors[name] = message || "Please fill this in.";
    return value;
  };

  // Every package.
  data.business = field("business", 150, { required: true, message: "Please enter your business name." });
  data.contactName = field("contactName", 100, { required: true, message: "Please enter your name." });
  data.email = field("email", 254, { required: true, message: "Please enter your email address." }).toLowerCase();
  if (data.email && !errors.email && !EMAIL.test(data.email)) errors.email = "Please enter a valid email address.";
  const phone = field("phone", 30, { required: true, message: "Please enter your phone number." });
  data.phone = phone && normalizePhone(phone);
  if (phone && !errors.phone && !data.phone) errors.phone = "Please enter a valid phone number.";
  data.publicContact = field("publicContact", 300);
  data.services = field("services", 3000, { required: true, message: "Please list the services you offer." });
  data.towns = field("towns", 1000, { required: true, message: "Please tell us which towns you cover." });
  data.hours = field("hours", 1000, { required: true, message: "Please add your opening hours." });
  data.reviews = field("reviews", 6000);
  data.hasWebsite = ["yes", "no"].includes(source.hasWebsite) ? source.hasWebsite : "";
  if (!data.hasWebsite) errors.hasWebsite = "Please choose one.";
  data.websiteAddress = field("websiteAddress", 300);
  data.domainCompany = field("domainCompany", 150);
  data.loginEmail = field("loginEmail", 254);
  data.loginPassword = typeof source.loginPassword === "string" ? source.loginPassword.slice(0, 201) : "";
  if (data.loginPassword.length > 200) errors.loginPassword = "Please use 200 characters or fewer.";
  data.accessNotes = field("accessNotes", 2000);
  data.extra = field("extra", 3000);

  if (sections.includes("gbp")) {
    data.gbpHas = ["yes", "no", "not-sure"].includes(source.gbpHas) ? source.gbpHas : "";
    if (!data.gbpHas) errors.gbpHas = "Please choose one.";
    data.gbpLink = field("gbpLink", 500);
    data.gbpManagerAdded = source.gbpManagerAdded === true || source.gbpManagerAdded === "on";
    data.gbpNotes = field("gbpNotes", 1000);
  }

  if (sections.includes("ai")) {
    data.aiFaqs = field("aiFaqs", 6000, { required: true, message: "Please add a few common questions and your answers." });
    data.aiPrices = field("aiPrices", 3000);
    data.aiHandover = field("aiHandover", 3000, { required: true, message: "Please tell us what the AI must pass on to you." });
    const forward = field("aiForwardNumber", 30, { required: true, message: "Please enter the mobile number calls should go to." });
    data.aiForwardNumber = forward && normalizePhone(forward);
    if (forward && !errors.aiForwardNumber && !data.aiForwardNumber)
      errors.aiForwardNumber = "Please enter a valid mobile number.";
  }

  if (sections.includes("crm")) {
    const rows = Array.isArray(source.crmServices) ? source.crmServices.slice(0, 30) : [];
    data.crmServices = rows
      .map((row) => ({
        name: str(row?.name, 120).slice(0, 120),
        duration: DURATIONS.includes(row?.duration) ? row.duration : "",
      }))
      .filter((row) => row.name);
    if (!data.crmServices.length) errors.crmServices = "Please add at least one service.";
    else if (data.crmServices.some((row) => !row.duration))
      errors.crmServices = "Please choose how long each service takes.";
    data.crmGap = GAPS.includes(source.crmGap) ? source.crmGap : "";
    if (!data.crmGap) errors.crmGap = "Please choose the gap you need between jobs.";
    const days = source.crmDays && typeof source.crmDays === "object" ? source.crmDays : {};
    data.crmDays = {};
    for (const [key] of DAYS) {
      const day = days[key] || {};
      const open = day.open === true || day.open === "on";
      if (!open) continue;
      if (!TIME.test(day.from || "") || !TIME.test(day.to || "") || day.from >= day.to) {
        errors.crmDays = "Please check the times: each day needs a start time before its finish time.";
        continue;
      }
      data.crmDays[key] = { from: day.from, to: day.to };
    }
    if (!Object.keys(data.crmDays).length && !errors.crmDays)
      errors.crmDays = "Please tick at least one day you take bookings.";
    data.crmNotes = field("crmNotes", 1000);
  }

  data.consent = source.consent === true || source.consent === "on";
  if (!data.consent) errors.consent = "Please confirm this to send the form.";
  return { data, errors, valid: Object.keys(errors).length === 0 };
}
