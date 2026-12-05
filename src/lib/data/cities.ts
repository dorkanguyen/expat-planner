import type { ApproxTax } from "../sim/tax";

export type Grade = "A" | "B" | "C" | "D";
type PreciseCityId = "budapest" | "vienna" | "munich" | "amsterdam";
export type ApproxCityId =
  | "berlin"
  | "brussels"
  | "sofia"
  | "zagreb"
  | "nicosia"
  | "prague"
  | "copenhagen"
  | "tallinn"
  | "helsinki"
  | "paris"
  | "athens"
  | "dublin"
  | "milan"
  | "riga"
  | "vilnius"
  | "luxembourg"
  | "valletta"
  | "warsaw"
  | "lisbon"
  | "bucharest"
  | "bratislava"
  | "ljubljana"
  | "madrid"
  | "stockholm"
  | "london"
  | "zurich"
  | "oslo"
  | "reykjavik"
  | "belgrade"
  | "sarajevo"
  | "podgorica"
  | "skopje"
  | "tirana"
  | "pristina"
  | "chisinau"
  | "kyiv"
  | "newyork"
  | "sanfrancisco"
  | "seattle"
  | "toronto"
  | "vancouver"
  | "mexicocity"
  | "saopaulo"
  | "buenosaires"
  | "bogota"
  | "santiago"
  | "dubai"
  | "telaviv"
  | "istanbul"
  | "capetown"
  | "nairobi"
  | "lagos"
  | "cairo"
  | "casablanca"
  | "bangalore"
  | "singapore"
  | "hongkong"
  | "shanghai"
  | "tokyo"
  | "seoul"
  | "bangkok"
  | "hochiminh"
  | "kualalumpur"
  | "sydney"
  | "melbourne"
  | "auckland";
export type LiveCityId = PreciseCityId | ApproxCityId;
export type CostCat = "rent" | "bills" | "food" | "transport" | "health" | "fun" | "flights" | "other";

export const FX_EUR_HUF = 390; // rögzített árfolyam a demóhoz (EKB-referencia közelítés), jelölve a UI-ban
/** KSH 2026. jan–aug. bruttó átlagkereset (teljes munkaidő), kerekítve; a többi város átlagbére = ez × otherFactor */
export const HU_AVG_GROSS_HUF = 760_000;

export interface Quality { democracy: number; gpiRank: number; efEpi: number | null; electricity: number | null; liveability: string }

export interface LiveCity {
  id: LiveCityId;
  /** angol / helyi névváltozatok szövegfelismeréshez, | elválasztva */
  en: string;
  name: string;
  /** helyhatározós alak: Bécsben */
  inName: string;
  country: string;
  iso: string; // world-atlas numerikus ISO kód (Koszovó: XK)
  abbr: string;
  lon: number;
  lat: number;
  /** új lakás ára €/m² */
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
  /** csak az ellenőrzött 4 városnál */
  quality?: Quality;
  /** közelítő adat (becsült adómodell és költségek) */
  approx?: boolean;
  tax?: ApproxTax;
  /** fontos megjegyzés a városkártyán */
  note?: string;
  /** forrással ellenőrzött adatok (adó, lakbér, bér) */
  verified?: Verified;
  /** Európán kívüli demóváros: illusztratív, nem valós számítás */
  mock?: boolean;
}

export interface Sourced { src: string; grade: Grade }
export interface Verified { tax: Sourced; rent: Sourced; salary: Sourced }

// ---------- Közelítő adatú városok (hackathon-becslés, ellenőrizendő) ----------
const I = Infinity;
type Costs7 = [rent: number, bills: number, food: number, transport: number, health: number, fun: number, other: number];
interface ApproxIn {
  id: ApproxCityId; name: string; inName: string; en: string; country: string; iso: string; lon: number; lat: number;
  m2: number; buy?: number; cost: Costs7; dev: [number, number, number]; other: number; trip: number;
  lang?: LiveCity["lang"]; child: number; tax: ApproxTax; note?: string; verified?: Verified; mock?: boolean;
}
const approx = (c: ApproxIn): LiveCity => ({
  id: c.id, en: c.en, name: c.name, inName: c.inName, country: c.country, iso: c.iso, abbr: c.name.slice(0, 2).toUpperCase(),
  lon: c.lon, lat: c.lat, pricePerM2: c.m2, buyCost: c.buy ?? 0.06,
  cost: { rent: c.cost[0], bills: c.cost[1], food: c.cost[2], transport: c.cost[3], health: c.cost[4], fun: c.cost[5], flights: Math.round((c.trip * 6) / 12), other: c.cost[6] },
  devSalary: { junior: c.dev[0], mid: c.dev[1], senior: c.dev[2] }, otherFactor: c.other, tripCost: c.trip,
  lang: c.lang ?? "english", childBenefit: c.child, childBenefitLabel: "Helyi családi pótlék (becsült)",
  approx: true, tax: c.tax, note: c.note, verified: c.verified, mock: c.mock,
});

const APPROX_LIST: ApproxIn[] = [
  { id: "berlin", name: "Berlin", inName: "Berlinben", en: "berlin", country: "Németország", iso: "276", lon: 13.4, lat: 52.52, m2: 7500, buy: 0.1, cost: [820, 120, 300, 63, 0, 200, 160], dev: [57000, 75000, 100000], other: 2.3, trip: 70, lang: "german", child: 259,
    tax: { ssc: [[I, 0.21]], brackets: [[I, 0]] }, // a német motor számol vele, ez csak tartalék
    verified: {
      tax: { src: "Pontos német motor (§32a EStG, 2026)", grade: "A" },
      rent: { src: "IBB Wohnungsmarktbericht: 15,78 €/m² kínálati bérleti díj (2025) × 45 m² + hideg mellékköltség", grade: "B" },
      salary: { src: "Euro Top Tech, Berlin, 101 adat (2026. dec.); junior becsült", grade: "C" } } },
  { id: "brussels", name: "Brüsszel", inName: "Brüsszelben", en: "brussels|bruxelles", country: "Belgium", iso: "056", lon: 4.35, lat: 50.85, m2: 4200, buy: 0.13, cost: [1100, 150, 350, 49, 0, 200, 150], dev: [42000, 58000, 75000], other: 2.6, trip: 100, child: 180,
    tax: { ssc: [[I, 0.1307]], deduction: 5750, brackets: [[15820, 0.25], [27920, 0.4], [48320, 0.45], [I, 0.5]], credit: 2727, surcharge: 0.07 } },
  { id: "sofia", name: "Szófia", inName: "Szófiában", en: "sofia", country: "Bulgária", iso: "100", lon: 23.32, lat: 42.7, m2: 2000, cost: [550, 110, 230, 26, 0, 120, 90], dev: [20000, 33000, 48000], other: 0.7, trip: 80, child: 30,
    tax: { ssc: [[25300, 0.1378], [I, 0]], brackets: [[I, 0.1]] } },
  { id: "zagreb", name: "Zágráb", inName: "Zágrábban", en: "zagreb", country: "Horvátország", iso: "191", lon: 15.98, lat: 45.81, m2: 3200, cost: [650, 130, 260, 40, 0, 140, 100], dev: [20000, 30000, 42000], other: 1.0, trip: 50, child: 50,
    tax: { ssc: [[I, 0.2]], deduction: 7200, brackets: [[60000, 0.23], [I, 0.33]] } },
  { id: "nicosia", name: "Nicosia", inName: "Nicosiában", en: "nicosia|cyprus|ciprus", country: "Ciprus", iso: "196", lon: 33.38, lat: 35.17, m2: 2600, cost: [850, 160, 300, 40, 0, 170, 110], dev: [25000, 38000, 55000], other: 1.3, trip: 150, child: 40,
    tax: { ssc: [[66000, 0.1145], [I, 0.0265]], brackets: [[22000, 0], [32000, 0.2], [42000, 0.25], [72000, 0.3], [I, 0.35]] } },
  { id: "prague", name: "Prága", inName: "Prágában", en: "prague|praha", country: "Csehország", iso: "203", lon: 14.42, lat: 50.08, m2: 6500, cost: [1025, 170, 280, 22, 0, 160, 120], dev: [47000, 62000, 77400], other: 1.15, trip: 50, child: 0,
    tax: { ssc: [[I, 0.116]], sscDeductible: false, brackets: [[72300, 0.15], [I, 0.23]], credit: 1265 },
    verified: {
      tax: { src: "PwC / KPMG 2026: 15% 1 762 812 Kč-ig (36× átlagbér), 23% felette, járulék 11,6%, adójóváírás 30 840 Kč; 1 Kč = 0,041 €", grade: "A" },
      rent: { src: "Investropa: 1 hálószobás átlag kb. 25 000 Kč/hó (2026)", grade: "C" },
      salary: { src: "Euro Top Tech, Prága, 19 adat (2026. dec.); junior és medior becsült", grade: "C" } } },
  { id: "copenhagen", name: "Koppenhága", inName: "Koppenhágában", en: "copenhagen|københavn", country: "Dánia", iso: "208", lon: 12.57, lat: 55.68, m2: 7500, cost: [1990, 130, 380, 60, 0, 250, 180], dev: [80100, 85100, 109100], other: 3.2, trip: 110, child: 160,
    tax: { ssc: [[I, 0.08]], deduction: 7250, brackets: [[78670, 0.354], [96990, 0.429], [I, 0.504]], credit: 1985 },
    verified: {
      tax: { src: "Skattestyrelsen 2026: AM-bidrag 8%, bundskat 12,01%, kommuneskat 23,39% (kk.dk), mellemskat és topskat 7,5%, personfradrag 54 100 kr., beskæftigelsesfradrag max 63 300 kr.; 1 kr. = 0,134 €", grade: "A" },
      rent: { src: "Bolighub: 2 szobás lakás medián kínálati ára 14 850 kr./hó (2026)", grade: "B" },
      salary: { src: "Euro Top Tech, Koppenhága, 45 adat (2026. dec.)", grade: "C" } } },
  { id: "tallinn", name: "Tallinn", inName: "Tallinnban", en: "tallinn", country: "Észtország", iso: "233", lon: 24.75, lat: 59.44, m2: 3500, cost: [700, 150, 280, 0, 0, 160, 110], dev: [28000, 42000, 58000], other: 1.2, trip: 140, child: 80,
    tax: { ssc: [[I, 0.036]], deduction: 8400, brackets: [[I, 0.22]] } },
  { id: "helsinki", name: "Helsinki", inName: "Helsinkiben", en: "helsinki", country: "Finnország", iso: "246", lon: 24.94, lat: 60.17, m2: 6000, cost: [1050, 70, 330, 64, 0, 210, 150], dev: [40000, 55000, 70000], other: 2.4, trip: 140, child: 95,
    tax: { ssc: [[I, 0.095]], brackets: [[20000, 0.18], [35000, 0.3], [60000, 0.38], [I, 0.44]] } },
  { id: "paris", name: "Párizs", inName: "Párizsban", en: "paris|párizs", country: "Franciaország", iso: "250", lon: 2.35, lat: 48.86, m2: 11000, buy: 0.08, cost: [1330, 140, 350, 88, 30, 230, 170], dev: [62500, 80000, 96000], other: 2.3, trip: 120, child: 35,
    tax: { ssc: [[I, 0.23]], sscDeductible: 0.874, deductionPct: 0.1, brackets: [[11600, 0], [29579, 0.11], [84577, 0.3], [181917, 0.41], [I, 0.45]] },
    verified: {
      tax: { src: "service-public.gouv.fr 2026: 0/11/30/41/45% sávok; munkavállalói járulék kb. 23% (bérkalkulátorok); 10% költséghányad", grade: "B" },
      rent: { src: "Studapart: kétszobás (T2) átlag 1 330 €/hó (2026)", grade: "C" },
      salary: { src: "Euro Top Tech, Párizs, 37 adat (2026. dec.)", grade: "C" } } },
  { id: "athens", name: "Athén", inName: "Athénban", en: "athens|athén", country: "Görögország", iso: "300", lon: 23.73, lat: 37.98, m2: 3200, cost: [600, 130, 280, 30, 0, 150, 100], dev: [18000, 28000, 40000], other: 0.95, trip: 130, child: 30,
    tax: { ssc: [[I, 0.1387]], brackets: [[10000, 0.09], [20000, 0.22], [30000, 0.28], [40000, 0.36], [I, 0.44]], credit: 777 } },
  { id: "dublin", name: "Dublin", inName: "Dublinban", en: "dublin|írország|ireland", country: "Írország", iso: "372", lon: -6.26, lat: 53.35, m2: 6500, cost: [2027, 150, 350, 100, 40, 240, 170], dev: [99600, 131000, 164000], other: 2.8, trip: 140, child: 140,
    tax: { ssc: [[12012, 0.047], [28700, 0.062], [70044, 0.072], [I, 0.122]], sscDeductible: false, brackets: [[44000, 0.2], [I, 0.4]], credit: 4000 },
    verified: {
      tax: { src: "Budget 2026 (gov.ie, KPMG): 20% €44 000-ig, 40% felette, €4 000 jóváírás; USC 0,5/2/3/8%; PRSI 4,2%", grade: "A" },
      rent: { src: "Daft.ie: belvárosi 1 hálószobás €2 027/hó (2026 Q3)", grade: "B" },
      salary: { src: "Euro Top Tech, Dublin, 23 adat (2026. dec.); junior és szenior becsült", grade: "C" } } },
  { id: "milan", name: "Milánó", inName: "Milánóban", en: "milan|milano|olaszország|italy", country: "Olaszország", iso: "380", lon: 9.19, lat: 45.46, m2: 6000, cost: [1200, 140, 320, 39, 0, 200, 150], dev: [30000, 42000, 58000], other: 1.7, trip: 100, child: 60,
    tax: { ssc: [[I, 0.0919]], brackets: [[28000, 0.253], [50000, 0.353], [I, 0.453]], credit: 1200 } },
  { id: "riga", name: "Riga", inName: "Rigában", en: "riga", country: "Lettország", iso: "428", lon: 24.11, lat: 56.95, m2: 2300, cost: [550, 160, 250, 50, 0, 130, 90], dev: [22000, 35000, 50000], other: 0.9, trip: 120, child: 25,
    tax: { ssc: [[I, 0.105]], deduction: 6120, brackets: [[105300, 0.255], [I, 0.33]] } },
  { id: "vilnius", name: "Vilnius", inName: "Vilniusban", en: "vilnius", country: "Litvánia", iso: "440", lon: 25.28, lat: 54.69, m2: 2900, cost: [700, 140, 260, 30, 0, 140, 100], dev: [24000, 38000, 54000], other: 1.1, trip: 110, child: 70,
    tax: { ssc: [[I, 0.195]], sscDeductible: false, deduction: 3000, brackets: [[114000, 0.2], [I, 0.32]] } },
  { id: "luxembourg", name: "Luxembourg", inName: "Luxembourgban", en: "luxembourg|luxemburg", country: "Luxemburg", iso: "442", lon: 6.13, lat: 49.61, m2: 11500, buy: 0.07, cost: [1700, 150, 380, 0, 0, 250, 180], dev: [50000, 68000, 88000], other: 3.3, trip: 120, child: 300,
    tax: { ssc: [[I, 0.1245]], brackets: [[12400, 0], [22000, 0.12], [35000, 0.22], [50000, 0.32], [110000, 0.4], [I, 0.42]] } },
  { id: "valletta", name: "Valletta", inName: "Vallettában", en: "valletta|malta|málta", country: "Málta", iso: "470", lon: 14.51, lat: 35.9, m2: 4000, cost: [1000, 110, 300, 0, 0, 180, 120], dev: [28000, 40000, 55000], other: 1.3, trip: 130, child: 40,
    tax: { ssc: [[32000, 0.1], [I, 0]], sscDeductible: false, brackets: [[9100, 0], [14500, 0.15], [60000, 0.25], [I, 0.35]] } },
  { id: "warsaw", name: "Varsó", inName: "Varsóban", en: "warsaw|warszawa", country: "Lengyelország", iso: "616", lon: 21.01, lat: 52.23, m2: 4500, cost: [790, 150, 260, 25, 0, 150, 110], dev: [63500, 83500, 100000], other: 1.0, trip: 80, child: 190,
    tax: { ssc: [[I, 0.2148]], sscDeductible: 0.638, deduction: 705, brackets: [[28200, 0.12], [I, 0.32]], credit: 846 },
    verified: {
      tax: { src: "PwC 2026: 12% 120 000 zł-ig, 32% felette, 30 000 zł adómentes; ZUS 13,71%, egészségügyi 9% (nem levonható); 1 zł = 0,235 €", grade: "A" },
      rent: { src: "Otodom Analytics: garzon kb. 2 960 zł/hó (2026. ápr.) + közös költség", grade: "C" },
      salary: { src: "Euro Top Tech, Varsó, 54 adat (2026. dec.); junior becsült", grade: "C" } } },
  { id: "lisbon", name: "Lisszabon", inName: "Lisszabonban", en: "lisbon|lisboa", country: "Portugália", iso: "620", lon: -9.14, lat: 38.72, m2: 5500, cost: [1200, 110, 280, 40, 0, 170, 120], dev: [22000, 34000, 50000], other: 0.95, trip: 150, child: 40,
    tax: { ssc: [[I, 0.11]], brackets: [[8059, 0.125], [12160, 0.16], [17233, 0.215], [22306, 0.244], [28400, 0.314], [41629, 0.349], [44987, 0.431], [83696, 0.446], [I, 0.48]] } },
  { id: "bucharest", name: "Bukarest", inName: "Bukarestben", en: "bucharest|bucurești", country: "Románia", iso: "642", lon: 26.1, lat: 44.43, m2: 2200, cost: [600, 120, 240, 18, 0, 130, 90], dev: [18000, 32000, 48000], other: 0.8, trip: 70, child: 50,
    tax: { ssc: [[I, 0.35]], brackets: [[I, 0.1]] } },
  { id: "bratislava", name: "Pozsony", inName: "Pozsonyban", en: "bratislava|pozsony", country: "Szlovákia", iso: "703", lon: 17.11, lat: 48.15, m2: 4200, cost: [910, 160, 280, 28, 0, 140, 110], dev: [25400, 33400, 41800], other: 0.95, trip: 30, child: 60,
    tax: { ssc: [[I, 0.144]], deduction: 5966.73, deductionPhaseOut: { above: 26083.13, cap: 14661.11, divisor: 3 }, brackets: [[43983, 0.19], [60349, 0.25], [75010, 0.3], [I, 0.35]] },
    verified: {
      tax: { src: "Pénzügyi Igazgatóság / PwC 2026: 19/25/30/35% sávok, adómentes rész 5 966,73 € (csökkenő), járulék 9,4% + egészségügyi 5%", grade: "A" },
      rent: { src: "Investropa: 1 hálószobás kb. 900–925 €/hó (2026)", grade: "C" },
      salary: { src: "Talentup: backend fejlesztő alapbér 33 400 € (Euro Top Tech-adat nincs); junior és szenior becsült", grade: "C" } } },
  { id: "ljubljana", name: "Ljubljana", inName: "Ljubljanában", en: "ljubljana", country: "Szlovénia", iso: "705", lon: 14.51, lat: 46.06, m2: 5000, cost: [850, 140, 300, 37, 35, 160, 110], dev: [25000, 38000, 52000], other: 1.3, trip: 50, child: 70,
    tax: { ssc: [[I, 0.221]], deduction: 5260, brackets: [[9210, 0.16], [27089, 0.26], [54178, 0.33], [78016, 0.39], [I, 0.5]] } },
  { id: "madrid", name: "Madrid", inName: "Madridban", en: "madrid|spanyol|spain", country: "Spanyolország", iso: "724", lon: -3.7, lat: 40.42, m2: 5500, buy: 0.08, cost: [1250, 110, 280, 55, 0, 190, 130], dev: [28000, 40000, 55000], other: 1.4, trip: 130, child: 0,
    tax: { ssc: [[58900, 0.0647], [I, 0]], deduction: 2000, brackets: [[12450, 0.18], [20200, 0.232], [35200, 0.283], [60000, 0.372], [300000, 0.45], [I, 0.47]], credit: 999 } },
  { id: "stockholm", name: "Stockholm", inName: "Stockholmban", en: "stockholm", country: "Svédország", iso: "752", lon: 18.07, lat: 59.33, m2: 8000, cost: [1000, 70, 350, 105, 0, 220, 160], dev: [46200, 60800, 76000], other: 2.2, trip: 120, child: 115,
    tax: { ssc: [[I, 0]], deduction: 1583, brackets: [[58513, 0.297], [I, 0.497]], credit: 4836 },
    verified: {
      tax: { src: "Skatteverket 2026: állami adó 20% 643 000 kr. adóalap felett, jobbskatteavdrag 53 147 kr., grundavdrag 17 400 kr.; stockholmi kommunális adó kb. 29,7% (nem hivatalos); 1 kr. = 0,091 €", grade: "C" },
      rent: { src: "Dagens PS: albérletben kiadott egyszobás kb. 11 000 kr./hó (nem megerősített)", grade: "D" },
      salary: { src: "Euro Top Tech, Stockholm, 19 adat (2026. dec.); junior és medior becsült", grade: "C" } } },
  { id: "london", name: "London", inName: "Londonban", en: "london|uk|anglia", country: "Egyesült Királyság", iso: "826", lon: -0.13, lat: 51.51, m2: 12000, buy: 0.05, cost: [2060, 180, 350, 200, 0, 260, 190], dev: [91000, 120000, 155800], other: 2.6, trip: 120, child: 130,
    tax: { ssc: [[14581, 0], [58313, 0.08], [I, 0.02]], sscDeductible: false, brackets: [[14581, 0], [58313, 0.2], [145162, 0.4], [I, 0.45]] },
    verified: {
      tax: { src: "GOV.UK / LITRG 2025/26: £12 570 adómentes, 20/40/45% (£50 270 / £125 140), NI 8% / 2%; 1 £ = 1,16 €", grade: "A" },
      rent: { src: "ONS: londoni 1 hálószobás átlag £1 774/hó (2026. okt.)", grade: "B" },
      salary: { src: "Euro Top Tech, London, 55 adat (2026. dec.); junior becsült", grade: "C" } },
    note: "Brexit után vízum kell (Skilled Worker). £100 000 felett a személyi kedvezmény fokozatosan elvész, ezt nem modellezzük." },
  { id: "zurich", name: "Zürich", inName: "Zürichben", en: "zurich|zürich|svájc|switzerland", country: "Svájc", iso: "756", lon: 8.54, lat: 47.37, m2: 16000, buy: 0.04, cost: [2313, 180, 550, 95, 400, 330, 230], dev: [101500, 133500, 151000], other: 4.5, trip: 90, lang: "german", child: 200,
    tax: { ssc: [[I, 0.103]], brackets: [[20000, 0.03], [40000, 0.09], [70000, 0.15], [120000, 0.22], [I, 0.27]] },
    verified: {
      tax: { src: "Zürich város, egyedülálló, 2026: 100 000 CHF-ből kb. 11 900 CHF adó és 10,3% járulék (bérkalkulátor) alapján kalibrált sávok", grade: "C" },
      rent: { src: "Global Property Guide: 1 hálószobás 2 313 €/hó", grade: "B" },
      salary: { src: "Euro Top Tech, Zürich, 60 adat (2026. dec.); junior becsült", grade: "C" } } },
  { id: "oslo", name: "Oslo", inName: "Oslóban", en: "oslo|norvégia|norway", country: "Norvégia", iso: "578", lon: 10.75, lat: 59.91, m2: 9000, buy: 0.03, cost: [1500, 140, 450, 90, 0, 280, 190], dev: [55000, 72000, 90000], other: 3.3, trip: 140, child: 150,
    tax: { ssc: [[I, 0.078]], sscDeductible: false, deduction: 17100, brackets: [[900, 0.22], [8000, 0.237], [41000, 0.26], [63000, 0.357], [88000, 0.387], [I, 0.397]] } },
  { id: "reykjavik", name: "Reykjavík", inName: "Reykjavíkban", en: "reykjavik|izland|iceland", country: "Izland", iso: "352", lon: -21.94, lat: 64.15, m2: 5500, buy: 0.02, cost: [1600, 90, 480, 70, 0, 280, 190], dev: [50000, 65000, 80000], other: 3.2, trip: 250, child: 50,
    tax: { ssc: [[I, 0.04]], brackets: [[39600, 0.3149], [110000, 0.3799], [I, 0.4629]], credit: 5760 } },
  { id: "belgrade", name: "Belgrád", inName: "Belgrádban", en: "belgrade|beograd", country: "Szerbia", iso: "688", lon: 20.46, lat: 44.82, m2: 3000, cost: [650, 120, 250, 25, 0, 130, 90], dev: [18000, 32000, 48000], other: 0.6, trip: 50, child: 30,
    tax: { ssc: [[I, 0.199]], sscDeductible: false, deduction: 2600, brackets: [[I, 0.1]] } },
  { id: "sarajevo", name: "Szarajevó", inName: "Szarajevóban", en: "sarajevo|bosznia", country: "Bosznia-Hercegovina", iso: "070", lon: 18.41, lat: 43.86, m2: 2000, cost: [450, 110, 220, 30, 0, 100, 70], dev: [14000, 24000, 36000], other: 0.5, trip: 80, child: 20,
    tax: { ssc: [[I, 0.31]], deduction: 1840, brackets: [[I, 0.1]] } },
  { id: "podgorica", name: "Podgorica", inName: "Podgoricában", en: "podgorica|montenegr", country: "Montenegró", iso: "499", lon: 19.26, lat: 42.44, m2: 2200, cost: [500, 100, 240, 25, 0, 110, 80], dev: [14000, 24000, 34000], other: 0.6, trip: 100, child: 30,
    tax: { ssc: [[I, 0.105]], sscDeductible: false, brackets: [[8400, 0], [12000, 0.09], [I, 0.15]] } },
  { id: "skopje", name: "Szkopje", inName: "Szkopjéban", en: "skopje|macedón", country: "Észak-Macedónia", iso: "807", lon: 21.43, lat: 42.0, m2: 1600, cost: [400, 100, 210, 20, 0, 100, 70], dev: [14000, 24000, 36000], other: 0.5, trip: 90, child: 20,
    tax: { ssc: [[I, 0.28]], deduction: 2000, brackets: [[I, 0.1]] } },
  { id: "tirana", name: "Tirana", inName: "Tiranában", en: "tirana|albán", country: "Albánia", iso: "008", lon: 19.82, lat: 41.33, m2: 2000, cost: [500, 100, 220, 15, 0, 110, 80], dev: [12000, 22000, 34000], other: 0.4, trip: 100, child: 10,
    tax: { ssc: [[I, 0.112]], sscDeductible: false, brackets: [[6000, 0], [24000, 0.13], [I, 0.23]] } },
  { id: "pristina", name: "Pristina", inName: "Pristinában", en: "pristina|prishtina|koszovó|kosovo", country: "Koszovó", iso: "XK", lon: 21.17, lat: 42.67, m2: 1500, cost: [400, 100, 200, 15, 0, 90, 70], dev: [10000, 18000, 28000], other: 0.4, trip: 100, child: 10,
    tax: { ssc: [[I, 0.05]], brackets: [[3000, 0], [5400, 0.08], [I, 0.1]] } },
  { id: "chisinau", name: "Kisinyov", inName: "Kisinyovban", en: "chisinau|chișinău|kisinyov|moldov", country: "Moldova", iso: "498", lon: 28.86, lat: 47.01, m2: 1200, cost: [400, 110, 200, 10, 0, 90, 70], dev: [12000, 22000, 34000], other: 0.4, trip: 90, child: 15,
    tax: { ssc: [[I, 0.09]], sscDeductible: false, deduction: 1500, brackets: [[I, 0.12]] } },
  { id: "kyiv", name: "Kijev", inName: "Kijevben", en: "kyiv|kiev|kijev|ukrajn", country: "Ukrajna", iso: "804", lon: 30.52, lat: 50.45, m2: 1800, cost: [600, 90, 220, 15, 0, 110, 80], dev: [18000, 36000, 55000], other: 0.35, trip: 80, child: 0,
    tax: { ssc: [[I, 0]], brackets: [[I, 0.23]] },
    note: "Háborús helyzet: a számok csak tájékoztatók, a biztonsági kockázatot nem modellezzük." },
];

/** Európán kívüli demóvárosok: illusztratív, kerekített becslések, hogy a világtérkép teljes legyen. Nem valós számítás. */
const MOCK_LIST: ApproxIn[] = [
  { id: "newyork", name: "New York", inName: "New Yorkban", en: "new york|nyc", country: "USA", iso: "840", lon: -74.0, lat: 40.71, m2: 15000, cost: [3600, 188, 435, 87, 320, 290, 218], dev: [98000, 140000, 182000], other: 3.21, trip: 450, child: 0, mock: true,
    tax: { ssc: [[I, 0.0765]], sscDeductible: false, brackets: [[14600, 0], [74600, 0.2], [I, 0.34]] } },
  { id: "sanfrancisco", name: "San Francisco", inName: "San Franciscóban", en: "san francisco|bay area|szilícium", country: "USA", iso: "840", lon: -122.42, lat: 37.77, m2: 13000, cost: [3200, 182, 420, 84, 320, 280, 210], dev: [115500, 165000, 214500], other: 3.63, trip: 500, child: 0, mock: true,
    tax: { ssc: [[I, 0.0765]], sscDeductible: false, brackets: [[14600, 0], [74600, 0.19], [I, 0.36]] } },
  { id: "seattle", name: "Seattle", inName: "Seattle-ben", en: "seattle", country: "USA", iso: "840", lon: -122.33, lat: 47.61, m2: 8500, cost: [2300, 169, 390, 78, 300, 260, 195], dev: [105000, 150000, 195000], other: 3.34, trip: 500, child: 0, mock: true,
    tax: { ssc: [[I, 0.0765]], sscDeductible: false, brackets: [[14600, 0], [74600, 0.12], [I, 0.27]] } },
  { id: "toronto", name: "Toronto", inName: "Torontóban", en: "toronto|kanada|canada", country: "Kanada", iso: "124", lon: -79.38, lat: 43.65, m2: 9000, cost: [1800, 150, 345, 69, 0, 230, 172], dev: [52500, 75000, 97500], other: 2.14, trip: 400, child: 0, mock: true,
    tax: { ssc: [[I, 0.07]], sscDeductible: false, brackets: [[11000, 0], [51000, 0.2], [96000, 0.3], [I, 0.43]] } },
  { id: "vancouver", name: "Vancouver", inName: "Vancouverben", en: "vancouver", country: "Kanada", iso: "124", lon: -123.12, lat: 49.28, m2: 10000, cost: [1900, 150, 345, 69, 0, 230, 172], dev: [54600, 78000, 101400], other: 2.14, trip: 450, child: 0, mock: true,
    tax: { ssc: [[I, 0.07]], sscDeductible: false, brackets: [[11000, 0], [51000, 0.2], [96000, 0.3], [I, 0.43]] } },
  { id: "mexicocity", name: "Mexikóváros", inName: "Mexikóvárosban", en: "mexico city|mexikó|mexico", country: "Mexikó", iso: "484", lon: -99.13, lat: 19.43, m2: 2500, cost: [900, 78, 180, 36, 60, 120, 90], dev: [26600, 38000, 49400], other: 0.38, trip: 450, child: 0, mock: true,
    tax: { ssc: [[I, 0.03]], sscDeductible: false, brackets: [[8000, 0.1], [30000, 0.21], [I, 0.3]] } },
  { id: "saopaulo", name: "São Paulo", inName: "São Paulóban", en: "são paulo|sao paulo|brazil|brazília", country: "Brazília", iso: "076", lon: -46.63, lat: -23.55, m2: 2200, cost: [600, 72, 165, 33, 60, 110, 82], dev: [21000, 30000, 39000], other: 0.38, trip: 550, child: 0, mock: true,
    tax: { ssc: [[I, 0.11]], sscDeductible: false, brackets: [[5000, 0], [I, 0.275]] } },
  { id: "buenosaires", name: "Buenos Aires", inName: "Buenos Airesben", en: "buenos aires|argentin", country: "Argentína", iso: "032", lon: -58.38, lat: -34.6, m2: 2600, cost: [550, 72, 165, 33, 60, 110, 82], dev: [19600, 28000, 36400], other: 0.34, trip: 600, child: 0, mock: true,
    tax: { ssc: [[I, 0.17]], sscDeductible: false, brackets: [[10000, 0.1], [I, 0.3]] } },
  { id: "bogota", name: "Bogotá", inName: "Bogotában", en: "bogotá|bogota|kolumbia|colombia", country: "Kolumbia", iso: "170", lon: -74.07, lat: 4.71, m2: 1600, cost: [450, 58, 135, 27, 40, 90, 68], dev: [18200, 26000, 33800], other: 0.26, trip: 550, child: 0, mock: true,
    tax: { ssc: [[I, 0.08]], sscDeductible: false, brackets: [[10000, 0], [I, 0.25]] } },
  { id: "santiago", name: "Santiago", inName: "Santiagóban", en: "santiago|chile", country: "Chile", iso: "152", lon: -70.67, lat: -33.45, m2: 2400, cost: [600, 78, 180, 36, 60, 120, 90], dev: [22400, 32000, 41600], other: 0.47, trip: 600, child: 0, mock: true,
    tax: { ssc: [[I, 0.18]], sscDeductible: false, brackets: [[9000, 0], [I, 0.15]] } },
  { id: "dubai", name: "Dubaj", inName: "Dubajban", en: "dubai|dubaj|emirát", country: "Egyesült Arab Emírségek", iso: "784", lon: 55.27, lat: 25.2, m2: 4800, cost: [2200, 150, 345, 69, 100, 230, 172], dev: [63000, 90000, 117000], other: 1.71, trip: 300, child: 0, mock: true,
    tax: { ssc: [[I, 0]], sscDeductible: false, brackets: [[I, 0]] } },
  { id: "telaviv", name: "Tel-Aviv", inName: "Tel-Avivban", en: "tel aviv|tel-aviv|izrael|israel", country: "Izrael", iso: "376", lon: 34.78, lat: 32.09, m2: 9000, cost: [1700, 169, 390, 78, 40, 260, 195], dev: [77000, 110000, 143000], other: 1.8, trip: 250, child: 0, mock: true,
    tax: { ssc: [[I, 0.12]], sscDeductible: false, brackets: [[30000, 0.14], [90000, 0.31], [I, 0.47]] } },
  { id: "istanbul", name: "Isztambul", inName: "Isztambulban", en: "istanbul|isztambul|turkey", country: "Törökország", iso: "792", lon: 28.98, lat: 41.01, m2: 1800, cost: [700, 78, 180, 36, 40, 120, 90], dev: [21000, 30000, 39000], other: 0.43, trip: 150, child: 0, mock: true,
    tax: { ssc: [[I, 0.15]], sscDeductible: false, brackets: [[I, 0.27]] } },
  { id: "capetown", name: "Fokváros", inName: "Fokvárosban", en: "cape town|fokváros|dél-afrik", country: "Dél-afrikai Köztársaság", iso: "710", lon: 18.42, lat: -33.92, m2: 1800, cost: [700, 78, 180, 36, 120, 120, 90], dev: [24500, 35000, 45500], other: 0.51, trip: 600, child: 0, mock: true,
    tax: { ssc: [[I, 0.01]], sscDeductible: false, brackets: [[13000, 0], [53000, 0.26], [I, 0.36]] } },
  { id: "nairobi", name: "Nairobi", inName: "Nairobiban", en: "nairobi|kenya", country: "Kenya", iso: "404", lon: 36.82, lat: -1.29, m2: 1000, cost: [600, 72, 165, 33, 80, 110, 82], dev: [14000, 20000, 26000], other: 0.17, trip: 550, child: 0, mock: true,
    tax: { ssc: [[I, 0.06]], sscDeductible: false, brackets: [[3000, 0], [I, 0.3]] } },
  { id: "lagos", name: "Lagos", inName: "Lagosban", en: "lagos|nigéria|nigeria", country: "Nigéria", iso: "566", lon: 3.38, lat: 6.52, m2: 1200, cost: [800, 78, 180, 36, 80, 120, 90], dev: [10500, 15000, 19500], other: 0.11, trip: 550, child: 0, mock: true,
    tax: { ssc: [[I, 0.08]], sscDeductible: false, brackets: [[2000, 0], [I, 0.21]] } },
  { id: "cairo", name: "Kairó", inName: "Kairóban", en: "cairo|kairó|egyiptom|egypt", country: "Egyiptom", iso: "818", lon: 31.24, lat: 30.04, m2: 700, cost: [350, 52, 120, 24, 30, 80, 60], dev: [8400, 12000, 15600], other: 0.11, trip: 300, child: 0, mock: true,
    tax: { ssc: [[I, 0.11]], sscDeductible: false, brackets: [[1000, 0], [I, 0.22]] } },
  { id: "casablanca", name: "Casablanca", inName: "Casablancában", en: "casablanca|marokkó|morocco", country: "Marokkó", iso: "504", lon: -7.59, lat: 33.57, m2: 1400, cost: [500, 65, 150, 30, 40, 100, 75], dev: [12600, 18000, 23400], other: 0.21, trip: 250, child: 0, mock: true,
    tax: { ssc: [[I, 0.07]], sscDeductible: false, brackets: [[4000, 0], [I, 0.3]] } },
  { id: "bangalore", name: "Bengaluru", inName: "Bengaluruban", en: "bangalore|bengaluru|india", country: "India", iso: "356", lon: 77.59, lat: 12.97, m2: 1100, cost: [400, 52, 120, 24, 30, 80, 60], dev: [17500, 25000, 32500], other: 0.26, trip: 550, child: 0, mock: true,
    tax: { ssc: [[I, 0.12]], sscDeductible: false, brackets: [[8000, 0], [I, 0.2]] } },
  { id: "singapore", name: "Szingapúr", inName: "Szingapúrban", en: "singapore|szingapúr", country: "Szingapúr", iso: "702", lon: 103.82, lat: 1.35, m2: 14000, cost: [2800, 176, 405, 81, 60, 270, 202], dev: [56000, 80000, 104000], other: 2.35, trip: 650, child: 0, mock: true,
    tax: { ssc: [[I, 0.2]], sscDeductible: false, brackets: [[20000, 0], [80000, 0.07], [I, 0.15]] } },
  { id: "hongkong", name: "Hongkong", inName: "Hongkongban", en: "hong kong|hongkong", country: "Kína (Hongkong)", iso: "344", lon: 114.17, lat: 22.32, m2: 20000, cost: [2200, 169, 390, 78, 60, 260, 195], dev: [56000, 80000, 104000], other: 1.5, trip: 600, child: 0, mock: true,
    tax: { ssc: [[I, 0.05]], sscDeductible: false, brackets: [[I, 0.15]] } },
  { id: "shanghai", name: "Sanghaj", inName: "Sanghajban", en: "shanghai|sanghaj|china", country: "Kína", iso: "156", lon: 121.47, lat: 31.23, m2: 9000, cost: [1200, 110, 255, 51, 60, 170, 128], dev: [35000, 50000, 65000], other: 0.77, trip: 550, child: 0, mock: true,
    tax: { ssc: [[I, 0.1]], sscDeductible: false, brackets: [[8000, 0], [33000, 0.2], [I, 0.3]] } },
  { id: "tokyo", name: "Tokió", inName: "Tokióban", en: "tokyo|tokió|japán|japan", country: "Japán", iso: "392", lon: 139.69, lat: 35.69, m2: 9500, cost: [1100, 143, 330, 66, 0, 220, 165], dev: [38500, 55000, 71500], other: 1.63, trip: 650, child: 0, mock: true,
    tax: { ssc: [[I, 0.15]], sscDeductible: false, brackets: [[3000, 0], [I, 0.2]] } },
  { id: "seoul", name: "Szöul", inName: "Szöulban", en: "seoul|szöul|korea", country: "Dél-Korea", iso: "410", lon: 126.98, lat: 37.57, m2: 10000, cost: [900, 130, 300, 60, 0, 200, 150], dev: [35000, 50000, 65000], other: 1.5, trip: 600, child: 0, mock: true,
    tax: { ssc: [[I, 0.09]], sscDeductible: false, brackets: [[5000, 0], [I, 0.2]] } },
  { id: "bangkok", name: "Bangkok", inName: "Bangkokban", en: "bangkok|thaiföld|thailand", country: "Thaiföld", iso: "764", lon: 100.5, lat: 13.76, m2: 3500, cost: [600, 72, 165, 33, 40, 110, 82], dev: [21000, 30000, 39000], other: 0.3, trip: 550, child: 0, mock: true,
    tax: { ssc: [[I, 0.05]], sscDeductible: false, brackets: [[5000, 0], [I, 0.15]] } },
  { id: "hochiminh", name: "Ho Si Minh-város", inName: "Ho Si Minh-városban", en: "ho chi minh|saigon|vietnam", country: "Vietnám", iso: "704", lon: 106.63, lat: 10.82, m2: 3000, cost: [500, 58, 135, 27, 30, 90, 68], dev: [15400, 22000, 28600], other: 0.17, trip: 600, child: 0, mock: true,
    tax: { ssc: [[I, 0.105]], sscDeductible: false, brackets: [[5000, 0], [I, 0.15]] } },
  { id: "kualalumpur", name: "Kuala Lumpur", inName: "Kuala Lumpurban", en: "kuala lumpur|malajzia|malaysia", country: "Malajzia", iso: "458", lon: 101.69, lat: 3.14, m2: 2200, cost: [600, 65, 150, 30, 40, 100, 75], dev: [21000, 30000, 39000], other: 0.38, trip: 550, child: 0, mock: true,
    tax: { ssc: [[I, 0.11]], sscDeductible: false, brackets: [[3000, 0], [I, 0.2]] } },
  { id: "sydney", name: "Sydney", inName: "Sydney-ben", en: "sydney|ausztrália|australia", country: "Ausztrália", iso: "036", lon: 151.21, lat: -33.87, m2: 12000, cost: [2100, 162, 375, 75, 0, 250, 188], dev: [63000, 90000, 117000], other: 2.57, trip: 800, child: 0, mock: true,
    tax: { ssc: [[I, 0.02]], sscDeductible: false, brackets: [[12000, 0], [40000, 0.16], [97000, 0.3], [I, 0.37]] } },
  { id: "melbourne", name: "Melbourne", inName: "Melbourne-ben", en: "melbourne", country: "Ausztrália", iso: "036", lon: 144.96, lat: -37.81, m2: 9000, cost: [1700, 156, 360, 72, 0, 240, 180], dev: [59500, 85000, 110500], other: 2.39, trip: 800, child: 0, mock: true,
    tax: { ssc: [[I, 0.02]], sscDeductible: false, brackets: [[12000, 0], [40000, 0.16], [97000, 0.3], [I, 0.37]] } },
  { id: "auckland", name: "Auckland", inName: "Aucklandben", en: "auckland|új-zéland|new zealand", country: "Új-Zéland", iso: "554", lon: 174.76, lat: -36.85, m2: 8000, cost: [1500, 156, 360, 72, 0, 240, 180], dev: [49000, 70000, 91000], other: 1.92, trip: 850, child: 0, mock: true,
    tax: { ssc: [[I, 0.016]], sscDeductible: false, brackets: [[10000, 0.105], [45000, 0.175], [I, 0.33]] } },
];

const PRECISE: Record<PreciseCityId, LiveCity> = {
  budapest: {
    id: "budapest", en: "budapest", tripCost: 0, lang: null, name: "Budapest", inName: "Budapesten", country: "Magyarország", iso: "348", abbr: "BP", lon: 19.04, lat: 47.5,
    pricePerM2: 4291, buyCost: 0.04,
    cost: { rent: 564, bills: 60, food: 250, transport: 23, health: 0, fun: 120, flights: 0, other: 137 },
    devSalary: { junior: 21500, mid: 33800, senior: 46000 }, otherFactor: 1,
    childBenefit: 0, childBenefitLabel: "Családi adókedvezmény (a nettóban)",
    quality: { democracy: 6.58, gpiRank: 15, efEpi: 585, electricity: 0.114, liveability: "36." },
  },
  vienna: {
    id: "vienna", en: "vienna|wien|ausztri", tripCost: 60, lang: "german", name: "Bécs", inName: "Bécsben", country: "Ausztria", iso: "040", abbr: "BÉ", lon: 16.37, lat: 48.21,
    pricePerM2: 6711, buyCost: 0.1,
    cost: { rent: 1100, bills: 120, food: 300, transport: 39, health: 0, fun: 200, flights: 30, other: 191 },
    devSalary: { junior: 45000, mid: 62000, senior: 78000 }, otherFactor: 2.1,
    childBenefit: 219, childBenefitLabel: "Familienbeihilfe + Kinderabsetzbetrag",
    quality: { democracy: 8.42, gpiRank: 6, efEpi: 600, electricity: 0.326, liveability: "2." },
  },
  munich: {
    id: "munich", en: "munich|münchen|bajor", tripCost: 80, lang: "german", name: "München", inName: "Münchenben", country: "Németország", iso: "276", abbr: "MÜ", lon: 11.58, lat: 48.14,
    pricePerM2: 11200, buyCost: 0.1,
    cost: { rent: 1450, bills: 130, food: 320, transport: 63, health: 0, fun: 220, flights: 40, other: 217 },
    devSalary: { junior: 52000, mid: 70000, senior: 88000 }, otherFactor: 2.4,
    childBenefit: 259, childBenefitLabel: "Kindergeld",
    quality: { democracy: 8.73, gpiRank: 28, efEpi: 598, electricity: 0.362, liveability: "—" },
  },
  amsterdam: {
    id: "amsterdam", en: "amsterdam|holland", tripCost: 100, lang: "english", name: "Amszterdam", inName: "Amszterdamban", country: "Hollandia", iso: "528", abbr: "AM", lon: 4.9, lat: 52.37,
    pricePerM2: 8650, buyCost: 0.04,
    cost: { rent: 1650, bills: 140, food: 330, transport: 107, health: 160, fun: 230, flights: 50, other: 33 },
    devSalary: { junior: 50000, mid: 68000, senior: 86000 }, otherFactor: 2.3,
    childBenefit: 110, childBenefitLabel: "Kinderbijslag (becsült)",
    quality: { democracy: 8.93, gpiRank: 17, efEpi: 636, electricity: null, liveability: "—" },
  },
};

export const LIVE_CITIES = {
  ...PRECISE,
  ...Object.fromEntries([...APPROX_LIST, ...MOCK_LIST].map((c) => [c.id, approx(c)])),
} as Record<LiveCityId, LiveCity>;

/** Adatszint: pontos motor + ellenőrzött költések / forrással ellenőrzött / közelítő / demó */
export type Tier = "precise" | "verified" | "approx" | "mock";
export const tierOf = (id: LiveCityId): Tier => {
  const c = LIVE_CITIES[id];
  return !c.approx ? "precise" : c.verified ? "verified" : c.mock ? "mock" : "approx";
};
export const TIER_LABEL: Record<Tier, string> = { precise: "Ellenőrzött adat", verified: "Forrással ellenőrzött", approx: "Közelítő adat", mock: "Demó adat" };
export const TIER_GRADE: Record<Tier, Grade> = { precise: "A", verified: "B", approx: "D", mock: "D" };

export const ALL_LIVE = Object.keys(LIVE_CITIES) as LiveCityId[];
export const ABROAD = ALL_LIVE.filter((id) => id !== "budapest");
/** valós (nem demó) külföldi városok: Európa */
export const EUROPE_ABROAD = ABROAD.filter((id) => !LIVE_CITIES[id].mock);
/** ábécérendben, választólistákhoz */
export const ABROAD_SORTED = [...ABROAD].sort((a, b) => LIVE_CITIES[a].name.localeCompare(LIVE_CITIES[b].name, "hu"));
export const isLiveCity = (s: unknown): s is LiveCityId => typeof s === "string" && s in LIVE_CITIES;

export const COST_CATS: { id: CostCat; label: string; src: string; grade: Grade }[] = [
  { id: "rent", label: "Lakhatás", src: "Albérlet: 1 hálószobás átlag m²-re vetítve (Eurostat, Pararius, KSH); saját: hitelkamat 4,5% + 1% fenntartás", grade: "B" },
  { id: "bills", label: "Rezsi", src: "Eurostat áram- és gázár 2026 H1 × becsült fogyasztás, m² szerint", grade: "C" },
  { id: "food", label: "Bevásárlás", src: "Becslés; Eurostat élelmiszer-árszinttel pontosítandó", grade: "D" },
  { id: "transport", label: "Közlekedés", src: "Havi bérlet: BKK, Wiener Linien, Deutschlandticket, GVB", grade: "B" },
  { id: "health", label: "Egészségbiztosítás", src: "AT, DE: a járulékban; NL: kötelező alapbiztosítás, becsült", grade: "D" },
  { id: "fun", label: "Szórakozás, sport", src: "Saját becslés", grade: "D" },
  { id: "flights", label: "Hazautak", src: "Távolság alapján: 50 € + 0,07 €/km oda-vissza, havi átlag", grade: "D" },
  { id: "other", label: "Egyéb", src: "Saját becslés", grade: "D" },
];

/** Városnév a szövegben (magyar tő, angol/helyi név). Az utolsó találat nyer. */
const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const CITY_PATTERNS: [RegExp, LiveCityId][] = ALL_LIVE.map((id) => {
  const c = LIVE_CITIES[id];
  const stem = c.name.toLowerCase().replace(/[aeoó]$/, "");
  const words = [stem, ...c.en.split("|")].filter((w) => w.length >= 3).map(esc);
  return [new RegExp(`(^|[^a-záéíóöőúüű])(${words.join("|")})`, "i"), id];
});
export function findCity(text: string): LiveCityId | undefined {
  const t = text.toLowerCase();
  let found: { id: LiveCityId; at: number } | undefined;
  for (const [re, id] of CITY_PATTERNS) {
    const m = t.match(re);
    if (m && m.index !== undefined && (!found || m.index >= found.at)) found = { id, at: m.index };
  }
  return found?.id;
}
/** AI-promptokhoz: id = név lista */
export const CITY_ID_LIST = ALL_LIVE.map((id) => `${id} (${LIVE_CITIES[id].name})`).join(", ");
