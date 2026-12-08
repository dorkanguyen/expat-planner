import { LIVE_CITIES, type LiveCityId } from "./data/cities";
import type { Profile } from "./sim/profile";
import { cite, fact, mustFact, type Citation } from "./facts";
import countries from "../data/facts/countries.json";
import visaFree from "../data/facts/visa-free.json";

/**
 * Work and visa rules. Every claim comes from a sourced fact in src/data/facts (docs/SOURCING.md);
 * where no fact exists the app says so instead of guessing.
 */

const euFact = mustFact<string[]>("eu-members");
const eeaFact = mustFact<string[]>("eea-free-movement");
const blueFact = mustFact<{ excluded: string[] }>("blue-card");

/** EU member states (europa.eu). */
export const EU = new Set(euFact.value);
const EEA = new Set(eeaFact.value);
/** EU + EEA + Switzerland: free movement of workers between them. */
const FREE_MOVEMENT = new Set([...EU, ...EEA, "Switzerland"]);

/** Countries offered in the nationality picker (src/data/facts/countries.json). */
export const NATIONALITIES = [...countries.nationalities].sort((a, b) => a.localeCompare(b, "en"));

export const nationalityOf = (p: Pick<Profile, "nationality" | "home">) => p.nationality || LIVE_CITIES[p.home].country;

export type WorkRight = "citizen" | "free" | "permit" | "visa" | "unknown";

export interface RightToWork {
  kind: WorkRight;
  /** one plain sentence */
  text: string;
  ok: boolean;
  /** the sources the sentence rests on; empty only for facts about the user themselves */
  sources: Citation[];
}

/** Can this person simply start working in the target city? Plain-language guidance from sourced facts, not legal advice. */
export function rightToWork(p: Profile, target: LiveCityId = p.targetCity): RightToWork {
  const nat = nationalityOf(p);
  const country = LIVE_CITIES[target].country;
  const city = LIVE_CITIES[target].name;
  if (nat === country) return { kind: "citizen", ok: true, text: `You’re a citizen of ${country}: no permit needed.`, sources: [] };

  if (FREE_MOVEMENT.has(nat) && FREE_MOVEMENT.has(country)) {
    if (country === "Switzerland") {
      const ch = mustFact("ch-free-movement");
      return { kind: "free", ok: true, sources: [cite(ch)],
        text: `As a citizen of ${nat} you can work in ${city} without a visa. You need a Swiss residence permit, which doubles as your work permit; you get it with a written job confirmation.` };
    }
    const free = mustFact("eu-free-movement");
    const sources = [cite(free)];
    if (EEA.has(nat) || EEA.has(country)) sources.push(cite(eeaFact));
    return { kind: "free", ok: true, sources,
      text: `As a citizen of ${nat} you can live and work in ${city} without a work permit.` };
  }

  if (p.hasWorkPermit) return { kind: "permit", ok: true, text: `You already have a work permit for ${country}.`, sources: [] };

  const permit = fact(`work-permit:${country}`);
  if (!permit) {
    return { kind: "unknown", ok: false, sources: [],
      text: `We don’t have a sourced rule for ${country} yet. Check the country’s official immigration website before you plan a move.` };
  }
  const sources = [cite(permit)];
  let text = `As a citizen of ${nat} you need a permit to work in ${country}.`;
  if (country === "United Kingdom" && EU.has(nat)) {
    sources.unshift(cite(mustFact("uk-eu")));
    text = "Since 2021 EU citizens need a visa to work in the UK, usually the Skilled Worker visa with a confirmed job offer.";
  }
  if (EU.has(country) && !blueFact.value.excluded.includes(country)) {
    sources.push(cite(blueFact));
    const degree = p.education === "bachelor" || p.education === "master" || p.education === "phd";
    text += degree
      ? " With your degree, a job offer of 6+ months and a high enough salary, the EU Blue Card is one route."
      : " The EU Blue Card needs higher qualifications, so check the national work-permit routes.";
  }
  return { kind: "visa", ok: false, text, sources };
}

const VISA_FREE = visaFree as {
  source: { url: string; publisher: string; title: string };
  checked: string; status: "verified" | "unverified"; note: string;
  requirements: Record<string, Record<string, string>>;
};

export interface ShortVisit { text: string; source: Citation; note: string }

/** Entry rule for a short visit (tourism, interviews), from the Passport Index dataset. Not a right to work. */
export function shortVisit(p: Pick<Profile, "nationality" | "home">, target: LiveCityId): ShortVisit | null {
  // the dataset is community-maintained (unverified): not shown until replaced by an official source
  if (VISA_FREE.status !== "verified") return null;
  const nat = nationalityOf(p);
  const country = LIVE_CITIES[target].country;
  if (nat === country || (FREE_MOVEMENT.has(nat) && FREE_MOVEMENT.has(country))) return null;
  const req = VISA_FREE.requirements[nat]?.[country];
  if (!req) return null;
  const days = Number(req);
  const text = Number.isFinite(days) && days > 0 ? `visa-free for up to ${days} days`
    : req === "visa free" ? "visa-free"
    : req === "eta" ? "online travel authorisation (ETA) needed"
    : req === "e-visa" ? "e-visa needed"
    : req === "visa on arrival" ? "visa on arrival"
    : "visa needed";
  return { text: `Short visits to ${country}: ${text}.`, source: cite(VISA_FREE), note: VISA_FREE.note };
}
