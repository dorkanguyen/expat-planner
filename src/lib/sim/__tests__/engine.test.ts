import { toPatch, type ExtractedProfile } from "../../ai/profileAi";
import { describe, expect, it } from "vitest";
import { approxNetAnnual, atNetAnnual, deIncomeTax, deNetAnnual, huNetMonthly, nlNetAnnual } from "../tax";
import { avgRent, BASE_M2, buyPlan, cashForBuying, paysCash, grossFor, incomeTaxOn, mortgageRate, rentalTaxShare, SCENARIOS, simulate, upkeepMonthly } from "../engine";
import { fact } from "../../facts";
import { DEFAULT_PROFILE, EXAMPLES, moneyToEur, parseProfileFallback } from "../profile";
import { ABROAD, ALL_LIVE, FX_EUR_HUF, LIVE_CITIES, findCity, usableRent } from "../../data/cities";

const within = (v: number, target: number, tol: number) => Math.abs(v - target) / target <= tol;

describe("HU 2026", () => {
  it("age 24: HUF 700,000 gross is income-tax-free, net HUF 570,500", () => {
    const r = huNetMonthly(700_000, { age: 24, children: 0, isMother: false, reliefs: true });
    expect(r.net).toBeCloseTo(570_500, 0);
  });
  it("over 25: 15% income tax + 18.5% social security", () => {
    const r = huNetMonthly(700_000, { age: 25, children: 0, isMother: false, reliefs: true });
    expect(r.net).toBeCloseTo(465_500, 0);
  });
  it("under-25 exemption only up to the cap", () => {
    const r = huNetMonthly(1_000_000, { age: 22, children: 0, isMother: false, reliefs: true });
    expect(r.tax).toBeCloseTo((1_000_000 - 715_765) * 0.15, 0);
  });
  it("mother of two under 40 is income-tax-free", () => {
    const r = huNetMonthly(600_000, { age: 34, children: 2, isMother: true, reliefs: true });
    expect(r.tax).toBe(0);
  });
  it("family allowance, 1 child: HUF 20,000", () => {
    const r = huNetMonthly(600_000, { age: 40, children: 1, isMother: false, reliefs: true });
    expect(r.tax).toBeCloseTo(600_000 * 0.15 - 20_000, 0);
  });
});

describe("AT 2026", () => {
  it("€73,000 gross ≈ €47,500–48,000 net (Euro Top Tech Vienna median: €46,339)", () => {
    expect(within(atNetAnnual(73_000).net, 47_750, 0.015)).toBe(true);
  });
  it("€45,000 gross ≈ €2,700/month net", () => {
    expect(within(atNetAnnual(45_000).net / 12, 2_700, 0.02)).toBe(true);
  });
  it("no tax below the tax-free band", () => {
    expect(atNetAnnual(14_000).tax).toBe(0);
  });
});

describe("DE 2026 §32a", () => {
  it("Grundfreibetrag alatt 0", () => expect(deIncomeTax(12_348)).toBe(0));
  it("continuous at zone boundaries", () => {
    expect(Math.abs(deIncomeTax(17_799) - deIncomeTax(17_800))).toBeLessThan(2);
    expect(Math.abs(deIncomeTax(69_878) - deIncomeTax(69_879))).toBeLessThan(2);
  });
  it("€52,000 gross, tax class I, childless ≈ €2,780/month", () => {
    expect(within(deNetAnnual(52_000, { age: 24, children: 0 }).net / 12, 2_780, 0.02)).toBe(true);
  });
});

describe("NL 2026", () => {
  it("€85,000 ≈ €56,000 net", () => {
    expect(within(nlNetAnnual(85_000, { age: 30, hasMasters: false, use30: false }).net, 56_000, 0.015)).toBe(true);
  });
  it("€85,000 with the 30% ruling ≈ €69,000", () => {
    expect(within(nlNetAnnual(85_000, { age: 30, hasMasters: false, use30: true }).net, 69_000, 0.015)).toBe(true);
  });
  it("€50,000 junior misses the 30% ruling threshold", () => {
    const a = nlNetAnnual(50_000, { age: 24, hasMasters: false, use30: true });
    expect(a.reliefs.length).toBe(0);
  });
});

describe("simulation", () => {
  const r = simulate(DEFAULT_PROFILE);
  it("nothing without a reliable source is counted: moving, language course, job-search gap, double rent", () => {
    const ids = r.cities.vienna.oneOffs.map((o) => o.id);
    for (const x of ["move", "lang", "gap", "double"]) expect(ids).not.toContain(x);
  });
  it("non-developer pay abroad is the same position at the city's Eurostat average", () => {
    const bpAvg = LIVE_CITIES.budapest.xlsx!.grossCity, viAvg = LIVE_CITIES.vienna.xlsx!.grossCity;
    const avg = { ...DEFAULT_PROFILE, occupation: "other" as const, salaryAuto: false, grossMonthly: bpAvg / 12 };
    const s = SCENARIOS.real.salaryFactor;
    expect(within(grossFor("vienna", avg, SCENARIOS.real).gross, viAvg * s, 0.001)).toBe(true);
    const double = { ...avg, grossMonthly: avg.grossMonthly * 2 };
    expect(within(grossFor("vienna", double, SCENARIOS.real).gross, viAvg * 2 * s, 0.001)).toBe(true);
  });
  it("Vienna overtakes Budapest within 2 years", () => {
    expect(r.breakEven.vienna).not.toBeNull();
    expect(r.breakEven.vienna!).toBeLessThanOrEqual(24);
  });
  it("tax off = gross myth: every city ahead", () => {
    const g = simulate(DEFAULT_PROFILE, { tax: false });
    expect(g.diff.munich![60]).toBeGreaterThan(0);
  });
  it("all items off does not throw", () => {
    const all = Object.fromEntries(
      ["tax", "huRelief", "nl30", "double", "move", "gap", "lang", "flat", "benefit", "cost_rent", "cost_bills", "cost_food", "cost_transport", "cost_health", "cost_fun", "cost_flights", "cost_other"].map((k) => [k, false]),
    );
    const x = simulate(DEFAULT_PROFILE, all);
    expect(Number.isFinite(x.cities.vienna.wealth[60])).toBe(true);
  });
  it("zero pay and negative wealth still give finite m²", () => {
    const x = simulate({ ...DEFAULT_PROFILE, grossMonthly: 0, savings: 0 });
    expect(x.m2.budapest.every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
  });
});

describe("fallback profile parser", () => {
  it("reads the English demo sentence (amounts in euros, stored in HUF)", () => {
    const p = parseProfileFallback(EXAMPLES[0].text);
    expect(p.age).toBe(24);
    expect(p.grossMonthly).toBe(1900);
    expect(p.savings).toBe(4000);
    expect(p.offers?.vienna).toBe(45_000);
  });
  it("owned flat and Munich", () => {
    const p = parseProfileFallback(EXAMPLES[1].text);
    expect(p.homeNow).toBe("own");
    expect(p.targetCity).toBe("munich");
    expect(p.grossMonthly).toBe(3200);
    expect(p.savings).toBe(16_000);
  });
  it("nurse example: children, mother, rent", () => {
    const p = parseProfileFallback(EXAMPLES[2].text);
    expect(p.age).toBe(34);
    expect(p.children).toBe(2);
    expect(p.isMother).toBe(true);
    expect(p.grossMonthly).toBe(1400);
    expect(p.rentMonthly).toBe(680);
    expect(p.savings).toBe(2200);
    expect(p.targetCity).toBe("vienna");
  });
  it("savings written with a leading € are euros", () => {
    expect(parseProfileFallback("I have €5,000 in savings").savings).toBe(5000);
    expect(parseProfileFallback("I have 2 million HUF in savings").savings).toBe(Math.round(2_000_000 / FX_EUR_HUF));
  });
  it("English salary in euros becomes HUF monthly", () => {
    const p = parseProfileFallback("I'm a 30-year-old teacher earning €3,000 gross a month, I live in Budapest and want to move to Lisbon");
    expect(p.grossMonthly).toBe(3000);
    expect(p.occupationLabel).toBe("teacher");
    expect(p.targetCity).toBe("lisbon");
  });
  it("still understands the Hungarian demo sentence", () => {
    const p = parseProfileFallback("24 éves junior fejlesztő vagyok, 700 ezer bruttó, albérletben lakom, 1,5 millió megtakarításom van, Bécsben 45 ezer eurós ajánlatom van.");
    expect(p.age).toBe(24);
    expect(p.grossMonthly).toBe(Math.round(700_000 / FX_EUR_HUF));
    expect(p.savings).toBe(Math.round(1_500_000 / FX_EUR_HUF));
    expect(p.offers?.vienna).toBe(45_000);
  });
});

describe("fallback parser: only what the text says", () => {
  it("does not guess junior for an unnamed level, reads years of experience", () => {
    expect(parseProfileFallback("30 y/o software engineer, 1.2M HUF gross/month").level).toBeUndefined();
    expect(parseProfileFallback("I have 8 years of experience as a backend developer").level).toBe("senior");
    expect(parseProfileFallback("developer with 3 years experience").level).toBe("mid");
    expect(parseProfileFallback("software developer living amid the Midlands").level).toBeUndefined();
  });
  it("returns only mentioned fields, so example chips do not leak into each other", () => {
    const p = parseProfileFallback(EXAMPLES[2].text);
    expect(p.occupation).toBe("other");
    expect(p.occupationLabel).toBe("nurse");
    expect(p.homeNow).toBe("rent");
    expect(p.targetCity).toBe("vienna");
    expect(parseProfileFallback("I'm 30, moving with my wife").occupation).toBeUndefined();
  });
  it("takes the offer, not the current salary, and reads European thousands", () => {
    const p = parseProfileFallback("I earn €3,000 gross a month, I have an offer of €60k in Munich");
    expect(p.offers?.munich).toBe(60_000);
    expect(p.grossMonthly).toBe(3000);
    expect(parseProfileFallback("teacher with a salary of 45.000 EUR").grossMonthly).toBe(3750);
  });
  it("reads the partner's pay separately, and a job after the age", () => {
    const p = parseProfileFallback("I earn 900k HUF gross, my partner earns 500k");
    expect(p.grossMonthly).toBe(Math.round(900_000 / FX_EUR_HUF));
    expect(p.partnerGross).toBe(Math.round(500_000 / FX_EUR_HUF));
    expect(p.partner).toBe(true);
    expect(parseProfileFallback("I'm 35, a teacher").occupationLabel).toBe("teacher");
  });
});

// Chile: OECD Taxing Wages leaves out the mandatory private pension (AFP), so its net share looks high
const LOW_TAX = new Set<string>(["hongkong", "dubai", "santiago"]);

describe("all European cities", () => {
  it("gives finite results with realistic net pay for every city", () => {
    const r = simulate({ ...DEFAULT_PROFILE, offers: {}, level: "mid" });
    expect(ABROAD.length).toBeGreaterThanOrEqual(15); // only cities whose core numbers are all sourced are shown
    for (const id of ABROAD) {
      const c = r.cities[id];
      expect(Number.isFinite(c.wealth[60]), id).toBe(true);
      const netShare = (c.month1.net * 12) / c.grossAnnual;
      expect(netShare, id).toBeGreaterThan(0.5);
      // low-tax places: Hong Kong keeps ~93% (low salaries tax, MPF capped), Dubai 100% (no income tax)
      expect(netShare, id).toBeLessThan(LIVE_CITIES[id].mock ? 1.001 : LOW_TAX.has(id) ? 1.001 : 0.92);
    }
  });
  it("recognises city names, including inflected Hungarian ones", () => {
    expect(findCity("Prágában gondolkodom")).toBe("prague");
    expect(findCity("london vagy dublin")).toBe("dublin");
    expect(findCity("Athénba mennék")).toBe("athens");
    expect(findCity("irigy vagyok")).toBeUndefined();
    expect(parseProfileFallback("30 éves fejlesztő, Lisszabonban 40 ezer eurós ajánlat").offers?.lisbon).toBe(40_000);
  });
});

describe("source-checked tax models (manual reference calculations)", () => {
  const net = (id: keyof typeof LIVE_CITIES, g: number) => approxNetAnnual(g, LIVE_CITIES[id].tax!).net;
  it("London: £50,000 → £39,520 net (20% income tax + 8% NI above £12,570)", () => {
    expect(within(net("london", 50_000 * 1.16), 39_520 * 1.16, 0.005)).toBe(true);
  });
  it("Dublin: €60,000 → approx. €44,950 (tax 11,200, USC 1,333, PRSI 2,520)", () => {
    expect(within(net("dublin", 60_000), 44_947, 0.005)).toBe(true);
  });
  it("Bratislava: €40,000 → approx. €28,350 with the reduced allowance", () => {
    expect(within(net("bratislava", 40_000), 28_351, 0.005)).toBe(true);
  });
  it("Copenhagen: €80,000 → approx. €52,100 (AM 8%, bund 12.01%, kommune 23.39%)", () => {
    expect(within(net("copenhagen", 80_000), 52_095, 0.005)).toBe(true);
  });
  it("Zurich: CHF 100,000 → approx. 78% net (salary calculator: CHF 77,755)", () => {
    expect(within(net("zurich", 107_000) / 107_000, 0.7776, 0.01)).toBe(true);
  });
});

describe("any home city, average defaults", () => {
  it("defaults to an average Budapest employee (Eurostat wage × city pay factor)", () => {
    const r = simulate(DEFAULT_PROFILE);
    expect(r.home).toBe("budapest");
    expect(within(r.cities.budapest.grossAnnual, 24832.499, 0.001)).toBe(true);
    expect(r.diff.budapest).toBeUndefined();
    expect(r.diff.vienna).toBeDefined();
  });
  it("starting from Vienna, Vienna is the base and Budapest a destination", () => {
    const r = simulate({ ...DEFAULT_PROFILE, home: "vienna" });
    expect(r.home).toBe("vienna");
    expect(r.diff.vienna).toBeUndefined();
    expect(r.diff.budapest).toBeDefined();
    // trips home are not counted until the fare has a reliable source
    expect(r.cities.vienna.month1.costs.flights).toBe(0);
    expect(r.cities.budapest.month1.costs.flights).toBe(0);
  });
  it("a bigger flat costs more everywhere", () => {
    const small = simulate({ ...DEFAULT_PROFILE, flatM2: 40, homeM2: 40 }), big = simulate({ ...DEFAULT_PROFILE, flatM2: 80, homeM2: 80 });
    for (const id of ["budapest", "vienna", "paris"] as const)
      expect(big.cities[id].month1.costs.rent).toBeGreaterThan(small.cities[id].month1.costs.rent * 1.9);
  });
  it("the home now and the home there have their own size", () => {
    const r = simulate({ ...DEFAULT_PROFILE, homeM2: 40, flatM2: 80 });
    expect(within(r.cities.budapest.month1.costs.rent, avgRent("budapest", 40), 0.001)).toBe(true);
    expect(within(r.cities.vienna.month1.costs.rent, avgRent("vienna", 80), 0.001)).toBe(true);
  });
  it("owning: mortgage interest + upkeep, and a one-off purchase cost", () => {
    const r = simulate({ ...DEFAULT_PROFILE, housing: "own", flatM2: 50 });
    const price = LIVE_CITIES.vienna.pricePerM2 * 50;
    const exp = (price * 0.8 * mortgageRate("vienna")) / 12 + upkeepMonthly("vienna", price);
    expect(within(r.cities.vienna.month1.costs.rent, exp, 0.01)).toBe(true);
    expect(r.cities.vienna.oneOffs.some((o) => o.id === "buy")).toBe(true);
    expect(r.cities.vienna.deposit).toBe(0);
  });
  it("own spending carries over as the same lifestyle at local prices", () => {
    const r = simulate({ ...DEFAULT_PROFILE, spend: { food: 400 } });
    expect(within(r.cities.budapest.month1.costs.food, 400, 0.001)).toBe(true);
    const ratio = LIVE_CITIES.paris.cost.food / LIVE_CITIES.budapest.cost.food;
    expect(within(r.cities.paris.month1.costs.food, 400 * ratio, 0.03)).toBe(true);
  });
});

describe("household: partner and children", () => {
  it("a working partner adds their own net pay, taxed separately", () => {
    const solo = simulate(DEFAULT_PROFILE);
    const duo = simulate({ ...DEFAULT_PROFILE, partner: true, partnerGross: Math.round(600_000 / FX_EUR_HUF) });
    const partnerNetHu = huNetMonthly(600_000, { age: 35, children: 0, isMother: false, reliefs: true }).net / FX_EUR_HUF;
    const extra = duo.cities.budapest.month1.net - solo.cities.budapest.month1.net;
    expect(within(extra, partnerNetHu, 0.01)).toBe(true);
    // abroad the partner earns local pay levels too
    expect(duo.cities.vienna.month1.net).toBeGreaterThan(solo.cities.vienna.month1.net);
  });
  it("a partner without income only adds costs", () => {
    const solo = simulate(DEFAULT_PROFILE);
    const duo = simulate({ ...DEFAULT_PROFILE, partner: true, partnerGross: 0 });
    expect(duo.cities.vienna.month1.net).toBeCloseTo(solo.cities.vienna.month1.net, 6);
    expect(within(duo.cities.vienna.month1.costs.food, solo.cities.vienna.month1.costs.food * 1.5, 0.001)).toBe(true);
  });
  it("children raise the average basket (OECD scale), but not an own figure", () => {
    const kids = simulate({ ...DEFAULT_PROFILE, children: 2 });
    const solo = simulate(DEFAULT_PROFILE);
    expect(within(kids.cities.vienna.month1.costs.fun, solo.cities.vienna.month1.costs.fun * 1.6, 0.001)).toBe(true);
    const own = simulate({ ...DEFAULT_PROFILE, children: 2, spend: { food: 400 } });
    expect(within(own.cities.budapest.month1.costs.food, 400, 0.001)).toBe(true);
  });
  it("the sentence parser spots a partner", () => {
    expect(parseProfileFallback("I'm 30, moving with my wife").partner).toBe(true);
    expect(parseProfileFallback("I'm 30, a nurse").partner).toBeUndefined();
  });
});

describe("Budapest rent in euros", () => {
  it("the default rent grows like the same rent typed in", () => {
    const base = { ...DEFAULT_PROFILE, offers: {} };
    const typed = { ...base, rentMonthly: (LIVE_CITIES.budapest.cost.rent / BASE_M2) * base.homeM2 };
    const a = simulate(base).cities.budapest.wealth[60];
    const b = simulate(typed).cities.budapest.wealth[60];
    expect(Math.abs(a - b)).toBeLessThan(1);
  });
  it("a zero home salary does not give NaN ratios", () => {
    const r = simulate({ ...DEFAULT_PROFILE, salaryAuto: false, grossMonthly: 0 });
    expect(Object.values(r.grossRatio).every((v) => Number.isFinite(v))).toBe(true);
  });
});

describe("your own flat at home when you move", () => {
  const owner = { ...DEFAULT_PROFILE, homeNow: "own" as const, homeM2: 55 };
  const upkeepBp = upkeepMonthly("budapest", LIVE_CITIES.budapest.pricePerM2 * 55);

  it("Hungarian rental income: 15% tax on 90% of the rent (NAV), no social tax", () => {
    expect(rentalTaxShare("budapest", 1000)).toBeCloseTo(0.135, 6);
    expect(fact("sale-tax:Hungary")).toBeDefined();
  });
  it("at home an own flat costs only upkeep", () => {
    expect(within(simulate(owner).cities.budapest.month1.costs.rent, upkeepBp, 0.001)).toBe(true);
  });
  it("rented out: the official average rent for its size after tax, minus upkeep, every month abroad", () => {
    const r = simulate({ ...owner, homePlan: "rentOut" });
    expect(within(r.cities.vienna.month1.flatIncome, avgRent("budapest", 55) * (1 - 0.135) - upkeepBp, 0.001)).toBe(true);
    expect(r.cities.budapest.month1.flatIncome).toBe(0);
    const v = r.cities.vienna.month1;
    expect(within(v.savings, v.net + v.benefit + v.flatIncome - v.spend, 1e-9)).toBe(true);
  });
  it("no sourced rental tax in the home country: the rent is not counted", () => {
    const vie = { ...DEFAULT_PROFILE, home: "vienna" as const, targetCity: "budapest" as const, homeNow: "own" as const, homePlan: "rentOut" as const };
    expect(rentalTaxShare("vienna", 1000)).toBeNull();
    expect(simulate(vie).cities.munich.month1.flatIncome).toBe(0);
  });
  it("kept or sold: nothing a month (a kept home may be the family's)", () => {
    expect(simulate({ ...owner, homePlan: "keep" }).cities.vienna.month1.flatIncome).toBe(0);
    expect(simulate({ ...owner, homePlan: "sell" }).cities.vienna.month1.flatIncome).toBe(0);
  });
  it("renters have no flat income, and only they pay double rent", () => {
    const r = simulate(DEFAULT_PROFILE);
    expect(r.cities.vienna.month1.flatIncome).toBe(0);
    expect(simulate({ ...owner, homePlan: "keep" }).cities.vienna.oneOffs.some((o) => o.id === "double")).toBe(false);
  });
});

describe("buying the home there", () => {
  it("with savings it can't cover: still a mortgage", () => {
    const r = simulate({ ...DEFAULT_PROFILE, housing: "own", buyWith: "cash", flatM2: 60 });
    const price = LIVE_CITIES.vienna.pricePerM2 * 60;
    expect(r.cities.vienna.month1.costs.rent).toBeGreaterThan(upkeepMonthly("vienna", price) * 10);
  });
  it("selling the home now counts towards a cash purchase", () => {
    const p = { ...DEFAULT_PROFILE, homeNow: "own" as const, homeM2: 55, homePlan: "sell" as const, housing: "own" as const, buyWith: "cash" as const, flatM2: 30 };
    expect(cashForBuying(p)).toBeCloseTo(DEFAULT_PROFILE.savings + LIVE_CITIES.budapest.pricePerM2 * 55, 6);
    expect(paysCash("vienna", { ...p, homePlan: "keep" })).toBe(false);
  });
  it("with enough savings: upkeep only a month, and the purchase costs once", () => {
    const r = simulate({ ...DEFAULT_PROFILE, housing: "own", buyWith: "cash", flatM2: 60, savings: 2_000_000 });
    expect(within(r.cities.vienna.month1.costs.rent, upkeepMonthly("vienna", LIVE_CITIES.vienna.pricePerM2 * 60), 0.001)).toBe(true);
    expect(r.cities.vienna.oneOffs.some((o) => o.id === "buy")).toBe(true);
  });
  it("the mortgage plan adds up: 20% down, the rest borrowed over 25 years", () => {
    const b = buyPlan("vienna", 60);
    expect(within(b.price, LIVE_CITIES.vienna.pricePerM2 * 60, 1e-9)).toBe(true);
    expect(within(b.down + b.loan, b.price, 1e-9)).toBe(true);
    expect(within(b.cashMortgage, b.down + b.costs, 1e-9)).toBe(true);
    expect(within(b.interest, b.payment * 300 - b.loan, 1e-9)).toBe(true);
    expect(b.rate).toBe(mortgageRate("vienna"));
    // month 1 interest of the engine = the loan × the monthly rate
    const r = simulate({ ...DEFAULT_PROFILE, housing: "own", flatM2: 60 });
    expect(within(r.cities.vienna.month1.costs.rent, (b.loan * b.rate) / 12 + upkeepMonthly("vienna", b.price), 0.01)).toBe(true);
  });
});

describe("profiles saved in forints", () => {
  it("are converted to euros once", () => {
    const old = { ...DEFAULT_PROFILE, huGrossMonthly: 800_000, savingsHuf: 4_000_000, huRentMonthly: 200_000, partnerHufGross: 0, spend: { food: 120_000 } };
    const p = { ...DEFAULT_PROFILE, ...old };
    moneyToEur(p, old);
    expect(p.grossMonthly).toBe(Math.round(800_000 / FX_EUR_HUF));
    expect(p.savings).toBe(Math.round(4_000_000 / FX_EUR_HUF));
    expect(p.rentMonthly).toBe(Math.round(200_000 / FX_EUR_HUF));
    expect(p.spend.food).toBe(Math.round(120_000 / FX_EUR_HUF));
    expect("savingsHuf" in p).toBe(false);
    const fresh = { ...DEFAULT_PROFILE };
    moneyToEur(fresh, { ...fresh });
    expect(fresh).toEqual(DEFAULT_PROFILE);
  });
});

describe("AI profile money", () => {
  const base: ExtractedProfile = {
    age: null, occupation: "dev", occupationLabel: "", level: "unknown", education: "unknown", nationality: "", hasWorkPermit: null,
    grossMonthly: null, moneyCurrency: "unknown", savings: null, housing: "unknown", rentMonthly: null, flatM2: null,
    children: null, isMother: null, partner: null, partnerGrossMonthly: null, targetCity: "unknown", offerAnnualGrossEur: null,
    german: "unknown", english: "unknown", tripsPerYear: null, questions: [],
  };
  it("forints stated or implied are converted to euros", () => {
    const p = toPatch({ ...base, grossMonthly: 700_000, savings: 1_500_000, moneyCurrency: "HUF" });
    expect(p.grossMonthly).toBe(Math.round(700_000 / FX_EUR_HUF));
    expect(p.savings).toBe(Math.round(1_500_000 / FX_EUR_HUF));
    expect(toPatch({ ...base, grossMonthly: 700_000 }).grossMonthly).toBe(Math.round(700_000 / FX_EUR_HUF));
  });
  it("euros stay euros", () => {
    const p = toPatch({ ...base, grossMonthly: 3_200, savings: 20_000, moneyCurrency: "EUR" });
    expect(p.grossMonthly).toBe(3_200);
    expect(p.savings).toBe(20_000);
  });
});

describe("review fixes 2026-12-28", () => {
  it("a two-bedroom rent is not read as a 45 m² flat's rent", () => {
    expect(usableRent("toronto")).toBeUndefined();
    expect(ALL_LIVE).not.toContain("toronto");
    expect(usableRent("dublin")).toBeDefined();
  });
  it("rent is taxed with income tax only, without wage contributions", () => {
    expect(incomeTaxOn("budapest", 12_000)).toBeCloseTo(12_000 * 0.15, 0);
  });
});
