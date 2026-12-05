import { describe, expect, it } from "vitest";
import { approxNetAnnual, atNetAnnual, deIncomeTax, deNetAnnual, huNetMonthly, nlNetAnnual } from "../tax";
import { simulate } from "../engine";
import { DEFAULT_PROFILE, EXAMPLES, parseProfileFallback } from "../profile";
import { ABROAD, LIVE_CITIES, findCity } from "../../data/cities";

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

describe("összes európai város", () => {
  it("minden városra véges eredményt ad, életszerű nettóval", () => {
    const r = simulate({ ...DEFAULT_PROFILE, offers: {}, level: "mid" });
    expect(ABROAD.length).toBeGreaterThanOrEqual(35);
    for (const id of ABROAD) {
      const c = r.cities[id];
      expect(Number.isFinite(c.wealth[60]), id).toBe(true);
      const netShare = (c.month1.net * 12) / c.grossAnnual;
      expect(netShare, id).toBeGreaterThan(0.5);
      expect(netShare, id).toBeLessThan(LIVE_CITIES[id].mock ? 1.001 : 0.92);
    }
  });
  it("felismeri a városneveket ragozva is", () => {
    expect(findCity("Prágában gondolkodom")).toBe("prague");
    expect(findCity("london vagy dublin")).toBe("dublin");
    expect(findCity("Varsóba mennék")).toBe("warsaw");
    expect(findCity("irigy vagyok")).toBeUndefined();
    expect(parseProfileFallback("30 éves fejlesztő, Lisszabonban 40 ezer eurós ajánlat").offers.lisbon).toBe(40_000);
  });
});

describe("forrással ellenőrzött adómodellek (kézi referencia-számítás)", () => {
  const net = (id: keyof typeof LIVE_CITIES, g: number) => approxNetAnnual(g, LIVE_CITIES[id].tax!).net;
  it("London: £50 000 → £39 520 nettó (20% SZJA + 8% NI £12 570 felett)", () => {
    expect(within(net("london", 50_000 * 1.16), 39_520 * 1.16, 0.005)).toBe(true);
  });
  it("Dublin: €60 000 → kb. €44 950 (adó 11 200, USC 1 333, PRSI 2 520)", () => {
    expect(within(net("dublin", 60_000), 44_947, 0.005)).toBe(true);
  });
  it("Pozsony: €40 000 → csökkentett adómentes résszel kb. €28 350", () => {
    expect(within(net("bratislava", 40_000), 28_351, 0.005)).toBe(true);
  });
  it("Koppenhága: €80 000 → kb. €52 100 (AM 8%, bund 12,01%, kommune 23,39%)", () => {
    expect(within(net("copenhagen", 80_000), 52_095, 0.005)).toBe(true);
  });
  it("Zürich: 100 000 CHF → kb. 78% nettó (bérkalkulátor: 77 755 CHF)", () => {
    expect(within(net("zurich", 107_000) / 107_000, 0.7776, 0.01)).toBe(true);
  });
});

describe("bármilyen kiinduló város, átlagos alapértékek", () => {
  it("alapból egy átlagos budapesti munkavállalóval számol (KSH átlagbér)", () => {
    const r = simulate(DEFAULT_PROFILE);
    expect(r.home).toBe("budapest");
    expect(within(r.cities.budapest.grossAnnual, (760_000 * 12) / 390, 0.001)).toBe(true);
    expect(r.diff.budapest).toBeUndefined();
    expect(r.diff.vienna).toBeDefined();
  });
  it("Bécsből indulva Bécs a bázis, Budapest a célpontok között van", () => {
    const r = simulate({ ...DEFAULT_PROFILE, home: "vienna" });
    expect(r.home).toBe("vienna");
    expect(r.diff.vienna).toBeUndefined();
    expect(r.diff.budapest).toBeDefined();
    expect(r.cities.vienna.month1.costs.flights).toBe(0);
    expect(r.cities.budapest.month1.costs.flights).toBeGreaterThan(0);
  });
  it("nagyobb lakás drágább lakhatás, mindenhol", () => {
    const small = simulate({ ...DEFAULT_PROFILE, flatM2: 40 }), big = simulate({ ...DEFAULT_PROFILE, flatM2: 80 });
    for (const id of ["budapest", "vienna", "london"] as const)
      expect(big.cities[id].month1.costs.rent).toBeGreaterThan(small.cities[id].month1.costs.rent * 1.9);
  });
  it("saját lakásnál hitelkamat + fenntartás, és egyszeri vásárlási költség", () => {
    const r = simulate({ ...DEFAULT_PROFILE, housing: "own", flatM2: 50 });
    const price = LIVE_CITIES.vienna.pricePerM2 * 50;
    const exp = (price * 0.8 * 0.045) / 12 + (price * 0.01) / 12;
    expect(within(r.cities.vienna.month1.costs.rent, exp, 0.01)).toBe(true);
    expect(r.cities.vienna.oneOffs.some((o) => o.id === "buy")).toBe(true);
    expect(r.cities.vienna.deposit).toBe(0);
  });
  it("a saját költés ugyanazzal az életmóddal, az ottani árszinten jelenik meg", () => {
    const r = simulate({ ...DEFAULT_PROFILE, spend: { food: 400 * 390 } });
    expect(within(r.cities.budapest.month1.costs.food, 400, 0.001)).toBe(true);
    const ratio = LIVE_CITIES.zurich.cost.food / LIVE_CITIES.budapest.cost.food;
    expect(within(r.cities.zurich.month1.costs.food, 400 * ratio, 0.03)).toBe(true);
  });
});
