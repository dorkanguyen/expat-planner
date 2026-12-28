import { describe, expect, it } from "vitest";
import { XLSX_CITIES, XLSX_SOURCES, xlsxCity, xlsxComplete, xlsxMonthly, xlsxNetAnnual, priceVsHome, worthAtHome } from "../data/eurostatCities";
import { ALL_LIVE, FX_EUR_HUF, LIVE_CITIES } from "../data/cities";
import { simulate } from "../sim/engine";
import { fact } from "../facts";
import { DEFAULT_PROFILE } from "../sim/profile";

/** Values from the workbook's Compare sheet: Budapest → Vienna, 50 m², empty salaries (city averages). */
describe("city database (v0.4)", () => {
  const bp = xlsxCity("budapest")!, vi = xlsxCity("vienna")!;

  it("database cities use the database; every other shown city has its own sourced rent (user decision 2026-12-28)", () => {
    const complete = Object.keys(XLSX_CITIES).filter((id) => xlsxComplete(XLSX_CITIES[id]) && id in LIVE_CITIES && ALL_LIVE.includes(id as never));
    expect(complete.length).toBeGreaterThanOrEqual(20);
    expect(complete.filter((id) => !LIVE_CITIES[id as keyof typeof LIVE_CITIES].xlsx)).toEqual([]);
    expect(ALL_LIVE.filter((id) => !LIVE_CITIES[id].xlsx && !fact(`rent:${id}`))).toEqual([]);
  });

  it("every source has a link", () => {
    for (const s of XLSX_SOURCES) expect(s.url).toMatch(/^https:\/\//);
  });

  it("v0.3 cities with complete spending and a flat price are shown, with where the data comes from", () => {
    for (const id of ["belgrade", "london", "oslo", "podgorica", "sarajevo", "tirana"] as const) {
      expect(ALL_LIVE).toContain(id);
      expect(XLSX_CITIES[id].origin).not.toBe("Eurostat");
      expect(XLSX_CITIES[id].note).toBeTruthy();
    }
  });

  it("a database row with missing energy or transport spending is never used (it would count them as 0)", () => {
    expect(Object.keys(XLSX_CITIES).filter((id) => !xlsxComplete(XLSX_CITIES[id])).sort()).toEqual(["ankara", "bern", "geneva"]);
    expect(Object.values(LIVE_CITIES).filter((c) => c.xlsx && !xlsxComplete(c.xlsx)).map((c) => c.id)).toEqual([]);
  });

  it("every shown city has finite results in every scenario, also without its own growth figures", () => {
    for (const sc of ["opt", "real", "pess"] as const) {
      const r = simulate(DEFAULT_PROFILE, {}, sc);
      for (const id of ALL_LIVE) expect(r.cities[id].wealth.every(Number.isFinite), `${id} ${sc}`).toBe(true);
    }
  });

  it("take-home pay matches the Compare sheet", () => {
    expect(xlsxNetAnnual(bp, bp.grossCity)).toBeCloseTo(16513.6126, 3);
    expect(xlsxNetAnnual(vi, vi.grossCity)).toBeCloseTo(45581.1456, 3);
  });

  it("below 50% and above 167% of the average the nearest segment is extended", () => {
    const lo = xlsxNetAnnual(bp, bp.grossNational * 0.4), hi = xlsxNetAnnual(bp, bp.grossNational * 2);
    const n = bp.netAt;
    expect(lo).toBeCloseTo(n[0] - (0.1 / 0.17) * (n[1] - n[0]), 6);
    expect(hi).toBeCloseTo(n[5] + (0.33 / 0.42) * (n[5] - n[4]), 6);
  });

  it("monthly spending matches the Compare sheet", () => {
    const m = xlsxMonthly(vi);
    expect(m.bills).toBeCloseTo(106.6667, 3);
    expect(m.food).toBeCloseTo(247.5, 6);
    expect(m.fun).toBeCloseTo(552.5, 6);
    expect(m.other).toBeCloseTo(592.5, 6);
    expect(m.transport).toBeCloseTo(51.6667, 3);
  });

  it("the simulation's first month reproduces 'Left over per month' for both cities", () => {
    // the workbook multiplies pay by its city factor, the app does not: enter that pay by hand
    const offers = Object.fromEntries(ALL_LIVE.filter((id) => LIVE_CITIES[id].xlsx).map((id) => [id, xlsxCity(id)!.grossCity]));
    const r = simulate({ ...DEFAULT_PROFILE, salaryAuto: false, huGrossMonthly: (bp.grossCity * FX_EUR_HUF) / 12, offers, flatM2: 50, housing: "rent", huRentMonthly: 0, life: {} }, {}, "real");
    // trips home (0, no sourced fare) and the hidden-cost layer (e.g. Vienna's TV fee) are not in the workbook
    for (const [id, leftOver] of [["budapest", -129.699], ["vienna", 1283.310], ["london", 1068.670], ["oslo", 1562.296], ["belgrade", 115.214], ["podgorica", -247.167], ["sarajevo", 17.520], ["tirana", -339.334]] as const) {
      const b = r.cities[id].month1;
      expect(b.costs.flights).toBe(0);
      expect(b.savings + b.hidden).toBeCloseTo(leftOver, 2);
    }
  });

  it("HUF amounts use Eurostat's 2025 average rate", () => {
    expect(FX_EUR_HUF).toBe(397.77);
  });

  it("price levels against home match the Prices sheet", () => {
    // sheet: Vienna = 100 → Budapest 69.592 (Eurostat), food 90.797, restaurants 66.800
    const v = priceVsHome(bp, vi);
    expect(1 + v.total).toBeCloseTo(0.6959220, 6);
    expect(1 + v.food!).toBeCloseTo(0.9079655, 6);
    expect(1 + v.restaurants!).toBeCloseTo(0.6679991, 6);
    expect(worthAtHome(1128, vi, bp)).toBeCloseTo(785, 6);
  });

  it("food and restaurant prices are left out where the World Bank update is off or missing", () => {
    for (const id of ["oslo", "london", "sarajevo"]) expect(priceVsHome(xlsxCity(id)!, bp).food, id).toBeNull();
    for (const c of Object.values(XLSX_CITIES)) expect(c.prices.eurostat, c.name).toBeGreaterThan(40);
  });

  it("an ILO wage the workbook calls too old is not shown", () => {
    expect(xlsxCity("berlin")!.wageCheck.ilo).toBeNull();
    expect(vi.wageCheck.ilo).toBeCloseTo(5446.933, 3);
  });

  it("rent is 1-bed rent per m² × flat size", () => {
    expect(LIVE_CITIES.vienna.cost.rent / 45).toBeCloseTo(vi.rentPerM2, 9);
  });
});
