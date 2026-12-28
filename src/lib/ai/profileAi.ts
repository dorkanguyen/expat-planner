import { z } from "zod";
import { ALL_LIVE, CITY_ID_LIST, FX_EUR_HUF, type LiveCityId } from "@/lib/data/cities";
import { isMastersOrUp, parseProfileFallback, type Profile } from "@/lib/sim/profile";
import { NATIONALITIES } from "@/lib/visa";

/** Shared by the API route (Anthropic SDK) and the artifact preview (Claude in the viewer). */
export const Extracted = z.object({
  age: z.number().nullable(),
  occupation: z.enum(["dev", "other", "unknown"]),
  occupationLabel: z.string().describe("empty string if unknown"),
  level: z.enum(["junior", "mid", "senior", "unknown"]),
  education: z.enum(["secondary", "vocational", "bachelor", "master", "phd", "unknown"]),
  nationality: z.string().describe("citizenship as an English country name, only if stated; otherwise empty string"),
  hasWorkPermit: z.boolean().nullable(),
  grossMonthly: z.number().nullable().describe("monthly gross salary, in moneyCurrency"),
  moneyCurrency: z.enum(["EUR", "HUF", "unknown"]).describe("the currency of grossMonthly, savings, rentMonthly and partnerGrossMonthly"),
  savings: z.number().nullable(),
  housing: z.enum(["rent", "own", "unknown"]).describe("the home they live in now: rented or their own"),
  rentMonthly: z.number().nullable(),
  flatM2: z.number().nullable().describe("size of the home they live in now, m², if stated"),
  children: z.number().nullable(),
  isMother: z.boolean().nullable(),
  partner: z.boolean().nullable().describe("moving together with a partner/spouse"),
  partnerGrossMonthly: z.number().nullable().describe("partner's monthly gross salary, in moneyCurrency; 0 if they don't work"),
  targetCity: z.enum(["unknown", ...ALL_LIVE] as ["unknown", ...LiveCityId[]]),
  offerAnnualGrossEur: z.number().nullable(),
  german: z.enum(["none", "basic", "good", "unknown"]),
  english: z.enum(["none", "basic", "good", "unknown"]),
  tripsPerYear: z.number().nullable(),
  questions: z.array(z.string()).describe("at most 2 short English follow-up questions about missing data that strongly affects the result"),
});

export const PROFILE_SYSTEM = `You extract a profile for an "expat reality check" planner. You get either a sentence or two about the person (English or Hungarian) or their CV.
Read out the fields. Rules:
- Only fill a field when the input states it or it follows directly (e.g. a CV's newest degree, years of experience → level). Otherwise null (choice fields: "unknown"; text fields: empty string). Never invent numbers.
- Money (monthly gross salary, savings, monthly rent, partner's pay): give the numbers as the user wrote them and say the currency in moneyCurrency; do not convert. "700k" or "700 ezer" = 700000, "1.2 million" / "1,2 millió" = 1200000; an annual salary: divide by 12 first. HUF if they write Ft, HUF or forint, or a Hungarian sentence gives amounts with ezer/millió and no € sign; EUR if they write €, EUR or euro; otherwise "unknown". Other currencies: convert to EUR and say EUR.
- The job offer abroad is annual gross EUR; "€45k" = 45000. If they give a monthly figure, multiply by 12 (by 14 for Austria).
- targetCity must be one of: ${CITY_ID_LIST}. If they mention another city, "unknown". The city they live in now is not the target.
- occupation: "dev" for software developers/engineers, otherwise "other". occupationLabel: a short English job title, e.g. "nurse", "mid-level software developer".
- level: junior (0–2 years of experience), mid (3–5 years), senior (6+).
- education: the highest finished level. secondary = high school, vocational = vocational/trade school, bachelor, master, phd.
- nationality: citizenship as an English country name (e.g. "Hungary"). A CV's address or birthplace alone is not citizenship; use it only if the CV states nationality/citizenship.
- hasWorkPermit: true only if they say they already hold a work permit/visa for the target country.
- german/english: none, basic (A2–B1), good (B2 or above, native, fluent). If unclear, null.
- partner: true if they mention a partner, spouse, wife, husband or being married; false only if they say they move alone. partnerGrossMonthly: the partner's monthly gross (same rules), 0 if the partner doesn't work, null if not stated.
- children: the number of children, if stated (a CV may list it under personal details).
- tripsPerYear: how many times a year they go home, if stated.
- questions: at most 2 short questions about what is missing and matters a lot (salary, savings, a concrete offer, citizenship, a partner's income, children). Empty list if nothing is missing.`;


/** An amount the AI read, to euros: forints at the fixed Eurostat rate. */
const toEur = (v: number, cur: ExtractedProfile["moneyCurrency"]) => Math.round(cur === "HUF" ? v / FX_EUR_HUF : v);
/** A monthly amount to euros; with no stated currency, 30,000 or more a month can only be forints (as in the text parser). */
const eurMonthly = (v: number, cur: ExtractedProfile["moneyCurrency"]) => toEur(v, cur === "unknown" && v >= 30_000 ? "HUF" : cur);

export type ExtractedProfile = z.infer<typeof Extracted>;

/** JSON reply instruction for callers without structured outputs (artifact preview). */
export const PROFILE_JSON_FORMAT = `Reply with only one JSON object with exactly these keys (null when unknown):\n${JSON.stringify(z.toJSONSchema(Extracted).properties)}`;

/** Parse a loosely shaped reply: missing keys become null, then validate. */
export function parseExtracted(raw: unknown): ExtractedProfile | null {
  if (!raw || typeof raw !== "object") return null;
  const base = Object.fromEntries(Object.keys(Extracted.shape).map((k) => [k, k === "questions" ? [] : null]));
  const r = Extracted.safeParse({ ...base, ...(raw as object) });
  return r.success ? r.data : null;
}

/** Only the fields that were actually found, to lay over the current profile. */
export function toPatch(e: z.infer<typeof Extracted>): Partial<Profile> {
  const p: Partial<Profile> = {};
  if (e.age !== null) p.age = e.age;
  if (e.occupation !== "unknown") p.occupation = e.occupation;
  if (e.occupationLabel) p.occupationLabel = e.occupationLabel;
  if (e.level !== "unknown") p.level = e.level;
  if (e.education !== "unknown") { p.education = e.education; p.hasMasters = isMastersOrUp(e.education); }
  if (e.nationality) {
    const n = NATIONALITIES.find((x) => x.toLowerCase() === e.nationality!.trim().toLowerCase());
    if (n) p.nationality = n;
  }
  if (e.hasWorkPermit !== null) p.hasWorkPermit = e.hasWorkPermit;
  if (e.grossMonthly !== null && e.grossMonthly > 0) { p.grossMonthly = eurMonthly(e.grossMonthly, e.moneyCurrency); p.salaryAuto = false; }
  if (e.savings !== null) p.savings = toEur(e.savings, e.moneyCurrency);
  // these describe the home they live in now; the home they want abroad is chosen in the Profile
  if (e.housing !== "unknown") p.homeNow = e.housing;
  if (e.housing === "own") p.rentMonthly = 0;
  else if (e.rentMonthly !== null) p.rentMonthly = eurMonthly(e.rentMonthly, e.moneyCurrency);
  if (e.flatM2 !== null) p.homeM2 = e.flatM2;
  if (e.children !== null) p.children = e.children;
  if (e.isMother !== null) p.isMother = e.isMother;
  if (e.partner !== null) p.partner = e.partner;
  if (e.partnerGrossMonthly !== null) { p.partner = true; p.partnerGross = eurMonthly(e.partnerGrossMonthly, e.moneyCurrency); }
  if (e.targetCity !== "unknown") p.targetCity = e.targetCity;
  if (e.offerAnnualGrossEur !== null && e.targetCity !== "unknown") p.offers = { [e.targetCity]: e.offerAnnualGrossEur };
  if (e.german !== "unknown") p.german = e.german;
  if (e.english !== "unknown") p.english = e.english;
  if (e.tripsPerYear !== null) p.tripsPerYear = e.tripsPerYear;
  return p;
}

/** Rule-based patch: only the fields the text actually mentions. */
export function fallbackPatch(text: string): Partial<Profile> {
  return parseProfileFallback(text);
}
