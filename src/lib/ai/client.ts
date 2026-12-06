import Anthropic from "@anthropic-ai/sdk";

/** Haiku 5.5 by default: these are short extraction/explanation tasks, speed matters in the demo. */
export const AI_MODEL = process.env.AI_MODEL || "claude-haiku-5-5";

/**
 * Turn thinking off where the model allows it, so answers start right away.
 * Haiku 5.5 takes {type: "disabled"}; Sonnet 5.5 rejects that and uses {type: "between_tools"}
 * (no tools here, so no thinking). Other models keep their default.
 */
export function fastThinking(model = AI_MODEL): { thinking?: Anthropic.ThinkingConfigParam } {
  if (model.startsWith("claude-haiku-5")) return { thinking: { type: "disabled" } };
  if (model.startsWith("claude-sonnet-5-5")) return { thinking: { type: "between_tools" } };
  return {};
}

export function getClient(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) return null;
  return new Anthropic({ timeout: 25_000, maxRetries: 1 });
}
