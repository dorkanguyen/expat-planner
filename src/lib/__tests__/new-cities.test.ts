import { xlsxCity } from "../data/eurostatCities";
import { describe, expect, it } from "vitest";
import { ALL_LIVE, LIVE_CITIES, type LiveCityId } from "../data/cities";
import { fact } from "../facts";

/** Cities added 2026-12-11 from checked official rent + flat-price research. */
const NEW: LiveCityId[] = [
  "porto", "braga", "coimbra", "faro", "funchal", "aveiro", "rome", "turin", "bologna", "florence", "naples", "genoa",
  "lyon", "toulouse", "bordeaux", "nantes", "lille", "nice", "montpellier", "rennes", "cologne", "stuttgart", "dresden",
  "espoo", "tampere", "turku", "bergen", "trondheim", "rijeka",
];

describe("cities added from the official research", () => {
  it("every new city is shown; those in the city database use its data (user decision 2026-12-28)", () => {
    expect(NEW.filter((id) => !ALL_LIVE.includes(id))).toEqual([]);
    expect(NEW.filter((id) => !!xlsxCity(id) !== !!LIVE_CITIES[id].xlsx)).toEqual([]);
  });

  it("rent and price come from verified facts with an official source", () => {
    for (const id of NEW) {
      for (const k of ["rent", "price"]) {
        const f = fact(`${k}:${id}`);
        expect(f, `${k}:${id}`).toBeDefined();
        expect(f!.source.url.startsWith("https://")).toBe(true);
        expect(f!.quote).toBeTruthy();
      }
    }
  });

  it("flat prices are stored in EUR and the city uses them", () => {
    for (const id of NEW) {
      const v = fact<{ perM2: number; currency: string }>(`price:${id}`)!.value;
      expect(v.currency).toBe("EUR");
      expect(LIVE_CITIES[id].pricePerM2).toBe(v.perM2);
      expect(v.perM2).toBeGreaterThan(500);
      expect(v.perM2).toBeLessThan(25000);
    }
  });

  it("rent in local currency is converted to EUR (Bergen: NOK per m² → EUR for a 45 m² flat)", () => {
    const v = fact<{ perM2: number; fxPerEur: number }>("rent:bergen")!.value;
    expect(LIVE_CITIES.bergen.cost.rent).toBe(Math.round((v.perM2 * 45) / v.fxPerEur));
    for (const id of NEW) {
      expect(LIVE_CITIES[id].cost.rent).toBeGreaterThan(150);
      expect(LIVE_CITIES[id].cost.rent).toBeLessThan(2500);
    }
  });

  it("a new city keeps its own name and position, not the reference city's", () => {
    expect(LIVE_CITIES.porto.name).toBe("Porto");
    expect(LIVE_CITIES.porto.country).toBe("Portugal");
    expect(LIVE_CITIES.porto.lat).not.toBe(LIVE_CITIES.lisbon.lat);
  });
});
