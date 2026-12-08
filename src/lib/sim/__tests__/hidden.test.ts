import { describe, expect, it } from "vitest";
import { hiddenLines, simulate } from "../engine";
import { DEFAULT_PROFILE, type Profile } from "../profile";
import { CHF_EUR } from "../../data/hidden";
import { huntFallback } from "../../hiddenHunt";

const P = (life: Profile["life"], extra: Partial<Profile> = {}): Profile => ({ ...DEFAULT_PROFILE, ...extra, life });

describe("hidden costs", () => {
  it("licence fee applies to every household, zero in Budapest", () => {
    const r = simulate(P({}));
    expect(r.cities.budapest.month1.hidden).toBe(0);
    expect(r.cities.munich.month1.hidden).toBeCloseTo(18.36, 2);
  });

  it("a dog in Zurich: CHF 190/yr tax + insurance per month, the course once", () => {
    // Zurich is not shown in the app for now (its flat price has no source), but the hidden-cost data stays checked
    const lines = hiddenLines("zurich", P({ pet: "dog" }), {}, 0);
    const tax = lines.find((l) => l.item.id === "dogtax")!;
    expect(tax.monthly).toBeCloseTo((190 * CHF_EUR) / 12, 5);
    expect(lines.some((l) => l.item.id === "dogcourse" && l.once > 0)).toBe(true);
    // far from €600 a month
    expect(lines.reduce((a, l) => a + l.monthly, 0)).toBeLessThan(60);
  });

  it("church tax is a share of the computed income tax", () => {
    const r = simulate(P({ church: "yes" }));
    const m = r.cities.munich.month1;
    expect(m.hidden).toBeCloseTo(18.36 + 0.08 * m.tax, 1);
  });

  it("a toggled-off line costs nothing and raises savings", () => {
    const on = simulate(P({ church: "yes" }));
    const off = simulate(P({ church: "yes" }), { hid_churchtax: false });
    expect(off.cities.munich.month1.savings).toBeGreaterThan(on.cities.munich.month1.savings);
  });

  it("fallback hunter asks only unanswered, relevant questions", () => {
    const h = huntFallback({ city: "zurich", home: "budapest", answers: { pet: "none" }, children: 0, partner: false, occupationLabel: "x", age: 30 });
    const qs = h.ask.map((a) => a.q);
    expect(qs).not.toContain("pet");
    expect(qs).not.toContain("daycare");
    expect(qs).toContain("car");
  });
});
