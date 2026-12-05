import { describe, expect, it } from "vitest";
import { simulate } from "../engine";
import { DEFAULT_PROFILE } from "../profile";
import { AREAS, DEFAULT_AREA_WEIGHTS, lifeScores, rankCities } from "../../life";
import { ALL_LIVE } from "../../data/cities";

const p = { ...DEFAULT_PROFILE };
const r = simulate(p);

describe("rankCities", () => {
  it("scores every city 0–100 in every area and overall", () => {
    const k = rankCities(r, p);
    for (const id of ALL_LIVE) {
      expect(k.overall[id]).toBeGreaterThanOrEqual(0);
      expect(k.overall[id]).toBeLessThanOrEqual(100);
      for (const [g] of AREAS) expect(k.areas[g][id]).toBeGreaterThanOrEqual(0);
    }
  });

  it("overall is the area scores weighted by the user's sliders", () => {
    const k = rankCities(r, p);
    const tw = AREAS.reduce((s, [g]) => s + DEFAULT_AREA_WEIGHTS[g], 0);
    const v = AREAS.reduce((s, [g]) => s + DEFAULT_AREA_WEIGHTS[g] * k.areas[g].vienna, 0) / tw;
    expect(k.overall.vienna).toBe(Math.round(v));
  });

  it("putting all weight on one area ranks by that area alone", () => {
    const only = { ...p, weights: { Money: 10, Home: 0, Everyday: 0, Wellbeing: 0, Work: 0 } };
    const k = rankCities(r, only);
    for (const id of ALL_LIVE) expect(k.overall[id]).toBe(k.areas.Money[id]);
  });

  it("the map's life lens uses the same score", () => {
    expect(lifeScores(r, p)).toEqual(rankCities(r, p).overall);
  });
});
