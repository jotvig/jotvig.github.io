// Echo Panel, simulation edition. A synthetic audience answers an ad question.
// Every person is generated here from a seed, and every answer comes from rules over
// that person's traits and the ad's details. No AI model, no real people, no real
// customer data, no network calls.

import { mulberry32 } from "./prng";

/* ------------------------------------------------------------------ */
/* Vocabulary                                                          */
/* ------------------------------------------------------------------ */

export type Category =
  | "fitness"
  | "food"
  | "tech"
  | "finance"
  | "travel"
  | "sports"
  | "family"
  | "auto"
  | "beauty"
  | "gaming"
  | "home"
  | "grocery";

export type Channel = "billboard" | "ctv" | "social" | "search" | "news" | "podcast" | "radio";
export type Region = "west" | "midwest" | "south" | "northeast" | "canada";
export type Stance = "would_act" | "already_customer" | "try_later" | "maybe" | "not_relevant" | "would_not" | "put_off";

/** Most positive to most negative. The order is the scale round 2 moves along. */
export const STANCES: { id: Stance; label: string; meaning: string }[] = [
  { id: "would_act", label: "Would act on it", meaning: "Would buy, visit, sign up or switch now" },
  { id: "already_customer", label: "Already a customer", meaning: "Already pays for this kind of thing, so the ad changes little" },
  { id: "try_later", label: "Interested, not now", meaning: "Wants it, but timing or budget is wrong" },
  { id: "maybe", label: "Depends on the detail", meaning: "One named, checkable detail would decide it" },
  { id: "not_relevant", label: "Doesn't apply to me", meaning: "Not aimed at them, or would never reach them" },
  { id: "would_not", label: "Not for me", meaning: "Would see it; it changes nothing" },
  { id: "put_off", label: "Turned off by it", meaning: "The ad itself lowers their view of the brand" },
];

export const STANCE_LABEL = Object.fromEntries(STANCES.map((s) => [s.id, s.label])) as Record<Stance, string>;
const STANCE_INDEX = Object.fromEntries(STANCES.map((s, i) => [s.id, i])) as Record<Stance, number>;

export const CATEGORY_LABEL: Record<Category, string> = {
  fitness: "Fitness",
  food: "Fast food",
  tech: "Tech",
  finance: "Banking",
  travel: "Travel",
  sports: "Sports",
  family: "Family",
  auto: "Cars",
  beauty: "Beauty",
  gaming: "Gaming",
  home: "Home",
  grocery: "Groceries",
};

const CATEGORY_NOUN: Record<Category, string> = {
  fitness: "gyms and working out",
  food: "fast food",
  tech: "gadgets",
  finance: "switching banks",
  travel: "travel",
  sports: "sports",
  family: "family gear",
  auto: "cars",
  beauty: "skincare",
  gaming: "gaming",
  home: "smart-home stuff",
  grocery: "grocery apps",
};

export const CHANNEL_LABEL: Record<Channel, string> = {
  billboard: "Billboards and screens",
  ctv: "Streaming TV",
  social: "Social feeds",
  search: "Search results",
  news: "News sites",
  podcast: "Podcasts",
  radio: "Radio",
};

const CHANNEL_PHRASE: Record<Channel, string> = {
  billboard: "on a screen near work",
  ctv: "in the middle of a show",
  social: "in my feed",
  search: "when I'm searching",
  news: "on a news site",
  podcast: "in a podcast",
  radio: "on the radio",
};

/** How pushy the format feels. Interruptive formats annoy more people. */
const INTRUSIVENESS: Record<Channel, number> = {
  ctv: 0.62,
  social: 0.46,
  radio: 0.36,
  billboard: 0.22,
  news: 0.3,
  podcast: 0.26,
  search: 0.16,
};

export const REGION_LABEL: Record<Region, string> = {
  west: "US West",
  midwest: "US Midwest",
  south: "US South",
  northeast: "US Northeast",
  canada: "Canada",
};

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

export interface Persona {
  id: string;
  name: string;
  gender: "female" | "male";
  age: number;
  city: string;
  region: Region;
  occupation: string;
  incomeK: number;
  kids: boolean;
  interests: Category[];
  channels: Channel[];
  /** Shopping for this in the next few months. */
  inMarket: Category | null;
  /** Kinds of product they already pay for. */
  uses: Category[];
  /** 0 = price doesn't matter, 1 = every dollar counts. */
  priceSensitivity: number;
  /** 0 = hates ads, 1 = doesn't mind them. */
  adTolerance: number;
  /** How much the group's lean sways them in round 2. */
  conformity: number;
  bio: string;
}

const CITIES: { name: string; region: Region; tilt: number }[] = [
  { name: "Seattle", region: "west", tilt: 1.2 },
  { name: "Portland", region: "west", tilt: 1.0 },
  { name: "Denver", region: "west", tilt: 1.08 },
  { name: "Phoenix", region: "west", tilt: 0.94 },
  { name: "Los Angeles", region: "west", tilt: 1.05 },
  { name: "San Diego", region: "west", tilt: 1.08 },
  { name: "Salt Lake City", region: "west", tilt: 0.98 },
  { name: "Chicago", region: "midwest", tilt: 1.02 },
  { name: "Minneapolis", region: "midwest", tilt: 1.04 },
  { name: "Detroit", region: "midwest", tilt: 0.85 },
  { name: "Columbus", region: "midwest", tilt: 0.95 },
  { name: "Kansas City", region: "midwest", tilt: 0.93 },
  { name: "Milwaukee", region: "midwest", tilt: 0.9 },
  { name: "Austin", region: "south", tilt: 1.08 },
  { name: "Atlanta", region: "south", tilt: 0.98 },
  { name: "Miami", region: "south", tilt: 0.92 },
  { name: "Nashville", region: "south", tilt: 0.98 },
  { name: "Charlotte", region: "south", tilt: 1.0 },
  { name: "Houston", region: "south", tilt: 0.97 },
  { name: "Tampa", region: "south", tilt: 0.92 },
  { name: "New York", region: "northeast", tilt: 1.12 },
  { name: "Boston", region: "northeast", tilt: 1.15 },
  { name: "Philadelphia", region: "northeast", tilt: 0.98 },
  { name: "Pittsburgh", region: "northeast", tilt: 0.92 },
  { name: "Baltimore", region: "northeast", tilt: 0.95 },
  { name: "Calgary", region: "canada", tilt: 1.05 },
  { name: "Toronto", region: "canada", tilt: 1.02 },
  { name: "Vancouver", region: "canada", tilt: 1.02 },
  { name: "Montréal", region: "canada", tilt: 0.92 },
  { name: "Halifax", region: "canada", tilt: 0.88 },
  { name: "Winnipeg", region: "canada", tilt: 0.9 },
  { name: "Edmonton", region: "canada", tilt: 1.0 },
  { name: "Ottawa", region: "canada", tilt: 1.02 },
];

const OCCUPATIONS: { title: string; minAge: number; maxAge: number; incomeK: number; leans: Category[] }[] = [
  { title: "student", minAge: 18, maxAge: 25, incomeK: 16, leans: ["gaming", "food", "tech"] },
  { title: "barista", minAge: 18, maxAge: 34, incomeK: 30, leans: ["food", "beauty"] },
  { title: "warehouse associate", minAge: 19, maxAge: 55, incomeK: 38, leans: ["sports", "gaming"] },
  { title: "rideshare driver", minAge: 21, maxAge: 64, incomeK: 36, leans: ["auto", "food"] },
  { title: "retail manager", minAge: 24, maxAge: 60, incomeK: 52, leans: ["family", "beauty"] },
  { title: "nurse", minAge: 23, maxAge: 63, incomeK: 78, leans: ["fitness", "family"] },
  { title: "paramedic", minAge: 22, maxAge: 58, incomeK: 58, leans: ["fitness", "sports"] },
  { title: "teacher", minAge: 23, maxAge: 64, incomeK: 62, leans: ["family", "travel"] },
  { title: "electrician", minAge: 20, maxAge: 63, incomeK: 66, leans: ["auto", "home", "sports"] },
  { title: "mechanic", minAge: 19, maxAge: 63, incomeK: 50, leans: ["auto", "sports"] },
  { title: "chef", minAge: 21, maxAge: 60, incomeK: 46, leans: ["food", "grocery"] },
  { title: "graphic designer", minAge: 22, maxAge: 55, incomeK: 60, leans: ["tech", "beauty"] },
  { title: "marketing coordinator", minAge: 22, maxAge: 45, incomeK: 56, leans: ["beauty", "travel"] },
  { title: "data analyst", minAge: 22, maxAge: 55, incomeK: 82, leans: ["tech", "finance"] },
  { title: "software developer", minAge: 22, maxAge: 60, incomeK: 120, leans: ["tech", "gaming", "fitness"] },
  { title: "accountant", minAge: 23, maxAge: 64, incomeK: 76, leans: ["finance", "family"] },
  { title: "project manager", minAge: 26, maxAge: 62, incomeK: 98, leans: ["travel", "fitness"] },
  { title: "physiotherapist", minAge: 25, maxAge: 62, incomeK: 84, leans: ["fitness", "sports"] },
  { title: "real estate agent", minAge: 25, maxAge: 66, incomeK: 88, leans: ["home", "auto"] },
  { title: "small-business owner", minAge: 28, maxAge: 70, incomeK: 105, leans: ["finance", "auto", "home"] },
  { title: "lawyer", minAge: 27, maxAge: 68, incomeK: 165, leans: ["travel", "auto", "finance"] },
  { title: "stay-at-home parent", minAge: 25, maxAge: 50, incomeK: 0, leans: ["family", "grocery", "home"] },
  { title: "retiree", minAge: 64, maxAge: 84, incomeK: 48, leans: ["travel", "home", "finance"] },
];

const FEMALE = ["Avery", "Priya", "Hannah", "Lena", "Sofia", "Mei", "Elena", "Aisha", "Grace", "Chloe", "Nina", "Simran", "Zoe", "Maya", "Leila", "Ines", "Rosa", "Tara", "Keiko", "Ruth", "Camila", "Jada", "Noor", "Freya", "Megan", "Dana", "Olivia", "Harper", "Amara", "Beatriz", "Claire", "Yasmin"];
const MALE = ["Jordan", "Mateo", "Kofi", "Ravi", "Owen", "Darius", "Noah", "Liam", "Tariq", "Marcus", "Ethan", "Diego", "Hiro", "Caleb", "Jonah", "Arjun", "Malik", "Felix", "Andre", "Theo", "Samuel", "Rohan", "Luca", "Isaac", "Victor", "Wes", "Dmitri", "Kenji", "Omar", "Gabe", "Hugo", "Elliot"];
const LAST = ["Bennett", "Okafor", "Lindqvist", "Morales", "Chen", "Patel", "Dubois", "Haddad", "Novak", "Reyes", "Sato", "Walsh", "Kaur", "Ferreira", "Ibrahim", "Larsen", "Grant", "Mendes", "Park", "Quinn", "Whitaker", "Abara", "Costa", "Fischer", "Nakamura", "Osei", "Brennan", "Delgado", "Holm", "Ivanova", "Joshi", "Kowalski", "Laurent", "Mbeki", "Nguyen", "O'Leary", "Petrov", "Rasmussen", "Silva", "Tran"];
const CATEGORIES: Category[] = ["fitness", "food", "tech", "finance", "travel", "sports", "family", "auto", "beauty", "gaming", "home", "grocery"];
const CHANNELS: Channel[] = ["billboard", "ctv", "social", "search", "news", "podcast", "radio"];

export const PANEL_SEED = 1020;
export const PANEL_SIZE = 720;

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export function generatePanel(seed = PANEL_SEED, size = PANEL_SIZE): Persona[] {
  const rand = mulberry32(seed);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
  const used = new Set<string>();
  const people: Persona[] = [];

  for (let i = 0; i < size; i++) {
    const gender: Persona["gender"] = rand() < 0.5 ? "female" : "male";
    // An adult age curve: more people in their 20s to 50s, a tail of retirees.
    const age = Math.round(18 + 66 * Math.pow(rand(), 1.25));
    const jobs = OCCUPATIONS.filter((o) => age >= o.minAge && age <= o.maxAge);
    const job = pick(jobs);
    const city = pick(CITIES);

    let name = "";
    do name = `${pick(gender === "female" ? FEMALE : MALE)} ${pick(LAST)}`;
    while (used.has(name));
    used.add(name);

    const kids = age >= 26 && age <= 58 && rand() < (job.title === "stay-at-home parent" ? 1 : 0.42);
    // Household income: the job, the city, and a long upper tail (a partner's income, savings)
    // for people old enough to have one. Students and young workers stay on their own income.
    const household = job.incomeK === 0 ? 55 + rand() * 90 : job.incomeK;
    const tail = rand() < 0.12 ? 60 + rand() * 120 : 0;
    const incomeK = Math.round(household * city.tilt * (0.75 + rand() * 0.5) + (age >= 28 ? tail : 0));

    const interests = new Set<Category>();
    for (const c of job.leans) if (rand() < 0.55) interests.add(c);
    for (const c of CATEGORIES) if (rand() < 0.13) interests.add(c);
    if (kids && rand() < 0.7) interests.add("family");
    if (age < 30 && rand() < 0.35) interests.add("gaming");
    if (interests.size === 0) interests.add(pick(CATEGORIES));

    const channels = CHANNELS.filter((c) => {
      const p =
        c === "social" ? 0.92 - age / 110 :
        c === "news" ? 0.2 + age / 120 :
        c === "radio" ? 0.15 + age / 200 + (job.title === "rideshare driver" ? 0.5 : 0) :
        c === "podcast" ? 0.5 - Math.abs(age - 35) / 120 :
        c === "ctv" ? 0.62 :
        c === "billboard" ? (["New York", "Toronto", "Chicago", "Los Angeles", "Boston"].includes(city.name) ? 0.7 : 0.4) :
        0.55;
      return rand() < p;
    });
    if (channels.length === 0) channels.push("search");

    const interestList = [...interests];
    const uses = interestList.filter(() => rand() < 0.2);
    const inMarket = rand() < 0.24 ? pick(interestList) : null;
    const priceSensitivity = clamp01(1.18 - incomeK / 120 + (rand() - 0.5) * 0.45);
    const adTolerance = clamp01(0.15 + rand() * 0.75 - (age > 55 ? 0.08 : 0));
    const conformity = clamp01(rand() * 0.75);

    const first = name.split(" ")[0];
    const likes = interestList.slice(0, 2).map((c) => CATEGORY_NOUN[c]).join(" and ");
    const bio = `${first} is a ${age}-year-old ${job.title} in ${city.name}${kids ? " with kids at home" : ""}. Into ${likes}${
      inMarket ? `, and shopping around for ${CATEGORY_NOUN[inMarket]} right now` : ""
    }.`;

    people.push({
      id: `p${String(i + 1).padStart(3, "0")}`,
      name,
      gender,
      age,
      city: city.name,
      region: city.region,
      occupation: job.title,
      incomeK,
      kids,
      interests: interestList,
      channels,
      inMarket,
      uses,
      priceSensitivity,
      adTolerance,
      conformity,
      bio,
    });
  }
  return people;
}

/* ------------------------------------------------------------------ */
/* Audience pickers                                                    */
/* ------------------------------------------------------------------ */

export type Area = "all" | Region;
export const AREAS: { id: Area; label: string }[] = [
  { id: "all", label: "All of North America" },
  ...(Object.keys(REGION_LABEL) as Region[]).map((r) => ({ id: r as Area, label: REGION_LABEL[r] })),
];

export type SegmentId = "everyone" | "genz" | "parents" | "students" | "retirees" | "sports" | "food" | "fitness" | "tech" | "affluent";
export const SEGMENTS: { id: SegmentId; label: string; test: (p: Persona) => boolean }[] = [
  { id: "everyone", label: "Everyone", test: () => true },
  { id: "genz", label: "Gen Z (18–27)", test: (p) => p.age <= 27 },
  { id: "parents", label: "Parents", test: (p) => p.kids },
  { id: "students", label: "Students", test: (p) => p.occupation === "student" },
  { id: "retirees", label: "Retirees", test: (p) => p.occupation === "retiree" },
  { id: "sports", label: "Sports fans", test: (p) => p.interests.includes("sports") },
  { id: "food", label: "Food lovers", test: (p) => p.interests.includes("food") || p.interests.includes("grocery") },
  { id: "fitness", label: "Fitness fans", test: (p) => p.interests.includes("fitness") },
  { id: "tech", label: "Tech enthusiasts", test: (p) => p.interests.includes("tech") || p.interests.includes("gaming") },
  { id: "affluent", label: "Higher income ($150k+)", test: (p) => p.incomeK >= 150 },
];

export const PEOPLE_SIZES = [8, 30, 60];
export type Pick = "likely" | "random";

/** 95% margin of error at worst case (p = 0.5), in percentage points. */
export const marginOfError = (n: number) => Math.round(98 / Math.sqrt(Math.max(1, n)));

export function filterPanel(panel: Persona[], area: Area, segment: SegmentId): Persona[] {
  const seg = SEGMENTS.find((s) => s.id === segment)!;
  return panel.filter((p) => (area === "all" || p.region === area) && seg.test(p));
}

/* ------------------------------------------------------------------ */
/* Ads: the library, and reading a typed question                      */
/* ------------------------------------------------------------------ */

export interface AdDetails {
  brand: string;
  offer: string;
  price: string;
  finePrint: string;
  where: Channel | "";
  when: string;
}

export const EMPTY_DETAILS: AdDetails = { brand: "", offer: "", price: "", finePrint: "", where: "", when: "" };

export interface Idea {
  id: string;
  category: Category;
  question: string;
  details: AdDetails;
}

/** Test creatives for fictional brands, with illustrative prices. Not real promotions. */
export const IDEAS: Idea[] = [
  {
    id: "gym",
    category: "fitness",
    question: "Would a screen ad near your office saying your employer can cover part of a gym pass get you to ask HR about it?",
    details: { brand: "Stride Club", offer: "Your employer pays part of your gym pass", price: "$89 a month; with a typical employer share you pay $35–55", finePrint: "Only if your company signs up; 3-month minimum", where: "billboard", when: "Weekday mornings" },
  },
  {
    id: "chicken",
    category: "food",
    question: "If a new fried-chicken spot opened near you with a 2-for-1 launch week, would you go?",
    details: { brand: "Coop & Crumb", offer: "2-for-1 sandwiches during launch week", price: "$12 a combo", finePrint: "Dine-in only; one deal per visit", where: "social", when: "Opening week" },
  },
  {
    id: "earbuds",
    category: "tech",
    question: "Would 20% off wireless earbuds this weekend get you to replace the ones you have?",
    details: { brand: "Volt Gear", offer: "20% off this weekend", price: "$79 after discount", finePrint: "", where: "social", when: "Friday to Sunday" },
  },
  {
    id: "bank",
    category: "finance",
    question: "Would a $300 bonus for setting up payroll deposit make you open a new chequing account?",
    details: { brand: "Northline Bank", offer: "$300 bonus and no monthly fee", price: "Free", finePrint: "Payroll deposit within 60 days; keep the account open 6 months", where: "news", when: "This month" },
  },
  {
    id: "hockey",
    category: "sports",
    question: "Would a streaming pass with every hockey game for $14.99 a month make you cancel cable?",
    details: { brand: "Rinkside+", offer: "Every game, live", price: "$14.99 a month", finePrint: "Regional blackouts apply", where: "ctv", when: "Start of the season" },
  },
  {
    id: "camping",
    category: "family",
    question: "Would 30% off family camping gear before summer get you to plan a trip?",
    details: { brand: "Trailhead", offer: "30% off tents and sleeping bags", price: "Family tent $240 after discount", finePrint: "", where: "search", when: "Spring" },
  },
  {
    id: "ev",
    category: "auto",
    question: "Would a $0-down electric car lease at $299 a month make you book a test drive?",
    details: { brand: "Ampere Motors", offer: "$0 down on a 36-month lease", price: "$299 a month", finePrint: "36 months; 10,000 miles a year; credit approval", where: "ctv", when: "Year-end sales event" },
  },
  {
    id: "flights",
    category: "travel",
    question: "Would a flash sale on $129 round trips get you to plan a weekend away?",
    details: { brand: "Skylark Air", offer: "Round trips from $129", price: "$129", finePrint: "Tuesday and Wednesday departures; carry-on bag extra", where: "podcast", when: "48 hours only" },
  },
  {
    id: "skincare",
    category: "beauty",
    question: "Would a free sample box get you to try a new skincare brand?",
    details: { brand: "Glow Theory", offer: "Free sample box", price: "Free, then $28 a month if you subscribe", finePrint: "Card required; cancel anytime", where: "social", when: "" },
  },
  {
    id: "cloudgaming",
    category: "gaming",
    question: "Would a $5 first month of cloud gaming get you to try it on your TV?",
    details: { brand: "Pixelstream", offer: "First month for $5", price: "$5, then $16.99 a month", finePrint: "Auto-renews monthly", where: "social", when: "" },
  },
  {
    id: "thermostat",
    category: "home",
    question: "Would a $75 utility rebate get you to switch to a smart thermostat?",
    details: { brand: "Hearthline", offer: "$75 rebate from your utility", price: "$169 after rebate", finePrint: "Rebate by mail; selected utilities only", where: "radio", when: "Before winter" },
  },
  {
    id: "grocery",
    category: "grocery",
    question: "Would free delivery for a year make you switch grocery apps?",
    details: { brand: "Basket Run", offer: "Free delivery for a year", price: "Free", finePrint: "Orders over $35", where: "search", when: "" },
  },
];

const KEYWORDS: [Category, RegExp][] = [
  ["fitness", /\b(gyms?|fitness|workouts?|yoga|pilates|running|trainers?|protein)\b/i],
  ["food", /\b(restaurants?|burgers?|pizzas?|chicken|tacos?|coffee|cafes?|fast[- ]food|meals?|drive[- ]thru|sandwich(es)?|food)\b/i],
  ["tech", /\b(phones?|laptops?|earbuds|headphones|tablets?|gadgets?|smartwatch(es)?|cameras?)\b/i],
  ["finance", /\b(banks?|chequing|checking|savings|credit cards?|loans?|mortgages?|invest(ing)?|interest rates?)\b/i],
  ["travel", /\b(flights?|airlines?|hotels?|trips?|vacations?|travel|cruises?|getaways?|weekend away)\b/i],
  ["sports", /\b(hockey|football|basketball|soccer|baseball|sports?|nfl|nba|nhl|mlb)\b/i],
  ["family", /\b(kids?|family|bab(y|ies)|parents?|strollers?|toys?|camping)\b/i],
  ["auto", /\b(cars?|trucks?|suvs?|evs?|electric vehicles?|lease|dealerships?|test drives?)\b/i],
  ["beauty", /\b(skincare|makeup|beauty|salons?|shampoo|fragrances?)\b/i],
  ["gaming", /\b(gaming|video ?games?|consoles?|xbox|playstation|nintendo|steam)\b/i],
  ["home", /\b(thermostats?|furniture|mattress(es)?|kitchens?|appliances?|renovations?|smart home)\b/i],
  ["grocery", /\b(grocer(y|ies)|supermarkets?|produce)\b/i],
];

const CHANNEL_WORDS: [Channel, RegExp][] = [
  ["billboard", /\b(billboard|screen ad|transit|bus shelter|subway|outdoor)\b/i],
  ["ctv", /\b(tv|streaming|ctv|commercial|during (a|the) (show|game))\b/i],
  ["podcast", /\b(podcast)\b/i],
  ["radio", /\b(radio)\b/i],
  ["search", /\b(google|search)\b/i],
  ["news", /\b(news|article)\b/i],
  ["social", /\b(instagram|tiktok|facebook|social|feed|reels|youtube)\b/i],
];

const CTA: Record<Category, string> = {
  fitness: "Ask HR about it",
  food: "Find a location",
  tech: "Shop the sale",
  finance: "Open an account",
  travel: "Book now",
  sports: "Start watching",
  family: "Shop the sale",
  auto: "Book a test drive",
  beauty: "Get my box",
  gaming: "Play now",
  home: "Claim the rebate",
  grocery: "Start shopping",
};

/** What the simulation took from a question and its ad details. */
export interface Brief {
  question: string;
  category: Category | null;
  channel: Channel;
  brand: string;
  priceUsd: number | null;
  offerStrength: number;
  conditions: string[];
  pivotal: string;
  /** Words for the concept mock. Only from the question and details: never an invented offer. */
  copy: { headline: string; body: string; cta: string; fine: string };
  details: AdDetails;
}

export function readBrief(question: string, details: AdDetails): Brief {
  const text = `${question} ${details.brand} ${details.offer} ${details.price}`;
  const category = KEYWORDS.find(([, re]) => re.test(text))?.[0] ?? null;
  const channel: Channel = details.where || CHANNEL_WORDS.find(([, re]) => re.test(question))?.[0] || "social";

  const priceMatch = /\$\s?(\d+(?:\.\d+)?)/.exec(details.price || question);
  const free = /\bfree\b/i.test(details.price) && !priceMatch;
  const priceUsd = free ? 0 : priceMatch ? Number(priceMatch[1]) : null;

  const offerText = `${details.offer} ${question}`;
  let offerStrength = 0.32;
  if (/\bfree\b|\bbonus\b|2[- ]for[- ]1|half off|\$0\b/i.test(offerText)) offerStrength += 0.24;
  const pct = /(\d{1,2})\s?%/.exec(offerText);
  if (pct) offerStrength += Math.min(0.24, Number(pct[1]) / 120);
  if (/\b(pays?|covers?|rebate)\b/i.test(offerText)) offerStrength += 0.12;
  offerStrength = Math.min(0.85, offerStrength);

  const conditions = details.finePrint
    .split(/[;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (/\bonly if\b/i.test(question)) conditions.push(question.slice(question.toLowerCase().indexOf("only if")));

  const pivotal = conditions[0]
    ? `the fine print ("${conditions[0].toLowerCase()}")`
    : priceUsd
      ? "what it really costs after the first month"
      : "whether it's actually better than what I've got";

  const brand = details.brand.trim() || "the brand";
  const headline = details.offer.trim() || question.replace(/^(would|if|do|does|could|is)\b\s*/i, "").replace(/\?$/, "");
  return {
    question,
    category,
    channel,
    brand,
    priceUsd,
    offerStrength,
    conditions,
    pivotal,
    copy: {
      headline: headline.charAt(0).toUpperCase() + headline.slice(1),
      body: details.price.trim(),
      cta: category ? CTA[category] : "Learn more",
      fine: details.finePrint.trim(),
    },
    details,
  };
}

/* ------------------------------------------------------------------ */
/* Answers                                                             */
/* ------------------------------------------------------------------ */

/** How likely this ad is to reach and matter to this person, 0 to 1. */
export function relevance(p: Persona, b: Brief): number {
  let r = 0;
  if (b.category && p.interests.includes(b.category)) r += 0.42;
  if (b.category && p.inMarket === b.category) r += 0.3;
  if (p.channels.includes(b.channel)) r += 0.2;
  if (b.priceUsd !== null && b.priceUsd > 0) r += 0.08 * (1 - p.priceSensitivity);
  return Math.min(1, r);
}

/** The candidate lines in a seeded order; the first is the person's answer, the rest are fallbacks so a run never repeats itself. */
function lines(rand: () => number, xs: string[]): string[] {
  const out = xs.filter(Boolean);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export interface SoloAnswer {
  stance: Stance;
  reason: string;
  /** Other things this person might say with the same stance. */
  alternatives: string[];
}

/** Round 1: one person answers alone, from rules over their traits and the ad. */
export function answerAlone(p: Persona, b: Brief): SoloAnswer {
  const rand = mulberry32(hashString(p.id + "|" + b.question + "|" + b.details.offer + b.details.price + b.details.finePrint + b.channel));
  const noise = (rand() - 0.5) * 0.26;
  const cat = b.category;
  const interested = cat !== null && p.interests.includes(cat);
  const shopping = cat !== null && p.inMarket === cat;
  const reaches = p.channels.includes(b.channel);
  const monthlySpare = (p.incomeK * 1000) / 12 / 10;
  const affordable = b.priceUsd === null || b.priceUsd === 0 ? 1 : clamp01(1 - (b.priceUsd / monthlySpare) * p.priceSensitivity * 2.2);
  const annoyance = INTRUSIVENESS[b.channel] * (1 - p.adTolerance) + (b.conditions.length > 1 ? 0.05 : 0);
  const priceText = b.priceUsd ? `$${b.priceUsd}` : "the price";
  const noun = cat ? CATEGORY_NOUN[cat] : "this kind of thing";
  const where = CHANNEL_PHRASE[b.channel];
  const job = p.occupation;
  const fine = b.conditions[0]?.toLowerCase();
  const out = (stance: Stance, xs: string[]): SoloAnswer => {
    const ls = lines(rand, xs);
    return { stance, reason: ls[0], alternatives: ls.slice(1) };
  };

  if (annoyance + noise / 2 > 0.42)
    return out("put_off", [
      "That kind of pitch rubs me the wrong way. It feels like it's trying too hard.",
      `Another ad ${where}. It makes me like ${b.brand} less, honestly.`,
      fine ? `The fine print kills it for me: "${fine}". Feels sneaky.` : "",
      "I tune these out, and when I can't, I hold it against the brand.",
      b.channel === "ctv" ? "If it interrupts my show, I'm already annoyed before it starts." : "",
      b.channel === "social" ? "My feed is already wall-to-wall ads. This one just adds to the noise." : "",
      b.channel === "radio" ? "I switch stations the second an ad like this comes on." : "",
      `It feels pushy. I'd go out of my way to avoid ${b.brand} after that.`,
    ]);

  if (!interested && !shopping && rand() < 0.42)
    return out("not_relevant", [
      `I'm not into ${noun} at all, so this isn't meant for me.`,
      reaches ? `Nothing about this is for a ${job} like me.` : `I don't really look at ${CHANNEL_LABEL[b.channel].toLowerCase()}, so I doubt I'd even see it.`,
      `${noun[0].toUpperCase() + noun.slice(1)} just isn't part of my life.`,
      p.kids ? `Between work and the kids, ${noun} is nowhere on my list.` : `Not my thing. Someone else in ${p.city} will love it.`,
      p.age > 60 ? "This feels aimed at someone a lot younger than me." : p.age < 26 ? "This feels aimed at my parents, not me." : "",
    ]);

  if (interested && cat && p.uses.includes(cat) && rand() < 0.6)
    return out("already_customer", [
      "I already pay for something like this, so the ad doesn't change much.",
      `I'm happy with what I've got for ${noun}. Good ad, wrong person.`,
      `I've been with my current one for years. It'd take more than "${b.copy.headline.toLowerCase()}" to switch.`,
      "Already sorted. I'd only notice this if mine got worse or pricier.",
    ]);

  const inertia = rand() * 0.62;
  const score =
    (interested ? 0.34 : 0) +
    (shopping ? 0.26 : 0) +
    (reaches ? 0.1 : -0.05) +
    b.offerStrength * 0.36 +
    affordable * 0.2 -
    b.conditions.length * 0.07 * p.priceSensitivity -
    inertia +
    noise +
    0.12;

  if (score > 0.84)
    return out("would_act", [
      "Timing's good for me. I was half looking for something like this anyway.",
      `If that came up ${where}, I'd probably bite. It's already on my radar.`,
      `Honestly, yes. "${b.copy.headline}" is enough to get me to try it.`,
      shopping ? `I've literally been comparing ${noun} this month, so this lands at the right time.` : "",
      "That's a good enough deal that I'd give it a go this week.",
      p.kids ? "Anything that makes life easier with the kids, I'll at least try." : "",
      p.priceSensitivity > 0.6 && b.offerStrength > 0.5 ? "A deal like that is exactly what gets me to try something new." : "",
      `Sounds right for me. I'd check it out on my next day off.`,
      `I'd do it. There aren't many good options for ${noun} in ${p.city}, so I'm curious.`,
    ]);
  if (score > 0.72 && b.conditions.length)
    return out("maybe", [
      `Maybe. It comes down to ${b.pivotal}.`,
      fine ? `I'm in if "${fine}" isn't a catch. I'd read that part twice.` : "",
      `Interested, but I'd want ${b.pivotal} spelled out before I commit.`,
    ]);
  if (score > 0.64) {
    if (affordable < 0.7)
      return out("try_later", [
        `I'd like it, but ${priceText} isn't in the budget this month.`,
        `Once things settle money-wise, sure. ${priceText} is a lot right now.`,
        p.kids ? `With kids, ${priceText} adds up. Maybe after the holidays.` : "",
      ]);
    return rand() < 0.5
      ? out("maybe", [`I'd want to know ${b.pivotal} before I did anything.`, `Depends on ${b.pivotal}. If that checks out, I'm in.`])
      : out("try_later", [
          "Interested, just not now. If it's still running in a few weeks, I'd probably go for it.",
          "Good idea, wrong month. I'd come back to it.",
          "I'd save it for later. I'm not ready to switch yet.",
        ]);
  }
  if (score > 0.56)
    return out("try_later", [
      "Looks decent. I'll look again when I actually need one.",
      "Not right now, but I'd keep it in mind.",
      `Maybe in a few months. It's not a priority for a ${job} like me right now.`,
    ]);
  return out("would_not", [
    "I'd scroll past it.",
    "It's fine, it just doesn't move me.",
    interested ? `I'm set for ${noun} right now. Nothing here makes me switch.` : `As a ${job}, I don't have the time or the need for this.`,
    "Nothing wrong with it. I just wouldn't do anything about it.",
    `${b.brand === "the brand" ? "They'd" : b.brand + " would"} need a much better reason than this.`,
    p.priceSensitivity < 0.3 ? "Price isn't the issue. I just don't need it." : "I'd see it, shrug and move on.",
  ]);
}

export interface Answer {
  persona: Persona;
  stance: Stance;
  reason: string;
  /** Round-1 answer, when round 2 changed it. */
  changedFrom: Stance | null;
}

export interface PanelRun {
  brief: Brief;
  pick: Pick;
  poolSize: number;
  cohort: Persona[];
  answers: Answer[];
  shares: Record<Stance, number>;
  top: Stance;
  marginOfErrorPts: number;
  changedMinds: number;
  inMarket: number;
  selection: string;
}

/** Who answers: the likeliest audience (no more than 2 per city while others remain) or a random cross-section. */
export function pickCohort(pool: Persona[], b: Brief, pick: Pick, size: number): Persona[] {
  const n = Math.min(size, pool.length);
  if (pick === "random") {
    const rand = mulberry32(hashString("random|" + b.question));
    const xs = [...pool];
    for (let i = xs.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [xs[i], xs[j]] = [xs[j], xs[i]];
    }
    return xs.slice(0, n);
  }
  // Ties broken by the question, so each question reaches its own people.
  const ranked = [...pool].sort((a, c) => relevance(c, b) - relevance(a, b) || hashString(a.id + b.question) - hashString(c.id + b.question));
  const perCity = new Map<string, number>();
  const chosen: Persona[] = [];
  for (const p of ranked) {
    if (chosen.length >= n) break;
    if ((perCity.get(p.city) ?? 0) >= 2) continue;
    perCity.set(p.city, (perCity.get(p.city) ?? 0) + 1);
    chosen.push(p);
  }
  for (const p of ranked) {
    if (chosen.length >= n) break;
    if (!chosen.includes(p)) chosen.push(p);
  }
  return chosen;
}

/** Ask a cohort. Round 2: everyone hears how the group leaned; persuadable people far from it move one step closer. */
export function askCohort(cohort: Persona[], b: Brief, pick: Pick, poolSize: number, poolLabel: string): PanelRun {
  const used = new Set<string>();
  const round1 = cohort.map((p) => {
    const solo = answerAlone(p, b);
    const reason = [solo.reason, ...solo.alternatives].find((r) => !used.has(r)) ?? solo.reason;
    used.add(reason);
    return { persona: p, stance: solo.stance, reason };
  });
  const mean = round1.reduce((a, r) => a + STANCE_INDEX[r.stance], 0) / Math.max(1, round1.length);
  let changedMinds = 0;
  const answers: Answer[] = round1.map((r) => {
    const idx = STANCE_INDEX[r.stance];
    const gap = mean - idx;
    const fixed = r.stance === "not_relevant" || r.stance === "already_customer";
    if (!fixed && Math.abs(gap) >= 1.5 && r.persona.conformity > 0.48) {
      let next = idx + Math.sign(gap);
      while (STANCES[next] && (STANCES[next].id === "not_relevant" || STANCES[next].id === "already_customer")) next += Math.sign(gap);
      next = Math.max(0, Math.min(STANCES.length - 1, next));
      const to = STANCES[next].id;
      if (to !== r.stance) {
        changedMinds++;
        return { persona: r.persona, stance: to, changedFrom: r.stance, reason: r.reason };
      }
    }
    return { ...r, changedFrom: null };
  });

  const shares = Object.fromEntries(STANCES.map((s) => [s.id, 0])) as Record<Stance, number>;
  for (const a of answers) shares[a.stance] += 1 / Math.max(1, answers.length);
  const top = STANCES.reduce((best, s) => (shares[s.id] > shares[best] ? s.id : best), STANCES[0].id);
  const inMarket = b.category ? cohort.filter((p) => p.inMarket === b.category).length : 0;
  const n = cohort.length;
  const topic = b.category ? CATEGORY_NOUN[b.category] : "the subject";

  const selection =
    pick === "likely"
      ? `The ${n} people this ad would most likely reach in ${poolLabel}, chosen by interest in ${topic}, ${inMarket} in the market for it now, and using ${CHANNEL_LABEL[b.channel].toLowerCase()}. A targeted read, not the whole population.`
      : `A random cross-section of ${n} people from ${poolLabel}, whether or not the ad would reach them.`;

  return { brief: b, pick, poolSize, cohort, answers, shares, top, marginOfErrorPts: marginOfError(n), changedMinds, inMarket, selection };
}

export function runPanel(pool: Persona[], b: Brief, pick: Pick, size: number, poolLabel = "the panel"): PanelRun {
  return askCohort(pickCohort(pool, b, pick, size), b, pick, pool.length, poolLabel);
}
