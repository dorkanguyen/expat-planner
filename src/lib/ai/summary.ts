import { COST_CATS, LIVE_CITIES, type LiveCityId } from "../data/cities";
import { MONTHS, type SimResult, type Toggles, ITEMS, isOn } from "../sim/engine";
import type { Profile } from "../sim/profile";
import { art } from "../ui/format";

export interface CitySummary {
  city: string;
  /** true: becsült adómodell és költések, a magyarázat jelezze */
  approxData: boolean;
  demoData: boolean;
  cityIn: string;
  /** honnan indul (a „budapest” mezők valójában ezt a várost jelentik) */
  home: string;
  homeIn: string;
  scenario: string;
  grossRatio: number;
  netMonthly: { budapest: number; city: number };
  savingsMonthly: { budapest: number; city: number };
  wealth: { m12: { budapest: number; city: number }; m60: { budapest: number; city: number } };
  breakEvenMonth: number | null;
  biggestCostGaps: { label: string; diffPerMonth: number }[];
  oneOffs: { label: string; amount: number }[];
  lostHungarianReliefsPerMonth: { label: string; amount: number }[];
  localBonuses: { label: string; amount: number }[];
  apartmentM2At60: { budapest: number; city: number };
  disabledItems: string[];
  profile: { age: number; occupation: string; children: number; housing: string; flatM2: number };
}

const r0 = (n: number) => Math.round(n);

export function summarize(id: LiveCityId, p: Profile, res: SimResult, t: Toggles): CitySummary {
  const c = res.cities[id], b = res.cities[res.home];
  const gaps = COST_CATS.map((k) => ({ label: k.label, diffPerMonth: r0(c.month1.costs[k.id] - b.month1.costs[k.id]) }))
    .sort((x, y) => y.diffPerMonth - x.diffPerMonth).slice(0, 3);
  return {
    city: LIVE_CITIES[id].name,
    approxData: !!LIVE_CITIES[id].approx && !LIVE_CITIES[id].verified,
    demoData: !!LIVE_CITIES[id].mock,
    cityIn: LIVE_CITIES[id].inName,
    home: LIVE_CITIES[res.home].name,
    homeIn: LIVE_CITIES[res.home].inName,
    scenario: res.scenario === "real" ? "reális" : res.scenario === "opt" ? "optimista" : "pesszimista",
    grossRatio: Math.round((res.grossRatio[id] ?? 1) * 10) / 10,
    netMonthly: { budapest: r0(b.month1.net), city: r0(c.month1.net) },
    savingsMonthly: { budapest: r0(b.month1.savings), city: r0(c.month1.savings) },
    wealth: { m12: { budapest: r0(b.wealth[12]), city: r0(c.wealth[12]) }, m60: { budapest: r0(b.wealth[MONTHS]), city: r0(c.wealth[MONTHS]) } },
    breakEvenMonth: res.breakEven[id] ?? null,
    biggestCostGaps: gaps,
    oneOffs: c.oneOffs.map((o) => ({ label: o.label, amount: r0(o.amount) })),
    lostHungarianReliefsPerMonth: b.reliefs.map((x) => ({ label: x.label, amount: r0(x.monthly) })),
    localBonuses: c.reliefs.map((x) => ({ label: x.label, amount: r0(x.monthly) })),
    apartmentM2At60: { budapest: Math.round(res.m2[res.home][MONTHS] * 10) / 10, city: Math.round(res.m2[id][MONTHS] * 10) / 10 },
    disabledItems: ITEMS.filter((i) => !isOn(t, i.id)).map((i) => i.label),
    profile: { age: p.age, occupation: p.occupationLabel, children: p.children, housing: p.housing === "own" ? "saját lakás" : "albérlet", flatM2: p.flatM2 },
  };
}

const fmt = (n: number) => `${Math.abs(n).toLocaleString("hu-HU")} €`;

/** Determinisztikus magyarázat, ha nincs AI: ugyanaz a sablon, mint amit az AI-tól kérünk. */
export function fallbackExplanation(s: CitySummary): string {
  const d12 = s.wealth.m12.city - s.wealth.m12.budapest;
  const d60 = s.wealth.m60.city - s.wealth.m60.budapest;
  const parts: string[] = [];
  parts.push(`${s.cityIn} a bruttód ${String(s.grossRatio).replace(".", ",")}-szeres lenne, a havi megtakarításod viszont ${fmt(s.savingsMonthly.budapest)} helyett ${fmt(s.savingsMonthly.city)}.`);
  parts.push(d12 < 0
    ? `Egy év múlva ${fmt(d12)}-val kevesebb pénzed lenne, mint ha itthon maradsz.`
    : `Egy év múlva már ${fmt(d12)}-val előrébb lennél.`);
  const gap = s.biggestCostGaps[0];
  const why = [`a ${gap.label.toLowerCase()} (+${fmt(gap.diffPerMonth)}/hó)`];
  if (s.oneOffs.length) why.push(`az egyszeri költségek (${fmt(s.oneOffs.reduce((a, b) => a + b.amount, 0))})`);
  if (s.lostHungarianReliefsPerMonth.length) why.push(`az itthoni ${s.lostHungarianReliefsPerMonth[0].label.replace(/^\S/, (ch) => ch.toLowerCase())} (${fmt(s.lostHungarianReliefsPerMonth[0].amount)}/hó)`);
  parts.push(`A különbséget főleg ${why.join(", ")} viszi el.`);
  parts.push(s.breakEvenMonth !== null
    ? `${art(s.breakEvenMonth, true)} ${s.breakEvenMonth}. hónapban éred utol magad, 5 év múlva ${d60 >= 0 ? "+" : "−"}${fmt(d60)} a különbség.`
    : `${s.scenario === "optimista" ? "Az" : "A"} ${s.scenario} forgatókönyvben 5 év alatt sem éred utol az otthoni utat (${d60 >= 0 ? "+" : "−"}${fmt(d60)}).`);
  parts.push(`Lakásra váltva: 5 év múlva ${s.homeIn} kb. ${String(s.apartmentM2At60.budapest).replace(".", ",")} m², ${s.cityIn} ${String(s.apartmentM2At60.city).replace(".", ",")} m² önerőd lenne.`);
  return parts.join(" ");
}
