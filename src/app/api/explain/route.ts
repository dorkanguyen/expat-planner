import { AI_MODEL, getClient } from "@/lib/ai/client";
import { fallbackExplanation, type CitySummary } from "@/lib/ai/summary";

const SYSTEM = `You explain results in an expat money-planning app. You get JSON with the output of a deterministic simulation (EUR, monthly and 5-year figures).
Write 4–5 short English sentences, second person, plain and matter-of-fact:
1. the gross pay multiple and whether after 1 year the user would be ahead of or behind staying at home (the "home" city);
2. the 2–3 biggest items eating the difference, with numbers;
3. the break-even month and the 5-year difference;
4. one concrete tip that follows from the numbers (e.g. wait until 26, a smaller flat, buying instead of renting or the reverse, the Dutch 30% ruling).
If approxData or demoData is true, say briefly that the city's data is estimated.
Use ONLY numbers from the JSON; do not compute new taxes or invent data. No lists, no headings, no markdown.`;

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
