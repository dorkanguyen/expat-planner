import { findCity, FX_EUR_HUF, type LiveCityId } from "../data/cities";
import type { Answers } from "../data/hidden";

export interface Profile {
  /** where you start from (everything is compared to it) */
  home: LiveCityId;
  age: number;
  occupation: "dev" | "other";
  occupationLabel: string;
  level: "junior" | "mid" | "senior";
  /** true: use the home city's average wage (no own salary given) */
  salaryAuto: boolean;
  /** own monthly gross, stored in HUF (converted from EUR for non-Hungarian homes) */
  huGrossMonthly: number;
  /** savings, HUF */
  savingsHuf: number;
  housing: "rent" | "own";
  /** monthly rent in HUF when renting (0 = m² × city average) */
  huRentMonthly: number;
  /** flat size in m²: the same size is used everywhere */
  flatM2: number;
  /** own monthly spending in HUF per category; missing ones use the home average */
  spend: Partial<Record<"food" | "transport" | "fun" | "other", number>>;
  children: number;
  isMother: boolean;
  /** moving together with a partner */
  partner: boolean;
  /** partner's monthly gross at home, HUF (0 = not working) */
  partnerHufGross: number;
  /** derived from education: master's degree or higher (used by the Dutch 30% ruling) */
  hasMasters: boolean;
  /** highest finished education */
  education: Education;
  /** citizenship, as a country name; "" = the country of the home city */
  nationality: string;
  /** already holds a work permit / visa for the target country */
  hasWorkPermit: boolean;
  /** concrete job offers, annual gross EUR */
  offers: Partial<Record<LiveCityId, number>>;
  targetCity: LiveCityId;
  /** German level (Vienna, Munich, Berlin…) */
  german: "none" | "basic" | "good";
  /** English level */
  english: "none" | "basic" | "good";
  /** trips home per year */
  tripsPerYear: number;
  /** importance of each life dimension (relative, by dimension id); missing = default */
  weights: Partial<Record<string, number>>;
  /** answers to the hidden-cost questions (pet, car, daycare, church) */
  life: Answers;
}

export type Education = "secondary" | "vocational" | "bachelor" | "master" | "phd";
export const EDUCATION: [Education, string][] = [
  ["secondary", "High school"],
  ["vocational", "Vocational"],
  ["bachelor", "Bachelor’s"],
  ["master", "Master’s"],
  ["phd", "PhD"],
];
export const isMastersOrUp = (e: Education) => e === "master" || e === "phd";

export const DEMO_SENTENCE =
  "I'm a 24-year-old junior developer earning 700k HUF gross, renting a flat, with 1.5 million HUF in savings and a €45k offer in Vienna.";

export const DEFAULT_PROFILE: Profile = {
  home: "budapest",
  age: 35,
  occupation: "other",
  occupationLabel: "average employee",
  level: "mid",
  salaryAuto: true,
  huGrossMonthly: 760_000,
  savingsHuf: 2_000_000,
  housing: "rent",
  huRentMonthly: 0,
  flatM2: 50,
  spend: {},
  children: 0,
  isMother: false,
  partner: false,
  partnerHufGross: 0,
  hasMasters: false,
  education: "secondary",
  nationality: "",
  hasWorkPermit: false,
  offers: {},
  targetCity: "vienna",
  german: "basic",
  english: "basic",
  tripsPerYear: 4,
  weights: {},
  life: {},
};

export const EXAMPLES: { label: string; text: string }[] = [
  { label: "Junior dev", text: DEMO_SENTENCE },
  {
    label: "Owns a flat",
    text: "I'm a 28-year-old mid-level developer, 1.2 million HUF gross, I own my flat in Budapest, 6 million savings, thinking about Munich.",
  },
  {
    label: "Nurse, 2 kids",
    text: "I'm a 34-year-old nurse and a mother of two kids, 520k HUF gross, rent is 250k, 800k savings, Vienna interests me.",
  },
];

export const levelLabel = (l: Profile["level"]) => (l === "mid" ? "mid-level" : l);
export const devLabel = (l: Profile["level"]) => `${levelLabel(l)} software developer`;

function num(s: string): number {
  return parseFloat(s.replace(/\s/g, "").replace(/,(?=\d{3}\b)/g, "").replace(",", "."));
}

const UNIT = "(k|m|thousand|million|mn|ezer|millió|millio)?";
/** amount with an optional unit word */
function money(m: RegExpMatchArray | null, unitIdx = 2): number | null {
  if (!m) return null;
  const n = num(m[1]);
  const unit = (m[unitIdx] || "").toLowerCase();
  if (unit.startsWith("milli") || unit === "m" || unit === "mn") return n * 1_000_000;
  if (unit.startsWith("ezer") || unit.startsWith("thousand") || unit === "e" || unit === "k") return n * 1_000;
  return n;
}
/** HUF from an amount that may be in EUR (monthly if small, annual if large) */
const toHufMonthly = (v: number, eur: boolean) => (eur || v < 30_000 ? (v > 25_000 ? (v / 12) * FX_EUR_HUF : v * FX_EUR_HUF) : v);
const NUM = String.raw`(\d[\d.,]*(?:\s\d{3})*)`;
const WORDNUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, egy: 1, két: 2, kettő: 2, három: 3 };

/** Rule-based fallback when there is no AI key or the AI call fails. English first, Hungarian also understood. */
export function parseProfileFallback(text: string): Profile {
  const p: Profile = { ...DEFAULT_PROFILE, offers: {} };
  const t = text.toLowerCase();

  const age = t.match(/(\d{2})\s*(?:-|\s)?(?:years?[- ]old|y\/?o\b|éves)/) ?? t.match(/\b(?:i'?m|i am|aged?)\s+(\d{2})\b/);
  if (age) p.age = parseInt(age[1]);

  if (/develop|engineer|programm|software|coder|fejleszt|programoz|szoftver/.test(t)) {
    p.occupation = "dev";
    p.level = /senior/.test(t) ? "senior" : /medior|mid/.test(t) ? "mid" : "junior";
    p.occupationLabel = devLabel(p.level);
  } else {
    p.occupation = "other";
    const occ = t.match(/\b(?:i'?m|i am)\s+(?:an?\s+)?(?:\d{2}[- ]years?[- ]old\s+)?([a-z]+)/) ?? t.match(/(\S+)\s+vagyok/);
    p.occupationLabel = occ && !/^\d/.test(occ[1]) ? occ[1] : "employee";
  }

  const grossM =
    t.match(new RegExp(`${NUM}\\s*${UNIT}\\s*(€|eur\\w*|huf|ft|forint)?\\s*(?:a month\\s*|per month\\s*|monthly\\s*)?(?:gross|bruttó)`)) ??
    t.match(new RegExp(`(?:earn\\w*|salary(?: is| of)?|gross|bruttó\\S*)\\s*(?:€|eur\\s*)?${NUM}\\s*${UNIT}\\s*(€|eur\\w*|huf|ft)?`));
  const gross = money(grossM);
  if (gross && grossM) { p.huGrossMonthly = Math.round(toHufMonthly(gross, /€|eur/.test(grossM[0]))); p.salaryAuto = false; }

  const savM = t.match(new RegExp(`${NUM}\\s*${UNIT}\\s*(?:€|eur\\w*|huf|ft|forint)?\\s*(?:in\\s+)?(?:savings|saved|megtakarít)`)) ??
    t.match(new RegExp(`(?:savings|megtakarít\\S*)\\s*(?:of|is|van)?\\s*(?:€)?${NUM}\\s*${UNIT}`));
  const sav = money(savM);
  if (sav !== null && savM) p.savingsHuf = /€|eur/.test(savM[0]) ? sav * FX_EUR_HUF : sav;

  if (/\bown (?:a |my )?(?:flat|apartment|home|house)|homeowner|saját lakás/.test(t)) {
    p.housing = "own";
    p.huRentMonthly = 0;
  } else {
    p.housing = "rent";
    const rentM = t.match(new RegExp(`(?:rent(?:\\s+is)?|albérlet\\S*)\\s*(?:€)?${NUM}\\s*${UNIT}`));
    const rent = money(rentM);
    p.huRentMonthly = rent && rentM ? Math.round(toHufMonthly(rent, /€|eur/.test(rentM[0]))) : 0;
  }

  const m2 = t.match(/(\d{2,3})\s*(?:m2|m²|sqm|square met|nm|négyzetméter)/);
  if (m2) p.flatM2 = parseInt(m2[1]);

  const kids = t.match(/(one|two|three|four|egy|két|kettő|három|\d)\s*(?:kids?|child(?:ren)?|gyerek)/);
  if (kids) p.children = WORDNUM[kids[1]] ?? parseInt(kids[1]);
  if (/\b(?:mother|mom|mum)\b|anya|anyuka|édesanya/.test(t)) p.isMother = p.children > 0;
  if (/\b(?:partner|wife|husband|girlfriend|boyfriend|spouse|married)\b|feleség|férj|barátnő|barátom|párom|házas/.test(t)) p.partner = true;
  if (/\bphd\b|doctorate|doktor/.test(t)) p.education = "phd";
  else if (/master|msc|\bma\b|mester/.test(t)) p.education = "master";
  else if (/bachelor|\bbsc\b|\bba\b|degree|university|egyetem|főiskola|diploma/.test(t)) p.education = "bachelor";
  else if (/vocational|szakma|szakiskola|technikum/.test(t)) p.education = "vocational";
  p.hasMasters = isMastersOrUp(p.education);

  if (/fluent (?:in )?german|german\s*(?:b2|c1|c2)|native german|speak german well|jól beszélek németül|folyékony(an)? német|német\s*(b2|c1|c2)/.test(t)) p.german = "good";
  else if (/no german|(?:don'?t|do not) speak german|nem beszélek németül|nem tudok németül/.test(t)) p.german = "none";
  if (/(?:don'?t|do not) speak english|no english|nem beszélek angolul|nem tudok angolul/.test(t)) p.english = "none";
  else if (/(?:fluent|good|native|excellent)\s+(?:in\s+)?english|english\s*(?:b2|c1|c2|fluent|native)|jól beszélek angolul|folyékony(?:an)? angol|angol\s*(?:b2|c1|c2)/.test(t)) p.english = "good";

  const trips = t.match(/(\d+)\s*(?:trips? home|times a year)/) ?? t.match(/home\s*(\d+)\s*times/) ??
    t.match(/évente\s*(\d+)\s*(?:-szor|szor|alkalommal)?\s*(?:jár|megy|utaz)/) ?? t.match(/(\d+)\s*(?:-szor|szor)\s*(?:járok|megyek|utazom)\s*haza/);
  if (trips) p.tripsPerYear = parseInt(trips[1]);

  // where you live now is not the destination
  const city = findCity(t.replace(/(?:i live in|living in|based in|i'?m in)\s+[a-zà-ž]+(?:\s[a-z]+)?/g, "").replace(/\S+(?:ban|ben|on|en|ön)\s+(?:élek|lakom)/g, ""));
  if (city && city !== p.home) p.targetCity = city;

  const offerM = t.match(/(?:€|eur\s?)(\d[\d.,]*)\s*(k|thousand)?/) ?? t.match(/(\d[\d.,]*)\s*(ezer|k|thousand)?\s*(?:eurós|euró|euro|eur|€)/);
  if (offerM && /offer|ajánlat/.test(t)) {
    const v = money(offerM);
    if (v && v > 5000) p.offers[p.targetCity] = v;
  }
  return p;
}
