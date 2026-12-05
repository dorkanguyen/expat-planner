import { findCity, type LiveCityId } from "../data/cities";

export interface Profile {
  /** honnan indulsz (ehhez mérünk) */
  home: LiveCityId;
  age: number;
  occupation: "dev" | "other";
  occupationLabel: string;
  level: "junior" | "mid" | "senior";
  /** true: az otthoni város átlagbérével számolunk (nem adtál meg sajátot) */
  salaryAuto: boolean;
  /** saját havi bruttó, Ft-ban tárolva (nem magyar otthonnál euróból átváltva) */
  huGrossMonthly: number;
  /** megtakarítás, Ft */
  savingsHuf: number;
  housing: "rent" | "own";
  /** havi albérleti díj Ft-ban, ha bérel (0 = m² × városi átlag) */
  huRentMonthly: number;
  /** lakásméret m²-ben: ugyanekkora lakással számolunk mindenhol */
  flatM2: number;
  /** saját havi költések Ft-ban kategóriánként; ami hiányzik, ott az otthoni átlag */
  spend: Partial<Record<"food" | "transport" | "fun" | "other", number>>;
  children: number;
  isMother: boolean;
  hasMasters: boolean;
  /** konkrét ajánlatok, éves bruttó EUR */
  offers: Partial<Record<LiveCityId, number>>;
  targetCity: LiveCityId;
  /** német nyelvtudás (Bécs, München) */
  german: "none" | "basic" | "good";
  /** angoltudás (Amszterdam) */
  english: "none" | "basic" | "good";
  /** hazautak száma évente */
  tripsPerYear: number;
}

export const DEMO_SENTENCE =
  "24 éves junior fejlesztő vagyok, 700 ezer bruttó, albérletben lakom, 1,5 millió megtakarításom van, Bécsben 45 ezer eurós ajánlatom van.";

export const DEFAULT_PROFILE: Profile = {
  home: "budapest",
  age: 35,
  occupation: "other",
  occupationLabel: "átlagos munkavállaló",
  level: "mid",
  salaryAuto: true,
  huGrossMonthly: 760_000,
  savingsHuf: 2_000_000,
  housing: "rent",
  huRentMonthly: 0,
  flatM2: 50,
  spend: {},
  children: 0,
  isMother: false,
  hasMasters: false,
  offers: {},
  targetCity: "vienna",
  german: "basic",
  english: "basic",
  tripsPerYear: 4,
};

export const EXAMPLES: { label: string; text: string }[] = [
  { label: "Junior fejlesztő, 24", text: DEMO_SENTENCE },
  {
    label: "Mid fejlesztő, saját lakás",
    text: "28 éves medior fejlesztő vagyok, 1,2 millió bruttó, saját lakásom van Budapesten amit kiadnék, 6 millió megtakarítás, Münchenben gondolkodom.",
  },
  {
    label: "Ápoló anya, 2 gyerek",
    text: "34 éves ápoló vagyok, két gyerekem van, 520 ezer bruttó, albérlet 250 ezer, 800 ezer megtakarítás, Bécs érdekel.",
  },
];


function num(s: string): number {
  return parseFloat(s.replace(/\s/g, "").replace(",", "."));
}

function money(m: RegExpMatchArray | null, unitIdx = 2): number | null {
  if (!m) return null;
  const n = num(m[1]);
  const unit = (m[unitIdx] || "").toLowerCase();
  if (unit.startsWith("milli")) return n * 1_000_000;
  if (unit.startsWith("ezer") || unit === "e" || unit === "k") return n * 1_000;
  return n;
}

/** Szabályalapú tartalék, ha nincs AI-kulcs vagy az AI-hívás elhasal. */
export function parseProfileFallback(text: string): Profile {
  const p: Profile = { ...DEFAULT_PROFILE, offers: {} };
  const t = text.toLowerCase();
  const age = t.match(/(\d{2})\s*éves/);
  if (age) p.age = parseInt(age[1]);
  if (/fejleszt|developer|programoz|szoftver/.test(t)) {
    p.occupation = "dev";
    p.level = /senior/.test(t) ? "senior" : /medior|mid/.test(t) ? "mid" : "junior";
    p.occupationLabel = `${p.level === "mid" ? "medior" : p.level} szoftverfejlesztő`;
  } else {
    p.occupation = "other";
    const occ = t.match(/(\S+)\s+vagyok/);
    p.occupationLabel = occ ? occ[1] : "munkavállaló";
  }
  const gross = money(t.match(/(\d[\d.,]*(?:\s\d{3})*)\s*(ezer|millió|millio)?\s*(?:ft\s*)?(?:forint\s*)?bruttó/)) ?? money(t.match(/bruttó\S*\s*(\d[\d.,]*(?:\s\d{3})*)\s*(ezer|millió|millio)?/));
  if (gross) { p.huGrossMonthly = gross; p.salaryAuto = false; }
  const sav = money(t.match(/(\d[\d.,]*)\s*(ezer|millió|millio)?\s*(?:ft\s*)?(?:forint\s*)?megtakarít/)) ?? money(t.match(/megtakarít\S*\s*(?:van\s*)?(\d[\d.,]*)\s*(ezer|millió|millio)?/));
  if (sav !== null) p.savingsHuf = sav;
  if (/saját lakás|saját lakásom/.test(t)) {
    p.housing = "own";
    p.huRentMonthly = 0;
  } else {
    p.housing = "rent";
    const rent = money(t.match(/albérlet\S*\s*(\d[\d.,]*)\s*(ezer|millió)?/));
    p.huRentMonthly = rent ?? 0;
  }
  const m2 = t.match(/(\d{2,3})\s*(?:m2|m²|nm|négyzetméter)/);
  if (m2) p.flatM2 = parseInt(m2[1]);
  const kids = t.match(/(egy|két|kettő|három|\d)\s*gyerek/);
  if (kids) {
    const map: Record<string, number> = { egy: 1, két: 2, kettő: 2, három: 3 };
    p.children = map[kids[1]] ?? parseInt(kids[1]);
  }
  if (/anya|anyuka|édesanya/.test(t) || (/ápoló/.test(t) && p.children > 0)) p.isMother = p.children > 0;
  if (/mester|msc|master/.test(t)) p.hasMasters = true;
  if (/jól beszélek németül|folyékony(an)? német|német\s*(b2|c1|c2)|anyanyelv\S* német/.test(t)) p.german = "good";
  else if (/nem beszélek németül|nem tudok németül/.test(t)) p.german = "none";
  if (/nem beszélek angolul|nem tudok angolul/.test(t)) p.english = "none";
  const trips = t.match(/évente\s*(\d+)\s*(?:-szor|szor|alkalommal)?\s*(?:jár|megy|utaz)/) ?? t.match(/(\d+)\s*(?:-szor|szor)\s*(?:járok|megyek|utazom)\s*haza/);
  if (trips) p.tripsPerYear = parseInt(trips[1]);
  const city = findCity(t.replace(/\S+(?:ban|ben|on|en|ön)\s+(?:élek|lakom)/g, ""));
  if (city && city !== p.home) p.targetCity = city;
  const offer = t.match(/(\d[\d.,]*)\s*(ezer|k)?\s*(?:eurós|euró|euro|€)/);
  if (offer) {
    const v = money(offer);
    if (v && v > 5000) p.offers[p.targetCity] = v;
  }
  return p;
}
