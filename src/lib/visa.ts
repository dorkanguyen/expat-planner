import { LIVE_CITIES, type LiveCityId } from "./data/cities";
import type { Profile } from "./sim/profile";

/** EU member states: free movement of workers. */
export const EU = new Set([
  "Austria", "Belgium", "Bulgaria", "Croatia", "Cyprus", "Czechia", "Denmark", "Estonia", "Finland", "France", "Germany", "Greece",
  "Hungary", "Ireland", "Italy", "Latvia", "Lithuania", "Luxembourg", "Malta", "Netherlands", "Poland", "Portugal", "Romania",
  "Slovakia", "Slovenia", "Spain", "Sweden",
]);
/** EEA outside the EU, plus Switzerland: free movement with the EU as well. */
const FREE_MOVEMENT = new Set([...EU, "Iceland", "Liechtenstein", "Norway", "Switzerland"]);
/** EU countries that do not issue the EU Blue Card. */
const NO_BLUE_CARD = new Set(["Denmark", "Ireland"]);

/** Countries offered in the nationality picker: every country we have a city in, plus a few common ones. */
export const NATIONALITIES = [...new Set([...Object.values(LIVE_CITIES).map((c) => c.country), ...FREE_MOVEMENT, "Ukraine", "Philippines", "Russia"])]
  .sort((a, b) => a.localeCompare(b, "en"));

export const nationalityOf = (p: Pick<Profile, "nationality" | "home">) => p.nationality || LIVE_CITIES[p.home].country;

export type WorkRight = "citizen" | "free" | "permit" | "visa";

export interface RightToWork {
  kind: WorkRight;
  /** one plain sentence */
  text: string;
  ok: boolean;
}

/** Can this person simply start working in the target city? Plain-language guidance, not legal advice. */
export function rightToWork(p: Profile, target: LiveCityId = p.targetCity): RightToWork {
  const nat = nationalityOf(p);
  const country = LIVE_CITIES[target].country;
  const city = LIVE_CITIES[target].name;
  if (nat === country) return { kind: "citizen", ok: true, text: `You’re a citizen of ${country}: no permit needed.` };
  if (FREE_MOVEMENT.has(nat) && FREE_MOVEMENT.has(country))
    return { kind: "free", ok: true, text: `As a citizen of ${nat} you can live and work in ${city} without a visa. You only register your address after you arrive.` };
  if (p.hasWorkPermit) return { kind: "permit", ok: true, text: `You already have a work permit for ${country}.` };
  const degree = p.education === "bachelor" || p.education === "master" || p.education === "phd";
  const blue = EU.has(country) && !NO_BLUE_CARD.has(country);
  return {
    kind: "visa", ok: false,
    text: `You’ll most likely need a work visa for ${country}.` +
      (blue && degree ? " With your degree and a qualified job offer, the EU Blue Card is often the simplest route." : blue ? " The EU Blue Card usually needs a university degree, so check the national work-permit routes too." : " Usually your employer sponsors it once you have a job offer."),
  };
}
