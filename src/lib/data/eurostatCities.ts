import db from "../../data/facts/eurostat-cities.json";

/**
 * City database (user decision 2026-12-28): the map, ranking and simulation take every number they can
 * from european-city-database_v0.4.xlsx, imported by scripts/import-eurostat-xlsx.py. Only cities in that
 * file are shown. 27 cities (and Sofia) are Eurostat only; the others use the OECD and national offices too.
 */
export interface XlsxCity {
  name: string;
  country: string;
  payRegion: string;
  regionScope: string;
  currency: string;
  /** where pay and spending come from, e.g. "OECD + Eurostat" */
  origin: string;
  spendingYear: number;
  /** spending categories without a value, e.g. "energy public transport"; null = complete */
  missing: string | null;
  /** the workbook's own warning about this city */
  note: string | null;
  rent1bed: number;
  size1bed: [number, number];
  /** 1-bed rent ÷ middle of the typical 1-bed size range, € / m² / month */
  rentPerM2: number;
  grossNational: number;
  /** regional ÷ national pay per employee; kept from the workbook, not used in the results */
  cityPayFactor: number;
  /** national average × city pay factor, € / year; not used in the results */
  grossCity: number;
  /** net pay at 50, 67, 80, 100, 125, 167% of the national average, € / year */
  netAt: number[];
  spendYear: Record<"food" | "energy" | "clothes" | "homeGoods" | "phone" | "recreation" | "restaurants" | "insurance" | "personal" | "transport", number | null>;
  /** yearly averages 2015–25; wage and rent in national currency; null = Eurostat has no value */
  growth: { inflation: number | null; rent: number | null; wage: number | null; currencyWeakening: number };
  /** eurostat: 2025, EU = 100; wb*: World Bank 2021 updated with inflation, world = 100, null = no update possible */
  prices: { eurostat: number; wbTotal: number; wbFood: number | null; wbRestaurants: number | null; wbMinusEurostat: number };
  /** national gross pay a month in other sources, € (a check, never used in the results) */
  wageCheck: { unece: number | null; ilo: number | null; iloYear: string | null; note: string | null };
  /** OECD city data next to the pay factor and rent used (a check, never used in the results) */
  cityCheck: { oecdFactor: number | null; year: string | null; oecdRent: number | null; rentYear: string | null; note: string | null };
  fxPerEur2025: number;
}
export interface XlsxSource { dataset: string; what: string; year: string; updated: string; limits: string; url: string }

export const XLSX_FILE: string = db.file;
export const XLSX_READ: string = db.read;
export const XLSX_SOURCES = db.sources as XlsxSource[];
export const PAY_SHARES: number[] = db.payShares;
export const XLSX_CITIES = db.cities as unknown as Record<string, XlsxCity>;
export const xlsxCity = (id: string): XlsxCity | undefined => XLSX_CITIES[id];

/**
 * Take-home pay a year, as the workbook's Compare sheet: straight line between Eurostat's six net pay
 * levels; below 50% and above 167% of the average the nearest segment is extended.
 */
export function xlsxNetAnnual(c: XlsxCity, grossAnnual: number): number {
  const s = grossAnnual / c.grossNational;
  let i = 0;
  for (let k = 0; k < PAY_SHARES.length; k++) if (s >= PAY_SHARES[k]) i = k;
  i = Math.min(i, PAY_SHARES.length - 2);
  const [s0, s1] = [PAY_SHARES[i], PAY_SHARES[i + 1]];
  return c.netAt[i] + ((s - s0) / (s1 - s0)) * (c.netAt[i + 1] - c.netAt[i]);
}

/**
 * A city whose energy or public transport spending is missing (Bern, Geneva, Ankara) would look too cheap: the
 * workbook does not rank it and the app does not show it. An empty "personal" is fine: the OECD counts it in "insurance".
 */
export const xlsxComplete = (c: XlsxCity) => !c.missing && c.spendYear.energy !== null && c.spendYear.transport !== null;

/**
 * National average gross wage a year by country, €: also for that country's cities outside the database (Bergen like Oslo).
 * Only from rows the app uses: Bern and Geneva are incomplete, so they must not change Zurich's pay.
 */
export const NATIONAL_WAGE: Partial<Record<string, number>> = Object.fromEntries(Object.values(XLSX_CITIES).filter(xlsxComplete).map((c) => [c.country, c.grossNational]));

/** Monthly spending per person, € (Compare sheet rows): energy, food, recreation + restaurants, other, public transport. */
export function xlsxMonthly(c: XlsxCity) {
  const y = c.spendYear, m = (...v: (number | null)[]) => v.reduce<number>((a, x) => a + (x ?? 0), 0) / 12;
  return {
    bills: m(y.energy),
    food: m(y.food),
    fun: m(y.recreation, y.restaurants),
    other: m(y.clothes, y.homeGoods, y.phone, y.insurance, y.personal),
    transport: m(y.transport),
  };
}

/**
 * National price levels against the home city, as a share (0.1 = 10% higher). Total: Eurostat's own 2025 level,
 * which the workbook recommends. Food and restaurants exist only as updated World Bank levels; they are left out
 * where that update misses Eurostat's total by more than 7 points (Norway, Iceland, Türkiye).
 */
export function priceVsHome(c: XlsxCity, home: XlsxCity) {
  const ok = [c, home].every((x) => Math.abs(x.prices.wbMinusEurostat) <= 7);
  const rel = (a: number | null, b: number | null) => (ok && a !== null && b !== null ? a / b - 1 : null);
  return {
    total: c.prices.eurostat / home.prices.eurostat - 1,
    food: rel(c.prices.wbFood, home.prices.wbFood),
    restaurants: rel(c.prices.wbRestaurants, home.prices.wbRestaurants),
  };
}
/** What an amount in the city would be worth at the home city's prices, €. */
export const worthAtHome = (amount: number, c: XlsxCity, home: XlsxCity) => (amount * home.prices.eurostat) / c.prices.eurostat;

/** Exchange rate used for HUF amounts: Eurostat 2025 average (ert_bil_eur_a), from the workbook. */
export const XLSX_HUF_PER_EUR = XLSX_CITIES.budapest.fxPerEur2025;
