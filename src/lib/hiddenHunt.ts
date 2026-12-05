import { z } from "zod";
import { HIDDEN_ITEMS, HIDDEN_QUESTIONS, hiddenAmount, relevantQuestions, type Answers, type HiddenQ } from "./data/hidden";
import { LIVE_CITIES, type LiveCityId } from "./data/cities";

/** What the hunter returns for one city: which questions to ask, and one-line reasons. */
export interface Hunt {
  /** unanswered questions worth asking, most important first (max 3) */
  ask: { q: HiddenQ; why: string }[];
  /** one sentence per hidden-cost item id, for this city */
  why: Record<string, string>;
  /** things to check that we do not price (no amounts) */
  checks: string[];
  source: "ai" | "rules";
}

export interface HuntInput {
  city: LiveCityId;
  home: LiveCityId;
  answers: Answers;
  children: number;
  partner: boolean;
  occupationLabel: string;
  age: number;
}

/** Rule-based hunter: used without an API key, and when the AI call fails. */
export function huntFallback(i: HuntInput): Hunt {
  const qs = relevantQuestions(i.city, i.home).filter((q) => !i.answers[q]);
  // daycare only matters with children; ask it first then, else drop it
  const order = qs.filter((q) => q !== "daycare" || i.children > 0)
    .sort((a, b) => (a === "daycare" ? -1 : b === "daycare" ? 1 : 0));
  const city = LIVE_CITIES[i.city].name;
  const ask = order.slice(0, 3).map((q) => {
    const items = HIDDEN_ITEMS.filter((it) => it.q === q);
    return { q, why: `${items[0].why} We have ${city} data for it.` };
  });
  const why = Object.fromEntries(HIDDEN_ITEMS.map((it) => [it.id, it.why]));
  return { ask, why, checks: [], source: "rules" };
}

export const QUESTION_TEXT = (q: HiddenQ) => HIDDEN_QUESTIONS[q].text;

const Q_IDS = Object.keys(HIDDEN_QUESTIONS) as [HiddenQ, ...HiddenQ[]];
const ITEM_IDS = HIDDEN_ITEMS.map((i) => i.id) as [string, ...string[]];

export const HuntOut = z.object({
  ask: z.array(z.object({ q: z.enum(Q_IDS), why: z.string().describe("one short sentence, specific to this city and person") }))
    .describe("at most 3 of the candidate questions, most money-relevant first; leave out ones that clearly do not fit the person"),
  why: z.array(z.object({ id: z.enum(ITEM_IDS), why: z.string() })).describe("one short sentence per listed item: why it costs money in this city"),
  checks: z.array(z.string()).describe("at most 2 other costs this person should check in this city that the list does not cover, WITHOUT any amounts or numbers"),
});

export const HUNT_SYSTEM = `You are the "hidden cost hunter" in an expat reality-check planner. People compare salaries and forget costs like licence fees, dog tax, church tax or daycare.
You get a person, a target city, candidate questions and the cost items the app has data for.
Your job is only relevance and explanation:
- Pick which candidate questions to ask (max 3, most money first). Skip a question that clearly does not fit (e.g. daycare with no children).
- For each listed item, one plain sentence on why it costs money in this city. Use the given facts only.
- checks: at most 2 other things worth checking there (e.g. parking permits, compulsory health insurance) with NO numbers.
Never state or invent amounts; the app computes all money from its sourced data. Plain, friendly English, max 20 words per sentence.`;


/** The user turn: the person, the city, candidate questions and the priced items. */
export function huntPrompt(i: HuntInput): { user: string; candidates: HiddenQ[] } {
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
  return { user, candidates };
}

export const HUNT_JSON_FORMAT = `Reply with only one JSON object of this shape: ${JSON.stringify(z.toJSONSchema(HuntOut).properties)}`;

/** Keep only allowed questions and ids; anything missing falls back to the rules. */
export function sanitizeHunt(raw: unknown, i: HuntInput): Hunt {
  const fb = huntFallback(i);
  const { candidates } = huntPrompt(i);
  const p = HuntOut.safeParse(raw);
  if (!p.success) return fb;
  const o = p.data;
  return {
    ask: o.ask.filter((a) => candidates.includes(a.q)).slice(0, 3),
    why: { ...fb.why, ...Object.fromEntries(o.why.map((w) => [w.id, w.why])) },
    checks: o.checks.slice(0, 2),
    source: "ai",
  };
}
