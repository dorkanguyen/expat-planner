import { describe, expect, it } from "vitest";
import { AVG_WAGE } from "../data/eurostat";
import "../data/cities";
import { LIVING_FACTS } from "../facts";

describe("national average wages", () => {
  const wages = LIVING_FACTS.filter((f) => f.id.startsWith("wage:"));
  it("fill the gaps Eurostat leaves", () => {
    for (const iso of ["688", "070", "499", "807", "XK", "498", "826"]) expect(AVG_WAGE[iso]?.eur).toBeGreaterThan(5000);
  });
  it("convert local currency with the stored rate", () => {
    for (const f of wages) {
      const v = f.value as { eur: number; local: number; period: string; fxPerEur: number };
      const annual = v.period === "monthly" ? v.local * 12 : v.local;
      expect(Math.abs(v.eur - annual / v.fxPerEur)).toBeLessThan(1);
    }
  });
  it("never override Eurostat", () => {
    expect(AVG_WAGE["040"].eur).toBe(62628);
  });
});
