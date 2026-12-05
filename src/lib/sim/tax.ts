/**
 * Gross → net engine, 2026 rules. Every function works in annual EUR (HU: monthly HUF).
 * Sources are in the Methodology view. Simplifications: single taxpayer, no
 * itemised expenses, no church tax, German tariff via the §32a EStG formula.
 */

export interface NetResult {
  gross: number;
  tax: number;
  social: number;
  net: number;
  /** e.g. under-25 exemption, 30% ruling: what it is worth per month/year */
  reliefs: { id: string; label: string; value: number }[];
}

// ---------- Hungary (monthly, HUF) ----------
export const HU = {
  tbRate: 0.185,
  szjaRate: 0.15,
  /** monthly cap of the under-25 exemption in 2026 (NAV) */
  under25Cap: 715_765,
  /** monthly tax saving of the family allowance per child, 2026 */
  familyTaxSaving: { 1: 20_000, 2: 40_000, 3: 66_000 } as Record<number, number>,
};

export interface HuOptions {
  age: number;
  children: number;
  isMother: boolean;
  /** false = Hungarian reliefs (under-25, mothers, family) are ignored */
  reliefs: boolean;
}

export function huNetMonthly(grossHuf: number, o: HuOptions): NetResult {
  const social = grossHuf * HU.tbRate;
  let taxable = grossHuf;
  const reliefs: NetResult["reliefs"] = [];
  if (o.reliefs) {
    const motherFull =
      o.isMother && (o.age < 30 || (o.children >= 2 && o.age < 40) || o.children >= 3);
    if (motherFull) {
      reliefs.push({ id: "mother", label: "Mothers' income-tax exemption", value: grossHuf * HU.szjaRate });
      taxable = 0;
    } else if (o.age < 25) {
      const exempt = Math.min(grossHuf, HU.under25Cap);
      reliefs.push({ id: "u25", label: "Under-25 income-tax exemption", value: exempt * HU.szjaRate });
      taxable = grossHuf - exempt;
    }
  }
  let tax = taxable * HU.szjaRate;
  if (o.reliefs && o.children > 0) {
    const per = HU.familyTaxSaving[Math.min(3, o.children)] ?? 0;
    const saving = Math.min(tax, per * o.children);
    if (saving > 0) reliefs.push({ id: "family", label: "Family tax allowance", value: saving });
    tax -= saving;
  }
  return { gross: grossHuf, tax, social, net: grossHuf - social - tax, reliefs };
}

// ---------- Austria (annual, EUR, 14 salary payments) ----------
export const AT = {
  brackets: [
    [13_539, 0],
    [21_992, 0.2],
    [36_458, 0.3],
    [70_365, 0.4],
    [104_859, 0.48],
    [1_000_000, 0.5],
    [Infinity, 0.55],
  ] as [number, number][],
  svRate: 0.1807,
  svRateSpecial: 0.1707,
  svCapMonthly: 6_930,
  werbungskosten: 132,
  verkehrsabsetzbetrag: 487,
  specialFree: 620,
  specialRate: 0.06,
};

function progressive(income: number, brackets: [number, number][]): number {
  let tax = 0;
  let prev = 0;
  for (const [limit, rate] of brackets) {
    if (income <= prev) break;
    tax += (Math.min(income, limit) - prev) * rate;
    prev = limit;
  }
  return tax;
}

export function atNetAnnual(grossAnnual: number): NetResult {
  const monthly = grossAnnual / 14;
  const svMonthly = Math.min(monthly, AT.svCapMonthly) * AT.svRate;
  const regularTaxable = Math.max(0, 12 * (monthly - svMonthly) - AT.werbungskosten);
  const regularTax = Math.max(0, progressive(regularTaxable, AT.brackets) - AT.verkehrsabsetzbetrag);
  const special = 2 * monthly;
  const svSpecial = Math.min(special, 2 * AT.svCapMonthly) * AT.svRateSpecial;
  const specialBase = special - svSpecial;
  // Freigrenze: below €2,100 the 13th/14th salaries are tax-free
  const specialTax = specialBase <= 2_100 ? 0 : Math.max(0, specialBase - AT.specialFree) * AT.specialRate;
  const social = 12 * svMonthly + svSpecial;
  const tax = regularTax + specialTax;
  return { gross: grossAnnual, tax, social, net: grossAnnual - social - tax, reliefs: [] };
}

// ---------- Germany (annual, EUR) ----------
export const DE = {
  grundfreibetrag: 12_348,
  rv: 0.093,
  av: 0.013,
  bbgRv: 101_400,
  kv: 0.073 + 0.0145,
  pv: 0.018,
  pvChildless: 0.006,
  bbgKv: 69_750,
  werbungskosten: 1_230,
  sonderausgaben: 36,
  soliFreigrenze: 20_350,
};

/** §32a EStG 2026 */
export function deIncomeTax(zvE: number): number {
  const x = Math.floor(zvE);
  if (x <= 12_348) return 0;
  if (x <= 17_799) {
    const y = (x - 12_348) / 10_000;
    return Math.floor((914.51 * y + 1_400) * y);
  }
  if (x <= 69_878) {
    const z = (x - 17_799) / 10_000;
    return Math.floor((173.1 * z + 2_397) * z + 1_034.87);
  }
  if (x <= 277_825) return Math.floor(0.42 * x - 11_135.63);
  return Math.floor(0.45 * x - 19_470.38);
}

export function deNetAnnual(grossAnnual: number, o: { age: number; children: number }): NetResult {
  const rvBase = Math.min(grossAnnual, DE.bbgRv);
  const kvBase = Math.min(grossAnnual, DE.bbgKv);
  const rv = rvBase * DE.rv;
  const av = rvBase * DE.av;
  const kv = kvBase * DE.kv;
  const pv = kvBase * (DE.pv + (o.children === 0 && o.age >= 23 ? DE.pvChildless : 0));
  const social = rv + av + kv + pv;
  const vorsorge = rv + kv * 0.96 + pv;
  const zvE = Math.max(0, grossAnnual - DE.werbungskosten - DE.sonderausgaben - vorsorge);
  const est = deIncomeTax(zvE);
  const soli = est > DE.soliFreigrenze ? Math.min(est * 0.055, (est - DE.soliFreigrenze) * 0.119) : 0;
  const tax = est + soli;
  return { gross: grossAnnual, tax, social, net: grossAnnual - social - tax, reliefs: [] };
}

// ---------- Netherlands (annual, EUR) ----------
export const NL = {
  brackets: [
    [38_883, 0.3575],
    [78_426, 0.3756],
    [Infinity, 0.495],
  ] as [number, number][],
  ahkMax: 3_115,
  ahkStart: 29_736,
  ahkRate: 0.06398,
  akMax: 5_685,
  akStart: 45_592,
  akRate: 0.0651,
  ruling30Threshold: 48_013,
  ruling30ThresholdYoungMasters: 36_497,
};

function nlArbeidskorting(income: number): number {
  if (income <= 11_965) return income * 0.08;
  if (income <= 25_845) return 957 + (income - 11_965) * 0.3;
  if (income <= NL.akStart) return NL.akMax;
  return Math.max(0, NL.akMax - (income - NL.akStart) * NL.akRate);
}

function nlAhk(income: number): number {
  if (income <= NL.ahkStart) return NL.ahkMax;
  return Math.max(0, NL.ahkMax - (income - NL.ahkStart) * NL.ahkRate);
}

/** The 30% ruling applies if taxable salary (after the 30% deduction) reaches the threshold. */
export function nl30Eligible(grossAnnual: number, o: { age: number; hasMasters: boolean }): boolean {
  const threshold =
    o.age < 30 && o.hasMasters ? NL.ruling30ThresholdYoungMasters : NL.ruling30Threshold;
  return grossAnnual * 0.7 >= threshold;
}

export function nlNetAnnual(
  grossAnnual: number,
  o: { age: number; hasMasters: boolean; use30: boolean },
): NetResult {
  const ruling = o.use30 && nl30Eligible(grossAnnual, o);
  const taxable = ruling ? grossAnnual * 0.7 : grossAnnual;
  const raw = progressive(taxable, NL.brackets);
  const credits = nlAhk(taxable) + nlArbeidskorting(taxable);
  const total = Math.max(0, raw - credits);
  // Box 1's first band includes social insurance (AOW, Anw, Wlz): 27.65 points of the 35.75%.
  const socialShare = Math.min(taxable, 38_883) * 0.2765;
  const social = Math.min(total, socialShare);
  const tax = total - social;
  const reliefs: NetResult["reliefs"] = [];
  if (ruling) {
    const without = nlNetAnnual(grossAnnual, { ...o, use30: false });
    reliefs.push({ id: "nl30", label: "30% ruling", value: grossAnnual - total - without.net });
  }
  return { gross: grossAnnual, tax, social, net: grossAnnual - total, reliefs };
}

// ---------- Approximate model for the other countries ----------
/**
 * Simplified gross → net: banded employee contributions, then banded tax on
 * (gross − contributions − deductions), with a tax credit and surcharge.
 * Hackathon-level approximation (national 2025/26 rules), local tax averaged.
 */
export interface ApproxTax {
  /** employee contributions on gross, banded: [upper limit EUR/year, rate] */
  ssc: [number, number][];
  /** whether contributions are deductible: true/false, or the deductible share (e.g. PL 0.64) */
  sscDeductible?: boolean | number;
  /** fixed deduction / tax-free allowance, EUR/year */
  deduction?: number;
  /** the deduction tapers with income: if base > above, max(0, cap − base / divisor) (SK) */
  deductionPhaseOut?: { above: number; cap: number; divisor: number };
  /** expense allowance from the base (e.g. FR 10%) */
  deductionPct?: number;
  /** cap on the deductionPct amount, same currency (e.g. TH 50% up to THB 100,000) */
  deductionPctCap?: number;
  /** tax rebate up to `max` when the taxable base does not exceed `income` (e.g. IN) */
  rebateUpTo?: { income: number; max: number };
  /** tax bands: [upper limit EUR/year, rate] */
  brackets: [number, number][];
  /** tax credit, EUR/year */
  credit?: number;
  /** surcharge proportional to tax (e.g. Belgian municipal tax) */
  surcharge?: number;
}

/**
 * Net pay from Eurostat's tax and social contributions for a single person at 50–167% of the average wage
 * (earn_nt_net). Linear between the published points; below the lowest point the same share as there,
 * above the highest the marginal rate between the last two points.
 */
export function eurostatNetAnnual(grossAnnual: number, points: [number, number, number][]): NetResult {
  const g = points.map((p) => p[0]);
  const at = (i: number) => ({ tax: points[i][1], social: points[i][2] });
  let tax: number, social: number;
  if (grossAnnual <= g[0]) {
    const k = grossAnnual / g[0]; tax = at(0).tax * k; social = at(0).social * k;
  } else if (grossAnnual >= g[g.length - 1]) {
    const n = g.length - 1, span = g[n] - g[n - 1], extra = grossAnnual - g[n];
    tax = at(n).tax + ((at(n).tax - at(n - 1).tax) / span) * extra;
    social = at(n).social + ((at(n).social - at(n - 1).social) / span) * extra;
  } else {
    const i = g.findIndex((x) => x >= grossAnnual) - 1, k = (grossAnnual - g[i]) / (g[i + 1] - g[i]);
    tax = at(i).tax + (at(i + 1).tax - at(i).tax) * k;
    social = at(i).social + (at(i + 1).social - at(i).social) * k;
  }
  return { gross: grossAnnual, tax, social, net: grossAnnual - tax - social, reliefs: [] };
}

export function approxNetAnnual(grossAnnual: number, t: ApproxTax): NetResult {
  const social = progressive(grossAnnual, t.ssc);
  const share = t.sscDeductible === undefined || t.sscDeductible === true ? 1 : t.sscDeductible === false ? 0 : t.sscDeductible;
  let base = grossAnnual - social * share;
  base -= Math.min(base * (t.deductionPct ?? 0), t.deductionPctCap ?? Infinity);
  let deduction = t.deduction ?? 0;
  const po = t.deductionPhaseOut;
  if (po && base > po.above) deduction = Math.max(0, po.cap - base / po.divisor);
  base -= deduction;
  let tax = Math.max(0, progressive(Math.max(0, base), t.brackets) - (t.credit ?? 0));
  if (t.rebateUpTo && base <= t.rebateUpTo.income) tax = Math.max(0, tax - t.rebateUpTo.max);
  tax *= 1 + (t.surcharge ?? 0);
  return { gross: grossAnnual, tax, social, net: grossAnnual - social - tax, reliefs: [] };
}

/** Band limits from JSON: null = no upper limit. */
const bands = (b: unknown): [number, number][] => (b as [number | null, number][]).map(([l, r]) => [l ?? Infinity, r]);

/**
 * Net pay from a sourced tax fact (src/data/facts/tax.json), in EUR.
 * The gross is converted to local currency with the fact's exchange rate, taxed there, and converted back.
 */
export function factNetAnnual(grossEur: number, v: { kind: string; fxPerEur: number; points?: [number, number, number][]; rules?: Record<string, unknown> }): NetResult {
  const fx = v.fxPerEur, local = grossEur * fx;
  let r: NetResult;
  if (v.kind === "points") r = eurostatNetAnnual(local, v.points!);
  else {
    const t = v.rules as unknown as ApproxTax;
    r = approxNetAnnual(local, { ...t, ssc: bands(t.ssc), brackets: bands(t.brackets) });
  }
  return { gross: grossEur, tax: r.tax / fx, social: r.social / fx, net: r.net / fx, reliefs: [] };
}
