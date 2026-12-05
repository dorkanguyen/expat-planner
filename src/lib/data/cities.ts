export type Grade = "A" | "B" | "C" | "D";
export type LiveCityId = "budapest" | "vienna" | "munich" | "amsterdam";
export type CostCat = "rent" | "bills" | "food" | "transport" | "health" | "fun" | "flights" | "other";

export const FX_EUR_HUF = 390; // rögzített árfolyam a demóhoz (EKB-referencia közelítés), jelölve a UI-ban

export interface LiveCity {
  id: LiveCityId;
  name: string;
  /** helyhatározós alak: Bécsben */
  inName: string;
  country: string;
  iso: string; // world-atlas numerikus ISO kód
  abbr: string;
  lon: number;
  lat: number;
  /** új lakás ára €/m², Deloitte Property Index 2026 (2025-ös adatok) */
  pricePerM2: number;
  /** vásárlási járulékos költség aránya (becsült) */
  buyCost: number;
  /** havi költések kategóriánként, EUR, egyedülálló, 1 szobás bérlet */
  cost: Record<CostCat, number>;
  /** fejlesztői bruttó medián (éves EUR) szint szerint */
  devSalary: { junior: number; mid: number; senior: number };
  /** nem fejlesztőknél: a magyar bruttó hányszorosa (becsült) */
  otherFactor: number;
  /** egy hazaút átlagára oda-vissza, EUR (becsült) */
  tripCost: number;
  /** helyi munkanyelv */
  lang: "german" | "english" | null;
  /** gyerekenkénti havi helyi juttatás (EUR) */
  childBenefit: number;
  childBenefitLabel: string;
  quality: { democracy: number; gpiRank: number; efEpi: number | null; electricity: number | null; liveability: string };
}

export const LIVE_CITIES: Record<LiveCityId, LiveCity> = {
  budapest: {
    id: "budapest", tripCost: 0, lang: null, name: "Budapest", inName: "Budapesten", country: "Magyarország", iso: "348", abbr: "BP", lon: 19.04, lat: 47.5,
    pricePerM2: 4291, buyCost: 0.04,
    cost: { rent: 564, bills: 60, food: 250, transport: 23, health: 0, fun: 120, flights: 0, other: 137 },
    devSalary: { junior: 0, mid: 0, senior: 0 }, otherFactor: 1,
    childBenefit: 0, childBenefitLabel: "Családi adókedvezmény (a nettóban)",
    quality: { democracy: 6.58, gpiRank: 15, efEpi: 585, electricity: 0.114, liveability: "36." },
  },
  vienna: {
    id: "vienna", tripCost: 60, lang: "german", name: "Bécs", inName: "Bécsben", country: "Ausztria", iso: "040", abbr: "BÉ", lon: 16.37, lat: 48.21,
    pricePerM2: 6711, buyCost: 0.1,
    cost: { rent: 1100, bills: 120, food: 300, transport: 39, health: 0, fun: 200, flights: 30, other: 191 },
    devSalary: { junior: 45000, mid: 62000, senior: 78000 }, otherFactor: 2.1,
    childBenefit: 219, childBenefitLabel: "Familienbeihilfe + Kinderabsetzbetrag",
    quality: { democracy: 8.42, gpiRank: 6, efEpi: 600, electricity: 0.326, liveability: "2." },
  },
  munich: {
    id: "munich", tripCost: 80, lang: "german", name: "München", inName: "Münchenben", country: "Németország", iso: "276", abbr: "MÜ", lon: 11.58, lat: 48.14,
    pricePerM2: 11200, buyCost: 0.1,
    cost: { rent: 1450, bills: 130, food: 320, transport: 63, health: 0, fun: 220, flights: 40, other: 217 },
    devSalary: { junior: 52000, mid: 70000, senior: 88000 }, otherFactor: 2.4,
    childBenefit: 259, childBenefitLabel: "Kindergeld",
    quality: { democracy: 8.73, gpiRank: 28, efEpi: 598, electricity: 0.362, liveability: "—" },
  },
  amsterdam: {
    id: "amsterdam", tripCost: 100, lang: "english", name: "Amszterdam", inName: "Amszterdamban", country: "Hollandia", iso: "528", abbr: "AM", lon: 4.9, lat: 52.37,
    pricePerM2: 8650, buyCost: 0.04,
    cost: { rent: 1650, bills: 140, food: 330, transport: 107, health: 160, fun: 230, flights: 50, other: 33 },
    devSalary: { junior: 50000, mid: 68000, senior: 86000 }, otherFactor: 2.3,
    childBenefit: 110, childBenefitLabel: "Kinderbijslag (becsült)",
    quality: { democracy: 8.93, gpiRank: 17, efEpi: 636, electricity: null, liveability: "—" },
  },
};

export const ABROAD: LiveCityId[] = ["vienna", "munich", "amsterdam"];
export const ALL_LIVE: LiveCityId[] = ["budapest", "vienna", "munich", "amsterdam"];

export const COST_CATS: { id: CostCat; label: string; src: string; grade: Grade }[] = [
  { id: "rent", label: "Lakbér", src: "Eurostat, Pararius, KSH; 1 szobásra átszámolva", grade: "B" },
  { id: "bills", label: "Rezsi", src: "Eurostat áram- és gázár 2026 H1 × becsült fogyasztás", grade: "C" },
  { id: "food", label: "Bevásárlás", src: "Becslés; Eurostat élelmiszer-árszinttel pontosítandó", grade: "D" },
  { id: "transport", label: "Közlekedés", src: "Havi bérlet: BKK, Wiener Linien, Deutschlandticket, GVB", grade: "B" },
  { id: "health", label: "Egészségbiztosítás", src: "AT, DE: a járulékban; NL: kötelező alapbiztosítás, becsült", grade: "D" },
  { id: "fun", label: "Szórakozás, sport", src: "Saját becslés", grade: "D" },
  { id: "flights", label: "Hazautak", src: "Saját becslés, havi átlag (Ryanair/ÖBB)", grade: "D" },
  { id: "other", label: "Egyéb", src: "Saját becslés", grade: "D" },
];

/** Világtérkép: következő körös és későbbi országok/városok */
export const SOON_COUNTRIES = ["826", "372", "250", "724", "620", "756", "752", "208", "203", "616", "840", "124", "784", "036", "578", "246", "056"];

export interface SoonCity { id: string; name: string; lon: number; lat: number; text?: string }
export const SOON_CITIES: SoonCity[] = [
  { id: "london", name: "London", lon: -0.13, lat: 51.51, text: "Brit adó és NI, Skilled Worker vízum (évi 41 700 £ bérküszöb), lakbér a GOV.UK és ONS adataiból." },
  { id: "dublin", name: "Dublin", lon: -6.26, lat: 53.35, text: "Ír adó, USC és PRSI kell hozzá, plusz a dublini lakbérek." },
  { id: "paris", name: "Párizs", lon: 2.35, lat: 48.86 },
  { id: "berlin", name: "Berlin", lon: 13.4, lat: 52.52, text: "A német adómotor már kész, csak a berlini lakbér- és béradat hiányzik. Ez a legolcsóbb bővítés." },
  { id: "prague", name: "Prága", lon: 14.42, lat: 50.08 },
  { id: "warsaw", name: "Varsó", lon: 21.01, lat: 52.23 },
  { id: "zurich", name: "Zürich", lon: 8.54, lat: 47.37, text: "Kantoni adó, kötelező magán egészségbiztosítás és nem EU-s munkavállalási engedély-logika kell." },
  { id: "barcelona", name: "Barcelona", lon: 2.17, lat: 41.39, text: "Spanyol adó és a Beckham-törvény (expat-rezsim) kell hozzá." },
  { id: "lisbon", name: "Lisszabon", lon: -9.14, lat: 38.72 },
  { id: "copenhagen", name: "Koppenhága", lon: 12.57, lat: 55.68 },
  { id: "stockholm", name: "Stockholm", lon: 18.07, lat: 59.33 },
  { id: "newyork", name: "New York", lon: -74.0, lat: 40.71, text: "Vízum, szövetségi és állami adó, valamint egészségbiztosítás-modell kell. Később jön." },
  { id: "toronto", name: "Toronto", lon: -79.38, lat: 43.65 },
  { id: "sanfrancisco", name: "San Francisco", lon: -122.42, lat: 37.77 },
  { id: "dubai", name: "Dubaj", lon: 55.27, lat: 25.2, text: "Nincs jövedelemadó, de a lakhatás és a vízum más logikát kér. Később jön." },
  { id: "singapore", name: "Szingapúr", lon: 103.82, lat: 1.35 },
  { id: "sydney", name: "Sydney", lon: 151.21, lat: -33.87 },
];
