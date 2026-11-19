// Local facts on this page are listed in docs/seo/owner-todo.md under
// "Verify before relying on it". Veltra Media has no premises here.
import { price } from "../article-page.js";
import { areaPage } from "../area-page.js";

// "AI receptionist in Stockton-on-Tees": the .t-spot question and .t-strip in assets/styles.css.
const coverage = `<div class="t-spot">
          <div class="t-q"><small>The question it hears most</small><span>“Do you come out to Ingleby Barwick?”</span></div>
          <div class="t-a">
            <div><span class="t-mk t-y"><svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#071313" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4L19 6"/></svg></span><div><b>If it is on your list</b><p>It says yes, then takes the job details.</p></div></div>
            <div><span class="t-mk t-n"><svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6 6 18"/></svg></span><div><b>If it is not</b><p>It says so plainly, and still takes their details for you to decide.</p></div></div>
          </div>
        </div>`;
const uses = `<ul class="t-strip">
          <li><strong>Trades</strong><span>Takes the job, the street and how urgent it is, so you can plan your day across the borough.</span></li>
          <li><strong>Salons and clinics</strong><span>Offers free appointment times where it is connected to your calendar.</span></li>
          <li><strong>Billingham contractors</strong><span>Takes a site manager’s quote request: the work, the site and the deadline.</span></li>
        </ul>`;

// "Local SEO in Stockton-on-Tees and Billingham": the .x-dec rows in assets/styles.css.
const searches = [
  {
    when: "a Norton homeowner searches “boiler repair near me”",
    what: "Showing up in Maps",
    text: "Google weighs distance and relevance. You cannot move, so your profile must be complete and accurate.",
  },
  {
    when: "you work from a van, not a shop, and cover Thornaby, Billingham and Yarm",
    what: "Service areas on your profile",
    text: "Set it up as a service-area business: your address stays hidden and you list only the places you cover.",
  },
  {
    when: "someone in Yarm is comparing three firms on the map",
    what: "Genuine reviews",
    text: "Steady reviews from real customers, each with a short reply, help with prominence and their choice.",
  },
];
const searchRows = `<ul class="x-dec">${searches
  .map((item) => `<li><div class="x-if"><b>If</b>${item.when}</div><div class="x-arrow" aria-hidden="true"></div><div class="x-then"><strong>${item.what}</strong><span>${item.text}</span></div></li>`)
  .join("")}</ul>`;

export default areaPage({
  path: "/web-design-stockton-on-tees",
  title: "Web Design Stockton-on-Tees & Billingham | Veltra Media",
  description:
    "Web design and local SEO for businesses in Stockton-on-Tees and Billingham, from Norton to Thornaby. Published prices from £99 and projects run online.",
  areaServed: ["Stockton-on-Tees", "Billingham"],
  breadcrumbName: "Stockton-on-Tees & Billingham",
  serviceName: "Web design in Stockton-on-Tees and Billingham",
  serviceType: "Web design",
  eyebrow: "Stockton-on-Tees · Billingham · Norton · Thornaby",
  h1: "Web design in Stockton-on-Tees and Billingham",
  lede: "Websites for service businesses across the Borough of Stockton-on-Tees, from the town centre out to Norton, Thornaby and Billingham. Veltra Media is based in Middlesbrough and runs Stockton projects online.",
  mapAlt:
    "A simplified map of the Tees Valley with Stockton-on-Tees and Billingham marked beside Middlesbrough, Redcar and Hartlepool.",
  sections: [
    {
      eyebrow: "How Stockton searches",
      heading: "People in the borough search with the name of their own patch.",
      body: [
        "Someone in the town centre types “electrician Stockton”, someone in Ingleby Barwick types Ingleby Barwick, and someone in Thornaby may never use the word Stockton at all.",
        "Plenty of searches carry no town at all: “boiler repair near me”, typed on a phone. For those, Google leans on where the searcher is and on your Google Business Profile, so the website and the profile need to describe the same areas in the same words.",
        "Stockton and Middlesbrough sit next to each other on the Tees, and many customers will book from either side of the river. If you take work in both, say so plainly.",
      ],
    },
    {
      eyebrow: "Who we build for here",
      heading: "Borough businesses that live on phone calls and bookings.",
      band: "band-light",
      body: [
        "We do not name clients here. Our websites suit businesses like these:",
        `<ul>
          <li>Plumbers, electricians, roofers and joiners covering estates from Hartburn and Fairfield to Ingleby Barwick, where most work starts with a phone call.</li>
          <li>Salons, barbers, nail technicians and clinics that need online booking more than a brochure.</li>
          <li>Cafés, takeaways and venues in the town centre, where opening hours and a menu matter more than anything clever.</li>
        </ul>`,
      ],
    },
    {
      id: "billingham",
      eyebrow: "Billingham",
      heading: "Web design in Billingham, a town with its own name in search.",
      body: [
        "Billingham is part of the Borough of Stockton-on-Tees, but its customers do not search as if it were. They type “hairdresser Billingham” or “boiler repair Billingham”, and a site that only says Stockton can miss them.",
        "Billingham grew up around the chemical works that ICI ran there for most of the twentieth century, and process and engineering firms still work around the town. A contractor serving those sites needs a different website from a salon’s: the work you do, your accreditations and a quick way for a site manager to ask for a quote.",
        "For businesses serving households, use the names customers use: the town centre, near Billingham Forum, or villages just outside such as Wolviston and Cowpen Bewley, wherever they are true.",
      ],
    },
    {
      eyebrow: "What the site needs",
      heading: "What a Stockton website needs before Google shows it to the right people.",
      band: "band-light",
      body: [
        `<ul>
          <li>A service area that names real places you cover, such as Stockton town centre, Norton, Hartburn, Thornaby, Ingleby Barwick, Eaglescliffe and Yarm. Leave out anywhere you would turn work down.</li>
          <li>Billingham named on its own if you work there.</li>
          <li>A phone button and a short form near the top of every page on a phone.</li>
          <li>The same business name, number and areas on the site and on your Google Business Profile.</li>
        </ul>`,
        `Our page on <a href="/web-design-middlesbrough">web design packages for Middlesbrough and nearby towns</a> explains what each build includes. To be found more often, add <a href="/local-seo-middlesbrough">local SEO for Stockton and the rest of Teesside</a> and <a href="/google-business-profile">a properly set-up Google Business Profile</a>. If you miss calls while you are on a job, <a href="/ai-receptionist-middlesbrough">an AI receptionist can answer and take the details</a>, and <a href="/crm-booking-automation">booking reminders and quote follow-up</a> keep the work moving once it is in.`,
      ],
    },
    {
      eyebrow: "AI receptionist in Stockton-on-Tees",
      heading: "An AI receptionist that knows which parts of the borough you cover",
      body: [
        "In the Borough of Stockton-on-Tees, customers name their own patch: Thornaby, Ingleby Barwick, Norton, Yarm or Billingham. The first thing many callers ask is whether you come out to them. An AI receptionist answers that correctly every time, from the list of areas you give it.",
        coverage,
        uses,
        `<p class="t-close">Setup is ${price("ai-receptionist-website-chat")}, with usage passed on at cost. Salons and clinics can read <a href="/resources/ai-receptionist-for-clinics">AI receptionist for dental, beauty and aesthetics clinics</a>.</p>`,
      ],
    },
    {
      eyebrow: "How we work with you",
      heading: "Based in Middlesbrough, working with Stockton businesses online.",
      band: "band-light",
      body: [
        "Veltra Media has no office in Stockton or Billingham. We are based in Middlesbrough and work across the Tees Valley. Most projects run online: a video call, a written proposal with a fixed price, drafts to check, then launch.",
        `Every package has a price before we talk: <a href="/pricing">see the full price list</a>. If you already have a site and are unsure what is holding it back, <a href="/free-website-audit">ask for a free website audit</a> first.`,
      ],
    },
    {
      eyebrow: "Search and Maps",
      // .x-nw keeps the hyphenated town name on one line.
      heading: 'Local SEO in <span class="x-nw">Stockton-on-Tees</span> and Billingham',
      body: [
        "Local SEO across the borough means matching the patch a customer searches from. Three everyday searches show how.",
        searchRows,
        `All three are covered by <a href="/local-seo-middlesbrough">our local SEO service</a>, alongside service and area pages and local schema. Only need the profile sorted? See <a href="/google-business-profile">Google Business Profile setup on its own</a>.`,
      ],
    },
  ],
  faqs: [
    {
      q: "Do you have an office in Stockton-on-Tees?",
      a: "<p>No. We are based in Middlesbrough, with no premises in Stockton or Billingham, and work with businesses across the borough online. We can meet in person around Teesside when that helps.</p>",
    },
    {
      q: "Should my website say Stockton or Stockton-on-Tees?",
      a: "<p>Both. Most customers type “Stockton”, but the full name is the official one. Use it in your page title and the short form elsewhere.</p>",
    },
    {
      q: "I’m based in Billingham. Do I need a separate Billingham page?",
      a: "<p>Not at first. If Billingham is your main market, lead with it on your homepage and in your Google Business Profile. A separate page earns its place only when you have Billingham-specific detail to put on it.</p>",
    },
    {
      q: "Can one website cover Thornaby and Ingleby Barwick too?",
      a: "<p>Yes. Both are in the same borough, on the south bank of the Tees. Name them in your service area and, if much of your work comes from them, where you describe recent jobs.</p>",
    },
    {
      q: "How long does a new website take?",
      a: "<p>Around seven working days for a one-page site, or ten to fifteen for up to five pages, counted from content approval.</p>",
    },
  ],
  services: {
    heading: "Services that help a Stockton business get found",
    items: [
      {
        href: "/web-design-middlesbrough",
        label: "Website packages in full",
        text: "What each web design package includes and how long it takes.",
      },
      {
        href: "/local-seo-middlesbrough",
        label: "Local SEO",
        text: "Show up more often in Search and Maps across Stockton and Billingham.",
      },
      {
        href: "/google-business-profile",
        label: "Google Business Profile",
        text: "Service areas set to the towns you really cover.",
      },
      {
        href: "/ai-receptionist-middlesbrough",
        label: "AI receptionist",
        text: "Calls you miss on a job answered, with the details passed on.",
      },
    ],
  },
  areas: {
    heading: "Other areas we cover",
    items: [
      {
        href: "/web-design-redcar",
        label: "Redcar",
        text: "Websites for a seaside town with visitors and residents to serve.",
      },
      {
        href: "/web-design-hartlepool",
        label: "Hartlepool",
        text: "North of the Tees, from the Headland to Seaton Carew.",
      },
      {
        href: "/web-design-teesside",
        label: "Teesside and the Tees Valley",
        text: "One website for a business working across several towns.",
      },
      {
        href: "/areas",
        label: "All areas",
        text: "Every town we work in, on one page.",
      },
    ],
  },
  closing: {
    heading: "Want to know what your site is missing in Stockton searches?",
    body: "Tell us what you do and which parts of the borough you cover. We will reply with what to fix first and the package that fits, with no obligation.",
  },
});
