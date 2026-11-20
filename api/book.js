import { createHash, randomUUID } from "node:crypto";
import { validateInquiry } from "../assets/validation.js";
import {
  bookingAdminEmail,
  bookingConfirmationEmail,
  formatDateLabel,
  formatTimeLabel,
} from "../lib/email-templates.js";
import { adminAddress, emailConfigured, sendEmail } from "../lib/email.js";
import {
  BOOKING_SOURCE,
  googleCalendar,
  googleConfigured,
} from "../lib/google-calendar.js";
import {
  createRateLimiter,
  readJsonPost,
  sendRateLimited,
} from "../lib/http.js";
import { leadsConfigured, saveLead } from "../lib/leads.js";
import { availableSlots, bookingSettings } from "../lib/schedule.js";
import { meetingType } from "../assets/journey.js";
import {
  CONSENT_TEXT,
  PRIVACY_VERSION,
  deliverToWebhook,
  formPage,
  hasIntake,
} from "./inquiry.js";

const MINUTE = 60 * 1000;
const limiter = createRateLimiter({ limit: 6, windowMs: 10 * 60 * 1000 });
const unavailable = {
  ok: false,
  code: "slot_unavailable",
  message:
    "Sorry, that time is no longer available. Please choose another time.",
};

function extractMeetLink(event) {
  return (
    event.conferenceData?.entryPoints?.find(
      (entryPoint) => entryPoint.entryPointType === "video",
    )?.uri || null
  );
}

function describe(data, requestId, type, reference) {
  return [
    type && `${type.name} (${type.minutes} minutes)`,
    reference && `Order reference: ${reference}`,
    `Name: ${data.name}`,
    `Email: ${data.email}`,
    `Phone: ${data.phone}`,
    data.business && `Business: ${data.business}`,
    data.service && `Service needed: ${data.service}`,
    `\nBooked on the Veltra Media website. Reference: ${requestId}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function createBookingHandler({
  calendar = googleCalendar,
  configured = googleConfigured,
  settings = () => bookingSettings(),
  notify = async (payload) => {
    if (hasIntake()) await deliverToWebhook(payload);
  },
  // The event id is the reference, so a retried booking is stored once.
  storeLead = async (payload, eventId) => {
    if (!leadsConfigured()) return;
    await saveLead({
      ...payload,
      source: "booking",
      reference: `booking:${eventId}`,
      bookedStart: payload.bookedStart,
      details: {
        page: payload.page,
        bookedEnd: payload.bookedEnd,
        timezone: payload.timezone,
        meetLink: payload.meetLink,
        calendarLink: payload.htmlLink,
        ...(payload.meetingType && { meetingType: payload.meetingType }),
        ...(payload.reference && { orderReference: payload.reference }),
        consentText: CONSENT_TEXT,
        privacyVersion: PRIVACY_VERSION,
      },
    });
  },
  sendBookingEmails = async (payload) => {
    if (!emailConfigured()) return;
    const to = adminAddress();
    await Promise.allSettled([
      sendEmail({
        html: bookingConfirmationEmail(payload),
        subject: `Your Veltra Media ${meetingType(payload.meetingType)?.name.toLowerCase() || "call"} is booked - ${formatDateLabel(payload.bookedStart, payload.timezone)} at ${formatTimeLabel(payload.bookedStart, payload.timezone)}`,
        to: payload.email,
      }),
      sendEmail({
        html: bookingAdminEmail(payload),
        replyTo: payload.email,
        subject: `New ${meetingType(payload.meetingType)?.name.toLowerCase() || "strategy call"} booked - ${payload.name}${payload.reference ? ` (ref ${payload.reference})` : ""}`,
        to,
      }),
    ]);
  },
  now = Date.now,
  rateLimit = true,
} = {}) {
  return async function book(req, res) {
    const raw = readJsonPost(req, res);
    if (!raw) return;
    const { data, errors, valid } = validateInquiry(raw);
    // Kickoff and help calls are 15 minutes; anything else is the strategy call.
    const type = meetingType(raw.meetingType);
    const reference =
      typeof raw.reference === "string" && /^[0-9A-F]{8}$/.test(raw.reference.trim().toUpperCase())
        ? raw.reference.trim().toUpperCase()
        : null;
    const start = Date.parse(raw.start);
    if (typeof raw.start !== "string" || Number.isNaN(start))
      errors.start = "Please choose a time for your call.";
    const key =
      typeof raw.bookingKey === "string" &&
      /^[\w-]{16,64}$/.test(raw.bookingKey)
        ? raw.bookingKey
        : randomUUID();
    if (!valid || errors.start)
      return res.status(422).json({
        ok: false,
        errors,
        message: "Please check the highlighted fields.",
      });
    if (!configured())
      return res.status(503).json({
        ok: false,
        message:
          "Online booking is temporarily unavailable. No time has been reserved. Please send a request instead, or use a direct contact option.",
      });
    if (rateLimit) {
      const { limited, retryAfter } = limiter(req, now());
      if (limited) return sendRateLimited(res, retryAfter);
    }

    let rules;
    let event;
    let duplicate = false;
    const startIso = new Date(start).toISOString();
    const requestId = randomUUID();
    // Deterministic id (base32hex-safe) makes retries of the same submission idempotent.
    const id = createHash("sha256")
      .update(`${key}|${startIso}`)
      .digest("hex")
      .slice(0, 40);
    const existingBooking = () =>
      calendar.get(id).then(
        (found) => (found && found.status !== "cancelled" ? found : null),
        () => null,
      );
    try {
      rules = { ...settings(), ...(type && { duration: type.minutes }) };
      const end = start + rules.duration * MINUTE;
      const padding = rules.buffer * MINUTE;
      // Re-check the chosen slot against live rules and busy time; never trust the client.
      const busy = await calendar.busy(start - padding, end + padding);
      if (!availableSlots(rules, now(), busy).includes(startIso)) {
        // A retry whose first attempt succeeded sees its own event as busy.
        if (!(event = await existingBooking()))
          return res.status(409).json(unavailable);
        duplicate = true;
      } else {
        event = await calendar
          .create({
            id,
            summary: `Veltra Media ${type ? type.name.toLowerCase() : "strategy call"} · ${data.business || data.name}${reference ? ` · ref ${reference}` : ""}`,
            description: describe(data, requestId, type, reference),
            start: { dateTime: startIso, timeZone: rules.timezone },
            end: {
              dateTime: new Date(end).toISOString(),
              timeZone: rules.timezone,
            },
            attendees: [{ email: data.email, displayName: data.name }],
            guestsCanInviteOthers: false,
            guestsCanSeeOtherGuests: false,
            transparency: "opaque",
            reminders: { useDefault: true },
            extendedProperties: {
              private: { source: BOOKING_SOURCE, requestId },
            },
            ...(process.env.BOOKING_GOOGLE_MEET !== "false" && {
              conferenceData: {
                createRequest: {
                  requestId,
                  conferenceSolutionKey: { type: "hangoutsMeet" },
                },
              },
            }),
          })
          .catch(async (error) => {
            // 409: this id already exists. Only a live event counts as a booking.
            if (error.status !== 409 || !(event = await existingBooking()))
              throw error;
            duplicate = true;
            return event;
          });
      }
    } catch {
      return res.status(502).json({
        ok: false,
        message:
          "We couldn’t confirm your booking, so no time has been reserved. Your details are still in the form. Please try again.",
      });
    }

    const end = start + rules.duration * MINUTE;
    if (!duplicate) {
      // Resolve simultaneous bookings for the same slot: the earliest created event wins.
      try {
        const padding = rules.buffer * MINUTE;
        const rivals = (
          await calendar.listBookings(start - padding, end + padding)
        ).filter(
          (other) =>
            other.id !== event.id &&
            other.status !== "cancelled" &&
            Date.parse(other.start?.dateTime) < end + padding &&
            Date.parse(other.end?.dateTime) > start - padding &&
            (Date.parse(other.created) < Date.parse(event.created) ||
              (other.created === event.created && other.id < event.id)),
        );
        if (rivals.length) {
          await calendar.remove(event.id);
          return res.status(409).json(unavailable);
        }
      } catch {
        // The event already exists; a failed race check must not hide a real booking.
      }
      const payload = {
        ...data,
        source: BOOKING_SOURCE,
        page: formPage(raw),
        bookedStart: startIso,
        bookedEnd: new Date(end).toISOString(),
        timezone: rules.timezone,
        submittedAt: new Date(now()).toISOString(),
        requestId,
        consentText: CONSENT_TEXT,
        privacyVersion: PRIVACY_VERSION,
        htmlLink: event.htmlLink || null,
        meetLink: extractMeetLink(event),
        meetingType: type?.key || null,
        reference,
      };
      // The calendar is the system of record; the lead row, CRM forwarding and email
      // notification are best effort.
      await Promise.allSettled([
        storeLead(payload, event.id),
        notify(payload),
        sendBookingEmails(payload),
      ]);
    }
    return res.status(200).json({
      ok: true,
      booking: { start: startIso, end: new Date(end).toISOString() },
    });
  };
}
export default createBookingHandler();
