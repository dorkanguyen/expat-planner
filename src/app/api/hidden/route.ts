import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { AI_MODEL, fastThinking, getClient } from "@/lib/ai/client";
import { LIVE_CITIES } from "@/lib/data/cities";
import { HUNT_SYSTEM, HuntOut, huntFallback, huntPrompt, sanitizeHunt, type HuntInput } from "@/lib/hiddenHunt";

export const maxDuration = 30;

export async function POST(req: Request) {
  const i = (await req.json()) as HuntInput;
  if (!LIVE_CITIES[i.city] || !LIVE_CITIES[i.home]) return Response.json({ error: "unknown city" }, { status: 400 });
  const client = getClient();
  if (!client) return Response.json(huntFallback(i));
  try {
    const res = await client.messages.parse({
      model: AI_MODEL,
      ...fastThinking(),
      max_tokens: 1500,
      output_config: { effort: "low", format: zodOutputFormat(HuntOut) },
      system: HUNT_SYSTEM,
      messages: [{ role: "user", content: huntPrompt(i).user }],
    });
    if (res.stop_reason === "refusal" || !res.parsed_output) throw new Error("no parse");
    return Response.json(sanitizeHunt(res.parsed_output, i));
  } catch (err) {
    console.error("hidden AI error", err);
    return Response.json(huntFallback(i));
  }
}
