import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { AI_MODEL, getClient } from "@/lib/ai/client";
import { HIDDEN_ITEMS, HIDDEN_QUESTIONS, hiddenAmount, relevantQuestions, type HiddenQ } from "@/lib/data/hidden";
import { LIVE_CITIES } from "@/lib/data/cities";
import { huntFallback, type HuntInput } from "@/lib/hiddenHunt";

export const maxDuration = 30;

const Q_IDS = Object.keys(HIDDEN_QUESTIONS) as [HiddenQ, ...HiddenQ[]];
const ITEM_IDS = HIDDEN_ITEMS.map((i) => i.id) as [string, ...string[]];

const Out = z.object({
  ask: z.array(z.object({ q: z.enum(Q_IDS), why: z.string().describe("one short sentence, specific to this city and person") }))
    .describe("at most 3 of the candidate questions, most money-relevant first; leave out ones that clearly do not fit the person"),
  why: z.array(z.object({ id: z.enum(ITEM_IDS), why: z.string() })).describe("one short sentence per listed item: why it costs money in this city"),
  checks: z.array(z.string()).describe("at most 2 other costs this person should check in this city that the list does not cover, WITHOUT any amounts or numbers"),
});

const SYSTEM = `You are the "hidden cost hunter" in an expat reality-check planner. People compare salaries and forget costs like licence fees, dog tax, church tax or daycare.
You get a person, a target city, candidate questions and the cost items the app has data for.
Your job is only relevance and explanation:
- Pick which candidate questions to ask (max 3, most money first). Skip a question that clearly does not fit (e.g. daycare with no children).
- For each listed item, one plain sentence on why it costs money in this city. Use the given facts only.
- checks: at most 2 other things worth checking there (e.g. parking permits, compulsory health insurance) with NO numbers.
Never state or invent amounts; the app computes all money from its sourced data. Plain, friendly English, max 20 words per sentence.`;

export async function POST(req: Request) {
  const i = (await req.json()) as HuntInput;
  if (!LIVE_CITIES[i.city] || !LIVE_CITIES[i.home]) return Response.json({ error: "unknown city" }, { status: 400 });
  const fallback = huntFallback(i);
  const client = getClient();
  if (!client) return Response.json(fallback);

  const c = LIVE_CITIES[i.city];
  const candidates = relevantQuestions(i.city, i.home).filter((q) => !i.answers[q]);
  const items = HIDDEN_ITEMS.map((it) => {
    const a = hiddenAmount(it, i.city);
    return `- ${it.id} (${it.label}${it.q ? `, if ${it.q}=${it.when}` : ", every household"}): ${a ? `${a.note ?? ""} [source: ${a.src}]` : "no data for this city"}`;
  }).join("\n");
  const user = `Person: ${i.age}-year-old ${i.occupationLabel}, ${i.partner ? "with a partner" : "alone"}, ${i.children} child(ren). Moving from ${LIVE_CITIES[i.home].name} to ${c.name}, ${c.country}.
Already answered: ${JSON.stringify(i.answers)}
Candidate questions: ${candidates.map((q) => `${q} ("${HIDDEN_QUESTIONS[q].text}")`).join(", ") || "none"}
Items:
${items}`;

  try {
    const res = await client.messages.parse({
      model: AI_MODEL,
      max_tokens: 1500,
      output_config: { effort: "low", format: zodOutputFormat(Out) },
      system: SYSTEM,
      messages: [{ role: "user", content: user }],
    });
    const o = res.parsed_output;
    if (res.stop_reason === "refusal" || !o) throw new Error("no parse");
    return Response.json({
      ask: o.ask.filter((a) => candidates.includes(a.q)).slice(0, 3),
      why: { ...fallback.why, ...Object.fromEntries(o.why.map((w) => [w.id, w.why])) },
      checks: o.checks.slice(0, 2),
      source: "ai",
    });
  } catch (err) {
    console.error("hidden AI error", err);
    return Response.json(fallback);
  }
}
