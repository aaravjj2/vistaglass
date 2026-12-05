/**
 * The concierge's question answering. It runs entirely in the browser with no
 * language model: it reads the question for a few known topics and answers only
 * from the published catalogue. Prices are never computed here; a reply that
 * needs one carries a QuoteRequest for the pricing API.
 */
import type { PackageDefinition, PackageId, QuoteRequest } from "@vistaglass/domain";
import type { CatalogResponse } from "./api.js";
import { formatDate } from "./format.js";
import { proposalHref } from "./query.js";

export interface ReplyLink {
  label: string;
  to: string;
}

export interface Reply {
  lines: string[];
  bullets?: string[];
  links?: ReplyLink[];
  /** When present, the UI asks the pricing API and shows the result. */
  quote?: QuoteRequest;
  /** Example questions the visitor can tap. */
  suggestions?: string[];
  /** What this question told us, remembered for follow-up questions. */
  packageId?: PackageId;
  guestCount?: number;
  eventDate?: string;
}

export interface AskContext {
  catalog: CatalogResponse | null;
  /** The package the conversation is currently about, if any. */
  packageId?: PackageId;
  /** A guest count the visitor already gave, if any. */
  guestCount?: number;
  /** The date the visitor already chose, if any. */
  eventDate?: string;
  /** Today's date as YYYY-MM-DD, for dates written without a year. */
  today: string;
}

export const SUGGESTED_QUESTIONS = [
  "Is photography included?",
  "Which package fits 40 guests?",
  "Price Momentum for 120 guests on October 16, 2027",
  "Can our guests stay overnight?",
  "What's the difference between Venue-Only and Momentum?",
];

/* ------------------------------------------------------------------ */
/* Reading the question                                                */
/* ------------------------------------------------------------------ */

const PACKAGE_PATTERNS: Array<[PackageId, RegExp]> = [
  ["winter_promo_venue_only", /\bwinter\b|\bpromo\b/],
  ["three_day_signature", /\b(3|three)[\s-]*day\b|\bsignature\b|\bweekend\b|\bbuy-?out\b/],
  ["momentum", /\bmomentum\b|\ball[\s-]*inclusive\b|\bflagship\b/],
  ["venue_only", /\bvenue[\s-]*only\b|\bsingle[\s-]*day\b/],
  ["micro_wedding", /\bmicro\b/],
  ["elopement", /\belop(e|ed|ement|ing)\b/],
];

function packagesIn(text: string): PackageId[] {
  const found: PackageId[] = [];
  for (const [id, pattern] of PACKAGE_PATTERNS) {
    if (!pattern.test(text)) continue;
    // "Winter Promo Venue-Only" names one package, not two.
    if (id === "venue_only" && found.includes("winter_promo_venue_only")) continue;
    found.push(id);
  }
  return found;
}

const MONTHS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];
const MONTH = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

function monthIndex(word: string): number {
  return MONTHS.findIndex((month) => month.startsWith(word.slice(0, 3)));
}

function isoDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month, day));
  if (date.getUTCMonth() !== month || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
}

/** Finds one calendar date in the question. Returns the ISO date and the text it came from. */
export function findDate(text: string, today: string): { iso: string; match: string } | null {
  const iso = text.match(/\b(20\d\d)-(\d{1,2})-(\d{1,2})\b/);
  if (iso) {
    const value = isoDate(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    if (value) return { iso: value, match: iso[0] };
  }

  const slash = text.match(/\b(\d{1,2})\/(\d{1,2})\/(20\d\d)\b/);
  if (slash) {
    const value = isoDate(Number(slash[3]), Number(slash[1]) - 1, Number(slash[2]));
    if (value) return { iso: value, match: slash[0] };
  }

  const monthFirst = new RegExp(`\\b${MONTH}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(20\\d\\d))?\\b`);
  const dayFirst = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}\\.?(?:,?\\s+(20\\d\\d))?\\b`);
  let month = -1;
  let day = 0;
  let year: number | null = null;
  let matched = "";
  const a = text.match(monthFirst);
  const b = text.match(dayFirst);
  if (a) {
    month = monthIndex(a[1] ?? "");
    day = Number(a[2]);
    year = a[3] ? Number(a[3]) : null;
    matched = a[0];
  } else if (b) {
    month = monthIndex(b[2] ?? "");
    day = Number(b[1]);
    year = b[3] ? Number(b[3]) : null;
    matched = b[0];
  }
  if (month < 0) return null;

  if (year === null) {
    // No year written: take the next time that day comes round.
    const thisYear = Number(today.slice(0, 4));
    const candidate = isoDate(thisYear, month, day);
    year = candidate && candidate >= today ? thisYear : thisYear + 1;
  }
  const value = isoDate(year, month, day);
  return value ? { iso: value, match: matched } : null;
}

export function findGuests(text: string): number | null {
  const counted = text.match(/\b(\d{1,4})\s*(?:guests?|people|persons|ppl|attendees|pax|of us)\b/);
  if (counted) return Number(counted[1]);
  const party = text.match(/\b(?:party of|group of|for)\s+(\d{1,4})\b(?!\s*(?:am|pm|st|nd|rd|th|[:/-]))/);
  if (party) return Number(party[1]);
  return null;
}

/** Topics a visitor asks about, and the catalogue words that answer them. */
const TOPICS: Array<{ name: string; ask: RegExp; terms: string[] }> = [
  { name: "photography", ask: /photo|photographer|pictures/, terms: ["photograph"] },
  { name: "florals", ask: /flower|floral|bouquet|florist/, terms: ["floral", "bouquet"] },
  { name: "food and catering", ask: /food|cater|dinner|menu|meal|culinary|chef/, terms: ["culinary", "catering", "f&b", "food"] },
  { name: "the bar", ask: /\bbar\b|alcohol|drinks?|liquor|beer|wine|cocktail|mocktail|seltzer/, terms: ["bar", "liquor", "beer", "wine", "seltzer", "mocktail"] },
  { name: "music", ask: /\bdj\b|music|dance|band/, terms: ["dj", "dance"] },
  { name: "the cake", ask: /cake|dessert/, terms: ["cake"] },
  { name: "an officiant", ask: /officiant|minister|celebrant/, terms: ["officiant"] },
  { name: "coordination", ask: /coordinat|planner|planning|events? team|organi[sz]er/, terms: ["coordination", "events team", "planning"] },
  { name: "hair, makeup and attire", ask: /hair|make-?up|attire|dress|suit/, terms: ["hair", "makeup", "attire"] },
  { name: "decor", ask: /decor|decoration|furniture|tables?|chairs?|linen|china/, terms: ["decor", "tables", "chairs", "china"] },
  { name: "getting-ready suites", ask: /suite|getting ready|bridal room/, terms: ["suite"] },
  { name: "lodging", ask: /lodg|stay|overnight|sleep|room|treehouse|cabin|accommodation|hotel/, terms: ["lodging", "canopy village", "treehouse", "room block", "units"] },
  { name: "rain plans", ask: /\brain|weather|indoor|backup/, terms: ["rain"] },
  { name: "tax and service charge", ask: /\btax|service charge|gratuity|tip/, terms: ["tax", "service charge"] },
  { name: "setup and breakdown", ask: /set-?up|breakdown|clean|closing|vendor buffer/, terms: ["setup", "breakdown", "closing", "cleaning"] },
  { name: "a bonus day", ask: /bonus day|extra day|day before|rehearsal/, terms: ["bonus day", "rehearsal", "thursday"] },
];

function topicIn(text: string) {
  return TOPICS.find((topic) => topic.ask.test(text)) ?? null;
}

function linesAbout(pkg: PackageDefinition, terms: string[]) {
  const hit = (line: string) => terms.some((term) => line.toLowerCase().includes(term));
  return {
    included: pkg.inclusions.filter(hit),
    notes: pkg.boundaries.filter(hit),
  };
}

/* ------------------------------------------------------------------ */
/* Answering                                                           */
/* ------------------------------------------------------------------ */

const HELP =
  "I can answer questions about the six packages: what each includes, guest counts, lodging, and a live price for a date. Try one of these:";

function proposalLink(pkg: PackageDefinition, request?: Partial<QuoteRequest>): ReplyLink {
  return { label: `Open the ${pkg.shortName} proposal`, to: proposalHref(pkg.id, request) };
}

/** Whether a guest count suits a package, so a remembered count isn't reused where it can't apply. */
function suits(id: PackageId, guests: number): boolean {
  if (id === "elopement") return guests <= 2;
  if (id === "micro_wedding") return guests <= 50;
  return guests <= 225;
}

function seededGuests(id: PackageId): number {
  if (id === "elopement") return 2;
  if (id === "micro_wedding") return 20;
  return 140;
}

/** The same rule the guided questions use, so both halves agree. */
export function recommendPackage(guests: number, text: string): PackageId {
  if (/winter|january|february|march/.test(text)) return "winter_promo_venue_only";
  if (/weekend|three[\s-]*day|3[\s-]*day|stay|lodg/.test(text)) return "three_day_signature";
  if (guests <= 2) return "elopement";
  if (guests <= 50) return "micro_wedding";
  if (/venue[\s-]*only|own (caterer|vendors|team)|bring our own/.test(text)) return "venue_only";
  return "momentum";
}

function firstDollarAmount(summary: string): number {
  const match = summary.replace(/,/g, "").match(/\$(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
}

export function answerQuestion(raw: string, context: AskContext): Reply {
  const text = raw.toLowerCase();
  const reply = answer(raw, context);
  const date = findDate(text, context.today);
  const guests = findGuests(date ? text.replace(date.match, " ") : text);
  return {
    ...reply,
    ...(date ? { eventDate: date.iso } : {}),
    ...(guests !== null && guests >= 1 && guests <= 225 ? { guestCount: guests } : {}),
  };
}

function answer(raw: string, context: AskContext): Reply {
  const text = raw.toLowerCase().replace(/[’']/g, "'").trim();
  const catalog = context.catalog;

  if (!catalog) {
    return { lines: ["The package catalogue is still loading. Please ask again in a moment."] };
  }
  const byId = (id: PackageId) => catalog.packages.find((pkg) => pkg.id === id)!;

  if (!text) return { lines: [HELP], suggestions: SUGGESTED_QUESTIONS };

  const date = findDate(text, context.today);
  const remainder = date ? text.replace(date.match, " ") : text;
  const guests = findGuests(remainder);
  const named = packagesIn(text);
  const focus = named[0] ?? context.packageId;
  const topic = topicIn(text);
  const words = text.split(/\s+/).length;

  // Small talk -------------------------------------------------------
  if (words <= 4 && /^(hi|hello|hey|good (morning|afternoon|evening)|hiya)\b/.test(text)) {
    return { lines: ["Hello. What would you like to know about Vistaglass?"], suggestions: SUGGESTED_QUESTIONS };
  }
  if (words <= 5 && /\b(thanks|thank you|cheers|great|perfect)\b/.test(text)) {
    return { lines: ["You're welcome. Ask anything else about the packages, or plan a visit when you're ready."], links: [{ label: "Plan a visit", to: "/tour" }] };
  }

  // Availability: never claimed --------------------------------------
  if (/availab|\bbooked\b|still (open|free)|date (is )?(open|free)/.test(text)) {
    return {
      lines: [
        "I can't see the estate's calendar, so I can't confirm whether a date is open. The estate confirms availability when you plan a visit.",
        date ? `I can still price ${formatDate(date.iso)} for you: name a package and a guest count.` : "I can still price any date for you.",
      ],
      links: [{ label: "Plan a visit", to: "/tour" }],
    };
  }

  // Lowest cost --------------------------------------------------------
  if (/cheap|budget|afford|lowest|least expensive|save|saving|discount|deal|incentive|lower (the )?(price|cost)/.test(text)) {
    const sorted = [...catalog.packages].sort(
      (a, b) => firstDollarAmount(a.pricingSummary) - firstDollarAmount(b.pricingSummary),
    );
    const withIncentives = catalog.packages.filter((pkg) => pkg.capabilities.incentives).map((pkg) => pkg.shortName);
    const withDayRates = catalog.packages.filter((pkg) => pkg.capabilities.dayRates).map((pkg) => pkg.shortName);
    return {
      lines: [
        "Published starting points, lowest first:",
        `${withDayRates.join(", ")} change price by day and season, so the proposal studio shows how much each nearby day saves. ${withIncentives.join(", ")} also offer conditional incentives you can switch on in the proposal.`,
      ],
      bullets: sorted.map((pkg) => `${pkg.name}: ${pkg.pricingSummary}`),
      links: [{ label: "Compare all six packages", to: "/packages" }],
    };
  }

  // Visits -------------------------------------------------------------
  if (/\btour\b|\bvisit\b|see the (estate|venue|place)|walk-?through|appointment|come by/.test(text)) {
    return {
      lines: [
        "You can request an in-person tour on the Plan a visit page. It prepares a brief for the estate; it isn't a booking.",
      ],
      links: [{ label: "Plan a visit", to: "/tour" }],
      packageId: focus,
    };
  }

  // A price for a date ------------------------------------------------
  const wantsPrice = /\bprice|\bcost|how much|\bquote|\bestimate|\brates?\b|\btotal\b|\$|budget for/.test(text);
  if (wantsPrice || (date && (named.length > 0 || context.packageId))) {
    const id = focus ?? (guests ? recommendPackage(guests, text) : undefined);
    if (!id) {
      return {
        lines: [
          "Here are the published prices. Tell me a package, a date and a guest count and I'll ask the pricing core for a live estimate.",
        ],
        bullets: catalog.packages.map((pkg) => `${pkg.name}: ${pkg.pricingSummary}`),
      };
    }
    const pkg = byId(id);
    const eventDate = date?.iso ?? context.eventDate;
    if (!eventDate) {
      return {
        lines: [
          `${pkg.name} is published at ${pkg.pricingSummary}.`,
          "The total depends on the date. Tell me one, for example \"October 16, 2027\", and I'll price it.",
        ],
        links: [proposalLink(pkg)],
        packageId: id,
      };
    }
    const remembered = context.guestCount && suits(id, context.guestCount) ? context.guestCount : undefined;
    const guestCount = guests ?? remembered ?? seededGuests(id);
    const request: QuoteRequest = {
      packageId: id,
      eventDate,
      guestCount,
      ...(id === "three_day_signature" ? { lodgingUnits: 12 } : {}),
    };
    const assumed: string[] = [];
    if (!guests && !remembered) assumed.push(`${guestCount} guests`);
    if (id === "three_day_signature") assumed.push("12 Canopy Village units");
    return {
      lines: [
        `Pricing ${pkg.name} for ${guestCount} guests on ${formatDate(eventDate)}.`,
        ...(assumed.length > 0 ? [`I assumed ${assumed.join(" and ")}; say a different number to change it.`] : []),
      ],
      quote: request,
      links: [proposalLink(pkg, request)],
      packageId: id,
    };
  }

  // Comparing two packages -------------------------------------------
  if (named.length >= 2 || (/compare|difference|differ|versus|\bvs\.?\b|better/.test(text) && named.length >= 1)) {
    const ids = named.length >= 2 ? named.slice(0, 3) : [named[0], context.packageId].filter((id): id is PackageId => Boolean(id) );
    const unique = [...new Set(ids)];
    if (unique.length >= 2) {
      return {
        lines: ["Side by side, from the published catalogue:"],
        bullets: unique.map((id) => {
          const pkg = byId(id);
          return `${pkg.name} — ${pkg.description} ${pkg.pricingSummary}. ${pkg.capacityNote}.`;
        }),
        links: [{ label: "See the full comparison", to: "/packages#compare-title" }],
        packageId: unique[0],
      };
    }
  }

  // What's included ---------------------------------------------------
  if (topic) {
    // A general question gets a general answer: only a package named in this question narrows it.
    const focus = named[0];
    const scope = focus ? [byId(focus)] : catalog.packages;
    const bullets: string[] = [];
    for (const pkg of scope) {
      const { included, notes } = linesAbout(pkg, topic.terms);
      for (const line of included) bullets.push(`${pkg.shortName} includes: ${line}`);
      for (const line of notes) bullets.push(`${pkg.shortName} notes: ${line}`);
    }
    if (bullets.length > 0) {
      return {
        lines: [focus ? `On ${topic.name} in ${byId(focus).name}:` : `On ${topic.name}, the packages say:`],
        bullets,
        links: focus ? [proposalLink(byId(focus))] : [{ label: "Compare all six packages", to: "/packages" }],
        packageId: focus,
      };
    }
    return {
      lines: [
        focus
          ? `${byId(focus).name}'s published details don't mention ${topic.name}. The estate can confirm it when you visit.`
          : `The published packages don't mention ${topic.name}. The estate can confirm it when you visit.`,
      ],
      links: [{ label: "Plan a visit", to: "/tour" }],
      packageId: focus,
    };
  }

  if (/includ|come with|what'?s in|what do (we|i|you) get|what does .* (have|offer)/.test(text) && focus) {
    const pkg = byId(focus);
    return {
      lines: [`${pkg.name} includes:`],
      bullets: [...pkg.inclusions, `Separately: ${pkg.boundaries.join(" ")}`],
      links: [proposalLink(pkg)],
      packageId: focus,
    };
  }

  // Guest counts ------------------------------------------------------
  if (guests !== null || /how many|capacity|maximum|max\b|fit|guest (count|limit)|seat|large|big|small/.test(text)) {
    if (guests !== null) {
      if (guests > catalog.maxEventCapacity) {
        return {
          lines: [`The estate's maximum is ${catalog.maxEventCapacity} guests, so ${guests} is more than any package can hold.`],
          links: [{ label: "Plan a visit", to: "/tour" }],
        };
      }
      const id = named[0] ?? recommendPackage(guests, text);
      const pkg = byId(id);
      const fits = catalog.packages.filter((candidate) => suits(candidate.id, guests));
      return {
        lines: [
          `For ${guests} guests I'd start with ${pkg.name}: ${pkg.description}`,
          `Packages that can hold ${guests}: ${fits.map((candidate) => candidate.shortName).join(", ")}.`,
          "Give me a date and I'll price it.",
        ],
        links: [proposalLink(pkg, { guestCount: guests })],
        packageId: id,
      };
    }
    return {
      lines: [`The estate holds up to ${catalog.maxEventCapacity} guests. By package:`],
      bullets: catalog.packages.map((pkg) => `${pkg.name}: ${pkg.capacityNote}`),
    };
  }

  // Recommendations ---------------------------------------------------
  if (/recommend|suggest|which package|what package|best (for|option)|should (we|i)|right for/.test(text)) {
    const count = context.guestCount;
    if (!count) {
      return {
        lines: ["Happy to. Roughly how many guests are you expecting? For example: \"about 80 guests\"."],
      };
    }
    const pkg = byId(recommendPackage(count, text));
    return {
      lines: [`For ${count} guests I'd start with ${pkg.name}. ${pkg.description}`],
      links: [proposalLink(pkg, { guestCount: count })],
      packageId: pkg.id,
    };
  }

  // Payments ----------------------------------------------------------
  if (/pay|deposit|instal?lment|retainer|refund|cancel/.test(text)) {
    const pkg = focus ? byId(focus) : byId("momentum");
    return {
      lines: [
        "Every proposal shows its payment schedule, worked out by the pricing core for your date. Contract terms such as refunds and cancellation are confirmed with the estate.",
      ],
      links: [proposalLink(pkg), { label: "Plan a visit", to: "/tour" }],
      packageId: focus,
    };
  }

  // Location ------------------------------------------------------------
  if (/where|locat|address|direction|lake|missouri|ozark|how far|airport/.test(text)) {
    return {
      lines: [
        "Vistaglass sits on Table Rock Lake in the Ozarks, Missouri: twenty lakeside acres with fifteen village residences. (It's a conceptual estate shown as an architectural visualization.)",
      ],
      links: [{ label: "Explore the estate", to: "/estate" }],
    };
  }

  // The package list, or one package described ------------------------
  if (/packages|options|offer|what do you have|\blist\b|types of|includ/.test(text)) {
    return {
      lines: ["There are six published packages:"],
      bullets: catalog.packages.map((pkg) => `${pkg.name} (${pkg.eyebrow.toLowerCase()}): ${pkg.pricingSummary}`),
      links: [{ label: "Compare all six packages", to: "/packages" }],
    };
  }
  if (named.length === 1 && named[0]) {
    const pkg = byId(named[0]);
    return {
      lines: [`${pkg.name}: ${pkg.description}`, `${pkg.pricingSummary}. ${pkg.capacityNote}.`],
      bullets: pkg.inclusions,
      links: [proposalLink(pkg)],
      packageId: pkg.id,
    };
  }

  return { lines: [`I'm not sure I followed that. ${HELP}`], suggestions: SUGGESTED_QUESTIONS };
}
