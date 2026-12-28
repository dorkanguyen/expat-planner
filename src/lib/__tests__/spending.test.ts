import { xlsxCity, xlsxMonthly } from "../data/eurostatCities";
import { describe, expect, it } from "vitest";
import { ALL_LIVE, LIVE_CITIES, spendingFact } from "../data/cities";

/** User decision 2026-12-25: each city uses its own country's average spending (Eurostat nama_10_cp18) where published. */
describe("own-country spending", () => {
  it("every shown database city takes groceries, leisure, other, energy and transport from the Eurostat-only database", () => {
    const bad = ALL_LIVE.filter((id) => {
      const c = LIVE_CITIES[id], x = xlsxCity(id);
      if (!x || !c.xlsx) return false;
      const m = xlsxMonthly(x);
      return c.cost.food !== m.food || c.cost.fun !== m.fun || c.cost.other !== m.other || c.cost.bills !== m.bills || c.cost.transport !== m.transport;
    });
    expect(bad).toEqual([]);
  });

  it("spending facts come from the COICOP 2018 table, not the old one", () => {
    const at = spendingFact("Austria")!;
    expect(at.source.url).toContain("nama_10_cp18");
    expect(at.value.year).toBeGreaterThanOrEqual(2025);
  });

  it("Budapest's basket is Hungary's own Eurostat spending in €", () => {
    expect(LIVE_CITIES.budapest.cost.food).toBe(1980 / 12);
  });
});
