// Keyword map: owns "AI receptionist vs human receptionist", with "virtual
// receptionist" and "AI receptionist vs virtual receptionist" in the body.
// /resources/what-is-an-ai-receptionist keeps "AI receptionist vs answering
// service"; its short comparison links here for the full one. No Middlesbrough
// or "UK small business" in the title or H1 (the service page owns those).
// Written to docs/seo/article-template.md, with a comparison, an honest
// limits section and an example scenario in place of the cost guide's worked
// figures. The scenario is illustrative, not a client. Every claim about our
// setup matches /ai-receptionist-middlesbrough or the cost guide; our price
// and the /pricing card are read from assets/catalog.js. Outside figures were
// checked on 20 Nov 2026 and are listed under Sources; recheck them when the
// article is updated. The blocks are styled under body.page-rv in
// assets/styles.css.
import { catalogItem } from "../../../assets/catalog.js";
import { articlePage, price } from "../../article-page.js";
import { PACKAGE, gbp } from "../../offer.js";
import { icon } from "../../site.js";

const ncs = "https://nationalcareers.service.gov.uk/job-profiles/receptionist";
const answerPayg = "https://www.answer.co.uk/pay-as-you-go-call-answering-service/";

const service = catalogItem("ai-receptionist-website-chat");
const setup = price("ai-receptionist-website-chat");

// The three options, in the order of every block below.
const OPTIONS = [
  { key: "ai", name: "AI receptionist" },
  { key: "virtual", name: "Virtual receptionist service" },
  { key: "inhouse", name: "In-house receptionist" },
];

// The comparison: one row per question, one cell per option. On a phone each
// row becomes a card, each cell labelled with its option (data-label).
const COMPARISON = [
  [
    "How you pay",
    "A setup fee, then usage that rises and falls with your calls",
    "Per call, or a monthly fee for a set number of calls",
    "A salary, plus employer National Insurance, pension and holiday cover",
  ],
  [
    "Hours covered",
    "Any hour, including evenings and weekends, if set up to",
    "Depends on the plan; some answer around the clock",
    "Their working hours, unless you pay for shifts or overtime",
  ],
  [
    "What it handles well",
    "Common questions, taking details, booking where connected, several calls at once",
    "A friendly human voice, messages and simple questions from your script",
    "Almost everything: judgement, regular customers, visitors, complaints and admin",
  ],
  [
    "Main limits",
    "Only knows what you have approved; anything unusual or emotional goes to you",
    "Works from your script, so detailed questions usually become a message for you",
    "One call at a time, and holidays and sick days need cover",
  ],
  [
    "Time to set up",
    "Mostly the time it takes to write, approve and test its answers",
    "Usually quick: you agree a script and forward your calls",
    "As long as recruiting and training take",
  ],
];

const comparisonTable = `<div class="rv-cmp" role="region" aria-label="AI receptionist, virtual receptionist service and in-house receptionist compared"><table>
          <thead><tr><th scope="col"><span class="visually-hidden">Question</span></th>${OPTIONS.map((o) => `<th scope="col" class="rv-${o.key}">${o.name}</th>`).join("")}</tr></thead>
          <tbody>${COMPARISON.map(
            ([label, ...cells]) =>
              `<tr><th scope="row">${label}</th>${cells.map((cell, i) => `<td class="rv-${OPTIONS[i].key}" data-label="${OPTIONS[i].name}">${cell}</td>`).join("")}</tr>`,
          ).join("")}</tbody>
        </table></div>`;

// The short answer's three picks.
const picks = `<ul class="rv-picks">
          <li><b>AI receptionist</b><span>Best when you miss calls on a job or after hours, and most callers ask the same few things.</span></li>
          <li><b>Virtual receptionist service</b><span>Best when you want a person on every call but cannot fill a full-time job.</span></li>
          <li><b>In-house receptionist</b><span>Best when there is a full day of calls, visitors and admin, and most callers need judgement.</span></li>
        </ul>`;

// What it cannot do, each with what happens instead.
const LIMITS = [
  ["Complex or emotional calls", "An upset customer, a complaint, or someone worried and wanting reassurance.", "It recognises the call needs a person, takes their details and passes it to you."],
  ["Judgement calls", "Whether to squeeze a job in today, or what to charge for something unusual.", "It takes the details and leaves the decision to you."],
  ["Professional or safety advice", "Diagnosing a fault, or anything clinical, legal or financial.", "It does not give advice. It follows your rule, such as passing the call to you or giving the emergency number you approved."],
  ["Anything it is not set up for", "A question outside the answers you have approved.", "It does not guess. It says someone will get back to them and takes their details."],
  ["Payments", "Deposits, refunds or card details over the phone.", "These belong on a proper payment page, not in a call."],
];

const limits = `<ul class="rv-limits">${LIMITS.map(
  ([title, example, instead]) =>
    `<li><div class="rv-limit"><h3>${title}</h3><p>${example}</p></div><p class="rv-instead"><b>What happens instead</b>${instead}</p></li>`,
).join("")}</ul>`;

const handover = `<div class="rv-handover">
          <p class="rv-tag">How it hands over to a person</p>
          <ol>
            <li><b>It spots the trigger you set</b><span>An urgent job, a complaint, or a question outside its answers.</span></li>
            <li><b>It tells the caller</b><span>A person will deal with it, and it takes their name, number and the reason.</span></li>
            <li><b>You get the details straight away</b><span>As a live call transfer or an instant message, depending on your phone setup.</span></li>
          </ol>
        </div>`;

// The illustrative example: one call, three ways.
const SCENARIO = [
  {
    key: "ai",
    text: "It answers straight away, says it is the business’s AI assistant, confirms Norton is covered and takes the address and the problem. No heating in January matches the urgent rule, so the engineer gets a text with the details and rings back from the van.",
  },
  {
    key: "virtual",
    text: "If the plan covers Friday evenings, a person answers in the business’s name, takes a message and sends it on. Anything beyond the script waits for a call back. If the plan stops at 5:30pm, nobody answers.",
  },
  {
    key: "inhouse",
    text: "If they are still at the desk, they know the diary, can offer a Saturday slot and reassure the caller. If they finished at 5pm, it goes to voicemail.",
  },
];

const scenario = `<div class="rv-scenario">
          <div class="rv-scene">
            <p class="rv-tag">For example</p>
            <p class="rv-scene-text">A heating engineer in Stockton-on-Tees, 5:40pm on a Friday in January, halfway through a boiler service. The phone rings: a homeowner in Norton with no heating.</p>
            <p class="rv-scene-base">With only voicemail, the caller hangs up and rings the next engineer on Google.</p>
          </div>
          <ul class="rv-lanes">${SCENARIO.map(
            (lane) => `<li class="rv-${lane.key}"><h3>${OPTIONS.find((o) => o.key === lane.key).name}</h3><p>${lane.text}</p></li>`,
          ).join("")}</ul>
          <p class="rv-scene-note">An illustrative example, not a real client or a real call.</p>
        </div>`;

// When each one is the better choice.
const FIT = [
  {
    key: "inhouse",
    title: "Choose an in-house receptionist when",
    items: [
      "There is a full working day of calls, visitors and admin at one desk.",
      "Most callers need judgement, or know your team by name.",
      "Customers walk in and need greeting.",
    ],
  },
  {
    key: "virtual",
    title: "Choose a virtual receptionist service when",
    items: [
      "You want a person to answer every call, but not a full-time salary.",
      "Many of your callers would rather not speak to an AI.",
      "You need cover for your own receptionist’s holidays and sick days.",
    ],
  },
  {
    key: "ai",
    title: "Choose an AI receptionist when",
    items: [
      "Most calls are the same few questions: areas, prices, availability.",
      "Calls come in while you are on a job, or after hours.",
      "You want enquiries booked into your calendar, on a small budget.",
    ],
  },
];

const fit = `<div class="rv-fit">${FIT.map(
  (card) => `<div class="rv-${card.key}"><h3>${card.title}</h3><ul>${card.items.map((item) => `<li>${item}</li>`).join("")}</ul></div>`,
).join("")}</div>`;

// What we do differently: facts from /ai-receptionist-middlesbrough and the cost guide.
const WHY = [
  ["Answers you approve", "It is trained on your services, prices, areas and hours, and only says what you have signed off."],
  ["Calls and website chat together", "One set of approved answers, so a website visitor hears what a caller hears."],
  ["Booking, not just messages", "It checks your real availability and books the job in, where your calendar is connected."],
  ["Missed-call text", "If you miss a call on your own phone, it texts the caller to start the booking."],
  ["Handover rules agreed with you", "You decide when a person takes over, and you get the details straight away."],
  ["Tested, then tuned", "Built and tested before launch, then 30 days of reading its conversations and adjusting its answers."],
];

const why = `<dl class="rv-why">${WHY.map(([term, text]) => `<div><dt>${term}</dt><dd>${text}</dd></div>`).join("")}</dl>`;

// The /pricing card for this service, from the same catalogue entry.
const priceCard = `<article class="price-card rv-price-card">
          <div class="price-head"><h3 class="price-name">${service.name}</h3></div>
          <p class="price-amount"><strong>${setup}</strong><span>${service.unit}</span></p>
          <p>${service.description}</p>
          <ul class="tick-list">${service.features.map((f) => `<li>${icon("check")}<span>${f}</span></li>`).join("")}</ul>
          <p class="rv-price-small">Excluding VAT, as on our price list.</p>
        </article>`;

export default articlePage({
  slug: "ai-receptionist-vs-human-receptionist",
  title: "AI Receptionist vs Human Receptionist | Veltra Media",
  description:
    "AI receptionist vs human receptionist vs virtual receptionist service: how each is paid for, what each handles well, the honest limits, and which suits you.",
  shortName: "AI receptionist vs human receptionist",
  kind: "Comparison",
  summary: "AI, in-house and virtual receptionists compared: cost, hours, limits, and when a person is the better choice.",
  eyebrow: "Comparison · AI for local businesses",
  h1: "AI Receptionist vs Human Receptionist vs Virtual Receptionist: Which Suits Your Business?",
  published: "2026-11-20",
  intro: [
    "You are halfway up a ladder, or in the middle of a treatment, and the phone rings. You cannot answer it. The caller does not leave a message; they ring the next business on Google.",
    `<aside class="article-summary rv-answer" aria-labelledby="short-answer-title">
          <p class="eyebrow" id="short-answer-title">The short answer</p>
          <p>If you miss calls because you are busy on a job or with a client, an AI receptionist is usually the cheapest way to make sure every caller gets an answer, at any hour. If your calls need judgement, reassurance or a personal touch, a person is better: a virtual receptionist service if you only need cover, or your own receptionist if there is a full day’s work at the desk.</p>
          ${picks}
        </aside>`,
  ],
  sections: [
    {
      id: "compared",
      toc: "The three options side by side",
      eyebrow: "Side by side",
      heading: "AI receptionist vs human receptionist vs virtual receptionist service",
      body: [
        "A virtual receptionist service, or telephone answering service, is a team at another company who answer your calls in your business name. An AI receptionist is software that answers from information you have approved. Here is how the three compare:",
        comparisonTable,
        `For a sense of scale, the <a href="${ncs}">National Careers Service</a> puts a receptionist’s average salary at £21,000 a year for a starter and £25,000 with experience, for 37 to 40 hours a week, before employer costs. That covers about 40 of the 168 hours in a week. Virtual services are priced in different ways: <a href="${answerPayg}">Answer.co.uk</a>, for example, publishes a live answering price of £2.20 per call plus VAT, with no monthly fee. For what AI plans charge, see our guide to <a href="/resources/ai-receptionist-cost-uk">AI receptionist prices in the UK</a>.`,
      ],
    },
    {
      id: "cant-do",
      toc: "What an AI receptionist can’t do",
      eyebrow: "Honest limits",
      heading: "What an AI receptionist can’t do",
      band: "band-light",
      body: [
        "Do AI receptionists actually work? For routine calls, yes: they answer common questions, take details and pass the enquiry on, at any hour. Can one replace a good receptionist? No. It has no judgement of its own, so a good setup is built around what it should not attempt:",
        limits,
        handover,
        `For how a call runs from start to finish, read <a href="/resources/what-is-an-ai-receptionist">how an AI receptionist handles a call</a>.`,
      ],
    },
    {
      id: "example",
      toc: "One missed call, three ways",
      eyebrow: "An example",
      heading: "One missed call, handled three ways",
      body: [
        scenario,
        `The difference is less about who answers than when the call comes in and what the caller needs. Our guide to <a href="/resources/ai-receptionist-for-trades-teesside">AI receptionists for Teesside trades</a> goes into more detail.`,
      ],
    },
    {
      id: "better-choice",
      toc: "When a person is the better choice",
      eyebrow: "A fair choice",
      heading: "When a human or virtual receptionist is the better choice",
      band: "band-light",
      body: [
        "An AI receptionist is not right for every business. A person is the better choice when the call itself is the service: reassurance, judgement or a relationship.",
        fit,
        `They are not either-or. One sensible setup is a person by day and an AI for evenings, weekends and busy moments; our guide to <a href="/resources/ai-receptionist-for-clinics">AI receptionists for dental and beauty clinics</a> shows how that split can work. And if you already answer almost every call, you may not need any of them.`,
      ],
    },
    {
      id: "why-veltra",
      toc: "Why Veltra Media",
      eyebrow: "Why Veltra Media",
      heading: "How we set up an AI receptionist",
      body: [
        "The software is the easy part; the setup decides whether it helps:",
        why,
        `We are based in Middlesbrough and set these up for businesses in Stockton-on-Tees, Redcar, Billingham, Hartlepool and <a href="/areas">across the Tees Valley</a>.`,
      ],
    },
    {
      id: "price",
      toc: "Price and what’s included",
      eyebrow: "Our price",
      heading: "Price and what’s included",
      band: "band-light",
      body: [
        `<div class="rv-price">
          <div class="rv-price-copy">
            <p>Our <a href="/ai-receptionist-middlesbrough">AI receptionist for local businesses</a> is ${setup} setup, excluding VAT. The AI provider charges for usage, which we pass on at cost with no mark-up, and the expected monthly figure is confirmed in writing before work starts.</p>
            <p>It is also part of the ${PACKAGE.link} at ${gbp(PACKAGE.price)}, with a website, local SEO and booking automation${PACKAGE.plusExtras}. It sits beside our other services on <a href="/pricing">the Veltra Media price list</a>.</p>
          </div>
          ${priceCard}
        </div>`,
      ],
    },
    {
      id: "faq",
      toc: "Questions before you decide",
      eyebrow: "Before you decide",
      heading: "Questions before you decide",
      body: [],
      faq: [
        {
          q: "Will my callers be put off by an AI?",
          a: "<p>Some may be. It says it is an AI assistant at the start, answers their question and takes their details, which is more than voicemail does. If most of your callers would rather speak to a person, a virtual receptionist service may suit you better.</p>",
        },
        {
          q: "Is it cheaper than a virtual receptionist service?",
          a: `<p>It depends on your call volume and how the service charges. Ours is ${setup} setup, excluding VAT, with usage at cost, confirmed in writing before work starts; a per-call service charges for every call. Count your calls for two weeks and compare like for like.</p>`,
        },
        {
          q: "Can I use it alongside my receptionist?",
          a: "<p>Yes. Calls can be forwarded to it when nobody answers or outside your hours, so it covers breaks, busy moments, evenings and weekends. The phone setup supported for you is confirmed in writing first.</p>",
        },
        {
          q: "Do I keep my phone number?",
          a: "<p>Usually, yes. Calls are forwarded to it, so customers keep ringing the number they already have. If you miss a call on your own phone, it can text the caller to start the booking.</p>",
        },
        {
          q: "What if it gets something wrong?",
          a: "<p>It only gives answers you have approved, and anything outside them goes to you rather than being guessed. In the first 30 days we read its conversations and adjust its answers, so mistakes are caught early.</p>",
        },
      ],
    },
  ],
  sources: {
    heading: "Sources (checked 20 November 2026)",
    items: [
      { href: ncs, label: "National Careers Service: Receptionist job profile" },
      { href: answerPayg, label: "Answer.co.uk: Pay-as-you-go call answering service" },
    ],
  },
  closing: {
    heading: "Not sure which option fits your business?",
    body: "Tell us how calls reach you now, roughly how many you miss and when. We will tell you plainly whether an AI receptionist, a person or a mix of both would suit you, including when the answer is not something we sell.",
    button: "Talk it through with us",
    href: "/contact",
  },
  readingLayout: true,
  bodyClass: "page-rv",
});
