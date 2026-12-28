import { describe, expect, it } from "vitest";
import { ALL_FACTS, WORK_FACTS } from "../facts";
import { rightToWork, shortVisit } from "../visa";
import { DEFAULT_PROFILE } from "../sim/profile";
import { ALL_LIVE, LIVE_CITIES } from "../data/cities";
import visaFree from "../../data/facts/visa-free.json";
import countries from "../../data/facts/countries.json";

/** Destinations with no official source found yet (docs/SOURCING.md). The app makes no claim for them. */
const NO_SOURCE_YET = new Set(["North Macedonia", "Albania", "Kosovo", "Ukraine", "China (Hong Kong)",
  "Canada", "United Arab Emirates", "Türkiye", "Brazil", "Chile", "Colombia", "Japan", "Argentina", "Mexico"]);
const today = new Date().toISOString().slice(0, 10);

describe("sourcing rules: every fact has a link, a checked date and a status", () => {
  it.each(ALL_FACTS.map((f) => [f.id, f] as const))("%s", (_id, f) => {
    expect(f.source.url).toMatch(/^https:\/\/\S+$/);
    expect(f.source.publisher.length).toBeGreaterThan(2);
    expect(f.source.title.length).toBeGreaterThan(2);
    expect(f.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(f.checked <= today).toBe(true);
    expect(["verified", "unverified"]).toContain(f.status);
    if (f.status === "verified") expect(f.quote?.length ?? 0).toBeGreaterThan(20);
    expect(f.claim.length).toBeGreaterThan(10);
  });

  it("fact ids are unique", () => {
    expect(new Set(ALL_FACTS.map((f) => f.id)).size).toBe(ALL_FACTS.length);
  });

  it("the visa-free dataset carries its source, date and status", () => {
    expect(visaFree.source.url).toMatch(/^https:\/\//);
    expect(visaFree.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(visaFree.status).toBe("unverified");
  });

  it("every real (non-demo) destination has a sourced work rule or is listed as not sourced yet", () => {
    const ids = new Set(WORK_FACTS.map((f) => f.id));
    const missing = ALL_LIVE.filter((id) => !LIVE_CITIES[id].mock)
      .map((id) => LIVE_CITIES[id].country)
      .filter((c) => !ids.has(`work-permit:${c}`) && !NO_SOURCE_YET.has(c));
    expect([...new Set(missing)]).toEqual([]);
  });

  it("the nationality list covers every destination", () => {
    for (const d of countries.destinations) expect(countries.nationalities).toContain(d);
  });
});

describe("right to work uses only sourced facts", () => {
  const nonEu = { ...DEFAULT_PROFILE, nationality: "Philippines", hasWorkPermit: false };

  it("every claim about someone else's country carries a source", () => {
    for (const id of ALL_LIVE) {
      for (const p of [DEFAULT_PROFILE, nonEu]) {
        const w = rightToWork(p, id);
        if (w.kind === "free" || w.kind === "visa") expect(w.sources.length).toBeGreaterThan(0);
        if (w.kind === "unknown") expect(w.sources).toEqual([]);
      }
    }
  });

  it("Hungarian to Vienna: free movement, sourced to the European Commission", () => {
    const w = rightToWork(DEFAULT_PROFILE, "vienna");
    expect(w.kind).toBe("free");
    expect(w.sources[0].url).toContain("ec.europa.eu");
  });

  it("Hungarian to London: visa, sourced to GOV.UK", () => {
    const w = rightToWork(DEFAULT_PROFILE, "london");
    expect(w.kind).toBe("visa");
    expect(w.sources.every((s) => s.url.startsWith("https://www.gov.uk/"))).toBe(true);
  });

  it("no source → no claim (Tirana, demo cities)", () => {
    expect(rightToWork(nonEu, "tirana").kind).toBe("unknown");
    expect(rightToWork(DEFAULT_PROFILE, "tokyo").kind).toBe("unknown");
  });

  it("Blue Card is not suggested for Denmark or Ireland", () => {
    for (const id of ["copenhagen", "dublin"] as const) {
      expect(rightToWork(nonEu, id).text).not.toContain("Blue Card");
    }
    expect(rightToWork(nonEu, "vienna").text).toContain("Blue Card");
  });

  it("short visits are not shown while the visa dataset is unverified", () => {
    expect(shortVisit(DEFAULT_PROFILE, "vienna")).toBeNull();
    expect(shortVisit(nonEu, "vienna")).toBeNull();
  });
});

describe("sourced tax", () => {
  it("reproduces Eurostat's and the OECD's published net at each data point", async () => {
    const { TAX_FACTS } = await import("../facts");
    const { factNetAnnual } = await import("../sim/tax");
    for (const f of TAX_FACTS) {
      const v = f.value;
      if (v.kind !== "points") continue;
      for (const [g, t, s] of v.points) {
        const eur = g / v.fxPerEur;
        expect(Math.abs(factNetAnnual(eur, v).net - (g - t - s) / v.fxPerEur)).toBeLessThan(0.01);
      }
    }
  });
});

describe("every city has a sourced tax model", () => {
  it("all 70 cities", async () => {
    const { taxFact } = await import("../sim/engine");
    const engines = new Set(["budapest", "vienna", "munich", "berlin", "amsterdam"]);
    const missing = ALL_LIVE.filter((id) => !engines.has(id) && !taxFact(id));
    expect(missing).toEqual([]);
  });
  it("PwC rule facts give a positive, sane net pay", async () => {
    const { TAX_FACTS } = await import("../facts");
    const { factNetAnnual } = await import("../sim/tax");
    for (const f of TAX_FACTS.filter((x) => x.value.kind === "rules")) {
      const r = factNetAnnual(30000, f.value);
      expect(r.net).toBeGreaterThan(30000 * 0.4);
      expect(r.net).toBeLessThanOrEqual(30000);
    }
  });
});

describe("shown cities", () => {
  it("every European city shown has a sourced rent; demo cities show with estimates or an unverified rent", async () => {
    const { fact } = await import("../facts");
    for (const id of ALL_LIVE) {
      if (!LIVE_CITIES[id].mock) expect(fact(`rent:${id}`), id).toBeDefined();
      else if (fact(`rent:${id}`)) expect(fact(`rent:${id}`)!.status, id).toBe("unverified");
    }
  });
});
