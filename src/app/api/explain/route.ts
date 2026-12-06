import { AI_MODEL, fastThinking, getClient } from "@/lib/ai/client";
import { EXPLAIN_SYSTEM, explainFallback, explainPrompt, type ExplainInput } from "@/lib/ai/explain";

export const maxDuration = 30;

export async function POST(req: Request) {
  const i = (await req.json()) as ExplainInput;
  if (!i || !Array.isArray(i.monthly)) return Response.json({ error: "bad input" }, { status: 400 });
  const client = getClient();
  if (!client) return Response.json({ text: explainFallback(i), source: "fallback" });
  try {
    const res = await client.messages.create({
      model: AI_MODEL,
      ...fastThinking(),
      max_tokens: 600,
      output_config: { effort: "low" },
      system: EXPLAIN_SYSTEM,
      messages: [{ role: "user", content: explainPrompt(i) }],
    }, { timeout: 25_000 });
    const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();
    if (!text || res.stop_reason === "refusal") throw new Error("empty");
    return Response.json({ text, source: "ai" });
  } catch (err) {
    console.error("explain AI error", err);
    return Response.json({ text: explainFallback(i), source: "fallback" });
  }
}
