import { fact, type Fact } from "@/lib/facts";
import { LIVE_CITIES, type LiveCityId } from "./cities";
import type { Note, Topic } from "./community";

/**
 * Demo notes for the Community wall, built from the sourced facts database (src/data/facts):
 * each note is one fact's claim with its source link. Not written by members.
 */
const EU = (fact<string[]>("eu-members")?.value ?? []) as string[];

function rightToWork(country: string): Fact | undefined {
  if (country === "Switzerland") return fact("ch-free-movement");
  if (country === "United Kingdom") return fact("uk-eu");
  if (["Iceland", "Liechtenstein", "Norway"].includes(country)) return fact("eea-free-movement");
  if (EU.includes(country)) return fact("eu-free-movement");
  return fact(`work-permit:${country}`);
}

export function sourcedNotes(city: LiveCityId): Note[] {
  const c = LIVE_CITIES[city], k = c.country;
  const picks: [Topic, Fact | undefined][] = [
    ["housing", fact(`rent:${city}`)],
    ["housing", fact(`deposit:${k}`)],
    ["housing", fact(`price:${city}`)],
    ["housing", fact(`transfer-tax:${k}`)],
    ["housing", fact(`mortgage:${k}`)],
    ["housing", c.spendingBills ? fact(`spending:${k}`) : fact(`utilities:${k}`)],
    ["papers", rightToWork(k)],
    ["work", fact(`child-benefit:${k}`)],
    ["work", fact(`health:${k}`)],
  ];
  return picks.flatMap(([topic, f]) => f ? [{
    id: `fact-${city}-${f.id}`, city, topic, text: f.claim, demo: true,
    source: { label: f.source.publisher, url: f.source.url },
  }] : []);
}
