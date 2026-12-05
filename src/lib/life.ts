import {
  Briefcase, Building2, Coffee, Coins, KeyRound, Languages, PartyPopper, PiggyBank, Plane, Ruler, ShoppingBasket, Smile,
  Sun, Timer, TrainFront, TrendingUp, type LucideIcon,
} from "lucide-react";
import { ALL_LIVE, LIVE_CITIES, type LiveCityId } from "./data/cities";
import { HAPPINESS, SUN, coffeePrice, distanceKm, tripCostKm } from "./data/fun";
import { BASE_M2, MONTHS, type SimResult } from "./sim/engine";
import type { Profile } from "./sim/profile";
import { eur, num, plainEur } from "./ui/format";

/* Life dimensions: everything that changes when you move, each ranked among all cities. */

export type Group = "Work" | "Money" | "Home" | "Everyday" | "Wellbeing";
export interface Dim {
  id: string;
  group: Group;
  label: string;
  icon: LucideIcon;
  /** value for a city; null = no data */
  get: (id: LiveCityId) => number | null;
  fmt: (v: number) => string;
  /** one pictogram per this much */
  unit: number;
  better: "high" | "low";
  /** optional custom pictogram (e.g. happiness faces) */
  glyph?: (v: number) => LucideIcon;
  note?: (home: number, dest: number) => string;
}

const LEVEL_SCORE = { none: 0, basic: 0.5, good: 1 } as const;
const flightHours = (km: number) => (km < 50 ? 0 : km / 750 + 0.75);

export function buildDims(r: SimResult, p: Profile): Dim[] {
  const home = r.home;
  const rpm = (id: LiveCityId) => LIVE_CITIES[id].cost.rent / BASE_M2;
  const c = (id: LiveCityId) => r.cities[id];
  return [
    { id: "gross", group: "Work", label: "Gross salary", icon: Briefcase, get: (id) => c(id).grossAnnual, fmt: (v) => `${eur(v)}/yr`, unit: 6000, better: "high",
      note: (h, d) => `${(d / h).toFixed(1)}× your current gross (${c(destOf(r, p)).grossSource})` },
    { id: "coffeework", group: "Work", label: "Work time for one coffee", icon: Timer, get: (id) => (coffeePrice(id) / (c(id).month1.net / 160)) * 60, fmt: (v) => `${v.toFixed(1)} min`, unit: 1, better: "low",
      note: () => "Cappuccino price ÷ net hourly pay (160 h/month)" },
    { id: "pay", group: "Money", label: "Take-home pay", icon: Coins, get: (id) => c(id).month1.net, fmt: (v) => `${eur(v)}/mo`, unit: 300, better: "high" },
    { id: "save", group: "Money", label: "Left over each month", icon: PiggyBank, get: (id) => c(id).month1.savings, fmt: (v) => `${plainEur(v)}/mo`, unit: 100, better: "high" },
    { id: "wealth", group: "Money", label: "Wealth after 5 years", icon: TrendingUp, get: (id) => c(id).wealth[MONTHS], fmt: plainEur, unit: 5000, better: "high" },
    { id: "rent", group: "Home", label: p.housing === "own" ? "Housing cost (mortgage)" : "Rent for your flat", icon: KeyRound, get: (id) => c(id).month1.costs.rent, fmt: (v) => `${eur(v)}/mo`, unit: 150, better: "low" },
    { id: "space", group: "Home", label: "Today’s rent money buys", icon: Ruler, get: (id) => (p.flatM2 * rpm(home)) / rpm(id), fmt: (v) => `${Math.round(v)} m²`, unit: 5, better: "high",
      note: (h, d) => (d < h ? `Your ${Math.round(h)} m² shrinks to ${Math.round(d)} m² for the same money` : `Your ${Math.round(h)} m² grows to ${Math.round(d)} m² for the same money`) },
    { id: "flat", group: "Home", label: "Flat you could buy in 5 years", icon: Building2, get: (id) => r.m2[id][MONTHS], fmt: (v) => `${Math.max(0, Math.round(v))} m²`, unit: 5, better: "high" },
    { id: "food", group: "Everyday", label: "Groceries", icon: ShoppingBasket, get: (id) => c(id).month1.costs.food, fmt: (v) => `${eur(v)}/mo`, unit: 40, better: "low" },
    { id: "coffee", group: "Everyday", label: "A cappuccino", icon: Coffee, get: (id) => coffeePrice(id), fmt: (v) => `€${v.toFixed(2)}`, unit: 0.5, better: "low",
      note: (_h, d) => `Your monthly savings there = ${num(Math.max(0, c(destOf(r, p)).month1.savings) / d)} coffees` },
    { id: "transport", group: "Everyday", label: "Getting around", icon: TrainFront, get: (id) => c(id).month1.costs.transport, fmt: (v) => `${eur(v)}/mo`, unit: 10, better: "low" },
    { id: "fun", group: "Everyday", label: "Going out", icon: PartyPopper, get: (id) => c(id).month1.costs.fun, fmt: (v) => `${eur(v)}/mo`, unit: 30, better: "low" },
    { id: "happy", group: "Wellbeing", label: "Happiness", icon: Smile, get: (id) => HAPPINESS[LIVE_CITIES[id].iso] ?? null, fmt: (v) => `${v.toFixed(1)}/10`, unit: 1, better: "high",
      note: () => "National life evaluation, World Happiness Report 2026" },
    { id: "sun", group: "Wellbeing", label: "Sunshine", icon: Sun, get: (id) => SUN[id], fmt: (v) => `${num(v)} h/yr`, unit: 250, better: "high",
      note: (h, d) => `${d >= h ? "+" : "−"}${Math.round(Math.abs(d - h) / 8)} full sunny days a year` },
    { id: "trip", group: "Wellbeing", label: "Trip back home", icon: Plane, get: (id) => distanceKm(home, id), fmt: (v) => (v < 50 ? "you are home" : `${flightHours(v).toFixed(1)} h · €${tripCostKm(v)}`), unit: 400, better: "low",
      note: (_h, d) => (d < 50 ? "" : `${num(d)} km as the crow flies`) },
    { id: "lang", group: "Work", label: "Work language", icon: Languages, get: (id) => { const l = LIVE_CITIES[id].lang; return l ? LEVEL_SCORE[p[l]] : 1; }, fmt: (v) => (v >= 1 ? "you’re fluent" : v >= 0.5 ? "basic, need to improve" : "you don’t speak it"), unit: 0.25, better: "high",
      note: () => { const l = LIVE_CITIES[destOf(r, p)].lang; return l ? `At work: ${l === "german" ? "German" : "English"}` : "At work: the local language"; } },
  ];
}

export const destOf = (r: SimResult, p: Profile): LiveCityId => (p.targetCity !== r.home ? p.targetCity : r.home === "vienna" ? "budapest" : "vienna");

/** percentile 0..1 among all cities, oriented so that 1 = best */
export function score(d: Dim, id: LiveCityId): number | null {
  const v = d.get(id);
  if (v === null) return null;
  const all = ALL_LIVE.map(d.get).filter((x): x is number => x !== null);
  const below = all.filter((x) => (d.better === "high" ? x < v : x > v)).length;
  return all.length > 1 ? below / (all.length - 1) : 0.5;
}


/** Fixed importance of each item inside its area (relative). The user only sets the five area weights. */
export const DEFAULT_WEIGHTS: Record<string, number> = {
  gross: 4, coffeework: 2, lang: 6,
  pay: 8, save: 8, wealth: 8,
  rent: 7, space: 6, flat: 4,
  food: 5, coffee: 2, transport: 3, fun: 4,
  happy: 12, sun: 7, trip: 8,
};

/** The five areas, in display order: key, group, label */
export const AREAS: [Group, string][] = [["Money", "Money"], ["Home", "Home"], ["Everyday", "Everyday costs"], ["Wellbeing", "Wellbeing"], ["Work", "Work"]];

/** What matters to you: one weight 0–10 per area. Stored in profile.weights under the group name. */
export const DEFAULT_AREA_WEIGHTS: Record<Group, number> = { Money: 8, Home: 6, Everyday: 5, Wellbeing: 9, Work: 4 };
export const AREA_PRESETS: [string, Record<Group, number>][] = [
  ["Balanced", DEFAULT_AREA_WEIGHTS],
  ["Money first", { Money: 10, Home: 3, Everyday: 3, Wellbeing: 4, Work: 6 }],
  ["Quality of life", { Money: 4, Home: 7, Everyday: 5, Wellbeing: 10, Work: 2 }],
  ["Cheap living", { Money: 4, Home: 9, Everyday: 10, Wellbeing: 5, Work: 2 }],
];
export const areaWeight = (p: Profile, g: Group) => p.weights[g] ?? DEFAULT_AREA_WEIGHTS[g];

export interface Ranked {
  /** each item's rank score 0–100 per city (null = no data) */
  items: Record<string, Record<LiveCityId, number | null>>;
  /** each area's score 0–100 per city */
  areas: Record<Group, Record<LiveCityId, number>>;
  /** overall life score 0–100 per city, weighted by the user's area weights */
  overall: Record<LiveCityId, number>;
}

/**
 * Rank every city on every item (share of the 70 cities it beats, 100 = best for you),
 * average the items into the five areas, then the areas into one score with the user's weights.
 */
export function rankCities(r: SimResult, p: Profile): Ranked {
  const dims = buildDims(r, p);
  const items = {} as Ranked["items"];
  for (const d of dims) {
    const vals = ALL_LIVE.map((id) => d.get(id));
    const known = vals.filter((x): x is number => x !== null).sort((a, b) => a - b);
    const rank = (v: number) => {
      let lo = 0; while (lo < known.length && known[lo] < v) lo++;
      let hi = lo; while (hi < known.length && known[hi] === v) hi++;
      const below = d.better === "high" ? lo : known.length - hi;
      return known.length > 1 ? Math.round((below / (known.length - 1)) * 100) : 50;
    };
    items[d.id] = Object.fromEntries(ALL_LIVE.map((id, i) => [id, vals[i] === null ? null : rank(vals[i]!)])) as Record<LiveCityId, number | null>;
  }
  const areas = {} as Ranked["areas"];
  for (const [g] of AREAS) {
    const ds = dims.filter((d) => d.group === g);
    areas[g] = Object.fromEntries(ALL_LIVE.map((id) => {
      let sw = 0, acc = 0;
      for (const d of ds) { const v = items[d.id][id]; const w = DEFAULT_WEIGHTS[d.id] ?? 0; if (v === null || w <= 0) continue; sw += w; acc += w * v; }
      return [id, sw > 0 ? Math.round(acc / sw) : 50];
    })) as Record<LiveCityId, number>;
  }
  const tw = AREAS.reduce((s, [g]) => s + areaWeight(p, g), 0);
  const overall = Object.fromEntries(ALL_LIVE.map((id) => [id,
    tw > 0 ? Math.round(AREAS.reduce((s, [g]) => s + areaWeight(p, g) * areas[g][id], 0) / tw) : 50])) as Record<LiveCityId, number>;
  return { items, areas, overall };
}

/** Overall life score 0–100 for every city (the map's "Overall life" lens). */
export const lifeScores = (r: SimResult, p: Profile) => rankCities(r, p).overall;
