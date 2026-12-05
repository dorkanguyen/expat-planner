import { COST_CATS, LIVE_CITIES, type LiveCityId } from "../data/cities";
import { MONTHS, type SimResult, type Toggles, ITEMS, isOn } from "../sim/engine";
import type { Profile } from "../sim/profile";

export interface CitySummary {
  city: string;
  /** true: estimated tax model and costs; the explanation should say so */
  approxData: boolean;
  demoData: boolean;
  /** the city the user starts from (all "home" fields refer to it) */
  home: string;
  scenario: string;
  grossRatio: number;
  netMonthly: { home: number; city: number };
  savingsMonthly: { home: number; city: number };
  wealth: { m12: { home: number; city: number }; m60: { home: number; city: number } };
  breakEvenMonth: number | null;
  biggestCostGaps: { label: string; diffPerMonth: number }[];
  oneOffs: { label: string; amount: number }[];
  lostHomeReliefsPerMonth: { label: string; amount: number }[];
  localBonuses: { label: string; amount: number }[];
  apartmentM2At60: { home: number; city: number };
  disabledItems: string[];
  profile: { age: number; occupation: string; children: number; housing: string; flatM2: number };
}

const r0 = (n: number) => Math.round(n);
const r1 = (n: number) => Math.round(n * 10) / 10;

export function summarize(id: LiveCityId, p: Profile, res: SimResult, t: Toggles): CitySummary {
  const c = res.cities[id], b = res.cities[res.home];
  const gaps = COST_CATS.map((k) => ({ label: k.label, diffPerMonth: r0(c.month1.costs[k.id] - b.month1.costs[k.id]) }))
    .sort((x, y) => y.diffPerMonth - x.diffPerMonth).slice(0, 3);
  return {
    city: LIVE_CITIES[id].name,
    approxData: !!LIVE_CITIES[id].approx && !LIVE_CITIES[id].verified,
    demoData: !!LIVE_CITIES[id].mock,
    home: LIVE_CITIES[res.home].name,
    scenario: res.scenario === "real" ? "realistic" : res.scenario === "opt" ? "optimistic" : "pessimistic",
    grossRatio: r1(res.grossRatio[id] ?? 1),
    netMonthly: { home: r0(b.month1.net), city: r0(c.month1.net) },
    savingsMonthly: { home: r0(b.month1.savings), city: r0(c.month1.savings) },
    wealth: { m12: { home: r0(b.wealth[12]), city: r0(c.wealth[12]) }, m60: { home: r0(b.wealth[MONTHS]), city: r0(c.wealth[MONTHS]) } },
    breakEvenMonth: res.breakEven[id] ?? null,
    biggestCostGaps: gaps,
    oneOffs: c.oneOffs.map((o) => ({ label: o.label, amount: r0(o.amount) })),
    lostHomeReliefsPerMonth: b.reliefs.map((x) => ({ label: x.label, amount: r0(x.monthly) })),
    localBonuses: c.reliefs.map((x) => ({ label: x.label, amount: r0(x.monthly) })),
    apartmentM2At60: { home: r1(res.m2[res.home][MONTHS]), city: r1(res.m2[id][MONTHS]) },
    disabledItems: ITEMS.filter((i) => !isOn(t, i.id)).map((i) => i.label),
    profile: { age: p.age, occupation: p.occupationLabel, children: p.children, housing: p.housing === "own" ? "owns a flat" : "rents", flatM2: p.flatM2 },
  };
}

const fmt = (n: number) => `€${Math.abs(n).toLocaleString("en-GB")}`;
const sign = (n: number) => `${n >= 0 ? "+" : "−"}${fmt(n)}`;

/** Deterministic explanation when there is no AI: the same template we ask the AI for. */
export function fallbackExplanation(s: CitySummary): string {
  const d12 = s.wealth.m12.city - s.wealth.m12.home;
  const d60 = s.wealth.m60.city - s.wealth.m60.home;
  const parts: string[] = [];
  parts.push(`In ${s.city} your gross pay would be ${s.grossRatio}× higher, and you would save ${fmt(s.savingsMonthly.city)} a month instead of ${fmt(s.savingsMonthly.home)}.`);
  parts.push(d12 < 0
    ? `After one year you would have ${fmt(d12)} less than if you stayed in ${s.home}.`
    : `After one year you would already be ${fmt(d12)} ahead.`);
  const gap = s.biggestCostGaps[0];
  const why = [`${gap.label.toLowerCase()} (+${fmt(gap.diffPerMonth)}/mo)`];
  if (s.oneOffs.length) why.push(`one-off costs (${fmt(s.oneOffs.reduce((a, b) => a + b.amount, 0))})`);
  if (s.lostHomeReliefsPerMonth.length) why.push(`losing the ${s.lostHomeReliefsPerMonth[0].label.replace(/^\S/, (ch) => ch.toLowerCase())} at home (${fmt(s.lostHomeReliefsPerMonth[0].amount)}/mo)`);
  parts.push(`The gap is mostly eaten by ${why.join(", ")}.`);
  parts.push(s.breakEvenMonth !== null
    ? `You catch up with your stay-at-home self in month ${s.breakEvenMonth}; after 5 years the difference is ${sign(d60)}.`
    : `In the ${s.scenario} scenario you never catch up within 5 years (${sign(d60)}).`);
  parts.push(`In flat terms: after 5 years your down payment would buy about ${s.apartmentM2At60.home} m² in ${s.home} and ${s.apartmentM2At60.city} m² in ${s.city}.`);
  return parts.join(" ");
}
