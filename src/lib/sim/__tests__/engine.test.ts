import { describe, expect, it } from "vitest";
import { atNetAnnual, deIncomeTax, deNetAnnual, huNetMonthly, nlNetAnnual } from "../tax";
import { simulate } from "../engine";
import { DEFAULT_PROFILE, EXAMPLES, parseProfileFallback } from "../profile";

const within = (v: number, target: number, tol: number) => Math.abs(v - target) / target <= tol;

describe("HU 2026", () => {
  it("24 éves: 700 000 Ft bruttó SZJA-mentes, nettó 570 500 Ft", () => {
    const r = huNetMonthly(700_000, { age: 24, children: 0, isMother: false, reliefs: true });
    expect(r.net).toBeCloseTo(570_500, 0);
  });
  it("25 év felett 15% SZJA + 18,5% TB", () => {
    const r = huNetMonthly(700_000, { age: 25, children: 0, isMother: false, reliefs: true });
    expect(r.net).toBeCloseTo(465_500, 0);
  });
  it("25 alatti mentesség csak a plafonig", () => {
    const r = huNetMonthly(1_000_000, { age: 22, children: 0, isMother: false, reliefs: true });
    expect(r.tax).toBeCloseTo((1_000_000 - 715_765) * 0.15, 0);
  });
  it("kétgyermekes 40 alatti anya SZJA-mentes", () => {
    const r = huNetMonthly(600_000, { age: 34, children: 2, isMother: true, reliefs: true });
    expect(r.tax).toBe(0);
  });
  it("családi kedvezmény 1 gyerek: 20 000 Ft", () => {
    const r = huNetMonthly(600_000, { age: 40, children: 1, isMother: false, reliefs: true });
    expect(r.tax).toBeCloseTo(600_000 * 0.15 - 20_000, 0);
  });
});

describe("AT 2026", () => {
  it("73 000 € bruttó ≈ 47 500–48 000 € nettó (Euro Top Tech bécsi medián: 46 339 €)", () => {
    expect(within(atNetAnnual(73_000).net, 47_750, 0.015)).toBe(true);
  });
  it("45 000 € bruttó ≈ 2 700 €/hó nettó", () => {
    expect(within(atNetAnnual(45_000).net / 12, 2_700, 0.02)).toBe(true);
  });
  it("az adómentes sáv alatt nincs adó", () => {
    expect(atNetAnnual(14_000).tax).toBe(0);
  });
});

describe("DE 2026 §32a", () => {
  it("Grundfreibetrag alatt 0", () => expect(deIncomeTax(12_348)).toBe(0));
  it("a zónahatárokon folytonos", () => {
    expect(Math.abs(deIncomeTax(17_799) - deIncomeTax(17_800))).toBeLessThan(2);
    expect(Math.abs(deIncomeTax(69_878) - deIncomeTax(69_879))).toBeLessThan(2);
  });
  it("52 000 € bruttó, I. adóosztály, gyermektelen ≈ 2 780 €/hó", () => {
    expect(within(deNetAnnual(52_000, { age: 24, children: 0 }).net / 12, 2_780, 0.02)).toBe(true);
  });
});

describe("NL 2026", () => {
  it("85 000 € ≈ 56 000 € nettó", () => {
    expect(within(nlNetAnnual(85_000, { age: 30, hasMasters: false, use30: false }).net, 56_000, 0.015)).toBe(true);
  });
  it("85 000 € 30%-os szabállyal ≈ 69 000 €", () => {
    expect(within(nlNetAnnual(85_000, { age: 30, hasMasters: false, use30: true }).net, 69_000, 0.015)).toBe(true);
  });
  it("50 000 € junior nem éri el a 30%-os küszöböt", () => {
    const a = nlNetAnnual(50_000, { age: 24, hasMasters: false, use30: true });
    expect(a.reliefs.length).toBe(0);
  });
});

describe("szimuláció", () => {
  const r = simulate(DEFAULT_PROFILE);
  it("a demó-junior Bécsben 1 év után még hátrébb van", () => {
    expect(r.cities.vienna.wealth[12]).toBeLessThan(r.cities.budapest.wealth[12]);
  });
  it("Bécs 2 éven belül megelőzi Budapestet", () => {
    expect(r.breakEven.vienna).not.toBeNull();
    expect(r.breakEven.vienna!).toBeLessThanOrEqual(24);
  });
  it("adó kikapcsolva = bruttó mítosz: minden város előrébb", () => {
    const g = simulate(DEFAULT_PROFILE, { tax: false });
    expect(g.diff.munich![60]).toBeGreaterThan(0);
  });
  it("minden pipa kikapcsolva sem dob hibát", () => {
    const all = Object.fromEntries(
      ["tax", "huRelief", "nl30", "double", "move", "gap", "lang", "flat", "benefit", "cost_rent", "cost_bills", "cost_food", "cost_transport", "cost_health", "cost_fun", "cost_flights", "cost_other"].map((k) => [k, false]),
    );
    const x = simulate(DEFAULT_PROFILE, all);
    expect(Number.isFinite(x.cities.vienna.wealth[60])).toBe(true);
  });
  it("0 Ft bér, negatív vagyon esetén is véges m²", () => {
    const x = simulate({ ...DEFAULT_PROFILE, huGrossMonthly: 0, savingsHuf: 0 });
    expect(x.m2.budapest.every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
  });
});

describe("tartalék profilolvasó", () => {
  it("a demómondatot helyesen olvassa", () => {
    const p = parseProfileFallback(EXAMPLES[0].text);
    expect(p.age).toBe(24);
    expect(p.huGrossMonthly).toBe(700_000);
    expect(p.savingsHuf).toBe(1_500_000);
    expect(p.offers.vienna).toBe(45_000);
  });
  it("saját lakás és München", () => {
    const p = parseProfileFallback(EXAMPLES[1].text);
    expect(p.housing).toBe("own");
    expect(p.targetCity).toBe("munich");
    expect(p.huGrossMonthly).toBe(1_200_000);
  });
});
