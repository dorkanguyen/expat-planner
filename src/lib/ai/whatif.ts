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

/** Szabályalapú „mi lenne ha” értelmező – tartalék az AI mellé. */
export function whatIfFallback(q: string, p: Profile): WhatIfChange {
  const t = q.toLowerCase();
  const out: WhatIfChange = { profilePatch: {}, toggles: {}, note: "" };
  const notes: string[] = [];
  const age = t.match(/(\d{2})\s*éves/);
  if (age) { out.profilePatch.age = parseInt(age[1]); notes.push(`kor: ${age[1]} év`); }
  if (/(saját|megvesz|veszek|vennék|vásárol)/.test(t) && /lakás/.test(t)) { out.profilePatch.housing = "own"; notes.push("saját lakással"); }
  else if (/albérlet|bérel/.test(t)) { out.profilePatch.housing = "rent"; notes.push("albérlettel"); }
  const m2 = t.match(/(\d{2,3})\s*(?:m2|m²|nm|négyzetméter)/);
  if (m2) { out.profilePatch.flatM2 = parseInt(m2[1]); notes.push(`${m2[1]} m²-es lakással`); }
  if (/(nem|ne)\s+(utazom|járok|megyek)\s+haza|hazaút.*nélkül/.test(t)) { out.toggles.cost_flights = false; notes.push("hazautak nélkül"); }
  if (/pesszim/.test(t)) { out.scenario = "pess"; notes.push("pesszimista forgatókönyv"); }
  if (/optim/.test(t)) { out.scenario = "opt"; notes.push("optimista forgatókönyv"); }
  const city = findCity(t);
  if (city) out.city = city;
  const offer = t.match(/(\d[\d.,]*)\s*(ezer)?\s*(?:eurós|euró|euro|€)/);
  if (offer) {
    let v = parseFloat(offer[1].replace(",", "."));
    if (offer[2]) v *= 1000;
    const c = out.city ?? p.targetCity;
    out.profilePatch.offers = { ...p.offers, [c]: v };
    notes.push(`${v.toLocaleString("hu-HU")} € ajánlat`);
  }
  const gyerek = t.match(/(egy|két|három|\d)\s*gyerek/);
  if (gyerek) { const m: Record<string, number> = { egy: 1, két: 2, három: 3 }; out.profilePatch.children = m[gyerek[1]] ?? parseInt(gyerek[1]); notes.push(`${out.profilePatch.children} gyerek`); }
  out.note = notes.length ? `Újraszámoltam: ${notes.join(", ")}.` : "Ezt a kérdést nem tudtam paraméterre fordítani. Próbáld így: „És ha 26 éves koromig várok?”";
  return out;
}
