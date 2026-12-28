import {
  ALL_LIVE, COST_CATS, FX_EUR_HUF, HU_AVG_GROSS_HUF, LIVE_CITIES,
  type CostCat, type LiveCityId,
} from "../data/cities";
import { AVG_WAGE } from "../data/eurostat";
import type { Profile } from "./profile";
import { HIDDEN_ITEMS, hiddenAmount, itemApplies, type HiddenAmount, type HiddenItem } from "../data/hidden";
import { approxNetAnnual, atNetAnnual, deNetAnnual, factNetAnnual, huNetMonthly, nl30Eligible, nlNetAnnual } from "./tax";
import { fact, TAX_BY_ISO } from "../facts";
import { xlsxNetAnnual } from "../data/eurostatCities";

export type Scenario = "opt" | "real" | "pess";
export const MONTHS = 60;

export interface ScenarioParams {
  gapMonths: number;
  salaryFactor: number;
  doubleRentMonths: number;
  rentGrowthAbroad: number;
  wageGrowthHu: number; // in HUF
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


export type Toggles = Partial<Record<ItemId, boolean>>;
export const isOn = (t: Toggles, id: ItemId) => t[id] !== false;

export interface MonthlyBreakdown {
  gross: number;
  tax: number;
  /** the main earner's income tax alone (the base of church tax), monthly */
  incomeTax: number;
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

/** One year of the simulation, EUR: gross − tax − rent − other + benefit + flatIncome − oneOff + interest = saved. */
export interface YearSum {
  gross: number;
  /** tax and social contributions */
  tax: number;
  /** rent, or interest and upkeep of an own flat */
  rent: number;
  /** all other spending, hidden costs included */
  other: number;
  benefit: number;
  flatIncome: number;
  oneOff: number;
  interest: number;
  /** the change in wealth over the year */
  saved: number;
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
  /** years 1..5 */
  years: YearSum[];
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
/** Developer pay only where it is measured (Euro Top Tech city medians); elsewhere it is not estimated. */
export const devPaySourced = (id: LiveCityId) => !LIVE_CITIES[id].xlsx && !LIVE_CITIES[id].approx || !!LIVE_CITIES[id].verified?.salary?.src.startsWith("Euro Top Tech");

export function avgGross(id: LiveCityId, p: Pick<Profile, "occupation" | "level">) {
  const c = LIVE_CITIES[id];
  if (p.occupation === "dev" && devPaySourced(id)) return c.devSalary[p.level];
  // Eurostat-only database: national average wage × city pay factor (regional pay ÷ national pay per employee)
  if (c.xlsx) return c.xlsx.grossCity;
  if (isHU(id)) return (HU_AVG_GROSS_HUF * 12) / FX_EUR_HUF;
  return AVG_WAGE[c.iso]?.eur ?? c.otherFactor * AVG_WAGE[LIVE_CITIES.budapest.iso].eur;
}


/** The user's monthly home spending in a category, EUR (own number or the home average) */
export function homeSpend(p: Profile, cat: SpendCat) {
  const own = p.spend?.[cat];
  return own !== undefined && own !== null ? own : LIVE_CITIES[p.home].cost[cat];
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

/** Average rent for a flat of m² in the city (official rent per m²), today, EUR a month. */
export const avgRent = (id: LiveCityId, m2: number) => (LIVE_CITIES[id].cost.rent / BASE_M2) * m2;

/** The sourced rule for renting out a flat in a country (rental-tax:<country>). */
type RentalTaxRule = {
  regime?: "flat" | "progressive" | "exempt" | "other"; rate: number | null; taxableShare?: number; socialContributions?: number;
};

/**
 * Share of the rent paid as tax when you rent out your flat at home while you work abroad (rental-tax:<country>).
 * flat: rate (+ social contributions) on the taxable share, e.g. Hungary 15% on 90% of the rent (NAV).
 * progressive: the taxable share is taxed with the country's normal income-tax rules; as you earn your wage
 * abroad, the rent is the only income taxed there (tax treaties and foreign tax credits are not modelled).
 * exempt: 0. null = no sourced rule, or a rule the app cannot model (e.g. the Dutch deemed return).
 */
export function rentalTaxShare(id: LiveCityId, rentMonthly: number): number | null {
  const f = fact<RentalTaxRule>(`rental-tax:${LIVE_CITIES[id].country}`);
  if (!f) return null;
  const v = f.value, share = v.taxableShare ?? 1, social = (v.socialContributions ?? 0) * share;
  const regime = v.regime ?? "flat";
  if (regime === "exempt") return 0;
  if (regime === "flat") return v.rate === null ? null : v.rate * share + social;
  if (regime === "progressive") {
    if (!(rentMonthly > 0)) return social;
    const taxable = rentMonthly * 12 * share;
    const tax = incomeTaxOn(id, taxable);
    return tax === null ? null : tax / (rentMonthly * 12) + social;
  }
  return null;
}

/**
 * Income tax alone (no wage contributions) on a yearly income in the country, single person, no reliefs: the sourced
 * tax rules (Eurostat/OECD tax points, tax rules), else the city's built-in model. Below the lowest Eurostat pay point
 * the tax is scaled in proportion, without a tax-free allowance, so on a small rent it may be overstated.
 * null = no model that keeps income tax apart from contributions.
 */
export function incomeTaxOn(id: LiveCityId, grossAnnual: number): number | null {
  if (isHU(id)) return (huNetMonthly((grossAnnual * FX_EUR_HUF) / 12, { age: 40, children: 0, isMother: false, reliefs: false }).tax * 12) / FX_EUR_HUF;
  const tf = taxFact(id);
  if (tf) return factNetAnnual(grossAnnual, tf.value).tax;
  const t = LIVE_CITIES[id].tax;
  return t ? approxNetAnnual(grossAnnual, t).tax : null;
}

/** The sourced rule for selling your flat at home, in one plain line; null = no sourced rule. */
export function saleTaxLine(id: LiveCityId): string | null {
  const f = fact<{ regime?: string; rate: number | null; freeAfterYears: number | null; mainHomeExempt?: boolean; mainHomeRule?: string }>(`sale-tax:${LIVE_CITIES[id].country}`);
  if (!f) return null;
  const v = f.value, pctS = (x: number) => `${Math.round(x * 1000) / 10}%`;
  if (v.regime === "exempt") return "No tax on the gain";
  const rate = v.rate !== null && v.rate !== undefined ? `${pctS(v.rate)} of the gain` : "taxed with your income";
  const parts = [v.freeAfterYears ? `none after ${v.freeAfterYears} years; before: ${rate}` : rate[0].toUpperCase() + rate.slice(1)];
  if (v.mainHomeExempt) parts.push(v.mainHomeRule ? `main home: ${v.mainHomeRule}` : "none on your main home");
  return parts.join("; ");
}

/** Buying a flat of m² in the city with a mortgage (20% down, 25 years) or all from savings: the numbers the Profile shows. */
export function buyPlan(id: LiveCityId, m2: number) {
  const price = flatPrice(id, m2), costs = price * LIVE_CITIES[id].buyCost, rate = mortgageRate(id);
  const down = price * MORTGAGE.down, loan = price - down;
  const i = rate / 12, n = MORTGAGE.years * 12;
  const payment = (loan * i) / (1 - Math.pow(1 + i, -n));
  return { price, costs, rate, down, loan, payment, interest: payment * n - loan, cashMortgage: down + costs, cashFull: price + costs };
}

/**
 * Your own flat at home while you live abroad, a month, EUR: rent it out (official average rent for its size,
 * after the sourced rental tax, minus upkeep); keep it or sell it: nothing a month (a kept home may be family's,
 * so it is not charged). Wealth counts neither the flat nor a sale: selling turns the flat into the same amount of money.
 */
export function homeFlatIncome(p: Profile, rentG = 1, infl = 1) {
  if (p.homeNow !== "own" || p.homePlan !== "rentOut") return 0;
  // without a sourced rental tax rule the income is not counted at all (never assume 0% tax)
  const rent = avgRent(p.home, p.homeM2) * rentG;
  const tax = rentalTaxShare(p.home, rent);
  if (tax === null) return 0;
  const upkeep = upkeepMonthly(p.home, flatPrice(p.home, p.homeM2)) * infl;
  return rent * (1 - tax) - upkeep;
}

/** Money you can put into a flat there: savings, plus your home now if you sell it (sale tax not deducted). */
export const cashForBuying = (p: Profile) =>
  p.savings + (p.homeNow === "own" && p.homePlan === "sell" ? flatPrice(p.home, p.homeM2) : 0);

/** Buying there from savings only counts where that money covers the price and purchase costs; otherwise it is a mortgage. */
export const paysCash = (id: LiveCityId, p: Profile) =>
  p.housing === "own" && p.buyWith === "cash" && cashForBuying(p) >= flatPrice(id, p.flatM2) * (1 + LIVE_CITIES[id].buyCost);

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
  const mine = p.salaryAuto ? avgGross(home, p) : p.grossMonthly * 12;
  if (id === home) return { gross: mine, source: p.salaryAuto ? "average" : "profile" };
  const offer = p.offers[id];
  if (offer) return { gross: offer, source: "offer" };
  const c = LIVE_CITIES[id];
  if (p.occupation === "dev" && devPaySourced(id)) return { gross: c.devSalary[p.level] * sc.salaryFactor, source: "median" };
  // same position relative to the local average wage (KSH / Eurostat): your pay ÷ home average × destination average
  const all = { occupation: "other", level: p.level } as const;
  return { gross: mine * (avgGross(id, all) / avgGross(home, all)) * sc.salaryFactor, source: "estimated" };
}

/** Partner's annual gross, EUR: their own pay at home; abroad the same job at local pay levels. 0 = no partner income. */
export function partnerGrossFor(id: LiveCityId, p: Profile, sc: ScenarioParams): number {
  if (!p.partner || !(p.partnerGross > 0)) return 0;
  const atHome = p.partnerGross * 12;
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
  const x = LIVE_CITIES[id].xlsx;
  if (x && x.origin !== "Eurostat") return x.origin.startsWith("OECD")
    ? "OECD Taxing Wages 2025: net pay at 67, 100 and 167% of the average wage, single person, straight line between them"
    : "National statistics office 2025: average tax share, used for every salary";
  if (x) return "Eurostat net pay at six levels of the average wage, 2025 (earn_nt_net), single person, straight line between them";
  const f = taxFact(id);
  if (!f) return undefined;
  const pub = f.source.publisher;
  return pub === "Eurostat" ? `Eurostat net earnings ${f.value.year} (earn_nt_net), single person`
    : pub === "OECD" ? `OECD Taxing Wages ${f.value.year}, single person`
    : `${pub}, reviewed ${f.sourceUpdated}${f.value.kind === "rules" && f.value.simplified ? `. ${f.value.simplified}` : ""}`;
}

function netAnnual(id: LiveCityId, gross: number, p: Profile, age: number, t: Toggles, fx: number, reliefs: boolean) {
  const x = LIVE_CITIES[id].xlsx;
  if (x) {
    // Eurostat gives only net pay, so tax and contributions are shown together as "tax"
    const net = xlsxNetAnnual(x, gross);
    return { tax: gross - net, social: 0, net, reliefs: [] as { id: string; label: string; value: number }[] };
  }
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

/**
 * Yearly growth in € for a city of the Eurostat-only database: its own 2015–25 averages (prices, rents paid,
 * full-time salaries, all in national currency) less its currency's weakening against the €. Realistic uses
 * them as they are; optimistic and pessimistic add the same spread as the scenario fact. No wage growth
 * figure (Netherlands, most non-EU cities), or no price or rent growth (London, Sarajevo): the scenario value.
 */
export function xlsxGrowth(id: LiveCityId, sc: ScenarioParams) {
  const x = LIVE_CITIES[id].xlsx!, re = SCENARIOS.real, hu = isHU(id);
  const dWage = hu ? sc.wageGrowthHu - re.wageGrowthHu : sc.wageGrowthAbroad - re.wageGrowthAbroad;
  const dInfl = hu ? sc.inflationHuEur - re.inflationHuEur : sc.inflationAbroad - re.inflationAbroad;
  const fx = x.growth.currencyWeakening + (hu ? sc.fxDrift - re.fxDrift : 0);
  const wage = x.growth.wage ?? (hu ? re.wageGrowthHu : re.wageGrowthAbroad);
  const eur = (r: number) => (1 + r) / (1 + fx) - 1;
  return {
    fx,
    wage: eur(wage + dWage),
    rent: eur((x.growth.rent ?? re.rentGrowthAbroad) + sc.rentGrowthAbroad - re.rentGrowthAbroad),
    infl: eur((x.growth.inflation ?? re.inflationAbroad) + dInfl),
  };
}

/** Price and rent growth since today in a city; Hungarian ones grow in HUF, and in EUR less, as the forint weakens. */
function growth(id: LiveCityId, sc: ScenarioParams, month: number) {
  const g = LIVE_CITIES[id].xlsx ? xlsxGrowth(id, sc) : undefined, hu = isHU(id);
  const infl = Math.pow(1 + (g ? g.infl : hu ? sc.inflationHuEur : sc.inflationAbroad), month / 12);
  const rentG = g ? Math.pow(1 + g.rent, month / 12)
    : hu ? Math.pow(1 + HU_RENT_GROWTH, month / 12) / Math.pow(1 + sc.fxDrift, month / 12) : Math.pow(1 + sc.rentGrowthAbroad, month / 12);
  return { infl, rentG };
}

function breakdown(
  id: LiveCityId, p: Profile, t: Toggles, sc: ScenarioParams, month: number, gross0: number,
): MonthlyBreakdown & { reliefs: CityResult["reliefs"]; nl30: boolean } {
  const year = Math.floor(month / 12);
  const age = p.age + month / 12;
  const c = LIVE_CITIES[id], h = LIVE_CITIES[p.home];
  const hu = isHU(id);
  const g = c.xlsx ? xlsxGrowth(id, sc) : undefined;
  const fx = FX_EUR_HUF * Math.pow(1 + (LIVE_CITIES.budapest.xlsx ? xlsxGrowth("budapest", sc).fx : sc.fxDrift), month / 12);
  // Hungarian pay grows in HUF; in EUR less, as the forint weakens
  const wageG = g ? g.wage : hu ? (1 + sc.wageGrowthHu) / (1 + sc.fxDrift) - 1 : sc.wageGrowthAbroad;
  const { infl, rentG } = growth(id, sc, month);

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

  // at home: the home you live in now; elsewhere: the home you want there
  const atHome = id === p.home;
  const m2 = atHome ? p.homeM2 : p.flatM2;
  const costs = {} as Record<CostCat, number>;
  if (atHome) {
    // an own flat at home: upkeep only (a loan still on it is not asked)
    if (p.homeNow === "own") costs.rent = upkeepMonthly(id, flatPrice(id, m2)) * infl;
    else costs.rent = p.rentMonthly > 0 ? p.rentMonthly * rentG : avgRent(id, m2) * rentG;
  } else if (p.housing === "own") {
    const price = flatPrice(id, m2), upkeep = upkeepMonthly(id, price) * infl;
    costs.rent = paysCash(id, p) ? upkeep : ownCostMonthly(price, month, mortgageRate(id), upkeep);
  } else costs.rent = avgRent(id, m2) * rentG;
  // Eurostat-only database: energy is spending per person, not scaled by flat size
  costs.bills = c.cost.bills * (c.xlsx ? 1 : m2 / BASE_M2) * infl;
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
  const incomeTax = r.tax / 12;
  const hidden = hiddenLines(id, p, t, incomeTax).reduce((a, l) => a + l.monthly, 0) * infl;
  const spend = Object.values(costs).reduce((a, b) => a + b, 0) + hidden;
  const hg = growth(p.home, sc, month);
  const flatIncome = atHome ? 0 : homeFlatIncome(p, hg.rentG, hg.infl);
  const savings = net + benefit + flatIncome - spend;
  return { gross, tax, incomeTax, social, net, benefit, flatIncome, costs, hidden, spend, savings, reliefs, nl30 };
}

export function simulate(p: Profile, t: Toggles = {}, scenario: Scenario = "real"): SimResult {
  const sc = SCENARIOS[scenario];
  const home = p.home;
  const startWealth = p.savings;
  const r = sc.returnRate / 12;
  const cities = {} as Record<LiveCityId, CityResult>;

  const { gross: homeGross } = grossFor(home, p, sc);
  const h1 = breakdown(home, p, t, sc, 0, homeGross);

  for (const id of ALL_LIVE) {
    const { gross, source } = id === home ? { gross: homeGross, source: grossFor(home, p, sc).source } : grossFor(id, p, sc);
    const b1 = id === home ? h1 : breakdown(id, p, t, sc, 0, gross);
    const oneOffs: CityResult["oneOffs"] = [];
    if (id !== home) {
      // the old rent runs on while the new one starts: only when you rent now and there
      if (p.homeNow === "rent" && p.housing === "rent" && isOn(t, "double") && sc.doubleRentMonths > 0 && isOn(t, "cost_rent"))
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
    const years: YearSum[] = [];
    for (let m = 1; m <= MONTHS; m++) {
      const b = m === 1 ? b1 : breakdown(id, p, t, sc, m - 1, gross);
      w = (m === 1 ? w - oneOffTotal : w) * (1 + r) + b.savings;
      if (m % 12 === 1) years.push({ gross: 0, tax: 0, rent: 0, other: 0, benefit: 0, flatIncome: 0, oneOff: m === 1 ? oneOffTotal : 0, interest: 0, saved: 0 });
      const y = years[years.length - 1], before = wealth[m - 1], once = m === 1 ? oneOffTotal : 0;
      y.gross += b.gross; y.tax += b.gross - b.net; y.rent += b.costs.rent; y.other += b.spend - b.costs.rent;
      y.benefit += b.benefit; y.flatIncome += b.flatIncome; y.interest += (before - once) * r; y.saved += w - before;
      wealth.push(w);
    }
    cities[id] = {
      id, grossAnnual: gross, grossSource: source,
      month1: { gross: b1.gross, tax: b1.tax, incomeTax: b1.incomeTax, social: b1.social, net: b1.net, benefit: b1.benefit, flatIncome: b1.flatIncome, costs: b1.costs, hidden: b1.hidden, spend: b1.spend, savings: b1.savings },
      oneOffs, oneOffTotal,
      deposit: id === home || p.housing === "own" ? 0 : b1.costs.rent * depositMonths(id),
      wealth, years, reliefs: b1.reliefs, nl30: b1.nl30,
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
    grossRatio[id] = cities[home].grossAnnual > 0 ? cities[id].grossAnnual / cities[home].grossAnnual : 1;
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


export { nl30Eligible };
