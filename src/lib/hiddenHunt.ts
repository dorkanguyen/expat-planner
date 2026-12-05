import { HIDDEN_ITEMS, HIDDEN_QUESTIONS, relevantQuestions, type Answers, type HiddenQ } from "./data/hidden";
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
