import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { AI_MODEL, getClient } from "@/lib/ai/client";
import { whatIfFallback, type WhatIfChange } from "@/lib/ai/whatif";
import type { Profile } from "@/lib/sim/profile";
import { ALL_LIVE, CITY_ID_LIST, type LiveCityId } from "@/lib/data/cities";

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
  note: z.string().describe("egy rövid magyar mondat arról, mit változtattál a szimuláción"),
});

const SYSTEM = `Egy magyar expat-tervező "mi lenne ha" értelmezője vagy. A felhasználó kérdését fordítsd le a szimuláció paramétereinek változtatására.
Csak azt a mezőt töltsd ki, ami a kérdésből következik, a többi null, a listák üresek. Nem számolsz, a számítást a motor végzi.
Példák: "és ha 26 éves koromig várok?" → age: 26. "és ha megveszem a lakást?" → housing: own. "70 négyzetméteres lakással?" → flatM2: 70. "nem járok haza" → turnOff: [cost_flights].
"München 60 ezerrel?" → offerCity: munich, offerAnnualGrossEur: 60000, switchCity: munich. "rosszabb esetben?" → scenario: pess.
Városok (id): ${CITY_ID_LIST}.
A tételek: tax (adó és járulék), huRelief (magyar kedvezmények), nl30 (holland 30%-os szabály), double (dupla lakbér), move (költözés), gap (állásrés), lang (nyelvtanfolyam), buy (lakásvásárlás költségei), benefit (családi juttatás), cost_* (havi költéskategóriák).`;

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
      messages: [{ role: "user", content: `Jelenlegi profil: ${JSON.stringify(profile)}\nKiválasztott város: ${city}\nKérdés: ${question.slice(0, 500)}` }],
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
