import {
  ABROAD, ALL_LIVE, COST_CATS, FX_EUR_HUF, LIVE_CITIES,
  type CostCat, type Grade, type LiveCityId,
} from "../data/cities";
import type { Profile } from "./profile";
import { atNetAnnual, deNetAnnual, huNetMonthly, nl30Eligible, nlNetAnnual } from "./tax";

export type Scenario = "opt" | "real" | "pess";
export const MONTHS = 60;

export interface ScenarioParams {
  gapMonths: number;
  salaryFactor: number;
  doubleRentMonths: number;
  rentGrowthAbroad: number;
  wageGrowthHu: number; // HUF-ban
  wageGrowthAbroad: number;
  fxDrift: number; // + = gyengül a forint
  returnRate: number;
  huReliefsEndYear: number | null;
  inflationAbroad: number;
  inflationHuEur: number;
}

export const SCENARIOS: Record<Scenario, ScenarioParams> = {
  opt: { gapMonths: 0, salaryFactor: 1.1, doubleRentMonths: 0, rentGrowthAbroad: 0.02, wageGrowthHu: 0.06, wageGrowthAbroad: 0.05, fxDrift: 0.03, returnRate: 0.06, huReliefsEndYear: null, inflationAbroad: 0.02, inflationHuEur: 0.03 },
  real: { gapMonths: 2, salaryFactor: 0.95, doubleRentMonths: 1, rentGrowthAbroad: 0.04, wageGrowthHu: 0.08, wageGrowthAbroad: 0.03, fxDrift: 0.01, returnRate: 0.04, huReliefsEndYear: null, inflationAbroad: 0.025, inflationHuEur: 0.035 },
  pess: { gapMonths: 4, salaryFactor: 0.8, doubleRentMonths: 2, rentGrowthAbroad: 0.06, wageGrowthHu: 0.1, wageGrowthAbroad: 0.02, fxDrift: -0.02, returnRate: 0.02, huReliefsEndYear: 3, inflationAbroad: 0.03, inflationHuEur: 0.04 },
};

export type ItemId =
  | "tax" | "huRelief" | "nl30" | "double" | "move" | "gap" | "lang" | "flat" | "benefit"
  | `cost_${CostCat}`;

export interface CalcItem {
  id: ItemId;
  label: string;
  kind: "havi" | "egyszeri" | "szabály";
  src: string;
  grade: Grade;
  explain: string;
}

export const ITEMS: CalcItem[] = [
  { id: "tax", label: "Adó és járulék", kind: "szabály", src: "NAV, BMF §32a EStG, WKO, Belastingdienst/KVK 2026", grade: "A", explain: "Ha kiveszed, bruttóval számolunk: ez a mítosz." },
  { id: "huRelief", label: "Magyar kedvezmények (25 alatti, anyák, családi)", kind: "szabály", src: "NAV 2026: 25 alatt havi 715 765 Ft-ig SZJA-mentes", grade: "A", explain: "Itthon jár, kint elveszik." },
  { id: "nl30", label: "Holland 30%-os szabály", kind: "szabály", src: "Belastingdienst, Baker Tilly 2026: bérküszöb 48 013 €", grade: "A", explain: "Csak ha a bér eléri a küszöböt." },
  { id: "benefit", label: "Helyi családi juttatás", kind: "havi", src: "Kindergeld (BMF), Familienbeihilfe (BKA), SVB", grade: "A", explain: "Gyerekenként, havonta." },
  { id: "double", label: "Dupla lakbér", kind: "egyszeri", src: "Saját becslés", grade: "D", explain: "Átfedés a két lakás között." },
  { id: "move", label: "Költözés", kind: "egyszeri", src: "Saját becslés, 2 000 €", grade: "D", explain: "Fuvar, bútor, papírok." },
  { id: "gap", label: "Álláskeresési rés", kind: "egyszeri", src: "Saját becslés, forgatókönyv szerint 0–4 hónap", grade: "D", explain: "Kieső nettó a váltáskor." },
  { id: "lang", label: "Nyelvtanfolyam", kind: "egyszeri", src: "Saját becslés, 1 500 €", grade: "D", explain: "A2 → B1, egyszer." },
  { id: "flat", label: "Budapesti lakás bérbeadása", kind: "havi", src: "Deloitte bérleti díj 14,10 €/m² alapján, 15% adóval, becsült", grade: "D", explain: "Csak ha saját lakásod van." },
  ...COST_CATS.map((c) => ({ id: `cost_${c.id}` as ItemId, label: c.label, kind: "havi" as const, src: c.src, grade: c.grade, explain: "Havi költés." })),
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
  spend: number;
  savings: number;
}

export interface CityResult {
  id: LiveCityId;
  grossAnnual: number;
  grossSource: "ajánlat" | "medián" | "becsült" | "profil";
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
  cities: Record<LiveCityId, CityResult>;
  breakEven: Partial<Record<LiveCityId, number | null>>;
  /** különbség Budapesthez képest hónaponként */
  diff: Partial<Record<LiveCityId, number[]>>;
  grossRatio: Partial<Record<LiveCityId, number>>;
  m2: Record<LiveCityId, number[]>; // m² a 0..60 hónapban (önerő 20% + költség)
  startWealth: number;
}

export function grossFor(id: LiveCityId, p: Profile, sc: ScenarioParams): { gross: number; source: CityResult["grossSource"] } {
  if (id === "budapest") return { gross: (p.huGrossMonthly * 12) / FX_EUR_HUF, source: "profil" };
  const offer = p.offers[id];
  if (offer) return { gross: offer, source: "ajánlat" };
  const c = LIVE_CITIES[id];
  if (p.occupation === "dev") return { gross: c.devSalary[p.level] * sc.salaryFactor, source: "medián" };
  return { gross: ((p.huGrossMonthly * 12) / FX_EUR_HUF) * c.otherFactor * sc.salaryFactor, source: "becsült" };
}

function netAbroadAnnual(id: LiveCityId, gross: number, p: Profile, age: number, t: Toggles) {
  if (id === "vienna") return atNetAnnual(gross);
  if (id === "munich") return deNetAnnual(gross, { age, children: p.children });
  return nlNetAnnual(gross, { age, hasMasters: p.hasMasters, use30: isOn(t, "nl30") });
}

function breakdown(
  id: LiveCityId, p: Profile, t: Toggles, sc: ScenarioParams, month: number, gross0: number,
): MonthlyBreakdown & { reliefs: CityResult["reliefs"]; nl30: boolean } {
  const year = Math.floor(month / 12);
  const age = p.age + month / 12;
  const c = LIVE_CITIES[id];
  const costs = {} as Record<CostCat, number>;
  let gross: number, tax: number, social: number, net: number;
  let reliefs: CityResult["reliefs"] = [];
  let nl30 = false;
  let benefit = 0;
  let flatIncome = 0;

  if (id === "budapest") {
    const fx = FX_EUR_HUF * Math.pow(1 + sc.fxDrift, month / 12);
    const grossHuf = p.huGrossMonthly * Math.pow(1 + sc.wageGrowthHu, year);
    const reliefsActive = isOn(t, "huRelief") && (sc.huReliefsEndYear === null || year < sc.huReliefsEndYear);
    const r = huNetMonthly(grossHuf, { age, children: p.children, isMother: p.isMother, reliefs: reliefsActive });
    gross = grossHuf / fx;
    tax = r.tax / fx;
    social = r.social / fx;
    net = r.net / fx;
    reliefs = r.reliefs.map((x) => ({ id: x.id, label: x.label, monthly: x.value / fx }));
    const infl = Math.pow(1 + sc.inflationHuEur, month / 12);
    for (const cat of COST_CATS) {
      let v = c.cost[cat.id] * infl;
      if (cat.id === "rent") {
        v = p.housing === "own" ? 0 : (p.huRentMonthly > 0 ? p.huRentMonthly / fx : c.cost.rent) * Math.pow(1.047, month / 12);
      }
      costs[cat.id] = v;
    }
  } else {
    const grossA = gross0 * Math.pow(1 + sc.wageGrowthAbroad, year);
    const r = netAbroadAnnual(id, grossA, p, age, t);
    gross = grossA / 12;
    tax = r.tax / 12;
    social = r.social / 12;
    net = r.net / 12;
    nl30 = r.reliefs.some((x) => x.id === "nl30");
    reliefs = r.reliefs.map((x) => ({ id: x.id, label: x.label, monthly: x.value / 12 }));
    if (isOn(t, "benefit")) benefit = c.childBenefit * p.children;
    const infl = Math.pow(1 + sc.inflationAbroad, month / 12);
    for (const cat of COST_CATS) {
      costs[cat.id] = c.cost[cat.id] * (cat.id === "rent" ? Math.pow(1 + sc.rentGrowthAbroad, month / 12) : infl);
    }
    costs.flights = ((p.tripsPerYear ?? 6) * c.tripCost * infl) / 12;
    if (p.housing === "own") {
      if (p.flatPlan === "rent_out" && isOn(t, "flat")) {
        const fx = FX_EUR_HUF * Math.pow(1 + sc.fxDrift, month / 12);
        flatIncome = ((LIVE_CITIES.budapest.cost.rent * 0.85 * FX_EUR_HUF) / fx) * Math.pow(1.047, month / 12);
      } else if (p.flatPlan === "keep") {
        flatIncome = -LIVE_CITIES.budapest.cost.bills;
      }
    }
  }

  if (!isOn(t, "tax")) {
    tax = 0;
    social = 0;
    net = gross;
  }
  for (const cat of COST_CATS) if (!isOn(t, `cost_${cat.id}`)) costs[cat.id] = 0;
  const spend = Object.values(costs).reduce((a, b) => a + b, 0);
  const savings = net + benefit + flatIncome - spend;
  return { gross, tax, social, net, benefit, flatIncome, costs, spend, savings, reliefs, nl30 };
}

export function simulate(p: Profile, t: Toggles = {}, scenario: Scenario = "real"): SimResult {
  const sc = SCENARIOS[scenario];
  const startWealth = p.savingsHuf / FX_EUR_HUF;
  const r = sc.returnRate / 12;
  const cities = {} as Record<LiveCityId, CityResult>;

  const bp1 = breakdown("budapest", p, t, sc, 0, 0);

  for (const id of ALL_LIVE) {
    const { gross, source } = grossFor(id, p, sc);
    const b1 = breakdown(id, p, t, sc, 0, gross);
    const oneOffs: CityResult["oneOffs"] = [];
    if (id !== "budapest") {
      const c = LIVE_CITIES[id];
      if (isOn(t, "double") && sc.doubleRentMonths > 0 && isOn(t, "cost_rent"))
        oneOffs.push({ id: "double", label: `Dupla lakbér (${sc.doubleRentMonths} hó)`, amount: c.cost.rent * sc.doubleRentMonths });
      if (isOn(t, "move")) oneOffs.push({ id: "move", label: "Költözés", amount: 2000 });
      if (isOn(t, "gap") && sc.gapMonths > 0)
        oneOffs.push({ id: "gap", label: `Álláskeresési rés (${sc.gapMonths} hó)`, amount: bp1.net * sc.gapMonths });
      const lang = LIVE_CITIES[id].lang;
      const level = lang ? (p[lang] ?? "basic") : "good";
      if (isOn(t, "lang") && level !== "good")
        oneOffs.push({ id: "lang", label: level === "none" ? "Nyelvtanfolyam (0 → B1)" : "Nyelvtanfolyam (A2 → B1)", amount: level === "none" ? 2500 : 1500 });
    }
    const oneOffTotal = oneOffs.reduce((a, b) => a + b.amount, 0);
    const wealth: number[] = [startWealth - oneOffTotal];
    let w = wealth[0];
    for (let m = 1; m <= MONTHS; m++) {
      const b = m === 1 ? b1 : breakdown(id, p, t, sc, m - 1, gross);
      w = w * (1 + r) + b.savings;
      wealth.push(w);
    }
    cities[id] = {
      id, grossAnnual: gross, grossSource: source,
      month1: { gross: b1.gross, tax: b1.tax, social: b1.social, net: b1.net, benefit: b1.benefit, flatIncome: b1.flatIncome, costs: b1.costs, spend: b1.spend, savings: b1.savings },
      oneOffs, oneOffTotal,
      deposit: id === "budapest" ? 0 : LIVE_CITIES[id].cost.rent * 3,
      wealth, reliefs: b1.reliefs, nl30: b1.nl30,
    };
  }

  const bp = cities.budapest.wealth;
  const breakEven: SimResult["breakEven"] = {};
  const diff: SimResult["diff"] = {};
  const grossRatio: SimResult["grossRatio"] = {};
  for (const id of ABROAD) {
    const a = cities[id].wealth;
    diff[id] = a.map((v, i) => v - bp[i]);
    grossRatio[id] = cities[id].grossAnnual / cities.budapest.grossAnnual;
    let found: number | null = null;
    for (let m = 0; m <= MONTHS; m++) {
      let ok = true;
      for (let j = m; j <= MONTHS; j++) if (a[j] <= bp[j]) { ok = false; break; }
      if (ok) { found = m; break; }
    }
    breakEven[id] = found;
  }
  const m2 = {} as Record<LiveCityId, number[]>;
  for (const id of ALL_LIVE) {
    const c = LIVE_CITIES[id];
    m2[id] = cities[id].wealth.map((w) => Math.max(0, w) / (c.pricePerM2 * (0.2 + c.buyCost)));
  }
  return { scenario, cities, breakEven, diff, grossRatio, m2, startWealth };
}

/** Az összes forgatókönyv egyszerre (sávhoz). */
export function simulateAll(p: Profile, t: Toggles = {}) {
  return { opt: simulate(p, t, "opt"), real: simulate(p, t, "real"), pess: simulate(p, t, "pess") };
}

/** Az élő tételek listája egy városra (a pipálható listához). */
export function itemsFor(id: LiveCityId, p: Profile, res: SimResult): (CalcItem & { amount: string; applicable: boolean })[] {
  const c = res.cities[id];
  const bp = res.cities.budapest;
  const eur = (n: number) => `${Math.round(n).toLocaleString("hu-HU")} €`;
  return ITEMS.map((it) => {
    let amount = "";
    let applicable = true;
    switch (it.id) {
      case "tax": amount = `${eur(c.month1.gross)} bruttó → ${eur(c.month1.net)} nettó / hó`; break;
      case "huRelief": {
        const v = bp.reliefs.reduce((a, b) => a + b.monthly, 0);
        applicable = v > 0;
        amount = applicable ? `+${eur(v)}/hó itthon (${bp.reliefs.map((r) => r.label).join(", ")})` : "rád nem vonatkozik";
        break;
      }
      case "nl30": applicable = id === "amsterdam"; amount = c.nl30 ? `+${eur(c.reliefs.find((r) => r.id === "nl30")?.monthly ?? 0)}/hó` : (id === "amsterdam" ? "a bér a küszöb alatt van" : "csak Amszterdam"); break;
      case "benefit": applicable = p.children > 0 && id !== "budapest"; amount = applicable ? `${eur(c.month1.benefit)}/hó` : "nincs gyerek"; break;
      case "flat": applicable = p.housing === "own"; amount = applicable ? `${c.month1.flatIncome >= 0 ? "+" : ""}${eur(c.month1.flatIncome)}/hó` : "nincs saját lakás"; break;
      case "double": case "move": case "gap": case "lang": {
        const o = c.oneOffs.find((x) => x.id === it.id);
        amount = o ? `${eur(o.amount)}, egyszer` : "0 € ebben a forgatókönyvben";
        applicable = id !== "budapest";
        break;
      }
      default: {
        const cat = it.id.replace("cost_", "") as CostCat;
        amount = `${eur(c.month1.costs[cat])}/hó (Budapest: ${eur(bp.month1.costs[cat])})`;
      }
    }
    return { ...it, amount, applicable };
  });
}

export { nl30Eligible };
