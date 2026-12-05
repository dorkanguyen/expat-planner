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
  flatM2: z.number().nullable().describe("lakásméret m²-ben, ha mondja"),
  children: z.number().nullable(),
  isMother: z.boolean(),
  hasMasters: z.boolean(),
  targetCity: z.enum(ALL_LIVE as [LiveCityId, ...LiveCityId[]]).nullable(),
  offerAnnualGrossEur: z.number().nullable(),
  german: z.enum(["none", "basic", "good"]).nullable(),
  english: z.enum(["none", "basic", "good"]).nullable(),
  tripsPerYear: z.number().nullable(),
  questions: z.array(z.string()).describe("legfeljebb 2 rövid, magyar pontosító kérdés a hiányzó, eredményt erősen befolyásoló adatokról"),
});

const SYSTEM = `Egy magyar "expat reality check" tervező profilkinyerője vagy. A felhasználó egy-két mondatban leírja magát magyarul.
Olvasd ki a mezőket. Szabályok:
- Összegek forintban, havi bruttó; "700 ezer" = 700000, "1,2 millió" = 1200000.
- A külföldi ajánlat éves bruttó euróban; "45 ezer eurós" = 45000. Ha havi összeget mond, szorozd 12-vel (Bécsnél 14-gyel).
- targetCity csak ezek egyike lehet: ${CITY_ID_LIST}. Ha más várost említ, null.
- Ha nem derül ki egy szám, null. Ne találj ki számot.
- german/english: none (nem beszél), basic (alapfok, A2–B1), good (B2 felett). Ha nem derül ki, null.
- tripsPerYear: hányszor jár haza évente, ha mondja.
- level: junior (0–2 év), mid (medior, 3–5 év), senior.
- questions: legfeljebb 2 rövid kérdés arról, ami hiányzik és sokat számít (pl. megtakarítás, van-e konkrét ajánlat, mekkora a lakása). Ha minden megvan, üres lista.`;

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
