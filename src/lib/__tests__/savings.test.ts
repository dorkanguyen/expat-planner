import { describe, expect, it } from "vitest";
import { ALL_LIVE } from "../data/cities";
import { savingsTerms } from "../savings";
import { MONTHS, simulate } from "../sim/engine";
import { DEFAULT_PROFILE, type Profile } from "../sim/profile";

const PROFILES: Record<string, Profile> = {
  default: DEFAULT_PROFILE,
  family: { ...DEFAULT_PROFILE, partner: true, children: 2 },
  buyer: { ...DEFAULT_PROFILE, housing: "own", homeNow: "own", homePlan: "rentOut" },
};

describe("yearly savings formula", () => {
  for (const [name, p] of Object.entries(PROFILES)) {
    it(`${name}: every city and year adds up to the change in wealth, exactly and as shown`, () => {
      for (const sc of ["opt", "real", "pess"] as const) {
        const r = simulate(p, {}, sc);
        for (const id of ALL_LIVE) {
          const c = r.cities[id];
          expect(c.years).toHaveLength(MONTHS / 12);
          c.years.forEach((y, i) => {
            expect(y.saved).toBeCloseTo(c.wealth[(i + 1) * 12] - c.wealth[i * 12], 5);
            expect(y.gross - y.tax - y.rent - y.other + y.benefit + y.flatIncome - y.oneOff + y.interest).toBeCloseTo(y.saved, 5);
            const { terms, saved } = savingsTerms(y, false);
            expect(terms.reduce((a, t) => a + t.value, 0)).toBe(saved);
            const other = terms.find((t) => t.label === "other costs")?.value ?? 0;
            expect(Math.abs(other + y.other)).toBeLessThan(5);
          });
        }
      }
    });
  }

  it("the base city has its own formula: Budapest, year 1", () => {
    const { terms, saved } = savingsTerms(simulate(DEFAULT_PROFILE).cities.budapest.years[0], false);
    expect(terms.map((t) => t.label)).toEqual(["gross", "tax", "rent", "other costs", "interest"]);
    expect(terms[0].value).toBe(24832);
    expect(saved).toBe(-1811);
  });

  it("purchase costs count once, in year 1", () => {
    const y = simulate(PROFILES.buyer).cities.vienna.years;
    expect(y[0].oneOff).toBeGreaterThan(0);
    expect(y.slice(1).every((x) => x.oneOff === 0)).toBe(true);
  });
});
