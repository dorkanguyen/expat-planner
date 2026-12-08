import type { Profile } from "@/lib/sim/profile";
import { artifactClaude, sampleErrorText } from "./artifact";
import { PROFILE_JSON_FORMAT, PROFILE_SYSTEM, fallbackPatch, parseExtracted, toPatch } from "./profileAi";

export interface ProfileAiResult { patch: Partial<Profile>; questions: string[]; source: "ai" | "fallback"; error?: string }
export type ProfileInput = { text: string } | { file: File };

const fileB64 = (f: File) => new Promise<string>((ok, err) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(",")[1] ?? "");
  r.onerror = () => err(r.error);
  r.readAsDataURL(f);
});

/**
 * Fill the profile with AI. Order: Claude in the artifact preview (viewer's own account),
 * then the app's API route, then the rule-based parser (text only).
 */
export async function askProfile(input: ProfileInput): Promise<ProfileAiResult> {
  const file = "file" in input ? input.file : null;
  const isPdf = !!file && (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"));
  const isImage = !!file && file.type.startsWith("image/");
  const text = "text" in input ? input.text : file && !isPdf && !isImage ? await file.text() : "";

  const sample = await artifactClaude();
  if (sample) {
    if (isPdf) return { patch: {}, questions: [], source: "fallback", error: "In this preview Claude can’t open PDFs. Drop a screenshot or photo of your CV (PNG or JPG), or paste its text below." };
    const what = isImage ? "The attached image is my CV." : file ? `This is my CV:\n\n${text.slice(0, 30_000)}` : text.slice(0, 2000);
    try {
      const raw = await sample.json(`${PROFILE_SYSTEM}\n\n${PROFILE_JSON_FORMAT}\n\nInput:\n"""\n${what}\n"""`, isImage ? { images: [file!], modelTier: "quick" } : { modelTier: "quick" });
      const e = parseExtracted(raw);
      if (!e) throw { code: "invalid_json" };
      return { patch: toPatch(e), questions: e.questions.slice(0, 2), source: "ai" };
    } catch (err) {
      if (isImage) return { patch: {}, questions: [], source: "fallback", error: sampleErrorText(err) };
      return { patch: fallbackPatch(text), questions: [], source: "fallback", error: `${sampleErrorText(err)} Filled in with simple rules.` };
    }
  }

  try {
    const body = file ? { file: { name: file.name, mediaType: isPdf ? "application/pdf" : isImage ? file.type : "text/plain", data: await fileB64(file) } } : { text };
    const r = await fetch("api/profile", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => null);
    if (!j && r.status === 413) return { patch: {}, questions: [], source: "fallback", error: "The file is too large to send (max 3 MB)." };
    if (!j) throw new Error(String(r.status));
    if (!r.ok || j.error) return { patch: {}, questions: [], source: "fallback", error: j.error || `Something went wrong (${r.status}).` };
    return j as ProfileAiResult;
  } catch {
    // no server (static preview): rules only
    if (file && (isPdf || isImage)) return { patch: {}, questions: [], source: "fallback", error: "Reading a CV needs the AI. Type a sentence about yourself instead, or fill in the fields by hand." };
    return { patch: fallbackPatch(text), questions: [], source: "fallback" };
  }
}
