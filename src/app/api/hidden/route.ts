import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { AI_MODEL, fastThinking, getClient } from "@/lib/ai/client";
import { LIVE_CITIES } from "@/lib/data/cities";
import { rateLimited, readJson, tooMany } from "@/lib/ai/guard";
import { HUNT_SYSTEM, HuntOut, huntFallback, huntPrompt, sanitizeHunt, type HuntInput } from "@/lib/hiddenHunt";

export const maxDuration = 30;

export async function POST(req: Request) {
  const raw = (await readJson(req)) as Partial<HuntInput> | null;
  const known = (c: unknown): c is HuntInput["city"] => typeof c === "string" && Object.hasOwn(LIVE_CITIES, c);
  if (!raw || !known(raw.city) || !known(raw.home)) return Response.json({ error: "unknown city" }, { status: 400 });
  const answers = Object.fromEntries(
    Object.entries(raw.answers && typeof raw.answers === "object" ? raw.answers : {})
      .filter(([k, v]) => /^[a-z]{1,20}$/.test(k) && typeof v === "string").map(([k, v]) => [k, (v as string).slice(0, 40)]),
  ) as HuntInput["answers"];
  const i: HuntInput = {
    city: raw.city, home: raw.home, answers,
    children: Math.max(0, Math.min(10, Math.round(Number(raw.children) || 0))),
    partner: raw.partner === true,
    occupationLabel: String(raw.occupationLabel ?? "").slice(0, 60),
    age: Math.max(16, Math.min(99, Math.round(Number(raw.age) || 35))),
  };
  const client = getClient();
  if (!client) return Response.json(huntFallback(i));
  if (rateLimited(req)) return tooMany();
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
