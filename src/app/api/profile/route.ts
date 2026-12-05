import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { AI_MODEL, getClient } from "@/lib/ai/client";
import { parseProfileFallback, type Profile } from "@/lib/sim/profile";
import { ALL_LIVE, CITY_ID_LIST, type LiveCityId } from "@/lib/data/cities";

const Extracted = z.object({
  age: z.number().nullable(),
  occupation: z.enum(["dev", "other"]),
  occupationLabel: z.string(),
  level: z.enum(["junior", "mid", "senior"]),
  huGrossMonthlyHuf: z.number().nullable(),
  savingsHuf: z.number().nullable(),
  housing: z.enum(["rent", "own"]).nullable(),
  huRentMonthlyHuf: z.number().nullable(),
  flatM2: z.number().nullable().describe("flat size in m², if stated"),
  children: z.number().nullable(),
  isMother: z.boolean(),
  hasMasters: z.boolean(),
  targetCity: z.enum(ALL_LIVE as [LiveCityId, ...LiveCityId[]]).nullable(),
  offerAnnualGrossEur: z.number().nullable(),
  german: z.enum(["none", "basic", "good"]).nullable(),
  english: z.enum(["none", "basic", "good"]).nullable(),
  tripsPerYear: z.number().nullable(),
  questions: z.array(z.string()).describe("at most 2 short English follow-up questions about missing data that strongly affects the result"),
});

const SYSTEM = `You extract a profile for an "expat reality check" planner. The user describes themselves in a sentence or two, in English or Hungarian.
Read out the fields. Rules:
- Store money in HUF: monthly gross salary, savings and monthly rent. "700k" or "700 ezer" = 700000, "1.2 million" = 1200000. If the user gives euros, convert at 1 EUR = 390 HUF (an annual euro salary: divide by 12 first).
- The job offer abroad is annual gross EUR; "€45k" = 45000. If they give a monthly figure, multiply by 12 (by 14 for Austria).
- targetCity must be one of: ${CITY_ID_LIST}. If they mention another city, null. The city they live in now is not the target.
- If a number is not stated, null. Never invent numbers.
- german/english: none, basic (A2–B1), good (B2 or above). If unclear, null.
- tripsPerYear: how many times a year they go home, if stated.
- level: junior (0–2 years), mid (3–5 years), senior.
- occupationLabel: a short English job title, e.g. "nurse", "mid-level software developer".
- questions: at most 2 short questions about what is missing and matters a lot (savings, a concrete offer, flat size). Empty list if nothing is missing.`;

export async function POST(req: Request) {
  const { text } = (await req.json()) as { text: string };
  const fallback = parseProfileFallback(text ?? "");
  const client = getClient();
  if (!client || !text?.trim()) return Response.json({ profile: fallback, questions: [], source: "fallback" });
  try {
    const res = await client.messages.parse({
      model: AI_MODEL,
      max_tokens: 2000,
      output_config: { effort: "low", format: zodOutputFormat(Extracted) },
      system: SYSTEM,
      messages: [{ role: "user", content: text.slice(0, 2000) }],
    });
    const e = res.parsed_output;
    if (res.stop_reason === "refusal" || !e) throw new Error("no parse");
    const p: Profile = {
      ...fallback,
      age: e.age ?? fallback.age,
      occupation: e.occupation,
      occupationLabel: e.occupationLabel || fallback.occupationLabel,
      level: e.level,
      huGrossMonthly: e.huGrossMonthlyHuf ?? fallback.huGrossMonthly,
      salaryAuto: e.huGrossMonthlyHuf === null ? fallback.salaryAuto : false,
      savingsHuf: e.savingsHuf ?? fallback.savingsHuf,
      housing: e.housing ?? fallback.housing,
      huRentMonthly: e.housing === "own" ? 0 : e.huRentMonthlyHuf ?? fallback.huRentMonthly,
      flatM2: e.flatM2 ?? fallback.flatM2,
      children: e.children ?? 0,
      isMother: e.isMother,
      hasMasters: e.hasMasters,
      targetCity: e.targetCity ?? fallback.targetCity,
      german: e.german ?? fallback.german,
      english: e.english ?? fallback.english,
      tripsPerYear: e.tripsPerYear ?? fallback.tripsPerYear,
      offers: e.offerAnnualGrossEur && e.targetCity ? { [e.targetCity]: e.offerAnnualGrossEur } : {},
    };
    return Response.json({ profile: p, questions: e.questions.slice(0, 2), source: "ai" });
  } catch (err) {
    console.error("profile AI error", err);
    return Response.json({ profile: fallback, questions: [], source: "fallback" });
  }
}
