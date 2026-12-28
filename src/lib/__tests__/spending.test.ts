import { describe, expect, it } from "vitest";
import { ALL_LIVE, LIVE_CITIES, spendingFact } from "../data/cities";

/** User decision 2026-12-25: each city uses its own country's average spending (Eurostat nama_10_cp18) where published. */
describe("own-country spending", () => {
  it("every city with a spending fact uses it for groceries, leisure, other and energy", () => {
    const bad = ALL_LIVE.filter((id) => {
      const c = LIVE_CITIES[id], f = spendingFact(c.country);
      if (id === "budapest" || !f || f.value.currency !== "EUR") return false;
      const m = f.value.monthly;
      return c.cost.food !== Math.round(m.food) || c.cost.fun !== Math.round(m.fun)
        || c.cost.other !== Math.round(m.other) || (m.bills !== undefined && c.cost.bills !== Math.round(m.bills));
    });
    expect(bad).toEqual([]);
  });

  it("spending facts come from the COICOP 2018 table, not the old one", () => {
    const at = spendingFact("Austria")!;
    expect(at.source.url).toContain("nama_10_cp18");
    expect(at.value.year).toBeGreaterThanOrEqual(2025);
  });

  it("Budapest's basket is Hungary's own spending in HUF", () => {
    const hu = spendingFact("Hungary")!.value;
    expect(hu.currency).toBe("HUF");
    expect(LIVE_CITIES.budapest.cost.food).toBe(Math.round(hu.monthly.food / 370));
  });
});
