import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { AI_MODEL, getClient } from "@/lib/ai/client";
import { whatIfFallback, type WhatIfChange } from "@/lib/ai/whatif";
import type { Profile } from "@/lib/sim/profile";
import { ALL_LIVE, CITY_ID_LIST, FX_EUR_HUF, type LiveCityId } from "@/lib/data/cities";

const Change = z.object({
  age: z.number().nullable(),
  huGrossMonthlyHuf: z.number().nullable(),
  savingsHuf: z.number().nullable(),
  housing: z.enum(["rent", "own"]).nullable(),
  flatM2: z.number().nullable(),
  children: z.number().nullable(),
  offerCity: z.enum(ALL_LIVE as [LiveCityId, ...LiveCityId[]]).nullable(),
  offerAnnualGrossEur: z.number().nullable(),
  switchCity: z.enum(ALL_LIVE as [LiveCityId, ...LiveCityId[]]).nullable(),
  scenario: z.enum(["opt", "real", "pess"]).nullable(),
  turnOff: z.array(z.enum(["tax", "huRelief", "nl30", "double", "move", "gap", "lang", "buy", "benefit", "cost_rent", "cost_bills", "cost_food", "cost_transport", "cost_health", "cost_fun", "cost_flights", "cost_other"])),
  turnOn: z.array(z.enum(["tax", "huRelief", "nl30", "double", "move", "gap", "lang", "buy", "benefit", "cost_rent", "cost_bills", "cost_food", "cost_transport", "cost_health", "cost_fun", "cost_flights", "cost_other"])),
  note: z.string().describe("one short English sentence on what you changed in the simulation"),
});

const SYSTEM = `You are the "what if" interpreter of an expat planner. Turn the user's question into changes to the simulation parameters.
Fill only the fields that follow from the question; everything else is null and the lists are empty. You do not calculate; the engine does.
The user may write in English or Hungarian. Money in the profile is stored in HUF (1 EUR = ${FX_EUR_HUF} HUF).
Examples: "what if I wait until I'm 26?" → age: 26. "what if I buy the flat?" → housing: own. "with a 70 m² flat?" → flatM2: 70. "I don't go home" → turnOff: [cost_flights].
"Munich with 60k?" → offerCity: munich, offerAnnualGrossEur: 60000, switchCity: munich. "worst case?" → scenario: pess.
Cities (id): ${CITY_ID_LIST}.
Items: tax (tax and contributions), huRelief (Hungarian reliefs), nl30 (Dutch 30% ruling), double (double rent), move (moving), gap (job-search gap), lang (language course), buy (home purchase costs), benefit (child benefit), cost_* (monthly spending categories).`;

export async function POST(req: Request) {
  const { question, profile, city } = (await req.json()) as { question: string; profile: Profile; city: string };
  const fallback = whatIfFallback(question ?? "", profile);
  const client = getClient();
  if (!client) return Response.json({ change: fallback, source: "fallback" });
  try {
    const res = await client.messages.parse({
      model: AI_MODEL,
      max_tokens: 2000,
      output_config: { effort: "low", format: zodOutputFormat(Change) },
      system: SYSTEM,
      messages: [{ role: "user", content: `Current profile: ${JSON.stringify(profile)}\nSelected city: ${city}\nQuestion: ${question.slice(0, 500)}` }],
    });
    const c = res.parsed_output;
    if (res.stop_reason === "refusal" || !c) throw new Error("no parse");
    const change: WhatIfChange = { profilePatch: {}, toggles: {}, note: c.note };
    if (c.age !== null) change.profilePatch.age = c.age;
    if (c.huGrossMonthlyHuf !== null) { change.profilePatch.huGrossMonthly = c.huGrossMonthlyHuf; change.profilePatch.salaryAuto = false; }
    if (c.savingsHuf !== null) change.profilePatch.savingsHuf = c.savingsHuf;
    if (c.housing !== null) change.profilePatch.housing = c.housing;
    if (c.flatM2 !== null) change.profilePatch.flatM2 = c.flatM2;
    if (c.children !== null) change.profilePatch.children = c.children;
    if (c.offerCity && c.offerAnnualGrossEur) change.profilePatch.offers = { ...profile.offers, [c.offerCity]: c.offerAnnualGrossEur };
    if (c.switchCity) change.city = c.switchCity;
    if (c.scenario) change.scenario = c.scenario;
    for (const k of c.turnOff) change.toggles[k] = false;
    for (const k of c.turnOn) change.toggles[k] = true;
    return Response.json({ change, source: "ai" });
  } catch (err) {
    console.error("whatif AI error", err);
    return Response.json({ change: fallback, source: "fallback" });
  }
}
