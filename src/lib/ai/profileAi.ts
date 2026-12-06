import { z } from "zod";
import { ALL_LIVE, CITY_ID_LIST, FX_EUR_HUF, type LiveCityId } from "@/lib/data/cities";
import { DEFAULT_PROFILE, isMastersOrUp, parseProfileFallback, type Profile } from "@/lib/sim/profile";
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
  huGrossMonthlyHuf: z.number().nullable(),
  savingsHuf: z.number().nullable(),
  housing: z.enum(["rent", "own", "unknown"]),
  huRentMonthlyHuf: z.number().nullable(),
  flatM2: z.number().nullable().describe("flat size in m², if stated"),
  children: z.number().nullable(),
  isMother: z.boolean().nullable(),
  partner: z.boolean().nullable().describe("moving together with a partner/spouse"),
  partnerGrossMonthlyHuf: z.number().nullable().describe("partner's monthly gross salary in HUF; 0 if they don't work"),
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
- Store money in HUF: monthly gross salary, savings and monthly rent. "700k" or "700 ezer" = 700000, "1.2 million" = 1200000. If the user gives euros, convert at 1 EUR = ${FX_EUR_HUF} HUF (an annual euro salary: divide by 12 first).
- The job offer abroad is annual gross EUR; "€45k" = 45000. If they give a monthly figure, multiply by 12 (by 14 for Austria).
- targetCity must be one of: ${CITY_ID_LIST}. If they mention another city, "unknown". The city they live in now is not the target.
- occupation: "dev" for software developers/engineers, otherwise "other". occupationLabel: a short English job title, e.g. "nurse", "mid-level software developer".
- level: junior (0–2 years of experience), mid (3–5 years), senior (6+).
- education: the highest finished level. secondary = high school, vocational = vocational/trade school, bachelor, master, phd.
- nationality: citizenship as an English country name (e.g. "Hungary"). A CV's address or birthplace alone is not citizenship; use it only if the CV states nationality/citizenship.
- hasWorkPermit: true only if they say they already hold a work permit/visa for the target country.
- german/english: none, basic (A2–B1), good (B2 or above, native, fluent). If unclear, null.
- partner: true if they mention a partner, spouse, wife, husband or being married; false only if they say they move alone. partnerGrossMonthlyHuf: the partner's monthly gross in HUF (same conversion rules), 0 if the partner doesn't work, null if not stated.
- children: the number of children, if stated (a CV may list it under personal details).
- tripsPerYear: how many times a year they go home, if stated.
- questions: at most 2 short questions about what is missing and matters a lot (salary, savings, a concrete offer, citizenship, a partner's income, children). Empty list if nothing is missing.`;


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
  if (e.huGrossMonthlyHuf !== null) { p.huGrossMonthly = e.huGrossMonthlyHuf; p.salaryAuto = false; }
  if (e.savingsHuf !== null) p.savingsHuf = e.savingsHuf;
  if (e.housing !== "unknown") p.housing = e.housing;
  if (e.housing === "own") p.huRentMonthly = 0;
  else if (e.huRentMonthlyHuf !== null) p.huRentMonthly = e.huRentMonthlyHuf;
  if (e.flatM2 !== null) p.flatM2 = e.flatM2;
  if (e.children !== null) p.children = e.children;
  if (e.isMother !== null) p.isMother = e.isMother;
  if (e.partner !== null) p.partner = e.partner;
  if (e.partnerGrossMonthlyHuf !== null) { p.partner = true; p.partnerHufGross = e.partnerGrossMonthlyHuf; }
  if (e.targetCity !== "unknown") p.targetCity = e.targetCity;
  if (e.offerAnnualGrossEur !== null && e.targetCity !== "unknown") p.offers = { [e.targetCity]: e.offerAnnualGrossEur };
  if (e.german !== "unknown") p.german = e.german;
  if (e.english !== "unknown") p.english = e.english;
  if (e.tripsPerYear !== null) p.tripsPerYear = e.tripsPerYear;
  return p;
}

/** Rule-based patch: whatever the parser read that differs from the defaults. */
export function fallbackPatch(text: string): Partial<Profile> {
  const f = parseProfileFallback(text);
  // "employee" is the parser's placeholder when no job was named
  if (f.occupation === "other" && f.occupationLabel === "employee") f.occupationLabel = DEFAULT_PROFILE.occupationLabel;
  return Object.fromEntries(
    (Object.keys(f) as (keyof Profile)[]).filter((k) => JSON.stringify(f[k]) !== JSON.stringify(DEFAULT_PROFILE[k])).map((k) => [k, f[k]]),
  ) as Partial<Profile>;
}

