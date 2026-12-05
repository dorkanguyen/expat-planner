import type { Profile } from "../sim/profile";
import type { ItemId, Scenario } from "../sim/engine";
import { findCity, type LiveCityId } from "../data/cities";

export interface WhatIfChange {
  profilePatch: Partial<Profile>;
  toggles: Partial<Record<ItemId, boolean>>;
  scenario?: Scenario;
  city?: LiveCityId;
  note: string;
}

const WORDNUM: Record<string, number> = { one: 1, two: 2, three: 3, egy: 1, két: 2, három: 3 };

/** Rule-based "what if" interpreter: fallback next to the AI. English first, Hungarian also understood. */
export function whatIfFallback(q: string, p: Profile): WhatIfChange {
  const t = q.toLowerCase();
  const out: WhatIfChange = { profilePatch: {}, toggles: {}, note: "" };
  const notes: string[] = [];
  const age = t.match(/(\d{2})\s*(?:-|\s)?(?:years?[- ]old|y\/?o\b|éves)/) ?? t.match(/(?:until|till|at|age)\s+(\d{2})\b/);
  if (age) { out.profilePatch.age = parseInt(age[1]); notes.push(`age ${age[1]}`); }
  if (/\b(buy|own|purchase)\b|saját|megvesz|veszek|vennék|vásárol/.test(t) && /flat|apartment|home|house|lakás/.test(t)) { out.profilePatch.housing = "own"; notes.push("owning a flat"); }
  else if (/\brent|albérlet|bérel/.test(t)) { out.profilePatch.housing = "rent"; notes.push("renting"); }
  const m2 = t.match(/(\d{2,3})\s*(?:m2|m²|sqm|square met|nm|négyzetméter)/);
  if (m2) { out.profilePatch.flatM2 = parseInt(m2[1]); notes.push(`a ${m2[1]} m² flat`); }
  if (/(?:don'?t|do not|never|no)\s+(?:go|fly|travel|trips?)\s*home|without trips|(nem|ne)\s+(utazom|járok|megyek)\s+haza/.test(t)) { out.toggles.cost_flights = false; notes.push("no trips home"); }
  if (/pessim|pesszim/.test(t)) { out.scenario = "pess"; notes.push("pessimistic scenario"); }
  if (/optim/.test(t)) { out.scenario = "opt"; notes.push("optimistic scenario"); }
  const city = findCity(t);
  if (city) out.city = city;
  const offer = t.match(/(?:€|eur\s?)(\d[\d.,]*)\s*(k|thousand)?/) ?? t.match(/(\d[\d.,]*)\s*(k|thousand|ezer)?\s*(?:eurós|euró|euros?|eur|€)/);
  if (offer) {
    let v = parseFloat(offer[1].replace(/,(?=\d{3}\b)/g, "").replace(",", "."));
    if (offer[2]) v *= 1000;
    const c = out.city ?? p.targetCity;
    out.profilePatch.offers = { ...p.offers, [c]: v };
    notes.push(`a €${v.toLocaleString("en-GB")} offer`);
  }
  const kids = t.match(/(one|two|three|egy|két|három|\d)\s*(?:kids?|child(?:ren)?|gyerek)/);
  if (kids) { out.profilePatch.children = WORDNUM[kids[1]] ?? parseInt(kids[1]); notes.push(`${out.profilePatch.children} children`); }
  out.note = notes.length ? `Recalculated with ${notes.join(", ")}.` : "I couldn't turn that into a parameter. Try: \"What if I wait until I'm 26?\"";
  return out;
}
