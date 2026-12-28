import { COST_CATS, LIVE_CITIES, type LiveCityId } from "@/lib/data/cities";
import { z } from "zod";
import type { SimResult } from "@/lib/sim/engine";

/** Everything Claude gets to explain one city at one month of the time machine: numbers only, all from the engine. */
export interface ExplainInput {
  home: string;
  dest: string;
  month: number;
  scenario: string;
  /** destination minus home at this month, EUR */
  ahead: number;
  breakEven: number | null;
  /** monthly, month 1, EUR: [label, home, destination] */
  monthly: [string, number, number][];
  oneOffs: [string, number][];
}

const r = Math.round;

export function explainInput(res: SimResult, id: LiveCityId, month: number): ExplainInput {
  const h = res.cities[res.home], d = res.cities[id];
  const monthly: [string, number, number][] = [
    ["Gross pay", r(h.month1.gross), r(d.month1.gross)],
    ["Net pay", r(h.month1.net), r(d.month1.net)],
    ["Child benefit", r(h.month1.benefit), r(d.month1.benefit)],
    ["Your flat at home (rent after tax, upkeep)", r(h.month1.flatIncome), r(d.month1.flatIncome)],
    ...COST_CATS.map((c) => [c.label, r(h.month1.costs[c.id]), r(d.month1.costs[c.id])] as [string, number, number]),
    ["Hidden costs", r(h.month1.hidden), r(d.month1.hidden)],
    ["Left over (saved)", r(h.month1.savings), r(d.month1.savings)],
  ].filter(([, a, b]) => a !== 0 || b !== 0) as [string, number, number][];
  return {
    home: LIVE_CITIES[res.home].name, dest: LIVE_CITIES[id].name, month, scenario: res.scenario,
    ahead: r(res.diff[id]![month]), breakEven: res.breakEven[id] ?? null, monthly,
    oneOffs: d.oneOffs.map((o) => [o.label, r(o.amount)]),
  };
}

export const EXPLAIN_SYSTEM = `You explain one result of an expat planner in plain, friendly English to the person who moves.
You get the engine's numbers: monthly money in both cities, one-off moving costs, how far ahead or behind they are at one month, and the break-even month.
Rules: use only these numbers, never invent or recalculate others; round to the nearest €10 or €100. Explain WHY the gap is what it is at that month: what pushes it up (usually pay), what pulls it down (rent, costs, one-offs), and how it changes over time. 3–4 short sentences, no lists, no headings, no advice about tax.`;

export const explainPrompt = (i: ExplainInput) =>
  `Moving from ${i.home} to ${i.dest}, ${i.scenario} scenario. At month ${i.month} of 60 they are ${i.ahead >= 0 ? "ahead" : "behind"} by €${Math.abs(i.ahead)} compared with staying.
Break-even month: ${i.breakEven === null ? "not within 5 years" : i.breakEven}.
Monthly, first month (label: ${i.home} → ${i.dest}, EUR):
${i.monthly.map(([l, a, b]) => `- ${l}: ${a} → ${b}`).join("\n")}
One-off costs of moving: ${i.oneOffs.length ? i.oneOffs.map(([l, v]) => `${l} €${v}`).join(", ") : "none"}.
Why is the gap what it is at month ${i.month}?`;

/** Without Claude: the same story from the numbers, by rule. */
export function explainFallback(i: ExplainInput): string {
  const get = (l: string) => i.monthly.find((m) => m[0] === l);
  const net = get("Net pay"), left = get("Left over (saved)");
  const one = i.oneOffs.reduce((s, [, v]) => s + v, 0);
  const parts: string[] = [];
  if (net) parts.push(`Net pay is €${Math.abs(net[2] - net[1]).toLocaleString("en-GB")} a month ${net[2] >= net[1] ? "higher" : "lower"} in ${i.dest}.`);
  if (left) parts.push(`After all costs you put away €${left[2].toLocaleString("en-GB")} a month there, against €${left[1].toLocaleString("en-GB")} in ${i.home}.`);
  if (one) parts.push(`Moving costs about €${one.toLocaleString("en-GB")} up front, which the monthly difference has to win back first.`);
  parts.push(i.breakEven === null ? "Within five years it does not pay off." : `It pays off from month ${i.breakEven}; at month ${i.month} you are ${i.ahead >= 0 ? "ahead" : "behind"} by €${Math.abs(i.ahead).toLocaleString("en-GB")}.`);
  return parts.join(" ");
}

/** Labels the engine can send; anything else is dropped before it reaches a prompt. */
const LABELS = new Set(["Gross pay", "Net pay", "Child benefit", ...COST_CATS.map((c) => c.label), "Hidden costs", "Left over (saved)"]);
const CITY_NAMES = new Set(Object.values(LIVE_CITIES).map((c) => c.name));
const money = z.number().finite().gt(-1e7).lt(1e7);
const ExplainSchema = z.object({
  home: z.string().refine((s) => CITY_NAMES.has(s)),
  dest: z.string().refine((s) => CITY_NAMES.has(s)),
  month: z.number().int().min(0).max(60),
  scenario: z.enum(["opt", "real", "pess"]),
  ahead: money,
  breakEven: z.number().int().min(0).max(60).nullable(),
  monthly: z.array(z.tuple([z.string(), money, money])).max(30),
  oneOffs: z.array(z.tuple([z.string().max(60).regex(/^[\p{L} ,’'()/-]+$/u), money])).max(20),
});

/** A request body checked against what explainInput produces, or null. */
export function parseExplainInput(raw: unknown): ExplainInput | null {
  const r = ExplainSchema.safeParse(raw);
  if (!r.success) return null;
  return { ...r.data, monthly: r.data.monthly.filter(([l]) => LABELS.has(l)), oneOffs: r.data.oneOffs };
}
