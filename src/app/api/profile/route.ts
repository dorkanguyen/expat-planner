import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { AI_MODEL, getClient } from "@/lib/ai/client";
import { DEFAULT_PROFILE, isMastersOrUp, parseProfileFallback, type Profile } from "@/lib/sim/profile";
import { ALL_LIVE, CITY_ID_LIST, FX_EUR_HUF, type LiveCityId } from "@/lib/data/cities";
import { NATIONALITIES } from "@/lib/visa";

const Extracted = z.object({
  age: z.number().nullable(),
  occupation: z.enum(["dev", "other"]).nullable(),
  occupationLabel: z.string().nullable(),
  level: z.enum(["junior", "mid", "senior"]).nullable(),
  education: z.enum(["secondary", "vocational", "bachelor", "master", "phd"]).nullable(),
  nationality: z.string().nullable().describe("citizenship as an English country name, only if stated"),
  hasWorkPermit: z.boolean().nullable(),
  huGrossMonthlyHuf: z.number().nullable(),
  savingsHuf: z.number().nullable(),
  housing: z.enum(["rent", "own"]).nullable(),
  huRentMonthlyHuf: z.number().nullable(),
  flatM2: z.number().nullable().describe("flat size in m², if stated"),
  children: z.number().nullable(),
  isMother: z.boolean().nullable(),
  partner: z.boolean().nullable().describe("moving together with a partner/spouse"),
  partnerGrossMonthlyHuf: z.number().nullable().describe("partner's monthly gross salary in HUF; 0 if they don't work"),
  targetCity: z.enum(ALL_LIVE as [LiveCityId, ...LiveCityId[]]).nullable(),
  offerAnnualGrossEur: z.number().nullable(),
  german: z.enum(["none", "basic", "good"]).nullable(),
  english: z.enum(["none", "basic", "good"]).nullable(),
  tripsPerYear: z.number().nullable(),
  questions: z.array(z.string()).describe("at most 2 short English follow-up questions about missing data that strongly affects the result"),
});

const SYSTEM = `You extract a profile for an "expat reality check" planner. You get either a sentence or two about the person (English or Hungarian) or their CV.
Read out the fields. Rules:
- Only fill a field when the input states it or it follows directly (e.g. a CV's newest degree, years of experience → level). Otherwise null. Never invent numbers.
- Store money in HUF: monthly gross salary, savings and monthly rent. "700k" or "700 ezer" = 700000, "1.2 million" = 1200000. If the user gives euros, convert at 1 EUR = ${FX_EUR_HUF} HUF (an annual euro salary: divide by 12 first).
- The job offer abroad is annual gross EUR; "€45k" = 45000. If they give a monthly figure, multiply by 12 (by 14 for Austria).
- targetCity must be one of: ${CITY_ID_LIST}. If they mention another city, null. The city they live in now is not the target.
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

export const maxDuration = 60;

const MAX_FILE = 5 * 1024 * 1024;

interface Body { text?: string; file?: { name: string; mediaType: string; data: string } }

/** Only the fields that were actually found, to lay over the current profile. */
function toPatch(e: z.infer<typeof Extracted>): Partial<Profile> {
  const p: Partial<Profile> = {};
  if (e.age !== null) p.age = e.age;
  if (e.occupation !== null) p.occupation = e.occupation;
  if (e.occupationLabel) p.occupationLabel = e.occupationLabel;
  if (e.level !== null) p.level = e.level;
  if (e.education !== null) { p.education = e.education; p.hasMasters = isMastersOrUp(e.education); }
  if (e.nationality) {
    const n = NATIONALITIES.find((x) => x.toLowerCase() === e.nationality!.trim().toLowerCase());
    if (n) p.nationality = n;
  }
  if (e.hasWorkPermit !== null) p.hasWorkPermit = e.hasWorkPermit;
  if (e.huGrossMonthlyHuf !== null) { p.huGrossMonthly = e.huGrossMonthlyHuf; p.salaryAuto = false; }
  if (e.savingsHuf !== null) p.savingsHuf = e.savingsHuf;
  if (e.housing !== null) p.housing = e.housing;
  if (e.housing === "own") p.huRentMonthly = 0;
  else if (e.huRentMonthlyHuf !== null) p.huRentMonthly = e.huRentMonthlyHuf;
  if (e.flatM2 !== null) p.flatM2 = e.flatM2;
  if (e.children !== null) p.children = e.children;
  if (e.isMother !== null) p.isMother = e.isMother;
  if (e.partner !== null) p.partner = e.partner;
  if (e.partnerGrossMonthlyHuf !== null) { p.partner = true; p.partnerHufGross = e.partnerGrossMonthlyHuf; }
  if (e.targetCity !== null) p.targetCity = e.targetCity;
  if (e.offerAnnualGrossEur !== null && e.targetCity) p.offers = { [e.targetCity]: e.offerAnnualGrossEur };
  if (e.german !== null) p.german = e.german;
  if (e.english !== null) p.english = e.english;
  if (e.tripsPerYear !== null) p.tripsPerYear = e.tripsPerYear;
  return p;
}

/** Rule-based patch: whatever the parser read that differs from the defaults. */
function fallbackPatch(text: string): Partial<Profile> {
  const f = parseProfileFallback(text);
  // "employee" is the parser's placeholder when no job was named
  if (f.occupation === "other" && f.occupationLabel === "employee") f.occupationLabel = DEFAULT_PROFILE.occupationLabel;
  return Object.fromEntries(
    (Object.keys(f) as (keyof Profile)[]).filter((k) => JSON.stringify(f[k]) !== JSON.stringify(DEFAULT_PROFILE[k])).map((k) => [k, f[k]]),
  ) as Partial<Profile>;
}

export async function POST(req: Request) {
  const { text, file } = (await req.json()) as Body;
  const isPdf = file?.mediaType === "application/pdf";
  // plain-text CVs are read as text
  const plain = file && !isPdf ? Buffer.from(file.data, "base64").toString("utf8") : null;
  const input = (plain ?? text ?? "").trim();

  if (file && Buffer.byteLength(file.data, "base64") > MAX_FILE) return Response.json({ error: "The file is over 5 MB." }, { status: 413 });

  const client = getClient();
  if (!client) {
    if (isPdf) return Response.json({ error: "Reading a PDF needs the AI key. Type a sentence about yourself instead, or fill in the fields by hand." }, { status: 503 });
    return Response.json({ patch: fallbackPatch(input), questions: [], source: "fallback" });
  }
  if (!isPdf && !input) return Response.json({ patch: {}, questions: [], source: "fallback" });

  const content: Anthropic.ContentBlockParam[] = isPdf
    ? [
        { type: "document", source: { type: "base64", media_type: "application/pdf", data: file!.data } },
        { type: "text", text: "This is my CV. Fill in my profile from it." },
      ]
    : [{ type: "text", text: file ? `This is my CV:\n\n${input.slice(0, 30_000)}` : input.slice(0, 2000) }];

  try {
    const res = await client.messages.parse({
      model: AI_MODEL,
      max_tokens: 4000,
      output_config: { effort: "low", format: zodOutputFormat(Extracted) },
      system: SYSTEM,
      messages: [{ role: "user", content }],
    }, { timeout: 55_000 });
    const e = res.parsed_output;
    if (res.stop_reason === "refusal" || !e) throw new Error("no parse");
    return Response.json({ patch: toPatch(e), questions: e.questions.slice(0, 2), source: "ai" });
  } catch (err) {
    console.error("profile AI error", err);
    if (isPdf) return Response.json({ error: "The AI couldn’t read this CV. Try again, or fill in the fields by hand." }, { status: 502 });
    return Response.json({ patch: fallbackPatch(input), questions: [], source: "fallback" });
  }
}
