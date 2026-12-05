/**
 * Claude inside the claude.ai artifact preview: the page asks Claude on the viewer's own
 * account (the `sample` capability). Outside the preview this resolves null and the app
 * uses its API routes, then the rule-based fallbacks.
 */
export interface SampleFn {
  (input: string, opts?: object): Promise<{ text: string }>;
  json: <T = unknown>(input: string, opts?: { images?: Blob[]; modelTier?: "quick" | "default" | "complex"; cache?: boolean }) => Promise<T>;
  limits: () => Promise<{ images?: { maxCount: number; mediaTypes: string[] } }>;
}

let pending: Promise<SampleFn | null> | null = null;

export function artifactClaude(): Promise<SampleFn | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  const c = (window as unknown as { claude?: { use?: (n: string) => Promise<unknown> } }).claude;
  if (!c?.use) return Promise.resolve(null);
  pending ??= c.use("sample").then((s) => (s as SampleFn) ?? null).catch(() => null);
  return pending;
}

/** Error codes after which the feature should stay hidden for this view. */
export const HIDE_CODES = new Set(["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed"]);

export function sampleErrorText(e: unknown): string {
  const code = (e as { code?: string })?.code;
  if (code === "not_granted") return "Claude wasn’t allowed for this page, so the rules ran instead.";
  if (code === "rate_limited") return "Claude is busy or your usage limit is reached. Try again a bit later.";
  if (code === "invalid_json") return "Claude’s answer couldn’t be read. Try again.";
  return "Claude couldn’t answer right now.";
}
