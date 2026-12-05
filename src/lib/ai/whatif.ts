import type { Profile } from "../sim/profile";
import type { ItemId, Scenario } from "../sim/engine";
import type { LiveCityId } from "../data/cities";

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
  if (/kiad/.test(t) && /lakás/.test(t)) { out.profilePatch.housing = "own"; out.profilePatch.flatPlan = "rent_out"; out.toggles.flat = true; notes.push("a budapesti lakást kiadod"); }
  if (/(nem|ne)\s+(utazom|járok|megyek)\s+haza|hazaút.*nélkül/.test(t)) { out.toggles.cost_flights = false; notes.push("hazautak nélkül"); }
  if (/pesszim/.test(t)) { out.scenario = "pess"; notes.push("pesszimista forgatókönyv"); }
  if (/optim/.test(t)) { out.scenario = "opt"; notes.push("optimista forgatókönyv"); }
  if (/m[üu]nchen/.test(t)) out.city = "munich";
  else if (/amszterdam|amsterdam/.test(t)) out.city = "amsterdam";
  else if (/b[ée]cs/.test(t)) out.city = "vienna";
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
