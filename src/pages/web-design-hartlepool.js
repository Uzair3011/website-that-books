// Local facts on this page are listed in docs/seo/owner-todo.md under
// "Verify before relying on it". Veltra Media has no premises here.
import { areaPage } from "../area-page.js";
import { icon } from "../site.js";

// "AI receptionist in Hartlepool": the .t-chat phone and checklist in assets/styles.css.
const chat = `<div class="t-chat">
          <figure class="t-phone" aria-label="Illustrative example of an AI receptionist conversation" style="margin:0">
            <div class="t-ex"><span>Incoming call</span><b>Illustrative example</b></div>
            <p class="t-msg t-in"><small>Caller</small>Do you cover Seaton Carew? I’m in TS25.</p>
            <p class="t-msg t-out"><small>AI assistant</small>Hi, I’m the AI assistant. Yes, Seaton Carew and TS25 are covered. What do you need doing?</p>
            <p class="t-msg t-in"><small>Caller</small>My car won’t start. I’m at home.</p>
            <p class="t-msg t-out"><small>AI assistant</small>Thanks. I’ll take your name and number and pass this straight on, so you get a call back.</p>
          </figure>
          <div class="t-needs"><h3>What it needs from you</h3><p>Three things, written once and changed whenever you like:</p>
            <ol><li>The parts of town and postcodes you cover, such as TS24, TS25 and TS26</li><li>Your prices, or how you price a job</li><li>When a call should come straight to you</li></ol></div>
        </div>`;

// "Local SEO in Hartlepool": .rl-cards with a .card-icon each (.l-icons in assets/styles.css).
const localSeo = [
  {
    icon: "pin",
    title: "Service areas that say Hartlepool",
    text: "With no shop, set your Google Business Profile up as a service-area business: the address stays hidden and you list the parts of town you cover, such as the Headland and Seaton Carew.",
  },
  {
    icon: "search",
    title: "Found in Maps nearby",
    text: 'Google measures distance from the searcher. Someone at the Marina typing <span class="rl-quote">“electrician near me”</span> sees nearby firms that clearly cover that part of town.',
  },
  {
    icon: "star",
    title: "Reviews from real jobs",
    text: "Ask every customer, not only the happy ones, and reply to each review. Google counts reviews towards prominence, and forbids offering anything in return.",
  },
];
const localSeoCards = `<ul class="rl-cards l-icons">${localSeo
  .map((item) => `<li><span class="card-icon" aria-hidden="true">${icon(item.icon)}</span><h3>${item.title}</h3><p>${item.text}</p></li>`)
  .join("")}</ul>`;

export default areaPage({
  path: "/web-design-hartlepool",
  title: "Web Design Hartlepool | Websites & Local SEO | Veltra Media",
  description:
    "Web design and SEO for Hartlepool businesses, from the Headland and the Marina to Seaton Carew. Published prices from £99, from a Tees Valley studio.",
  areaServed: ["Hartlepool"],
  breadcrumbName: "Hartlepool",
  serviceName: "Web design and local SEO in Hartlepool",
  serviceType: ["Web design", "Local SEO"],
  eyebrow: "Hartlepool · the Headland · Seaton Carew · Tees Valley",
  h1: "Web design in Hartlepool for local businesses",
  lede: "Websites and local SEO for Hartlepool businesses, from the Headland and the Marina to Seaton Carew. Veltra Media is based in Middlesbrough, works across the Tees Valley and runs Hartlepool projects online.",
  mapAlt:
    "A simplified map of the Tees Valley with Hartlepool marked on the coast, north of the Tees.",
  sections: [
    {
      eyebrow: "How Hartlepool searches",
      heading: "Hartlepool customers search for Hartlepool, not Teesside.",
      body: [
        "Hartlepool is its own borough, north of the Tees, and one of the five council areas in the Tees Valley Combined Authority, alongside Darlington, Middlesbrough, Redcar and Cleveland, and Stockton-on-Tees. It was historically part of County Durham, and plenty of people here would not call it Teesside, so a site that only says “Teesside” can read as if written for somewhere else.",
        "So the town name does the work. Customers type “roofer Hartlepool”, “nails Hartlepool”, or the service with “near me”, and Google weighs how close you are and how clearly your site and profile say Hartlepool. Someone searching “SEO Hartlepool” is usually an owner who wants that to happen for their own business.",
        "The town also draws customers from just over the boundary, from County Durham places up the coast such as Blackhall and Peterlee.",
      ],
    },
    {
      eyebrow: "Who we can help",
      heading: "The Hartlepool businesses a clear website helps most.",
      band: "band-light",
      body: [
        "We are not going to list Hartlepool clients we do not have. These are the businesses this kind of website is designed for:",
        `<ul>
          <li>Trades and home improvement firms working the estates, from Owton Manor and Rift House to Clavering and Throston.</li>
          <li>Hairdressers, barbers and beauty businesses that need people to book without ringing.</li>
          <li>Cafés, restaurants and bars around the Marina and along the front at Seaton Carew.</li>
          <li>Tutors, childminders, cleaners and mobile mechanics who work from home and cover the whole town.</li>
        </ul>`,
        "Visitors come for the National Museum of the Royal Navy and HMS Trincomalee at the Marina, and for the beach at Seaton Carew. If you serve them as well as locals, your site has to make sense to someone who has never been to Hartlepool before.",
      ],
    },
    {
      eyebrow: "What the site needs",
      heading: "Local search basics for a Hartlepool website.",
      body: [
        `<ul>
          <li>The parts of town you cover, named the way locals say them: the Headland, the town centre and Middleton Grange, West Park, Seaton Carew, and villages such as Hart, Greatham and Elwick.</li>
          <li>Postcodes for customers checking whether you come to them. TS24, TS25 and TS26 cover most of the town.</li>
          <li>“Tees Valley” rather than “Teesside” whenever you describe a wider area you work in.</li>
          <li>A Google Business Profile whose service areas, name and phone number match the website exactly.</li>
        </ul>`,
        `What goes into each build is set out on <a href="/web-design-middlesbrough">our main web design page</a>. For SEO in Hartlepool, <a href="/local-seo-middlesbrough">local SEO for Hartlepool businesses</a> and <a href="/google-business-profile">Google Business Profile setup and optimisation</a> work on how often you appear in Search and Maps. If the phone rings while you are up a ladder, <a href="/ai-receptionist-middlesbrough">an AI receptionist can take the call and the details</a>, and <a href="/crm-booking-automation">follow-up automation for quotes and bookings</a> chases the ones that go quiet.`,
      ],
    },
    {
      eyebrow: "AI receptionist in Hartlepool",
      heading: "An AI receptionist for Hartlepool businesses that work on their own",
      band: "band-light",
      body: [
        "Many Hartlepool businesses are one person: a mobile mechanic, a cleaner, a childminder, a tradesperson working the estates. When you are working, nobody answers. An AI receptionist picks up, answers the questions you hear every week, and sends you the details to call back.",
        chat,
        `<p class="t-close">For more on how it works for trades, read <a href="/resources/ai-receptionist-for-trades-teesside">AI receptionist for trades in Teesside</a>.</p>`,
      ],
    },
    {
      eyebrow: "How we work",
      heading: "Working with a Middlesbrough studio from Hartlepool.",
      body: [
        "We have no office in Hartlepool and do not claim one. Veltra Media is based in Middlesbrough. Hartlepool projects run online: a first call, a written scope at a fixed price, drafts for you to check, then launch.",
        `Prices are published, not hidden behind a call: <a href="/pricing">our website and SEO prices</a>. For a second opinion on the site you already have, <a href="/free-website-audit">get a free audit of your website</a>.`,
      ],
    },
    {
      eyebrow: "Search and Maps",
      heading: "Local SEO in Hartlepool",
      band: "band-light",
      body: [
        "Local SEO decides whether a Hartlepool business turns up when someone nearby searches Google or Google Maps. For most firms here, three things matter.",
        localSeoCards,
        `We set up all three through <a href="/local-seo-middlesbrough">our local SEO service</a>; if only the profile needs work, <a href="/google-business-profile">our Google Business Profile setup</a> covers it.`,
      ],
    },
  ],
  faqs: [
    {
      q: "Should my website say Hartlepool, Teesside or Tees Valley?",
      a: "<p>Hartlepool first, always. Use “Tees Valley” when you need a name for the wider area you cover, and do not rely on “Teesside”, which many Hartlepool customers would not use for their own town.</p>",
    },
    {
      q: "Do you have an office in Hartlepool?",
      a: "<p>No. Veltra Media is based in Middlesbrough and has no premises in Hartlepool. We work with Hartlepool businesses online, and can meet in person around Teesside if you prefer.</p>",
    },
    {
      q: "I get customers from Peterlee and Blackhall too. Can the site mention them?",
      a: "<p>Yes, if you genuinely work there. Name them in your service area and on your Google Business Profile. They are in County Durham rather than the Tees Valley, so it is worth saying plainly that you travel up the coast.</p>",
    },
    {
      q: "Can you help with SEO in Hartlepool if my website is already fine?",
      a: "<p>Yes. Local SEO and Google Business Profile optimisation can be bought without a new website. We check what Google understands about your business and where you work, then fix the gaps. Nobody can guarantee a position in Google.</p>",
    },
    {
      q: "What does a new website cost for a Hartlepool business?",
      a: "<p>The same as anywhere else we work: a one-page site for £99 and a website of up to five pages for £179, excluding VAT, with larger sites quoted in writing.</p>",
    },
  ],
  services: {
    heading: "More ways to win Hartlepool enquiries",
    items: [
      {
        href: "/google-business-profile",
        label: "Google Business Profile",
        text: "A profile that says Hartlepool clearly and matches your site.",
      },
      {
        href: "/local-seo-middlesbrough",
        label: "Local SEO",
        text: "Work on how often you appear for Hartlepool searches.",
      },
      {
        href: "/web-design-middlesbrough",
        label: "What a website includes",
        text: "Each package, its timeline and what you own at the end.",
      },
      {
        href: "/ai-receptionist-middlesbrough",
        label: "AI receptionist",
        text: "Missed calls answered while you are with a customer.",
      },
    ],
  },
  areas: {
    heading: "Nearby areas we cover",
    items: [
      {
        href: "/web-design-stockton-on-tees",
        label: "Stockton-on-Tees and Billingham",
        text: "Just south, with Billingham covered on the same page.",
      },
      {
        href: "/web-design-redcar",
        label: "Redcar",
        text: "Across the river mouth, on the Redcar and Cleveland coast.",
      },
      {
        href: "/web-design-teesside",
        label: "The wider Tees Valley",
        text: "If your business covers more than one town.",
      },
      {
        href: "/areas",
        label: "Areas we serve",
        text: "Every town we cover, in one list.",
      },
    ],
  },
  closing: {
    heading: "Find out what is stopping Hartlepool customers getting in touch.",
    body: "Tell us about your business and the parts of town you cover. We will reply with a practical first step and the package that fits, and you can decide from there.",
  },
});
