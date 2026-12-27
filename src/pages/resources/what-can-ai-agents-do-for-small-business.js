// Keyword map: owns "AI agents for small business" (informational), moved here
// from /ai-agents-teesside on 20 Nov 2026 with "AI agents for small business
// UK". /ai-agents-teesside keeps "AI agents Teesside", the local and AI
// automation terms and "best AI agents for small business", so this article
// must not use "Teesside", "best" or "AI automation" in its title or H1.
// Written to docs/seo/article-template.md. It goes deeper than the FAQs on
// /ai-agents-teesside ("How do I start…", "Is ChatGPT an AI agent?", free
// agents, voice agents) without reusing their wording or their questions.
// The salon week is illustrative, not a client, and carries no time savings or
// figures. Third-party assistants are described in general terms only, as they
// change often; there are no outside figures, so there is no Sources list.
// Every claim about our setup matches /ai-receptionist-middlesbrough,
// /crm-booking-automation or /ai-agents-teesside, and prices and the /pricing
// cards are read from assets/catalog.js. The blocks are styled under
// body.page-ag in assets/styles.css.
import { catalogItem } from "../../../assets/catalog.js";
import { articlePage, checklist, lineIcon, price } from "../../article-page.js";
import { PACKAGE, gbp } from "../../offer.js";
import { icon } from "../../site.js";

const ICONS = {
  menu: lineIcon('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h10M7 13h6"/>'),
  pen: lineIcon('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
  flow: lineIcon('<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M9 6h5a4 4 0 0 1 4 4v5"/>'),
  phone: lineIcon('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>'),
  calendar: lineIcon('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/>'),
  file: lineIcon('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>'),
  team: lineIcon('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.5a6.5 6.5 0 0 1 3 5.5"/>'),
  person: lineIcon('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  pound: lineIcon('<path d="M18 20H6c1.6-1.2 2.5-3 2.5-5.2V8.6A4 4 0 0 1 16 7M6 13h9"/>'),
  scales: lineIcon('<path d="M12 3v18M8 21h8M4 7h16M7 7l-3 7a3 3 0 0 0 6 0zM17 7l-3 7a3 3 0 0 0 6 0z"/>'),
  cross: lineIcon('<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>'),
  lock: lineIcon('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
  alert: lineIcon('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 7v4M12 14v.01"/>'),
  send: lineIcon('<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>'),
  x: lineIcon('<path d="M7 7l10 10M17 7 7 17"/>'),
};

const receptionist = catalogItem("ai-receptionist-website-chat");
const booking = catalogItem("crm-booking-automation");

// The short answer's two rows of chips: what suits an agent, what stays with a person.
const chips = (items, extra = "") => `<ul class="ag-chips${extra}">${items.map((c) => `<li>${c}</li>`).join("")}</ul>`;
const fitChips = `<div class="ag-fit">
            <div><p class="ag-fit-label">Suits an AI agent</p>${chips(["Answering common questions", "Taking enquiry details", "Offering booking times", "Reminders and follow-ups"])}</div>
            <div><p class="ag-fit-label">Keep with a person</p>${chips(["Money", "Clinical, legal or safety advice", "Complaints", "Anything unchecked"], " ag-chips-keep")}</div>
          </div>`;

// Agent vs chatbot vs general assistant: the same three questions on each card.
const TRIO = [
  {
    key: "bot",
    icon: "menu",
    name: "A rule-based chatbot",
    def: "Buttons or keyword replies set up in advance.",
    rows: [
      ["Who uses it", "Your customers"],
      ["What it knows", "Only the replies it was given"],
      ["Can it act?", "Rarely; it passes on a message"],
    ],
  },
  {
    key: "assistant",
    icon: "pen",
    name: "A general assistant, such as ChatGPT",
    def: "A general-purpose AI you type or talk to yourself.",
    rows: [
      ["Who uses it", "You"],
      ["What it knows", "General knowledge, plus whatever you paste in"],
      ["Can it act?", "Not in your business on its own"],
    ],
  },
  {
    key: "agent",
    icon: "flow",
    name: "An AI agent",
    def: "AI set up to do one job in your business, by your rules.",
    rows: [
      ["Who uses it", "Your customers, or your team"],
      ["What it knows", "The information you have approved"],
      ["Can it act?", "Agreed steps only: save an enquiry, offer a time, send a reminder"],
    ],
  },
];

const trio = `<ul class="ag-trio">${TRIO.map(
  (card) => `<li class="ag-${card.key}">
            <span class="ag-mark">${ICONS[card.icon]}</span>
            <h3>${card.name}</h3>
            <p>${card.def}</p>
            <dl>${card.rows.map(([term, text]) => `<div><dt>${term}</dt><dd>${text}</dd></div>`).join("")}</dl>
          </li>`,
).join("")}</ul>`;

const voice = `<div class="ag-voice">
          <span class="ag-mark">${ICONS.phone}</span>
          <div>
            <h3>And a voice agent?</h3>
            <p>The same idea on the phone: it picks up, talks and listens, follows the same approved answers and handover rules, and says it is an AI first. Calls are harder than chat, with noisy vans and people talking over each other, so it needs more testing. An <a href="/ai-receptionist-middlesbrough">AI receptionist that answers calls and website chat</a> is a voice agent with one job: the front desk.</p>
          </div>
        </div>`;

// The jobs, each with the part that stays with a person.
const JOBS = [
  {
    icon: "phone",
    title: "Enquiries and calls",
    does: "Answers calls and chats while you are busy or closed, from your approved answers on services, areas, hours and prices. Asks what the job is, where and how soon, and passes you a complete enquiry.",
    you: "Deciding whether to take the job, pricing anything unusual, and ringing back anything urgent.",
  },
  {
    icon: "calendar",
    title: "Booking and follow-up",
    does: "Offers free times where it is connected to your calendar, confirms bookings, sends reminders, nudges quotes that have gone quiet and asks for reviews, only to people who have agreed to hear from you.",
    you: "Setting what can be booked and when, and anyone who replies with a problem.",
  },
  {
    icon: "file",
    title: "Admin and paperwork",
    does: "Turns a call or chat into a short summary, fills in the enquiry record and keeps every enquiry in one list, not three inboxes. It can draft replies for you to check.",
    you: "Anything that leaves the business with a price or a promise in it.",
  },
  {
    icon: "team",
    title: "Your team’s questions",
    does: "Answers “how do we…?” questions from your own notes, such as the price list or how to log a job. Handy when someone new starts.",
    you: "Keeping the notes up to date. If they are wrong, its answers will be too.",
  },
];

const jobs = `<ul class="ag-jobs">${JOBS.map(
  (job) => `<li>
            <div class="ag-job-head"><span class="ag-mark">${ICONS[job.icon]}</span><h3>${job.title}</h3></div>
            <p class="ag-does">${job.does}</p>
            <div class="ag-you"><span class="ag-you-mark">${ICONS.person}</span><p><b>Still needs you</b>${job.you}</p></div>
          </li>`,
).join("")}</ul>`;

// What stays with a person, whatever the tool.
const STOP = [
  ["pound", "Money", "Payments, card details, refunds, discounts, or prices that are not on your list."],
  ["scales", "Legal decisions", "Accepting terms, cancelling a contract, or telling someone their rights."],
  ["cross", "Clinical and safety calls", "Diagnosing a symptom or a fault, or saying whether something is safe or suitable."],
  ["lock", "Sensitive details", "Health information, passwords, or anything the enquiry does not need."],
  ["alert", "Complaints", "An unhappy customer needs to be heard by a person."],
  ["send", "Anything unchecked", "New wording, prices or promises reaching a customer before someone approves them."],
];

const stop = `<div class="ag-stop">
          <p class="ag-tag">Keep these with a person</p>
          <ul>${STOP.map(([ic, title, text]) => `<li><span class="ag-stop-mark">${ICONS[ic]}</span><h3>${title}</h3><p>${text}</p></li>`).join("")}</ul>
        </div>`;

// Approval for what it prepares, handover for live conversations.
const GATES = [
  {
    key: "approve",
    title: "Approval: for anything it prepares",
    steps: ["It drafts the reply or reminder", "A person checks and approves it", "Only then does it go out"],
  },
  {
    key: "handover",
    title: "Handover: for live conversations",
    steps: ["An urgent job, a complaint or an unknown question", "The customer is told a person will help", "You get their details at once"],
  },
];

const gates = `<div class="ag-gates">${GATES.map(
  (gate) => `<div class="ag-gate ag-${gate.key}">
            <h3>${gate.title}</h3>
            <ol>${gate.steps.map((s) => `<li>${s}</li>`).join("")}</ol>
          </div>`,
).join("")}</div>`;

// The illustrative week: one row per moment, before and after.
const WEEK = [
  [
    "Monday evening",
    "A pile of messages to answer after closing: prices, Saturday availability, children’s cuts.",
    "Most were answered at the time. The few that need the owner, such as a colour correction, wait in one list with the details taken.",
  ],
  [
    "Wednesday, mid-colour",
    "The phone rings during an appointment. It goes to voicemail; the caller leaves no message.",
    "The call is answered. The caller hears it is the salon’s AI assistant and is offered a Thursday slot.",
  ],
  [
    "Friday",
    "A client forgets their appointment and the chair sits empty.",
    "A reminder went out the day before. One client asked to move, so the slot was offered to someone else.",
  ],
  [
    "Sunday night",
    "Catching up on texts and writing the week’s reminders by hand.",
    "A look through the week’s conversations, approving the replies the agent held back.",
  ],
];

const week = `<div class="ag-week">
          <div class="ag-week-scene">
            <p class="ag-tag">Illustrative example</p>
            <p class="ag-week-text">A two-chair hair salon in Redcar. The owner cuts hair all day and does the admin at night.</p>
          </div>
          <ol class="ag-days">${WEEK.map(
            ([day, before, after]) => `<li>
              <h3>${day}</h3>
              <div class="ag-before"><b>Before</b><p>${before}</p></div>
              <div class="ag-after"><b>With an agent</b><p>${after}</p></div>
            </li>`,
          ).join("")}</ol>
          <p class="ag-week-note">An illustrative example, not a real client and not a measured result.</p>
        </div>`;

// How to start: five steps beside the ways money gets wasted.
const PATH = [
  ["Pick one repetitive job", "The task that comes round most often and follows the same pattern each time. One, not five."],
  ["Write down the rules", "The questions, your answers, and when it must pass to you. If you cannot write the rules down, the job is not ready."],
  ["Test it before customers see it", "Try it yourself, then ask a friend to catch it out with odd questions or a complaint. Fix every wrong answer."],
  ["Measure it", "Before launch, note how things stand, such as enquiries missed in a fortnight. Check the same thing after a month of normal trading."],
  ["Then expand", "Add the next job only when the first works: booking once answering works, follow-up once booking works."],
];

const path = `<div class="ag-start">
          <ol class="ag-path">${PATH.map(([title, text]) => `<li><h3>${title}</h3><p>${text}</p></li>`).join("")}</ol>
          <aside class="ag-waste" aria-labelledby="waste-title">
            <p class="ag-tag" id="waste-title">Where the money usually goes</p>
            <ul>${[
              "Buying a tool before choosing the job it is for.",
              "Paying a year up front before testing it.",
              "A custom build when an <span class=\"x-nw\">off-the-shelf</span> tool would do.",
              "Switching on five automations at once, so you cannot tell which one helps.",
            ]
              .map((w) => `<li><span class="ag-waste-mark">${ICONS.x}</span><span>${w}</span></li>`)
              .join("")}</ul>
          </aside>
        </div>`;

// Why Veltra Media: facts from /ai-receptionist-middlesbrough, /crm-booking-automation and /ai-agents-teesside.
const why = checklist([
  "<b>One job at a time.</b> Each of our two AI services has a fixed scope and a published price.",
  "<b>Answers you approve.</b> It only says what you have signed off, and hands over by rules agreed before launch.",
  "<b>Tuned after launch.</b> For the first 30 days we read the AI receptionist’s conversations and adjust its answers.",
  "<b>Your data stays yours.</b> Enquiry details are captured for your business, with a lead-data export available.",
  "<b>A straight answer.</b> If something simpler would help more than an AI agent, we say so.",
]);

// The two /pricing cards for the services this guide describes. .x-nw keeps
// "Follow-Up" on one line on a phone.
const card = (service) => `<article class="price-card">
            <div class="price-head"><h3 class="price-name">${service.name.replace(/(\S+-\S+)/g, '<span class="x-nw">$1</span>')}</h3></div>
            <p class="price-amount"><strong>${price(service.slug)}</strong><span>${service.unit}</span></p>
            <p>${service.description}</p>
            <ul class="tick-list">${service.features.map((f) => `<li>${icon("check")}<span>${f}</span></li>`).join("")}</ul>
          </article>`;

const prices = `<div class="ag-prices">${card(receptionist)}${card(booking)}</div>`;

export default articlePage({
  slug: "what-can-ai-agents-do-for-small-business",
  title: "AI Agents for Small Business: Jobs and Limits | Veltra Media",
  description:
    "What AI agents can do for a small business, how they differ from a chatbot or ChatGPT, what not to trust them with, and how to start without wasting money.",
  shortName: "What can AI agents do for a small business?",
  kind: "Guide",
  summary: "The jobs an AI agent can take off a small business owner, what still needs a person, and how to start small.",
  eyebrow: "Guide · AI for small businesses",
  h1: "AI Agents for Small Business: What They Can Do, and What They Shouldn’t",
  published: "2026-11-20",
  intro: [
    "The work itself is rarely the problem. It is everything around it: the call you missed while you were with a customer, the enquiry that sat in your inbox until Thursday, the quote you meant to chase, the evening spent answering the same questions by text. In most small businesses, that lands on the owner, after hours.",
    `<aside class="article-summary ag-answer" aria-labelledby="short-answer-title">
          <p class="eyebrow" id="short-answer-title">The short answer</p>
          <p>An AI agent is software set up to do one defined job in your business, such as answering an enquiry, offering a booking time or sending a follow-up, using information you have approved and passing anything else to a person. It suits repetitive work with clear rules that turns up at awkward times. It does not suit decisions that need judgement, money or professional advice.</p>
          ${fitChips}
        </aside>`,
  ],
  sections: [
    {
      id: "agent-chatbot-chatgpt",
      toc: "Agent, chatbot or ChatGPT?",
      eyebrow: "Telling them apart",
      heading: "AI agent vs chatbot vs ChatGPT: what is the difference?",
      body: [
        "The three get mixed up, partly because they can run on similar technology. What matters is who uses it, what it knows and whether it can do anything.",
        trio,
        "General assistants such as ChatGPT, Microsoft Copilot and Google Gemini help with your own writing and admin. They change often, so check what the current version offers, but on their own they are something you talk to, not something that answers your customers. An agent is the reverse: customers use it, and you set its rules.",
        voice,
      ],
    },
    {
      id: "jobs",
      toc: "Jobs an AI agent can do",
      eyebrow: "Real jobs",
      heading: "What can an AI agent actually do for a small business?",
      band: "band-light",
      body: [
        "These are the jobs that suit an agent in a small business, each with the part that still needs you.",
        jobs,
        `To see these jobs in an electrician’s, a clinic’s or a joiner’s day, read <a href="/ai-agents-teesside">our overview of AI agents for local businesses</a>.`,
      ],
    },
    {
      id: "limits",
      toc: "What not to trust it with",
      eyebrow: "Hard limits",
      heading: "What an AI agent should not be trusted with",
      body: [
        "An AI agent is only as safe as the rules around it, and it can sound confident when it is wrong. These stay with a person, whatever a tool promises:",
        stop,
        "<h3 class=\"ag-sub\">How approvals and handover keep it in check</h3>",
        gates,
        `Before launch, write down what it may send alone, what needs approval and what always comes to you. If you are weighing an AI against a person on the phones, our <a href="/resources/ai-receptionist-vs-human-receptionist">side-by-side guide to AI and human receptionists</a> shows where a person does better.`,
      ],
    },
    {
      id: "example",
      toc: "One week, before and after",
      eyebrow: "An example",
      heading: "One Teesside business, one week, before and after",
      band: "band-light",
      body: [
        week,
        "What did not change: the owner still sets prices, decides who to squeeze in and deals with any unhappy client. The agent took the repetitive part of the week, not the judgement.",
      ],
    },
    {
      id: "start",
      toc: "How to start without wasting money",
      eyebrow: "Starting small",
      heading: "How to start with AI agents without wasting money",
      body: [
        "Most money wasted on AI is spent before anyone has decided what it is for. Work in this order:",
        path,
      ],
    },
    {
      id: "why-veltra",
      toc: "Why Veltra Media",
      eyebrow: "Why Veltra Media",
      heading: "How we set up AI agents for small businesses",
      band: "band-light",
      body: [
        "We set up agents for the first two groups of jobs above: enquiries and calls, and booking and follow-up.",
        why,
        `We are based in Middlesbrough and work with businesses in Stockton-on-Tees, Redcar, Hartlepool, Billingham and <a href="/areas">elsewhere in the Tees Valley</a>, mostly online.`,
      ],
    },
    {
      id: "price",
      toc: "Price and what’s included",
      eyebrow: "Our prices",
      heading: "Price and what’s included",
      body: [
        `Both are a fixed setup fee, excluding VAT, as on <a href="/pricing">our published price list</a>: the <a href="/ai-receptionist-middlesbrough">AI receptionist for calls and chat</a>, and <a href="/crm-booking-automation">booking and follow-up automation for small businesses</a>.`,
        prices,
        `The AI provider’s usage for the receptionist is passed on at cost, with no mark-up, and the expected monthly figure is confirmed in writing before work starts. Both are also part of the ${PACKAGE.name} at ${gbp(PACKAGE.price)}, with a website and local SEO${PACKAGE.plusExtras}.`,
      ],
    },
    {
      id: "faq",
      toc: "Questions before you start",
      eyebrow: "Before you start",
      heading: "Questions before you start",
      body: [],
      faq: [
        {
          q: "Will an AI agent make mistakes with my customers?",
          a: "<p>It can, which is why it should answer only from what you have approved and pass anything else to you rather than guess. Read its conversations closely while its answers are being tuned; our AI receptionist includes 30 days of us doing that and adjusting them.</p>",
        },
        {
          q: "How much of my time will setting it up take?",
          a: "<p>Your time goes on agreeing what it may say and when it hands over, then checking those answers in testing. We do the build, on a timeline set in your written proposal that runs from when we have your approved answers and access to the phone, calendar or website it will use.</p>",
        },
        {
          q: "Is my customers’ data safe with an AI agent?",
          a: "<p>Only if it collects as little as possible: what the enquiry needs, never card details or health information. Your privacy notice should say an AI is used, and you should know which AI provider processes the conversations. Enquiry details our setups capture belong to your business.</p>",
        },
        {
          q: "What happens if I stop using it?",
          a: "<p>The setup is a one-off fee, and the AI provider’s usage is charged as it is used, so it stops when the agent stops. The enquiry details it captured stay yours, with a lead-data export available.</p>",
        },
      ],
    },
  ],
  closing: {
    heading: "Not sure which job to hand over first?",
    body: "Tell us what eats your evenings: the calls, the messages, the chasing. We will tell you plainly which job, if any, is worth giving to an AI agent first, and when something simpler would do more.",
    button: "Talk it through with us",
    href: "/contact",
  },
  readingLayout: true,
  bodyClass: "page-ag",
});
