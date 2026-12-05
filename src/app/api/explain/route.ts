import { AI_MODEL, getClient } from "@/lib/ai/client";
import { fallbackExplanation, type CitySummary } from "@/lib/ai/summary";

const SYSTEM = `Egy magyar pénzügyi tervező app magyarázója vagy. Kapsz egy JSON-t egy determinisztikus szimuláció eredményéről (EUR, havi és 5 éves számok).
Írj 4–5 rövid magyar mondatot, tegező hangnemben, tárgyilagosan:
1. a bruttó szorzó és hogy 1 év múlva előrébb vagy hátrébb lenne-e, mint otthon (a "home" város; a "budapest" kulcsú mezők az otthoni várost jelentik);
2. a 2–3 legnagyobb tétel, ami elviszi a különbséget, számokkal;
3. a megtérülési hónap és az 5 éves különbség;
4. egy konkrét, a számokból következő tipp (pl. 26 éves korig várni, kisebb lakás, albérlet helyett vásárlás vagy fordítva, 30%-os szabály).
CSAK a JSON-ban szereplő számokat használd, ne számolj új adót, ne találj ki adatot. Nincs felsorolás, nincs címsor, nincs markdown.`;

export async function POST(req: Request) {
  const { summary } = (await req.json()) as { summary: CitySummary };
  const fallback = fallbackExplanation(summary);
  const client = getClient();
  if (!client) return Response.json({ text: fallback, source: "fallback" });
  try {
    const res = await client.messages.create({
      model: AI_MODEL,
      max_tokens: 2000,
      output_config: { effort: "low" },
      system: SYSTEM,
      messages: [{ role: "user", content: JSON.stringify(summary) }],
    });
    if (res.stop_reason === "refusal") throw new Error("refusal");
    const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
    if (!text) throw new Error("empty");
    return Response.json({ text, source: "ai" });
  } catch (err) {
    console.error("explain AI error", err);
    return Response.json({ text: fallback, source: "fallback" });
  }
}
