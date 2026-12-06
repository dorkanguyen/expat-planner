import {
  ALL_LIVE, COST_CATS, FX_EUR_HUF, HU_AVG_GROSS_HUF, LIVE_CITIES, PLI_CATS, PLI_SRC,
  type CostCat, type Grade, type LiveCityId,
} from "../data/cities";
import { AVG_WAGE } from "../data/eurostat";
import type { Profile } from "./profile";
import { HIDDEN_ITEMS, hiddenAmount, itemApplies, type HiddenAmount, type HiddenItem } from "../data/hidden";
import { approxNetAnnual, atNetAnnual, deNetAnnual, factNetAnnual, huNetMonthly, nl30Eligible, nlNetAnnual } from "./tax";
import { fact, TAX_BY_ISO } from "../facts";

export type Scenario = "opt" | "real" | "pess";
export const MONTHS = 60;

export interface ScenarioParams {
  gapMonths: number;
  salaryFactor: number;
  doubleRentMonths: number;
  rentGrowthAbroad: number;
  wageGrowthHu: number; // HUF-ban
  wageGrowthAbroad: number;
  fxDrift: number; // + = forint weakens
  returnRate: number;
  huReliefsEndYear: number | null;
  inflationAbroad: number;
  inflationHuEur: number;
}

/**
 * Scenarios from 10 years of Eurostat/ECB data (fact "scenarios"): realistic = average,
 * optimistic/pessimistic = average ± one standard deviation in the direction that helps/hurts a move.
 * No credible source was found for a job-search gap, double rent or a newcomer pay discount, so those are off.
 */
const SCEN = fact<{ P: Record<string, [number, number, number]>; huRentGrowth: number }>("scenarios")!.value;
const scen = (i: 0 | 1 | 2): ScenarioParams => ({
  gapMonths: 0, salaryFactor: 1, doubleRentMonths: 0, huReliefsEndYear: null,
  rentGrowthAbroad: SCEN.P.rentGrowthAbroad[i], wageGrowthHu: SCEN.P.wageGrowthHu[i], wageGrowthAbroad: SCEN.P.wageGrowthAbroad[i],
  fxDrift: SCEN.P.fxDrift[i], returnRate: SCEN.P.returnRate[i], inflationAbroad: SCEN.P.inflationAbroad[i], inflationHuEur: SCEN.P.inflationHuEur[i],
});
export const SCENARIOS: Record<Scenario, ScenarioParams> = { opt: scen(0), real: scen(1), pess: scen(2) };
/** Hungarian rent growth a year: Eurostat HICP actual rentals, 10-year average. */
const HU_RENT_GROWTH = SCEN.huRentGrowth;

export type ItemId =
  | "tax" | "huRelief" | "nl30" | "double" | "move" | "gap" | "lang" | "buy" | "benefit"
  | `cost_${CostCat}`
  | `hid_${string}`;

export interface CalcItem {
  id: ItemId;
  label: string;
  kind: "monthly" | "one-off" | "rule";
  src: string;
  grade: Grade;
  explain: string;
}

export const ITEMS: CalcItem[] = [
  { id: "tax", label: "Tax and social contributions", kind: "rule", src: "NAV, BMF §32a EStG, WKO, Belastingdienst/KVK 2026", grade: "A", explain: "Switch it off and we compare gross pay: that is the myth." },
  { id: "huRelief", label: "Hungarian reliefs (under-25, mothers, family)", kind: "rule", src: "NAV 2026: under 25, income tax-free up to HUF 715,765/month", grade: "A", explain: "You get them in Hungary and lose them abroad." },
  { id: "nl30", label: "Dutch 30% ruling", kind: "rule", src: "Belastingdienst, Baker Tilly 2026: salary threshold €48,013", grade: "A", explain: "Only if the salary reaches the threshold." },
  { id: "benefit", label: "Local child benefit", kind: "monthly", src: "Kindergeld (BMF), Familienbeihilfe (BKA), SVB", grade: "A", explain: "Per child, per month." },
  { id: "double", label: "Double rent", kind: "one-off", src: "Own estimate", grade: "D", explain: "Overlap between the two flats." },
  { id: "move", label: "Moving", kind: "one-off", src: "Own estimate, €2,000", grade: "D", explain: "Van, furniture, paperwork." },
  { id: "gap", label: "Job-search gap", kind: "one-off", src: "Own estimate, 0–4 months by scenario", grade: "D", explain: "Net pay lost while switching." },
  { id: "lang", label: "Language course", kind: "one-off", src: "Own estimate, €1,500", grade: "D", explain: "A2 → B1, once." },
  { id: "buy", label: "Home purchase costs", kind: "one-off", src: "Transfer tax and agent, per city (Deloitte Property Index method), estimated", grade: "D", explain: "Only when owning: when you buy the new home." },
  ...COST_CATS.map((c) => ({ id: `cost_${c.id}` as ItemId, label: c.label, kind: "monthly" as const, src: c.src, grade: c.grade, explain: "Monthly spending." })),
];

export type Toggles = Partial<Record<ItemId, boolean>>;
export const isOn = (t: Toggles, id: ItemId) => t[id] !== false;

export interface MonthlyBreakdown {
  gross: number;
  tax: number;
  social: number;
  net: number;
  benefit: number;
  flatIncome: number;
  costs: Record<CostCat, number>;
  /** hidden costs (licence fee, dog tax, church tax…), monthly */
  hidden: number;
  spend: number;
  savings: number;
}

export interface CityResult {
  id: LiveCityId;
  grossAnnual: number;
  grossSource: "offer" | "median" | "estimated" | "profile" | "average";
  month1: MonthlyBreakdown;
  oneOffs: { id: ItemId; label: string; amount: number }[];
  oneOffTotal: number;
  deposit: number;
  wealth: number[]; // 0..MONTHS, EUR
  reliefs: { id: string; label: string; monthly: number }[];
  nl30: boolean;
}

export interface SimResult {
  scenario: Scenario;
  /** where you start from: everything is measured against it */
  home: LiveCityId;
  cities: Record<LiveCityId, CityResult>;
  breakEven: Partial<Record<LiveCityId, number | null>>;
  /** difference vs. the home city, per month */
  diff: Partial<Record<LiveCityId, number[]>>;
  grossRatio: Partial<Record<LiveCityId, number>>;
  m2: Record<LiveCityId, number[]>; // m² affordable in months 0..60 (20% down payment + costs)
  startWealth: number;
}

/** city.cost.rent refers to a flat of roughly this size (1 bedroom) */
export const BASE_M2 = 45;
/** lifestyle costs the user can override */
export const SPEND_CATS = ["food", "transport", "fun", "other"] as const;
export type SpendCat = (typeof SPEND_CATS)[number];
/** owned home: 20% down, 25-year annuity mortgage, 1%/year upkeep */
export const MORTGAGE = { down: 0.2, rate: 0.045, years: 25, upkeep: 0.01 };

const isHU = (id: LiveCityId) => id === "budapest";
/** HUF → € for profile amounts (fixed rate) */
export const hufToEur = (huf: number) => huf / FX_EUR_HUF;

/**
 * The "average" annual gross in a city for the profile's occupation, EUR.
 * Non-developers: Hungary = KSH average (HUF, converted at today's rate); elsewhere the Eurostat
 * average wage of the country, fixed in EUR, so the forint rate does not move foreign pay.
 * No Eurostat figure → estimated multiplier × the Eurostat Hungarian average (also fixed EUR).
 */
export function avgGross(id: LiveCityId, p: Pick<Profile, "occupation" | "level">) {
  const c = LIVE_CITIES[id];
  if (p.occupation === "dev") return c.devSalary[p.level];
  if (isHU(id)) return (HU_AVG_GROSS_HUF * 12) / FX_EUR_HUF;
  return AVG_WAGE[c.iso]?.eur ?? c.otherFactor * AVG_WAGE[LIVE_CITIES.budapest.iso].eur;
}

/** Salary source per city for non-developers */
export const wageSrc = (id: LiveCityId) => {
  const c = LIVE_CITIES[id], w = AVG_WAGE[c.iso];
  return isHU(id) ? "KSH average earnings 2026" : w ? `Eurostat average wage ${w.year}` : "estimated multiplier × Eurostat HU average";
};

/** The user's monthly home spending in a category, EUR (own number or the home average) */
export function homeSpend(p: Profile, cat: SpendCat) {
  const own = p.spend?.[cat];
  return own !== undefined && own !== null ? hufToEur(own) : LIVE_CITIES[p.home].cost[cat];
}

export const flatPrice = (id: LiveCityId, m2: number) => LIVE_CITIES[id].pricePerM2 * m2;

/** Monthly housing cost with a mortgage: interest + upkeep (principal repayment stays as wealth) */
/** Mortgage rate for the city's country: ECB (euro area) or Deloitte; otherwise the default (unsourced). */
export function mortgageRate(id: LiveCityId) {
  return fact<{ rate: number }>(`mortgage:${LIVE_CITIES[id].country}`)?.value.rate ?? MORTGAGE.rate;
}

/**
 * Monthly upkeep of an owned flat: Eurostat household spending on dwelling maintenance and repair
 * (per person, upkeep:<country>); without a sourced figure the 1%-of-price default (unsourced).
 */
export function upkeepMonthly(id: LiveCityId, price: number) {
  const f = fact<{ perCapitaYear: number }>(`upkeep:${LIVE_CITIES[id].country}`);
  return f ? f.value.perCapitaYear / 12 : (price * MORTGAGE.upkeep) / 12;
}
/** Legal maximum rental deposit in months (deposit:<country>); 0 = no sourced rule, nothing shown. */
export const depositMonths = (id: LiveCityId) => fact<{ months: number }>(`deposit:${LIVE_CITIES[id].country}`)?.value.months ?? 0;

function ownCostMonthly(price: number, month: number, rate = MORTGAGE.rate, upkeep = (price * MORTGAGE.upkeep) / 12) {
  const i = rate / 12, n = MORTGAGE.years * 12;
  const L0 = price * (1 - MORTGAGE.down);
  const A = (L0 * i) / (1 - Math.pow(1 + i, -n));
  const g = Math.pow(1 + i, month);
  const bal = Math.max(0, L0 * g - (A * (g - 1)) / i);
  return bal * i + upkeep;
}

export function grossFor(id: LiveCityId, p: Profile, sc: ScenarioParams): { gross: number; source: CityResult["grossSource"] } {
  const home = p.home;
  const mine = p.salaryAuto ? avgGross(home, p) : hufToEur(p.huGrossMonthly * 12);
  if (id === home) return { gross: mine, source: p.salaryAuto ? "average" : "profile" };
  const offer = p.offers[id];
  if (offer) return { gross: offer, source: "offer" };
  const c = LIVE_CITIES[id];
  if (p.occupation === "dev") return { gross: c.devSalary[p.level] * sc.salaryFactor, source: "median" };
  // same position relative to the local average: your pay ÷ home average × destination average
  return { gross: mine * (avgGross(id, p) / avgGross(home, p)) * sc.salaryFactor, source: "estimated" };
}

/** Partner's annual gross, EUR: their own pay at home; abroad the same job at local pay levels. 0 = no partner income. */
export function partnerGrossFor(id: LiveCityId, p: Profile, sc: ScenarioParams): number {
  if (!p.partner || !(p.partnerHufGross > 0)) return 0;
  const atHome = hufToEur(p.partnerHufGross * 12);
  if (id === p.home) return atHome;
  const other = { occupation: "other", level: p.level } as const;
  return atHome * (avgGross(id, other) / avgGross(p.home, other)) * sc.salaryFactor;
}

/**
 * How much a household spends compared with one adult (modified OECD scale):
 * first adult 1, a partner +0.5, each child +0.3.
 */
export const householdScale = (p: Pick<Profile, "partner" | "children">) => 1 + (p.partner ? 0.5 : 0) + 0.3 * (p.children || 0);

/** Sourced tax fact (Eurostat, OECD or PwC) for cities without a full tax engine. */
export const taxFact = (id: LiveCityId) => TAX_BY_ISO.get(LIVE_CITIES[id].iso);
/** "Eurostat net earnings 2025", "OECD Taxing Wages 2025", "PwC Worldwide Tax Summaries, reviewed …" */
export function taxSourceLabel(id: LiveCityId) {
  const f = taxFact(id);
  if (!f) return undefined;
  const pub = f.source.publisher;
  return pub === "Eurostat" ? `Eurostat net earnings ${f.value.year} (earn_nt_net), single person`
    : pub === "OECD" ? `OECD Taxing Wages ${f.value.year}, single person`
    : `${pub}, reviewed ${f.sourceUpdated}${f.value.kind === "rules" && f.value.simplified ? `. ${f.value.simplified}` : ""}`;
}

function netAnnual(id: LiveCityId, gross: number, p: Profile, age: number, t: Toggles, fx: number, reliefs: boolean) {
  if (isHU(id)) {
    const r = huNetMonthly((gross * fx) / 12, { age, children: p.children, isMother: p.isMother, reliefs });
    return {
      tax: (r.tax * 12) / fx, social: (r.social * 12) / fx, net: (r.net * 12) / fx,
      reliefs: r.reliefs.map((x) => ({ id: x.id, label: x.label, value: (x.value * 12) / fx })),
    };
  }
  if (id === "vienna") return atNetAnnual(gross);
  if (id === "munich" || id === "berlin") return deNetAnnual(gross, { age, children: p.children });
  if (id === "amsterdam") return nlNetAnnual(gross, { age, hasMasters: p.hasMasters, use30: isOn(t, "nl30") });
  const tf = taxFact(id);
  if (tf) return factNetAnnual(gross, tf.value);
  const tax = LIVE_CITIES[id].tax;
  if (!tax) throw new Error(`No tax model: ${id}`);
  return approxNetAnnual(gross, tax);
}

function breakdown(
  id: LiveCityId, p: Profile, t: Toggles, sc: ScenarioParams, month: number, gross0: number,
): MonthlyBreakdown & { reliefs: CityResult["reliefs"]; nl30: boolean } {
  const year = Math.floor(month / 12);
  const age = p.age + month / 12;
  const c = LIVE_CITIES[id], h = LIVE_CITIES[p.home];
  const hu = isHU(id);
  const fx = FX_EUR_HUF * Math.pow(1 + sc.fxDrift, month / 12);
  // Hungarian pay grows in HUF; in EUR less, as the forint weakens
  const wageG = hu ? (1 + sc.wageGrowthHu) / (1 + sc.fxDrift) - 1 : sc.wageGrowthAbroad;
  const infl = Math.pow(1 + (hu ? sc.inflationHuEur : sc.inflationAbroad), month / 12);
  const rentG = Math.pow(1 + (hu ? HU_RENT_GROWTH : sc.rentGrowthAbroad), month / 12);

  const grossA = gross0 * Math.pow(1 + wageG, year);
  const reliefsActive = isOn(t, "huRelief") && (sc.huReliefsEndYear === null || year < sc.huReliefsEndYear);
  const r = netAnnual(id, grossA, p, age, t, fx, reliefsActive);
  let gross = grossA / 12, tax = r.tax / 12, social = r.social / 12, net = r.net / 12;
  // partner's pay, taxed on its own (family reliefs stay with the main earner)
  const pgA = partnerGrossFor(id, p, sc) * Math.pow(1 + wageG, year);
  if (pgA > 0) {
    const pr = netAnnual(id, pgA, { ...p, children: 0, isMother: false, hasMasters: false }, age, t, fx, reliefsActive);
    gross += pgA / 12; tax += pr.tax / 12; social += pr.social / 12; net += pr.net / 12;
  }
  const nl30 = r.reliefs.some((x) => x.id === "nl30");
  const reliefs = r.reliefs.map((x) => ({ id: x.id, label: x.label, monthly: x.value / 12 }));
  const benefit = !hu && isOn(t, "benefit") ? c.childBenefit * p.children : 0;

  const m2 = p.flatM2;
  const costs = {} as Record<CostCat, number>;
  if (p.housing === "own") costs.rent = ownCostMonthly(flatPrice(id, m2), month, mortgageRate(id), upkeepMonthly(id, flatPrice(id, m2)) * infl);
  else if (id === p.home && p.huRentMonthly > 0) costs.rent = (p.huRentMonthly / (isHU(p.home) ? fx : FX_EUR_HUF)) * rentG;
  else costs.rent = (c.cost.rent / BASE_M2) * m2 * rentG;
  costs.bills = c.cost.bills * (m2 / BASE_M2) * infl;
  // averages are for one adult; an own figure is already the household's
  const scale = householdScale(p);
  for (const cat of SPEND_CATS) {
    const ratio = h.cost[cat] > 0 ? c.cost[cat] / h.cost[cat] : 1;
    costs[cat] = homeSpend(p, cat) * ratio * infl * (p.spend?.[cat] != null ? 1 : scale);
  }
  const adults = p.partner ? 2 : 1;
  costs.health = c.cost.health * adults * infl;
  // trips home: average European return flight per person (fact trip-home, unverified: peak-summer study)
  const fare = fact<{ perPersonReturn: number }>("trip-home")?.value.perPersonReturn ?? 0;
  costs.flights = id === p.home ? 0 : ((p.tripsPerYear ?? 4) * (adults + (p.children || 0)) * fare * infl) / 12;

  if (!isOn(t, "tax")) { tax = 0; social = 0; net = gross; }
  for (const cat of COST_CATS) if (!isOn(t, `cost_${cat.id}`)) costs[cat.id] = 0;
  const hidden = hiddenLines(id, p, t, r.tax / 12).reduce((a, l) => a + l.monthly, 0) * infl;
  const spend = Object.values(costs).reduce((a, b) => a + b, 0) + hidden;
  const savings = net + benefit - spend;
  return { gross, tax, social, net, benefit, flatIncome: 0, costs, hidden, spend, savings, reliefs, nl30 };
}

export function simulate(p: Profile, t: Toggles = {}, scenario: Scenario = "real"): SimResult {
  const sc = SCENARIOS[scenario];
  const home = p.home;
  const startWealth = p.savingsHuf / FX_EUR_HUF;
  const r = sc.returnRate / 12;
  const cities = {} as Record<LiveCityId, CityResult>;

  const { gross: homeGross } = grossFor(home, p, sc);
  const h1 = breakdown(home, p, t, sc, 0, homeGross);

  for (const id of ALL_LIVE) {
    const { gross, source } = id === home ? { gross: homeGross, source: grossFor(home, p, sc).source } : grossFor(id, p, sc);
    const b1 = id === home ? h1 : breakdown(id, p, t, sc, 0, gross);
    const oneOffs: CityResult["oneOffs"] = [];
    if (id !== home) {
      if (p.housing === "rent" && isOn(t, "double") && sc.doubleRentMonths > 0 && isOn(t, "cost_rent"))
        oneOffs.push({ id: "double", label: `Double rent (${sc.doubleRentMonths} mo)`, amount: b1.costs.rent * sc.doubleRentMonths });
      if (p.housing === "own" && isOn(t, "buy"))
        oneOffs.push({ id: "buy", label: "Home purchase costs (transfer tax, agent)", amount: flatPrice(id, p.flatM2) * LIVE_CITIES[id].buyCost });
      if (isOn(t, "gap") && sc.gapMonths > 0)
        oneOffs.push({ id: "gap", label: `Job-search gap (${sc.gapMonths} mo)`, amount: h1.net * sc.gapMonths });
      const moving = fact<{ amount: number }>("one-off:moving")?.value.amount;
      if (moving && isOn(t, "move")) oneOffs.push({ id: "move", label: "Moving (removal price guide, unverified)", amount: moving });
      // language course: no credible source found, so it is not counted
      for (const l of hiddenLines(id, p, t, b1.tax)) if (l.once > 0) oneOffs.push({ id: `hid_${l.item.id}`, label: l.item.label, amount: l.once });
    }
    const oneOffTotal = oneOffs.reduce((a, b) => a + b.amount, 0);
    // month 0 = today, before anything happens: every city starts level with home.
    // The one-off moving costs land in month 1, together with the first month's pay and bills.
    const wealth: number[] = [startWealth];
    let w = wealth[0];
    for (let m = 1; m <= MONTHS; m++) {
      const b = m === 1 ? b1 : breakdown(id, p, t, sc, m - 1, gross);
      w = (m === 1 ? w - oneOffTotal : w) * (1 + r) + b.savings;
      wealth.push(w);
    }
    cities[id] = {
      id, grossAnnual: gross, grossSource: source,
      month1: { gross: b1.gross, tax: b1.tax, social: b1.social, net: b1.net, benefit: b1.benefit, flatIncome: 0, costs: b1.costs, hidden: b1.hidden, spend: b1.spend, savings: b1.savings },
      oneOffs, oneOffTotal,
      deposit: id === home || p.housing === "own" ? 0 : b1.costs.rent * depositMonths(id),
      wealth, reliefs: b1.reliefs, nl30: b1.nl30,
    };
  }

  const hw = cities[home].wealth;
  const breakEven: SimResult["breakEven"] = {};
  const diff: SimResult["diff"] = {};
  const grossRatio: SimResult["grossRatio"] = {};
  for (const id of ALL_LIVE) {
    if (id === home) continue;
    const a = cities[id].wealth;
    diff[id] = a.map((v, i) => v - hw[i]);
    grossRatio[id] = cities[id].grossAnnual / cities[home].grossAnnual;
    let found: number | null = null;
    for (let m = 0; m <= MONTHS; m++) {
      let ok = true;
      for (let j = m; j <= MONTHS; j++) if (a[j] <= hw[j]) { ok = false; break; }
      if (ok) { found = m; break; }
    }
    breakEven[id] = found;
  }
  const m2 = {} as Record<LiveCityId, number[]>;
  for (const id of ALL_LIVE) {
    const c = LIVE_CITIES[id];
    m2[id] = cities[id].wealth.map((w) => Math.max(0, w) / (c.pricePerM2 * (0.2 + c.buyCost)));
  }
  return { scenario, home, cities, breakEven, diff, grossRatio, m2, startWealth };
}

export interface HiddenLine { item: HiddenItem; amount: HiddenAmount | null; monthly: number; once: number; on: boolean }

/**
 * Hidden-cost lines for a city, in month 1 money. Amounts come only from data/hidden.ts;
 * church tax is a share of the income tax the engine computed. Toggled-off lines count 0.
 */
export function hiddenLines(id: LiveCityId, p: Profile, t: Toggles, incomeTaxMonthly: number): HiddenLine[] {
  const out: HiddenLine[] = [];
  for (const item of HIDDEN_ITEMS) {
    if (!itemApplies(item, p.life ?? {})) continue;
    const amount = hiddenAmount(item, id);
    const on = isOn(t, `hid_${item.id}`);
    const monthly = !on || !amount ? 0 : (amount.monthly ?? 0) + (amount.taxShare ?? 0) * incomeTaxMonthly;
    const once = !on || !amount ? 0 : amount.once ?? 0;
    out.push({ item, amount, monthly, once, on });
  }
  return out;
}

/** All scenarios at once (for the range band). */
export function simulateAll(p: Profile, t: Toggles = {}) {
  return { opt: simulate(p, t, "opt"), real: simulate(p, t, "real"), pess: simulate(p, t, "pess") };
}

/** Live item list for a city (for the checklist). */
export function itemsFor(id: LiveCityId, p: Profile, res: SimResult): (CalcItem & { amount: string; applicable: boolean })[] {
  const c = res.cities[id];
  const bp = res.cities[res.home];
  const hn = LIVE_CITIES[res.home].name;
  const eur = (n: number) => `${Math.round(n).toLocaleString("en-GB")} €`;
  return ITEMS.map((it) => {
    let amount = "";
    let applicable = true;
    switch (it.id) {
      case "tax": amount = `${eur(c.month1.gross)} gross → ${eur(c.month1.net)} net / mo`; break;
      case "huRelief": {
        const hu = res.home === "budapest" ? bp : id === "budapest" ? c : null;
        const v = hu ? hu.reliefs.reduce((a, b) => a + b.monthly, 0) : 0;
        applicable = v > 0;
        amount = applicable ? `+${eur(v)}/mo in Hungary (${hu!.reliefs.map((r) => r.label).join(", ")})` : "does not apply to you";
        break;
      }
      case "nl30": applicable = id === "amsterdam"; amount = c.nl30 ? `+${eur(c.reliefs.find((r) => r.id === "nl30")?.monthly ?? 0)}/mo` : (id === "amsterdam" ? "salary below the threshold" : "Amsterdam only"); break;
      case "benefit": applicable = p.children > 0 && id !== "budapest"; amount = applicable ? `${eur(c.month1.benefit)}/mo` : "no children"; break;
      case "double": case "move": case "gap": case "lang": case "buy": {
        const o = c.oneOffs.find((x) => x.id === it.id);
        amount = o ? `${eur(o.amount)}, once` : it.id === "buy" && p.housing !== "own" ? "only when owning" : "€0 in this scenario";
        applicable = id !== res.home && (it.id !== "buy" || p.housing === "own");
        break;
      }
      default: {
        const cat = it.id.replace("cost_", "") as CostCat;
        amount = `${eur(c.month1.costs[cat])}/mo (${hn}: ${eur(bp.month1.costs[cat])})`;
      }
    }
    // sourced housing facts first (rent, transfer tax)
    const rentF = fact(`rent:${id}`);
    if (it.id === "cost_rent" && rentF && p.housing !== "own")
      return { ...it, amount, applicable, grade: "B" as Grade, src: `${rentF.source.publisher}: ${(rentF.value as { basis: string }).basis} (checked ${rentF.checked})` };
    const ttF = fact(`transfer-tax:${LIVE_CITIES[id].country}`);
    if (it.id === "buy" && ttF) return { ...it, amount, applicable, grade: "B" as Grade, src: `Transfer tax: ${ttF.source.publisher}` };
    // for non-precise cities the source and grade differ per city
    const lc = LIVE_CITIES[id];
    if (lc.approx) {
      const v = lc.verified;
      const tl = id !== "berlin" ? taxSourceLabel(id) : undefined;
      if (it.id === "tax" && tl)
        return { ...it, amount, applicable, grade: (taxFact(id)!.source.publisher === "PwC Worldwide Tax Summaries" ? "B" : "A") as Grade, src: tl };
      if (it.id === "tax")
        return { ...it, amount, applicable, ...(v ? v.tax : lc.mock
          ? { grade: "D" as Grade, src: "Demo: rounded effective tax rate, not a real calculation" }
          : { grade: "C" as Grade, src: "Approximate tax model: national bands 2025/26, to be verified" }) };
      if (it.id === "cost_rent" && v) return { ...it, amount, applicable, ...v.rent };
      if (lc.eurostat && (PLI_CATS as readonly string[]).includes(it.id.slice(5)))
        return { ...it, amount, applicable, grade: "B" as Grade, src: PLI_SRC };
      if (it.id.startsWith("cost_"))
        return { ...it, amount, applicable, grade: "D" as Grade, src: lc.mock ? "Demo: price-level estimate" : "Hackathon estimate, to be verified" };
    }
    return { ...it, amount, applicable };
  });
}

export { nl30Eligible };
