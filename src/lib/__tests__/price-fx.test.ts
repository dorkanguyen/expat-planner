import { describe, expect, it } from "vitest";
import { ALL_LIVE, LIVE_CITIES } from "../data/cities";
import { fact } from "../facts";

describe("flat prices in other currencies", () => {
  it("are converted to euros with the fact's own rate", () => {
    const f = fact<{ perM2: number; fxPerEur: number }>("price:zurich")!;
    expect(LIVE_CITIES.zurich.pricePerM2).toBe(Math.round(f.value.perM2 / f.value.fxPerEur));
  });

  it("of the four cities approved on 2026-12-25, those in the Eurostat-only database are shown", () => {
    for (const id of ["nicosia", "tallinn", "ljubljana"]) expect(ALL_LIVE).toContain(id);
    expect(ALL_LIVE).not.toContain("zurich");
  });
});
