/**
 * Bruttó → nettó motor, 2026-os szabályok. Minden függvény éves EUR-ban (HU: havi HUF) számol.
 * Források a src/lib/data/sources.ts-ben. Egyszerűsítések: egyedülálló adózó, nincs
 * egyéni költségelszámolás, nincs egyházi adó, a német tarifa a §32a EStG képletével.
 */

export interface NetResult {
  gross: number;
  tax: number;
  social: number;
  net: number;
  /** pl. 25 alatti mentesség, 30%-os szabály – mennyit ér havonta/évente */
  reliefs: { id: string; label: string; value: number }[];
}

// ---------- Magyarország (havi, HUF) ----------
export const HU = {
  tbRate: 0.185,
  szjaRate: 0.15,
  /** 25 év alattiak mentességének havi plafonja 2026-ban (NAV) */
  under25Cap: 715_765,
  /** családi kedvezmény havi adómegtakarítása gyerekenként, 2026 */
  familyTaxSaving: { 1: 20_000, 2: 40_000, 3: 66_000 } as Record<number, number>,
};

export interface HuOptions {
  age: number;
  children: number;
  isMother: boolean;
  /** false = a magyar kedvezményeket (25 alatti, anyák, családi) nem számoljuk */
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
      reliefs.push({ id: "mother", label: "Anyák SZJA-mentessége", value: grossHuf * HU.szjaRate });
      taxable = 0;
    } else if (o.age < 25) {
      const exempt = Math.min(grossHuf, HU.under25Cap);
      reliefs.push({ id: "u25", label: "25 év alatti SZJA-mentesség", value: exempt * HU.szjaRate });
      taxable = grossHuf - exempt;
    }
  }
  let tax = taxable * HU.szjaRate;
  if (o.reliefs && o.children > 0) {
    const per = HU.familyTaxSaving[Math.min(3, o.children)] ?? 0;
    const saving = Math.min(tax, per * o.children);
    if (saving > 0) reliefs.push({ id: "family", label: "Családi adókedvezmény", value: saving });
    tax -= saving;
  }
  return { gross: grossHuf, tax, social, net: grossHuf - social - tax, reliefs };
}

// ---------- Ausztria (éves, EUR, 14 havi fizetés) ----------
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
  // Freigrenze: 2 100 € alatt a 13./14. havi adómentes
  const specialTax = specialBase <= 2_100 ? 0 : Math.max(0, specialBase - AT.specialFree) * AT.specialRate;
  const social = 12 * svMonthly + svSpecial;
  const tax = regularTax + specialTax;
  return { gross: grossAnnual, tax, social, net: grossAnnual - social - tax, reliefs: [] };
}

// ---------- Németország (éves, EUR) ----------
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

// ---------- Hollandia (éves, EUR) ----------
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

/** A 30%-os szabály akkor jár, ha az adóköteles bér (a 30% levonása után) eléri a küszöböt. */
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
  // A box 1 első sávja tartalmazza a társadalombiztosítást (AOW, Anw, Wlz): 27,65 pont a 35,75%-ból.
  const socialShare = Math.min(taxable, 38_883) * 0.2765;
  const social = Math.min(total, socialShare);
  const tax = total - social;
  const reliefs: NetResult["reliefs"] = [];
  if (ruling) {
    const without = nlNetAnnual(grossAnnual, { ...o, use30: false });
    reliefs.push({ id: "nl30", label: "30%-os szabály", value: grossAnnual - total - without.net });
  }
  return { gross: grossAnnual, tax, social, net: grossAnnual - total, reliefs };
}

// ---------- Közelítő modell a többi európai országra ----------
/**
 * Egyszerűsített bruttó → nettó: munkavállalói járulék sávosan, majd sávos adó a
 * (bruttó − járulék − levonások) alapra, adójóváírással és pótlékkal.
 * Hackathon-szintű közelítés (2025/26-os országos szabályok alapján), városi adó átlagolva.
 */
export interface ApproxTax {
  /** munkavállalói járulék a bruttóra, sávosan: [felső határ EUR/év, kulcs] */
  ssc: [number, number][];
  /** levonható-e a járulék az adóalapból: true/false, vagy a levonható hányad (pl. PL 0,64) */
  sscDeductible?: boolean | number;
  /** fix levonás / adómentes rész az adóalapból, EUR/év */
  deduction?: number;
  /** a levonás csökken a jövedelemmel: alap > above esetén max(0, cap − alap / divisor) (SK) */
  deductionPhaseOut?: { above: number; cap: number; divisor: number };
  /** költséghányad az adóalapból (pl. FR 10%) */
  deductionPct?: number;
  /** adósávok: [felső határ EUR/év, kulcs] */
  brackets: [number, number][];
  /** adójóváírás, EUR/év */
  credit?: number;
  /** pótlék az adó arányában (pl. belga önkormányzati adó) */
  surcharge?: number;
}

export function approxNetAnnual(grossAnnual: number, t: ApproxTax): NetResult {
  const social = progressive(grossAnnual, t.ssc);
  const share = t.sscDeductible === undefined || t.sscDeductible === true ? 1 : t.sscDeductible === false ? 0 : t.sscDeductible;
  let base = (grossAnnual - social * share) * (1 - (t.deductionPct ?? 0));
  let deduction = t.deduction ?? 0;
  const po = t.deductionPhaseOut;
  if (po && base > po.above) deduction = Math.max(0, po.cap - base / po.divisor);
  base -= deduction;
  let tax = Math.max(0, progressive(Math.max(0, base), t.brackets) - (t.credit ?? 0));
  tax *= 1 + (t.surcharge ?? 0);
  return { gross: grossAnnual, tax, social, net: grossAnnual - social - tax, reliefs: [] };
}
