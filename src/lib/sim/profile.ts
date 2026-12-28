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
  grossMonthly: number;
  /** savings, HUF */
  savings: number;
  /** your home in the city you move to: rent it, or buy it */
  housing: "rent" | "own";
  /** buying there: with a mortgage (20% down) or all from savings */
  buyWith: "mortgage" | "cash";
  /** size of the home you want there, m² */
  flatM2: number;
  /** your home now, in the home city */
  homeNow: "rent" | "own";
  /** size of your home now, m² */
  homeM2: number;
  /** monthly rent in HUF when renting now (0 = m² × city average) */
  rentMonthly: number;
  /** an own flat when you move: rent it out, sell it or keep it (no cost: family may live there) */
  homePlan: "rentOut" | "sell" | "keep";
  /** own monthly spending in EUR per category; missing ones use the home average */
  spend: Partial<Record<"food" | "transport" | "fun" | "other", number>>;
  children: number;
  isMother: boolean;
  /** moving together with a partner */
  partner: boolean;
  /** partner's monthly gross at home, HUF (0 = not working) */
  partnerGross: number;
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
  "I'm a 24-year-old junior developer earning €1,900 gross a month, renting a flat, with €4,000 in savings and a €45k offer in Vienna.";

export const DEFAULT_PROFILE: Profile = {
  home: "budapest",
  age: 35,
  occupation: "other",
  occupationLabel: "average employee",
  level: "mid",
  salaryAuto: true,
  grossMonthly: 1_911, // the Hungarian average (760,000 Ft)
  savings: 5_000,
  housing: "rent",
  buyWith: "mortgage",
  flatM2: 50,
  homeNow: "rent",
  homeM2: 50,
  rentMonthly: 0,
  homePlan: "rentOut",
  spend: {},
  children: 0,
  isMother: false,
  partner: false,
  partnerGross: 0,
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
    text: "I'm a 28-year-old mid-level developer, €3,200 gross a month, I own my flat in Budapest, €16k savings, thinking about Munich.",
  },
  {
    label: "Nurse, 2 kids",
    text: "I'm a 34-year-old nurse and a mother of two kids, €1,400 gross a month, rent is €680, €2,200 savings, Vienna interests me.",
  },
];

export const levelLabel = (l: Profile["level"]) => (l === "mid" ? "mid-level" : l);
export const devLabel = (l: Profile["level"]) => `${levelLabel(l)} software developer`;

function num(s: string): number {
  return parseFloat(
    s.replace(/\s/g, "")
      .replace(/,(?=\d{3}(?!\d))/g, "") // 3,000 → 3000
      .replace(/\.(?=\d{3}(?!\d))/g, "") // European 45.000 → 45000
      .replace(",", "."), // 1,5 → 1.5
  );
}

const UNIT = "(k|m|thousand|million|mn|ezer|millió|millio)?";
/** amount with an optional unit word */
function money(m: RegExpMatchArray | null, unitIdx = 2): number | null {
  if (!m) return null;
  const n = num(m[1]);
  const unit = (m[unitIdx] || "").toLowerCase();
  if (unit.startsWith("milli") || unit === "m" || unit === "mn") return n * 1_000_000;
  if (unit.startsWith("ezer") || unit.startsWith("thousand") || unit === "k") return n * 1_000;
  return n;
}
/** monthly EUR from an amount that may be in HUF (large, without a euro sign) or EUR (monthly if small, annual if large) */
const toEurMonthly = (v: number, eur: boolean) => (eur || v < 30_000 ? (v > 25_000 ? v / 12 : v) : v / FX_EUR_HUF);
const NUM = String.raw`(\d[\d.,]*(?:\s\d{3})*)`;
const WORDNUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, egy: 1, két: 2, kettő: 2, három: 3 };
/** words after "I'm a …" that are not a job */
const NOT_A_JOB = /^(?:in|from|based|not|the|so|also|currently|still|single|married|mother|mom|mum|father|dad|parent|happy|interested|looking|thinking|planning|moving|living|working|considering|employed|unemployed|self)$|ing$/;

/** Rule-based fallback when there is no AI key or the AI call fails. English first, Hungarian also understood.
 *  Returns only the fields the text actually mentions, so the rest of the current profile is kept. */
export function parseProfileFallback(text: string): Partial<Profile> {
  const p: Partial<Profile> = {};
  let t = text.toLowerCase();

  // the partner's pay first, so it is not read as your own
  const partnerPay = t.match(new RegExp(`(?:partner|wife|husband|spouse|girlfriend|boyfriend|feleségem|férjem|párom)\\s+(?:also\\s+)?(?:earns|makes|gets|keres|visz haza)\\s*(?:€|eur\\s*)?${NUM}\\s*${UNIT}\\s*(€|eur\\w*|huf|ft|forint)?`));
  const partnerAmt = money(partnerPay);
  if (partnerPay && partnerAmt) {
    p.partner = true;
    p.partnerGross = Math.round(toEurMonthly(partnerAmt, /€|eur/.test(partnerPay[0])));
    t = t.replace(partnerPay[0], " ");
  }

  const age = t.match(/(\d{2})\s*(?:-|\s)?(?:years?[- ]old|y\/?o\b|éves)/) ?? t.match(/\b(?:i'?m|i am|aged?)\s+(\d{2})\b/);
  if (age) p.age = parseInt(age[1]);

  if (/develop|engineer|programm|software|coder|fejleszt|programoz|szoftver/.test(t)) {
    p.occupation = "dev";
    const years = t.match(/(\d{1,2})\+?\s*(?:years?|yrs?|év)\s*(?:of\s+)?(?:\w+\s+)?(?:experience|exp\b|tapasztalat)/);
    const level: Profile["level"] | undefined =
      /\bsenior\b|\blead\b|\bprincipal\b/.test(t) ? "senior"
      : /\bmedior\b|\bmid(?:-?level)?\b/.test(t) ? "mid"
      : /\bjunior\b|\bintern\b|\bgraduate\b|pályakezdő/.test(t) ? "junior"
      : years ? (+years[1] <= 2 ? "junior" : +years[1] <= 5 ? "mid" : "senior")
      : undefined;
    if (level) p.level = level;
    p.occupationLabel = level ? devLabel(level) : "software developer";
  } else {
    const occ = t.match(/\b(?:i'?m|i am|work(?:ing)? as)\s+(?:\d{2}\s*,?\s*)?(?:an?\s+)?(?:\d{2}[- ]years?[- ]old\s+)?([a-zà-ž]+)/) ?? t.match(/(\S+)\s+vagyok/);
    if (occ && !/^\d/.test(occ[1]) && !NOT_A_JOB.test(occ[1])) {
      p.occupation = "other";
      p.occupationLabel = occ[1];
    }
  }

  const grossM =
    t.match(new RegExp(`${NUM}\\s*${UNIT}\\s*(€|eur\\w*|huf|ft|forint)?\\s*(?:a month\\s*|per month\\s*|monthly\\s*)?(?:gross|bruttó)`)) ??
    t.match(new RegExp(`(?:earn\\w*|salary(?: is| of)?|gross|bruttó\\S*)\\s*(?:€|eur\\s*)?${NUM}\\s*${UNIT}\\s*(€|eur\\w*|huf|ft)?`));
  const gross = money(grossM);
  if (gross && grossM) { p.grossMonthly = Math.round(toEurMonthly(gross, /€|eur/.test(grossM[0]))); p.salaryAuto = false; }

  const savM = t.match(new RegExp(`(?:€\\s*)?${NUM}\\s*${UNIT}\\s*(?:€|eur\\w*|huf|ft|forint)?\\s*(?:in\\s+)?(?:savings|saved|megtakarít)`)) ??
    t.match(new RegExp(`(?:savings|megtakarít\\S*)\\s*(?:of|is|van)?\\s*(?:€)?${NUM}\\s*${UNIT}`));
  const sav = money(savM);
  if (sav !== null && savM) p.savings = Math.round(/€|eur/.test(savM[0]) ? sav : sav / FX_EUR_HUF);

  if (/\bown (?:a |my )?(?:flat|apartment|home|house)|homeowner|saját lakás/.test(t)) {
    p.homeNow = "own";
    p.rentMonthly = 0;
  } else {
    const rentM = t.match(new RegExp(`(?:rent(?:\\s+is)?|albérlet\\S*)\\s*(?:€)?${NUM}\\s*${UNIT}`));
    const rent = money(rentM);
    if (rent && rentM) { p.homeNow = "rent"; p.rentMonthly = Math.round(toEurMonthly(rent, /€|eur/.test(rentM[0]))); }
    else if (/\brent(?:ing)?\b|tenant|albérlet/.test(t)) { p.homeNow = "rent"; p.rentMonthly = 0; }
  }

  const m2 = t.match(/(\d{2,3})\s*(?:m2|m²|sqm|square met|nm|négyzetméter)/);
  if (m2) p.homeM2 = parseInt(m2[1]);

  const kids = t.match(/(one|two|three|four|egy|két|kettő|három|\d)\s*(?:kids?|child(?:ren)?|gyerek)/);
  if (kids) p.children = WORDNUM[kids[1]] ?? parseInt(kids[1]);
  else if (/\bno (?:kids|children)\b|nincs gyerek/.test(t)) p.children = 0;
  if (/\b(?:mother|mom|mum)\b|anya|anyuka|édesanya/.test(t)) p.isMother = (p.children ?? 0) > 0;
  if (/\b(?:partner|wife|husband|girlfriend|boyfriend|spouse|married)\b|feleség|férj|barátnő|barátom|párom|házas/.test(t)) p.partner = true;
  if (/\bphd\b|doctorate|doktor/.test(t)) p.education = "phd";
  else if (/master|msc|\bma\b|mester/.test(t)) p.education = "master";
  else if (/bachelor|\bbsc\b|\bba\b|degree|university|egyetem|főiskola|diploma/.test(t)) p.education = "bachelor";
  else if (/vocational|szakma|szakiskola|technikum/.test(t)) p.education = "vocational";
  if (p.education) p.hasMasters = isMastersOrUp(p.education);

  if (/fluent (?:in )?german|german\s*(?:b2|c1|c2)|native german|speak german well|jól beszélek németül|folyékony(an)? német|német\s*(b2|c1|c2)/.test(t)) p.german = "good";
  else if (/no german|(?:don'?t|do not) speak german|nem beszélek németül|nem tudok németül/.test(t)) p.german = "none";
  if (/(?:don'?t|do not) speak english|no english|nem beszélek angolul|nem tudok angolul/.test(t)) p.english = "none";
  else if (/(?:fluent|good|native|excellent)\s+(?:in\s+)?english|english\s*(?:b2|c1|c2|fluent|native)|jól beszélek angolul|folyékony(?:an)? angol|angol\s*(?:b2|c1|c2)/.test(t)) p.english = "good";

  const trips = t.match(/(\d+)\s*(?:trips? home|times a year)/) ?? t.match(/home\s*(\d+)\s*times/) ??
    t.match(/évente\s*(\d+)\s*(?:-szor|szor|alkalommal)?\s*(?:jár|megy|utaz)/) ?? t.match(/(\d+)\s*(?:-szor|szor)\s*(?:járok|megyek|utazom)\s*haza/);
  if (trips) p.tripsPerYear = parseInt(trips[1]);

  // where you live now is not the destination
  const city = findCity(t.replace(/(?:i live in|living in|based in|i'?m in|(?:flat|apartment|home|house) in)\s+[a-zà-ž]+(?:\s[a-z]+)?/g, "").replace(/\S+(?:ban|ben|on|en|ön)\s+(?:élek|lakom)/g, ""));
  if (city && city !== DEFAULT_PROFILE.home) p.targetCity = city;

  // the job offer: the largest euro amount, when an offer is mentioned and we know where
  if (/offer|ajánlat/.test(t) && p.targetCity) {
    const amounts = [
      ...[...t.matchAll(/(?:€|\beur\s?)(\d[\d.,]*)\s*(k|thousand)?/g)].map((m) => money(m)),
      ...[...t.matchAll(/(\d[\d.,]*)\s*(ezer|k|thousand)?\s*(?:eurós|euró|euro|eur|€)/g)].map((m) => money(m)),
    ].filter((v): v is number => v !== null && v > 5000);
    if (amounts.length) p.offers = { [p.targetCity]: Math.max(...amounts) };
  }
  return p;
}

/** Profiles saved before 2026-12-28 kept money in forints (huGrossMonthly, savingsHuf, huRentMonthly, partnerHufGross, spend).
 *  Converts them in place to the euro fields; profiles saved later are left alone. */
export function moneyToEur(p: Profile, saved: Record<string, unknown>) {
  if (!("savingsHuf" in saved)) return;
  const e = (v: unknown) => (typeof v === "number" ? Math.round(v / FX_EUR_HUF) : 0);
  p.grossMonthly = e(saved.huGrossMonthly);
  p.savings = e(saved.savingsHuf);
  p.rentMonthly = e(saved.huRentMonthly);
  p.partnerGross = e(saved.partnerHufGross);
  p.spend = Object.fromEntries(Object.entries((saved.spend as Record<string, unknown>) ?? {}).map(([k, v]) => [k, e(v)]));
  for (const k of ["huGrossMonthly", "savingsHuf", "huRentMonthly", "partnerHufGross"]) delete (p as unknown as Record<string, unknown>)[k];
}
