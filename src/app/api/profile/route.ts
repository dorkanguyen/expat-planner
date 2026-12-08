import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { AI_MODEL, fastThinking, getClient } from "@/lib/ai/client";
import { Extracted, PROFILE_SYSTEM as SYSTEM, fallbackPatch, toPatch } from "@/lib/ai/profileAi";
import { rateLimited, readJson, tooMany } from "@/lib/ai/guard";

export const maxDuration = 60;

/** Vercel Functions take request bodies up to 4.5 MB; base64 adds a third. */
const MAX_FILE = 3 * 1024 * 1024;

interface Body { text?: string; file?: { name: string; mediaType: string; data: string } }

export async function POST(req: Request) {
  const body = (await readJson(req)) as Body | null;
  if (!body) return Response.json({ error: "The request could not be read. If you sent a file, it may be too large (max 3 MB)." }, { status: 400 });
  const { text, file } = body;
  const isPdf = file?.mediaType === "application/pdf";
  const img = file && /^image\/(png|jpeg|webp)$/.test(file.mediaType) ? (file.mediaType as "image/png" | "image/jpeg" | "image/webp") : null;
  // plain-text CVs are read as text
  const plain = file && !isPdf && !img ? Buffer.from(file.data, "base64").toString("utf8") : null;
  const input = (plain ?? text ?? "").trim();

  if (file && Buffer.byteLength(file.data, "base64") > MAX_FILE) return Response.json({ error: "The file is over 3 MB." }, { status: 413 });

  const client = getClient();
  if (!client) {
    if (isPdf || img) return Response.json({ error: "Reading a PDF needs the AI key. Type a sentence about yourself instead, or fill in the fields by hand." }, { status: 503 });
    return Response.json({ patch: fallbackPatch(input), questions: [], source: "fallback" });
  }
  if (!isPdf && !img && !input) return Response.json({ patch: {}, questions: [], source: "fallback" });
  if (rateLimited(req, 6)) return tooMany();

  const content: Anthropic.ContentBlockParam[] = img
    ? [
        { type: "image", source: { type: "base64", media_type: img, data: file!.data } },
        { type: "text", text: "This image is my CV. Fill in my profile from it." },
      ]
    : isPdf
    ? [
        { type: "document", source: { type: "base64", media_type: "application/pdf", data: file!.data } },
        { type: "text", text: "This is my CV. Fill in my profile from it." },
      ]
    : [{ type: "text", text: file ? `This is my CV:\n\n${input.slice(0, 30_000)}` : input.slice(0, 2000) }];

  try {
    const res = await client.messages.parse({
      model: AI_MODEL,
      ...fastThinking(),
      max_tokens: 4000,
      output_config: { effort: "low", format: zodOutputFormat(Extracted) },
      system: SYSTEM,
      messages: [{ role: "user", content }],
    }, { timeout: 55_000 });
    const e = res.parsed_output;
    if (res.stop_reason === "refusal" || !e) throw new Error("no parse");
    return Response.json({ patch: toPatch(e), questions: e.questions.slice(0, 2), source: "ai" });
  } catch (err) {
    console.error("profile AI error", err);
    if (isPdf || img) return Response.json({ error: "The AI couldn’t read this CV. Try again, or fill in the fields by hand." }, { status: 502 });
    return Response.json({ patch: fallbackPatch(input), questions: [], source: "fallback" });
  }
}
