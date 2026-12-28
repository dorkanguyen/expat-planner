import type { ApproxTax } from "../sim/tax";
import { AVG_WAGE, PLI, PLI_YEAR } from "./eurostat";
import { LIVING_FACTS, TAX_BY_ISO, fact } from "../facts";
import { XLSX_HUF_PER_EUR, xlsxCity, xlsxComplete, xlsxMonthly, type XlsxCity } from "./eurostatCities";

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
  | "riodejaneiro"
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
  | "auckland"
  | "porto"
  | "braga"
  | "coimbra"
  | "faro"
  | "funchal"
  | "aveiro"
  | "rome"
  | "turin"
  | "bologna"
  | "florence"
  | "naples"
  | "genoa"
  | "lyon"
  | "toulouse"
  | "bordeaux"
  | "nantes"
  | "lille"
  | "nice"
  | "montpellier"
  | "rennes"
  | "cologne"
  | "stuttgart"
  | "dresden"
  | "espoo"
  | "tampere"
  | "turku"
  | "bergen"
  | "trondheim"
  | "rijeka";
export type LiveCityId = PreciseCityId | ApproxCityId;
export type CostCat = "rent" | "bills" | "food" | "transport" | "health" | "fun" | "flights" | "other";

export const FX_EUR_HUF = XLSX_HUF_PER_EUR; // Eurostat 2025 average HUF/€ (ert_bil_eur_a), from the Eurostat-only city database
/** KSH 2026 Jan–Aug average gross earnings (full-time), rounded; other cities' average wage = this × otherFactor */
export const HU_AVG_GROSS_HUF = 760_000;

export interface Quality { democracy: number; gpiRank: number; efEpi: number | null; electricity: number | null; liveability: string }

export interface LiveCity {
  id: LiveCityId;
  /** English / local / Hungarian name variants for text matching, separated by | */
  en: string;
  name: string;
  /** locative form: "in Vienna" */
  inName: string;
  country: string;
  iso: string; // world-atlas numeric ISO code (Kosovo: XK)
  abbr: string;
  lon: number;
  lat: number;
  /** new-build price €/m² */
  pricePerM2: number;
  /** purchase transaction cost ratio (estimated) */
  buyCost: number;
  /** monthly costs by category, EUR, single person, 1-bedroom rental */
  cost: Record<CostCat, number>;
  /** developer gross median (annual EUR) by level */
  devSalary: { junior: number; mid: number; senior: number };
  /** non-developers: multiple of the Hungarian gross (estimated) */
  otherFactor: number;
  /** average return trip home, EUR (estimated) */
  tripCost: number;
  /** local working language */
  /** working language; null = the local language (only natives count as fluent) */
  lang: "german" | "english" | null;
  /** local monthly benefit per child (EUR) */
  childBenefit: number;
  childBenefitLabel: string;
  /** only for the 4 precise cities */
  quality?: Quality;
  /** approximate data (estimated tax model and costs) */
  approx?: boolean;
  tax?: ApproxTax;
  /** important note shown on the city page */
  note?: string;
  /** source-checked data (tax, rent, salary) */
  verified?: Verified;
  /** non-European demo city: illustrative, not a real calculation */
  mock?: boolean;
  /** groceries, leisure and other are scaled from Budapest by Eurostat price levels (no own-country spending data) */
  eurostat?: boolean;
  /** groceries, leisure, other and energy are the country's own average spending (Eurostat nama_10_cp18), this year */
  spendingYear?: number;
  /** energy also comes from the spending fact (Switzerland publishes no energy figure) */
  spendingBills?: boolean;
  /** the city's row in the Eurostat-only city database (eurostatCities.ts): pay, net pay, rent, spending, growth */
  xlsx?: XlsxCity;
}

export interface Sourced { src: string; grade: Grade }
export interface Verified { tax: Sourced; rent: Sourced; salary: Sourced }

// ---------- Approximate-data cities (hackathon estimates, to be verified) ----------
const I = Infinity;
type Costs7 = [rent: number, bills: number, food: number, transport: number, health: number, fun: number, other: number];
interface ApproxIn {
  id: ApproxCityId; name: string; inName: string; en: string; country: string; iso: string; lon: number; lat: number;
  m2: number; buy?: number; cost: Costs7; dev: [number, number, number]; other: number; trip: number;
  lang?: LiveCity["lang"]; child: number; tax: ApproxTax; note?: string; verified?: Verified; mock?: boolean;
}
/** Working language when a city does not set one: English where offices mostly work in English, else the local language (null). */
const ENGLISH_AT_WORK = new Set([
  "United Kingdom", "Ireland", "Malta", "Cyprus", "Netherlands", "Denmark", "Sweden", "Norway", "Finland", "Iceland", "Estonia", "Luxembourg",
  "USA", "Canada", "Australia", "New Zealand", "Singapore", "China (Hong Kong)", "United Arab Emirates", "India", "South Africa", "Nigeria", "Kenya",
]);
const GERMAN_AT_WORK = new Set(["Germany", "Austria", "Switzerland", "Liechtenstein"]);
const defaultLang = (country: string): LiveCity["lang"] => (ENGLISH_AT_WORK.has(country) ? "english" : GERMAN_AT_WORK.has(country) ? "german" : null);
const approx = (c: ApproxIn): LiveCity => ({
  id: c.id, en: c.en, name: c.name, inName: c.inName, country: c.country, iso: c.iso, abbr: c.name.slice(0, 2).toUpperCase(),
  lon: c.lon, lat: c.lat, pricePerM2: c.m2, buyCost: c.buy ?? 0.06,
  cost: { rent: c.cost[0], bills: c.cost[1], food: c.cost[2], transport: c.cost[3], health: c.cost[4], fun: c.cost[5], flights: Math.round((c.trip * 6) / 12), other: c.cost[6] },
  devSalary: { junior: c.dev[0], mid: c.dev[1], senior: c.dev[2] }, otherFactor: c.other, tripCost: c.trip,
  lang: c.lang !== undefined ? c.lang : defaultLang(c.country), childBenefit: c.child, childBenefitLabel: "Local child benefit (estimated)",
  approx: true, tax: c.tax, note: c.note, verified: c.verified, mock: c.mock,
});

const APPROX_LIST: ApproxIn[] = [
  { id: "berlin", name: "Berlin", inName: "in Berlin", en: "berlin", country: "Germany", iso: "276", lon: 13.4, lat: 52.52, m2: 7500, buy: 0.1, cost: [820, 120, 300, 63, 0, 200, 160], dev: [57000, 75000, 100000], other: 2.3, trip: 70, lang: "german", child: 259,
    tax: { ssc: [[I, 0.21]], brackets: [[I, 0]] }, // the German engine handles this; fallback only
    verified: {
      tax: { src: "Exact German engine (§32a EStG, 2026)", grade: "A" },
      rent: { src: "IBB Wohnungsmarktbericht: €15.78/m² asking rent (2025) × 45 m² + service charges", grade: "B" },
      salary: { src: "Euro Top Tech, Berlin, 101 data points (Dec 2026); junior estimated", grade: "C" } } },
  { id: "brussels", name: "Brussels", inName: "in Brussels", en: "brussels|bruxelles|brüsszel", country: "Belgium", iso: "056", lon: 4.35, lat: 50.85, m2: 4200, buy: 0.13, cost: [1100, 150, 350, 49, 0, 200, 150], dev: [42000, 58000, 75000], other: 2.6, trip: 100, child: 180,
    tax: { ssc: [[I, 0.1307]], deduction: 5750, brackets: [[15820, 0.25], [27920, 0.4], [48320, 0.45], [I, 0.5]], credit: 2727, surcharge: 0.07 } },
  { id: "sofia", name: "Sofia", inName: "in Sofia", en: "sofia|szófi", country: "Bulgaria", iso: "100", lon: 23.32, lat: 42.7, m2: 2000, cost: [550, 110, 230, 26, 0, 120, 90], dev: [20000, 33000, 48000], other: 0.7, trip: 80, child: 30,
    tax: { ssc: [[25300, 0.1378], [I, 0]], brackets: [[I, 0.1]] } },
  { id: "zagreb", name: "Zagreb", inName: "in Zagreb", en: "zagreb|zágráb", country: "Croatia", iso: "191", lon: 15.98, lat: 45.81, m2: 3200, cost: [650, 130, 260, 40, 0, 140, 100], dev: [20000, 30000, 42000], other: 1.0, trip: 50, child: 50,
    tax: { ssc: [[I, 0.2]], deduction: 7200, brackets: [[60000, 0.23], [I, 0.33]] } },
  { id: "nicosia", name: "Nicosia", inName: "in Nicosia", en: "nicosia|cyprus|ciprus", country: "Cyprus", iso: "196", lon: 33.38, lat: 35.17, m2: 2600, cost: [850, 160, 300, 40, 0, 170, 110], dev: [25000, 38000, 55000], other: 1.3, trip: 150, child: 40,
    tax: { ssc: [[66000, 0.1145], [I, 0.0265]], brackets: [[22000, 0], [32000, 0.2], [42000, 0.25], [72000, 0.3], [I, 0.35]] } },
  { id: "prague", name: "Prague", inName: "in Prague", en: "prague|praha|prág", country: "Czechia", iso: "203", lon: 14.42, lat: 50.08, m2: 6500, cost: [1025, 170, 280, 22, 0, 160, 120], dev: [47000, 62000, 77400], other: 1.15, trip: 50, child: 0,
    tax: { ssc: [[I, 0.116]], sscDeductible: false, brackets: [[72300, 0.15], [I, 0.23]], credit: 1265 },
    verified: {
      tax: { src: "PwC / KPMG 2026: 15% up to 1,762,812 Kč (36× average wage), 23% above, contributions 11.6%, tax credit 30,840 Kč; 1 Kč = €0.041", grade: "A" },
      rent: { src: "Investropa: 1-bedroom average approx. 25,000 Kč/month (2026)", grade: "C" },
      salary: { src: "Euro Top Tech, Prague, 19 data points (Dec 2026); junior and mid estimated", grade: "C" } } },
  { id: "copenhagen", name: "Copenhagen", inName: "in Copenhagen", en: "copenhagen|københavn|koppenhág", country: "Denmark", iso: "208", lon: 12.57, lat: 55.68, m2: 7500, cost: [1990, 130, 380, 60, 0, 250, 180], dev: [80100, 85100, 109100], other: 3.2, trip: 110, child: 160,
    tax: { ssc: [[I, 0.08]], deduction: 7250, brackets: [[78670, 0.354], [96990, 0.429], [I, 0.504]], credit: 1985 },
    verified: {
      tax: { src: "Skattestyrelsen 2026: AM-bidrag 8%, bundskat 12.01%, kommuneskat 23.39% (kk.dk), mellemskat and topskat 7.5%, personfradrag 54,100 kr, beskæftigelsesfradrag max 63,300 kr; 1 kr = €0.134", grade: "A" },
      rent: { src: "Bolighub: 2-room flat median asking rent 14,850 kr/month (2026)", grade: "B" },
      salary: { src: "Euro Top Tech, Copenhagen, 45 data points (Dec 2026)", grade: "C" } } },
  { id: "tallinn", name: "Tallinn", inName: "in Tallinn", en: "tallinn", country: "Estonia", iso: "233", lon: 24.75, lat: 59.44, m2: 3500, cost: [700, 150, 280, 0, 0, 160, 110], dev: [28000, 42000, 58000], other: 1.2, trip: 140, child: 80,
    tax: { ssc: [[I, 0.036]], deduction: 8400, brackets: [[I, 0.22]] } },
  { id: "helsinki", name: "Helsinki", inName: "in Helsinki", en: "helsinki", country: "Finland", iso: "246", lon: 24.94, lat: 60.17, m2: 6000, cost: [1050, 70, 330, 64, 0, 210, 150], dev: [40000, 55000, 70000], other: 2.4, trip: 140, child: 95,
    tax: { ssc: [[I, 0.095]], brackets: [[20000, 0.18], [35000, 0.3], [60000, 0.38], [I, 0.44]] } },
  { id: "paris", name: "Paris", inName: "in Paris", en: "paris|párizs", country: "France", iso: "250", lon: 2.35, lat: 48.86, m2: 11000, buy: 0.08, cost: [1330, 140, 350, 88, 30, 230, 170], dev: [62500, 80000, 96000], other: 2.3, trip: 120, child: 35,
    tax: { ssc: [[I, 0.23]], sscDeductible: 0.874, deductionPct: 0.1, brackets: [[11600, 0], [29579, 0.11], [84577, 0.3], [181917, 0.41], [I, 0.45]] },
    verified: {
      tax: { src: "service-public.gouv.fr 2026: 0/11/30/41/45% bands; employee contributions approx. 23% (salary calculators); 10% expense allowance", grade: "B" },
      rent: { src: "Studapart: 2-room (T2) average €1,330/month (2026)", grade: "C" },
      salary: { src: "Euro Top Tech, Paris, 37 data points (Dec 2026)", grade: "C" } } },
  { id: "athens", name: "Athens", inName: "in Athens", en: "athens|athén", country: "Greece", iso: "300", lon: 23.73, lat: 37.98, m2: 3200, cost: [600, 130, 280, 30, 0, 150, 100], dev: [18000, 28000, 40000], other: 0.95, trip: 130, child: 30,
    tax: { ssc: [[I, 0.1387]], brackets: [[10000, 0.09], [20000, 0.22], [30000, 0.28], [40000, 0.36], [I, 0.44]], credit: 777 } },
  { id: "dublin", name: "Dublin", inName: "in Dublin", en: "dublin|írország|ireland", country: "Ireland", iso: "372", lon: -6.26, lat: 53.35, m2: 6500, cost: [2027, 150, 350, 100, 40, 240, 170], dev: [99600, 131000, 164000], other: 2.8, trip: 140, child: 140,
    tax: { ssc: [[12012, 0.047], [28700, 0.062], [70044, 0.072], [I, 0.122]], sscDeductible: false, brackets: [[44000, 0.2], [I, 0.4]], credit: 4000 },
    verified: {
      tax: { src: "Budget 2026 (gov.ie, KPMG): 20% up to €44,000, 40% above, €4,000 credits; USC 0.5/2/3/8%; PRSI 4.2%", grade: "A" },
      rent: { src: "Daft.ie: city-centre 1-bedroom €2,027/month (2026 Q3)", grade: "B" },
      salary: { src: "Euro Top Tech, Dublin, 23 data points (Dec 2026); junior and senior estimated", grade: "C" } } },
  { id: "milan", name: "Milan", inName: "in Milan", en: "milan|milano|olaszország|italy|milán", country: "Italy", iso: "380", lon: 9.19, lat: 45.46, m2: 6000, cost: [1200, 140, 320, 39, 0, 200, 150], dev: [30000, 42000, 58000], other: 1.7, trip: 100, child: 60,
    tax: { ssc: [[I, 0.0919]], brackets: [[28000, 0.253], [50000, 0.353], [I, 0.453]], credit: 1200 } },
  { id: "riga", name: "Riga", inName: "in Riga", en: "riga", country: "Latvia", iso: "428", lon: 24.11, lat: 56.95, m2: 2300, cost: [550, 160, 250, 50, 0, 130, 90], dev: [22000, 35000, 50000], other: 0.9, trip: 120, child: 25,
    tax: { ssc: [[I, 0.105]], deduction: 6120, brackets: [[105300, 0.255], [I, 0.33]] } },
  { id: "vilnius", name: "Vilnius", inName: "in Vilnius", en: "vilnius", country: "Lithuania", iso: "440", lon: 25.28, lat: 54.69, m2: 2900, cost: [700, 140, 260, 30, 0, 140, 100], dev: [24000, 38000, 54000], other: 1.1, trip: 110, child: 70,
    tax: { ssc: [[I, 0.195]], sscDeductible: false, deduction: 3000, brackets: [[114000, 0.2], [I, 0.32]] } },
  { id: "luxembourg", name: "Luxembourg", inName: "in Luxembourg", en: "luxembourg|luxemburg", country: "Luxembourg", iso: "442", lon: 6.13, lat: 49.61, m2: 11500, buy: 0.07, cost: [1700, 150, 380, 0, 0, 250, 180], dev: [50000, 68000, 88000], other: 3.3, trip: 120, child: 300,
    tax: { ssc: [[I, 0.1245]], brackets: [[12400, 0], [22000, 0.12], [35000, 0.22], [50000, 0.32], [110000, 0.4], [I, 0.42]] } },
  { id: "valletta", name: "Valletta", inName: "in Valletta", en: "valletta|malta|málta", country: "Malta", iso: "470", lon: 14.51, lat: 35.9, m2: 4000, cost: [1000, 110, 300, 0, 0, 180, 120], dev: [28000, 40000, 55000], other: 1.3, trip: 130, child: 40,
    tax: { ssc: [[32000, 0.1], [I, 0]], sscDeductible: false, brackets: [[9100, 0], [14500, 0.15], [60000, 0.25], [I, 0.35]] } },
  { id: "warsaw", name: "Warsaw", inName: "in Warsaw", en: "warsaw|warszawa|vars", country: "Poland", iso: "616", lon: 21.01, lat: 52.23, m2: 4500, cost: [790, 150, 260, 25, 0, 150, 110], dev: [63500, 83500, 100000], other: 1.0, trip: 80, child: 190,
    tax: { ssc: [[I, 0.2148]], sscDeductible: 0.638, deduction: 705, brackets: [[28200, 0.12], [I, 0.32]], credit: 846 },
    verified: {
      tax: { src: "PwC 2026: 12% up to 120,000 zł, 32% above, 30,000 zł tax-free; ZUS 13.71%, health 9% (not deductible); 1 zł = €0.235", grade: "A" },
      rent: { src: "Otodom Analytics: studio approx. 2,960 zł/month (Apr 2026) + service charge", grade: "C" },
      salary: { src: "Euro Top Tech, Warsaw, 54 data points (Dec 2026); junior estimated", grade: "C" } } },
  { id: "lisbon", name: "Lisbon", inName: "in Lisbon", en: "lisbon|lisboa|lisszabon", country: "Portugal", iso: "620", lon: -9.14, lat: 38.72, m2: 5500, cost: [1200, 110, 280, 40, 0, 170, 120], dev: [22000, 34000, 50000], other: 0.95, trip: 150, child: 40,
    tax: { ssc: [[I, 0.11]], brackets: [[8059, 0.125], [12160, 0.16], [17233, 0.215], [22306, 0.244], [28400, 0.314], [41629, 0.349], [44987, 0.431], [83696, 0.446], [I, 0.48]] } },
  { id: "bucharest", name: "Bucharest", inName: "in Bucharest", en: "bucharest|bucurești|bukarest", country: "Romania", iso: "642", lon: 26.1, lat: 44.43, m2: 2200, cost: [600, 120, 240, 18, 0, 130, 90], dev: [18000, 32000, 48000], other: 0.8, trip: 70, child: 50,
    tax: { ssc: [[I, 0.35]], brackets: [[I, 0.1]] } },
  { id: "bratislava", name: "Bratislava", inName: "in Bratislava", en: "bratislava|pozsony", country: "Slovakia", iso: "703", lon: 17.11, lat: 48.15, m2: 4200, cost: [910, 160, 280, 28, 0, 140, 110], dev: [25400, 33400, 41800], other: 0.95, trip: 30, child: 60,
    tax: { ssc: [[I, 0.144]], deduction: 5966.73, deductionPhaseOut: { above: 26083.13, cap: 14661.11, divisor: 3 }, brackets: [[43983, 0.19], [60349, 0.25], [75010, 0.3], [I, 0.35]] },
    verified: {
      tax: { src: "Financial Administration / PwC 2026: 19/25/30/35% bands, tax-free allowance €5,966.73 (tapering), contributions 9.4% + health 5%", grade: "A" },
      rent: { src: "Investropa: 1-bedroom approx. €900–925/month (2026)", grade: "C" },
      salary: { src: "Talentup: backend developer base salary €33,400 (no Euro Top Tech data); junior and senior estimated", grade: "C" } } },
  { id: "ljubljana", name: "Ljubljana", inName: "in Ljubljana", en: "ljubljana", country: "Slovenia", iso: "705", lon: 14.51, lat: 46.06, m2: 5000, cost: [850, 140, 300, 37, 35, 160, 110], dev: [25000, 38000, 52000], other: 1.3, trip: 50, child: 70,
    tax: { ssc: [[I, 0.221]], deduction: 5260, brackets: [[9210, 0.16], [27089, 0.26], [54178, 0.33], [78016, 0.39], [I, 0.5]] } },
  { id: "madrid", name: "Madrid", inName: "in Madrid", en: "madrid|spanyol|spain", country: "Spain", iso: "724", lon: -3.7, lat: 40.42, m2: 5500, buy: 0.08, cost: [1250, 110, 280, 55, 0, 190, 130], dev: [28000, 40000, 55000], other: 1.4, trip: 130, child: 0,
    tax: { ssc: [[58900, 0.0647], [I, 0]], deduction: 2000, brackets: [[12450, 0.18], [20200, 0.232], [35200, 0.283], [60000, 0.372], [300000, 0.45], [I, 0.47]], credit: 999 } },
  { id: "stockholm", name: "Stockholm", inName: "in Stockholm", en: "stockholm", country: "Sweden", iso: "752", lon: 18.07, lat: 59.33, m2: 8000, cost: [1000, 70, 350, 105, 0, 220, 160], dev: [46200, 60800, 76000], other: 2.2, trip: 120, child: 115,
    tax: { ssc: [[I, 0]], deduction: 1583, brackets: [[58513, 0.297], [I, 0.497]], credit: 4836 },
    verified: {
      tax: { src: "Skatteverket 2026: state tax 20% above 643,000 kr taxable income, jobbskatteavdrag 53,147 kr, grundavdrag 17,400 kr; Stockholm municipal tax approx. 29.7% (unofficial); 1 kr = €0.091", grade: "C" },
      rent: { src: "Dagens PS: sublet 1-room approx. 11,000 kr/month (unconfirmed)", grade: "D" },
      salary: { src: "Euro Top Tech, Stockholm, 19 data points (Dec 2026); junior and mid estimated", grade: "C" } } },
  { id: "london", name: "London", inName: "in London", en: "london|uk|anglia", country: "United Kingdom", iso: "826", lon: -0.13, lat: 51.51, m2: 12000, buy: 0.05, cost: [2060, 180, 350, 200, 0, 260, 190], dev: [91000, 120000, 155800], other: 2.6, trip: 120, child: 130,
    tax: { ssc: [[14581, 0], [58313, 0.08], [I, 0.02]], sscDeductible: false, brackets: [[14581, 0], [58313, 0.2], [145162, 0.4], [I, 0.45]] },
    verified: {
      tax: { src: "GOV.UK / LITRG 2025/26: £12,570 tax-free, 20/40/45% (£50,270 / £125,140), NI 8% / 2%; £1 = €1.16", grade: "A" },
      rent: { src: "ONS: London 1-bedroom average £1,774/month (Oct 2026)", grade: "B" },
      salary: { src: "Euro Top Tech, London, 55 data points (Dec 2026); junior estimated", grade: "C" } },
    note: "Post-Brexit you need a visa (Skilled Worker). Above £100,000 the personal allowance tapers away; this is not modelled." },
  { id: "zurich", name: "Zurich", inName: "in Zurich", en: "zurich|zürich|svájc|switzerland", country: "Switzerland", iso: "756", lon: 8.54, lat: 47.37, m2: 16000, buy: 0.04, cost: [2313, 180, 550, 95, 400, 330, 230], dev: [101500, 133500, 151000], other: 4.5, trip: 90, lang: "german", child: 200,
    tax: { ssc: [[I, 0.103]], brackets: [[20000, 0.03], [40000, 0.09], [70000, 0.15], [120000, 0.22], [I, 0.27]] },
    verified: {
      tax: { src: "City of Zurich, single, 2026: bands calibrated so CHF 100,000 pays approx. CHF 11,900 tax plus 10.3% contributions (salary calculator)", grade: "C" },
      rent: { src: "Global Property Guide: 1-bedroom €2,313/month", grade: "B" },
      salary: { src: "Euro Top Tech, Zurich, 60 data points (Dec 2026); junior estimated", grade: "C" } } },
  { id: "oslo", name: "Oslo", inName: "in Oslo", en: "oslo|norvégia|norway", country: "Norway", iso: "578", lon: 10.75, lat: 59.91, m2: 9000, buy: 0.03, cost: [1500, 140, 450, 90, 0, 280, 190], dev: [55000, 72000, 90000], other: 3.3, trip: 140, child: 150,
    tax: { ssc: [[I, 0.078]], sscDeductible: false, deduction: 17100, brackets: [[900, 0.22], [8000, 0.237], [41000, 0.26], [63000, 0.357], [88000, 0.387], [I, 0.397]] } },
  { id: "reykjavik", name: "Reykjavík", inName: "in Reykjavík", en: "reykjavik|izland|iceland|reykjavík", country: "Iceland", iso: "352", lon: -21.94, lat: 64.15, m2: 5500, buy: 0.02, cost: [1600, 90, 480, 70, 0, 280, 190], dev: [50000, 65000, 80000], other: 3.2, trip: 250, child: 50,
    tax: { ssc: [[I, 0.04]], brackets: [[39600, 0.3149], [110000, 0.3799], [I, 0.4629]], credit: 5760 } },
  { id: "belgrade", name: "Belgrade", inName: "in Belgrade", en: "belgrade|beograd|belgrád", country: "Serbia", iso: "688", lon: 20.46, lat: 44.82, m2: 3000, cost: [650, 120, 250, 25, 0, 130, 90], dev: [18000, 32000, 48000], other: 0.6, trip: 50, child: 30,
    tax: { ssc: [[I, 0.199]], sscDeductible: false, deduction: 2600, brackets: [[I, 0.1]] } },
  { id: "sarajevo", name: "Sarajevo", inName: "in Sarajevo", en: "sarajevo|bosznia|szarajev", country: "Bosnia and Herzegovina", iso: "070", lon: 18.41, lat: 43.86, m2: 2000, cost: [450, 110, 220, 30, 0, 100, 70], dev: [14000, 24000, 36000], other: 0.5, trip: 80, child: 20,
    tax: { ssc: [[I, 0.31]], deduction: 1840, brackets: [[I, 0.1]] } },
  { id: "podgorica", name: "Podgorica", inName: "in Podgorica", en: "podgorica|montenegr", country: "Montenegro", iso: "499", lon: 19.26, lat: 42.44, m2: 2200, cost: [500, 100, 240, 25, 0, 110, 80], dev: [14000, 24000, 34000], other: 0.6, trip: 100, child: 30,
    tax: { ssc: [[I, 0.105]], sscDeductible: false, brackets: [[8400, 0], [12000, 0.09], [I, 0.15]] } },
  { id: "skopje", name: "Skopje", inName: "in Skopje", en: "skopje|macedón|szkopj", country: "North Macedonia", iso: "807", lon: 21.43, lat: 42.0, m2: 1600, cost: [400, 100, 210, 20, 0, 100, 70], dev: [14000, 24000, 36000], other: 0.5, trip: 90, child: 20,
    tax: { ssc: [[I, 0.28]], deduction: 2000, brackets: [[I, 0.1]] } },
  { id: "tirana", name: "Tirana", inName: "in Tirana", en: "tirana|albán", country: "Albania", iso: "008", lon: 19.82, lat: 41.33, m2: 2000, cost: [500, 100, 220, 15, 0, 110, 80], dev: [12000, 22000, 34000], other: 0.4, trip: 100, child: 10,
    tax: { ssc: [[I, 0.112]], sscDeductible: false, brackets: [[6000, 0], [24000, 0.13], [I, 0.23]] } },
  { id: "pristina", name: "Pristina", inName: "in Pristina", en: "pristina|prishtina|koszovó|kosovo", country: "Kosovo", iso: "XK", lon: 21.17, lat: 42.67, m2: 1500, cost: [400, 100, 200, 15, 0, 90, 70], dev: [10000, 18000, 28000], other: 0.4, trip: 100, child: 10,
    tax: { ssc: [[I, 0.05]], brackets: [[3000, 0], [5400, 0.08], [I, 0.1]] } },
  { id: "chisinau", name: "Chișinău", inName: "in Chișinău", en: "chisinau|chișinău|kisinyov|moldov", country: "Moldova", iso: "498", lon: 28.86, lat: 47.01, m2: 1200, cost: [400, 110, 200, 10, 0, 90, 70], dev: [12000, 22000, 34000], other: 0.4, trip: 90, child: 15,
    tax: { ssc: [[I, 0.09]], sscDeductible: false, deduction: 1500, brackets: [[I, 0.12]] } },
  { id: "kyiv", name: "Kyiv", inName: "in Kyiv", en: "kyiv|kiev|kijev|ukrajn", country: "Ukraine", iso: "804", lon: 30.52, lat: 50.45, m2: 1800, cost: [600, 90, 220, 15, 0, 110, 80], dev: [18000, 36000, 55000], other: 0.35, trip: 80, child: 0,
    tax: { ssc: [[I, 0]], brackets: [[I, 0.23]] },
    note: "Active war: the numbers are indicative only; security risk is not modelled." },
];

/** Non-European demo cities: illustrative rounded estimates so the world map is complete. Not a real calculation. */
const MOCK_LIST: ApproxIn[] = [
  { id: "newyork", name: "New York", inName: "in New York", en: "new york|nyc", country: "USA", iso: "840", lon: -74.0, lat: 40.71, m2: 15000, cost: [3600, 188, 435, 87, 320, 290, 218], dev: [98000, 140000, 182000], other: 3.21, trip: 450, child: 0, mock: true,
    tax: { ssc: [[I, 0.0765]], sscDeductible: false, brackets: [[14600, 0], [74600, 0.2], [I, 0.34]] } },
  { id: "sanfrancisco", name: "San Francisco", inName: "in San Francisco", en: "san francisco|bay area|szilícium", country: "USA", iso: "840", lon: -122.42, lat: 37.77, m2: 13000, cost: [3200, 182, 420, 84, 320, 280, 210], dev: [115500, 165000, 214500], other: 3.63, trip: 500, child: 0, mock: true,
    tax: { ssc: [[I, 0.0765]], sscDeductible: false, brackets: [[14600, 0], [74600, 0.19], [I, 0.36]] } },
  { id: "seattle", name: "Seattle", inName: "in Seattle", en: "seattle", country: "USA", iso: "840", lon: -122.33, lat: 47.61, m2: 8500, cost: [2300, 169, 390, 78, 300, 260, 195], dev: [105000, 150000, 195000], other: 3.34, trip: 500, child: 0, mock: true,
    tax: { ssc: [[I, 0.0765]], sscDeductible: false, brackets: [[14600, 0], [74600, 0.12], [I, 0.27]] } },
  { id: "toronto", name: "Toronto", inName: "in Toronto", en: "toronto|kanada|canada", country: "Canada", iso: "124", lon: -79.38, lat: 43.65, m2: 9000, cost: [1800, 150, 345, 69, 0, 230, 172], dev: [52500, 75000, 97500], other: 2.14, trip: 400, child: 0,
    tax: { ssc: [[I, 0.07]], sscDeductible: false, brackets: [[11000, 0], [51000, 0.2], [96000, 0.3], [I, 0.43]] } },
  { id: "vancouver", name: "Vancouver", inName: "in Vancouver", en: "vancouver", country: "Canada", iso: "124", lon: -123.12, lat: 49.28, m2: 10000, cost: [1900, 150, 345, 69, 0, 230, 172], dev: [54600, 78000, 101400], other: 2.14, trip: 450, child: 0,
    tax: { ssc: [[I, 0.07]], sscDeductible: false, brackets: [[11000, 0], [51000, 0.2], [96000, 0.3], [I, 0.43]] } },
  { id: "mexicocity", name: "Mexico City", inName: "in Mexico City", en: "mexico city|mexikó|mexico|mexikóváros", country: "Mexico", iso: "484", lon: -99.13, lat: 19.43, m2: 2500, cost: [900, 78, 180, 36, 60, 120, 90], dev: [26600, 38000, 49400], other: 0.38, trip: 450, child: 0,
    tax: { ssc: [[I, 0.03]], sscDeductible: false, brackets: [[8000, 0.1], [30000, 0.21], [I, 0.3]] } },
  { id: "saopaulo", name: "São Paulo", inName: "in São Paulo", en: "são paulo|sao paulo|brazil|brazília", country: "Brazil", iso: "076", lon: -46.63, lat: -23.55, m2: 2200, cost: [600, 72, 165, 33, 60, 110, 82], dev: [21000, 30000, 39000], other: 0.38, trip: 550, child: 0,
    tax: { ssc: [[I, 0.11]], sscDeductible: false, brackets: [[5000, 0], [I, 0.275]] } },
  // estimated fields (cost basket, salaries, trip) copied from São Paulo, same country
  { id: "riodejaneiro", name: "Rio de Janeiro", inName: "in Rio de Janeiro", en: "rio de janeiro", country: "Brazil", iso: "076", lon: -43.17, lat: -22.91, m2: 2200, cost: [600, 72, 165, 33, 60, 110, 82], dev: [21000, 30000, 39000], other: 0.38, trip: 550, child: 0,
    tax: { ssc: [[I, 0.11]], sscDeductible: false, brackets: [[5000, 0], [I, 0.275]] } },
  { id: "buenosaires", name: "Buenos Aires", inName: "in Buenos Aires", en: "buenos aires|argentin", country: "Argentina", iso: "032", lon: -58.38, lat: -34.6, m2: 2600, cost: [550, 72, 165, 33, 60, 110, 82], dev: [19600, 28000, 36400], other: 0.34, trip: 600, child: 0,
    tax: { ssc: [[I, 0.17]], sscDeductible: false, brackets: [[10000, 0.1], [I, 0.3]] } },
  { id: "bogota", name: "Bogotá", inName: "in Bogotá", en: "bogotá|bogota|kolumbia|colombia", country: "Colombia", iso: "170", lon: -74.07, lat: 4.71, m2: 1600, cost: [450, 58, 135, 27, 40, 90, 68], dev: [18200, 26000, 33800], other: 0.26, trip: 550, child: 0,
    tax: { ssc: [[I, 0.08]], sscDeductible: false, brackets: [[10000, 0], [I, 0.25]] } },
  { id: "santiago", name: "Santiago", inName: "in Santiago", en: "santiago|chile", country: "Chile", iso: "152", lon: -70.67, lat: -33.45, m2: 2400, cost: [600, 78, 180, 36, 60, 120, 90], dev: [22400, 32000, 41600], other: 0.47, trip: 600, child: 0,
    tax: { ssc: [[I, 0.18]], sscDeductible: false, brackets: [[9000, 0], [I, 0.15]] } },
  { id: "dubai", name: "Dubai", inName: "in Dubai", en: "dubai|dubaj|emirát", country: "United Arab Emirates", iso: "784", lon: 55.27, lat: 25.2, m2: 4800, cost: [2200, 150, 345, 69, 100, 230, 172], dev: [63000, 90000, 117000], other: 1.71, trip: 300, child: 0,
    tax: { ssc: [[I, 0]], sscDeductible: false, brackets: [[I, 0]] } },
  { id: "telaviv", name: "Tel Aviv", inName: "in Tel Aviv", en: "tel aviv|tel-aviv|izrael|israel", country: "Israel", iso: "376", lon: 34.78, lat: 32.09, m2: 9000, cost: [1700, 169, 390, 78, 40, 260, 195], dev: [77000, 110000, 143000], other: 1.8, trip: 250, child: 0, mock: true,
    tax: { ssc: [[I, 0.12]], sscDeductible: false, brackets: [[30000, 0.14], [90000, 0.31], [I, 0.47]] } },
  { id: "istanbul", name: "Istanbul", inName: "in Istanbul", en: "istanbul|isztambul|turkey", country: "Türkiye", iso: "792", lon: 28.98, lat: 41.01, m2: 1800, cost: [700, 78, 180, 36, 40, 120, 90], dev: [21000, 30000, 39000], other: 0.43, trip: 150, child: 0,
    tax: { ssc: [[I, 0.15]], sscDeductible: false, brackets: [[I, 0.27]] } },
  { id: "capetown", name: "Cape Town", inName: "in Cape Town", en: "cape town|fokváros|dél-afrik", country: "South Africa", iso: "710", lon: 18.42, lat: -33.92, m2: 1800, cost: [700, 78, 180, 36, 120, 120, 90], dev: [24500, 35000, 45500], other: 0.51, trip: 600, child: 0, mock: true,
    tax: { ssc: [[I, 0.01]], sscDeductible: false, brackets: [[13000, 0], [53000, 0.26], [I, 0.36]] } },
  { id: "nairobi", name: "Nairobi", inName: "in Nairobi", en: "nairobi|kenya", country: "Kenya", iso: "404", lon: 36.82, lat: -1.29, m2: 1000, cost: [600, 72, 165, 33, 80, 110, 82], dev: [14000, 20000, 26000], other: 0.17, trip: 550, child: 0, mock: true,
    tax: { ssc: [[I, 0.06]], sscDeductible: false, brackets: [[3000, 0], [I, 0.3]] } },
  { id: "lagos", name: "Lagos", inName: "in Lagos", en: "lagos|nigéria|nigeria", country: "Nigeria", iso: "566", lon: 3.38, lat: 6.52, m2: 1200, cost: [800, 78, 180, 36, 80, 120, 90], dev: [10500, 15000, 19500], other: 0.11, trip: 550, child: 0, mock: true,
    tax: { ssc: [[I, 0.08]], sscDeductible: false, brackets: [[2000, 0], [I, 0.21]] } },
  { id: "cairo", name: "Cairo", inName: "in Cairo", en: "cairo|kairó|egyiptom|egypt", country: "Egypt", iso: "818", lon: 31.24, lat: 30.04, m2: 700, cost: [350, 52, 120, 24, 30, 80, 60], dev: [8400, 12000, 15600], other: 0.11, trip: 300, child: 0, mock: true,
    tax: { ssc: [[I, 0.11]], sscDeductible: false, brackets: [[1000, 0], [I, 0.22]] } },
  { id: "casablanca", name: "Casablanca", inName: "in Casablanca", en: "casablanca|marokkó|morocco", country: "Morocco", iso: "504", lon: -7.59, lat: 33.57, m2: 1400, cost: [500, 65, 150, 30, 40, 100, 75], dev: [12600, 18000, 23400], other: 0.21, trip: 250, child: 0, mock: true,
    tax: { ssc: [[I, 0.07]], sscDeductible: false, brackets: [[4000, 0], [I, 0.3]] } },
  { id: "bangalore", name: "Bengaluru", inName: "in Bengaluru", en: "bangalore|bengaluru|india", country: "India", iso: "356", lon: 77.59, lat: 12.97, m2: 1100, cost: [400, 52, 120, 24, 30, 80, 60], dev: [17500, 25000, 32500], other: 0.26, trip: 550, child: 0, mock: true,
    tax: { ssc: [[I, 0.12]], sscDeductible: false, brackets: [[8000, 0], [I, 0.2]] } },
  { id: "singapore", name: "Singapore", inName: "in Singapore", en: "singapore|szingapúr", country: "Singapore", iso: "702", lon: 103.82, lat: 1.35, m2: 14000, cost: [2800, 176, 405, 81, 60, 270, 202], dev: [56000, 80000, 104000], other: 2.35, trip: 650, child: 0, mock: true,
    tax: { ssc: [[I, 0.2]], sscDeductible: false, brackets: [[20000, 0], [80000, 0.07], [I, 0.15]] } },
  { id: "hongkong", name: "Hong Kong", inName: "in Hong Kong", en: "hong kong|hongkong", country: "China (Hong Kong)", iso: "344", lon: 114.17, lat: 22.32, m2: 20000, cost: [2200, 169, 390, 78, 60, 260, 195], dev: [56000, 80000, 104000], other: 1.5, trip: 600, child: 0,
    tax: { ssc: [[I, 0.05]], sscDeductible: false, brackets: [[I, 0.15]] } },
  { id: "shanghai", name: "Shanghai", inName: "in Shanghai", en: "shanghai|sanghaj|china", country: "China", iso: "156", lon: 121.47, lat: 31.23, m2: 9000, cost: [1200, 110, 255, 51, 60, 170, 128], dev: [35000, 50000, 65000], other: 0.77, trip: 550, child: 0, mock: true,
    tax: { ssc: [[I, 0.1]], sscDeductible: false, brackets: [[8000, 0], [33000, 0.2], [I, 0.3]] } },
  { id: "tokyo", name: "Tokyo", inName: "in Tokyo", en: "tokyo|tokió|japán|japan", country: "Japan", iso: "392", lon: 139.69, lat: 35.69, m2: 9500, cost: [1100, 143, 330, 66, 0, 220, 165], dev: [38500, 55000, 71500], other: 1.63, trip: 650, child: 0,
    tax: { ssc: [[I, 0.15]], sscDeductible: false, brackets: [[3000, 0], [I, 0.2]] } },
  { id: "seoul", name: "Seoul", inName: "in Seoul", en: "seoul|szöul|korea", country: "South Korea", iso: "410", lon: 126.98, lat: 37.57, m2: 10000, cost: [900, 130, 300, 60, 0, 200, 150], dev: [35000, 50000, 65000], other: 1.5, trip: 600, child: 0, mock: true,
    tax: { ssc: [[I, 0.09]], sscDeductible: false, brackets: [[5000, 0], [I, 0.2]] } },
  { id: "bangkok", name: "Bangkok", inName: "in Bangkok", en: "bangkok|thaiföld|thailand", country: "Thailand", iso: "764", lon: 100.5, lat: 13.76, m2: 3500, cost: [600, 72, 165, 33, 40, 110, 82], dev: [21000, 30000, 39000], other: 0.3, trip: 550, child: 0, mock: true,
    tax: { ssc: [[I, 0.05]], sscDeductible: false, brackets: [[5000, 0], [I, 0.15]] } },
  { id: "hochiminh", name: "Ho Chi Minh City", inName: "in Ho Chi Minh City", en: "ho chi minh|saigon|vietnam|ho si minh-város", country: "Vietnam", iso: "704", lon: 106.63, lat: 10.82, m2: 3000, cost: [500, 58, 135, 27, 30, 90, 68], dev: [15400, 22000, 28600], other: 0.17, trip: 600, child: 0, mock: true,
    tax: { ssc: [[I, 0.105]], sscDeductible: false, brackets: [[5000, 0], [I, 0.15]] } },
  { id: "kualalumpur", name: "Kuala Lumpur", inName: "in Kuala Lumpur", en: "kuala lumpur|malajzia|malaysia", country: "Malaysia", iso: "458", lon: 101.69, lat: 3.14, m2: 2200, cost: [600, 65, 150, 30, 40, 100, 75], dev: [21000, 30000, 39000], other: 0.38, trip: 550, child: 0, mock: true,
    tax: { ssc: [[I, 0.11]], sscDeductible: false, brackets: [[3000, 0], [I, 0.2]] } },
  { id: "sydney", name: "Sydney", inName: "in Sydney", en: "sydney|ausztrália|australia", country: "Australia", iso: "036", lon: 151.21, lat: -33.87, m2: 12000, cost: [2100, 162, 375, 75, 0, 250, 188], dev: [63000, 90000, 117000], other: 2.57, trip: 800, child: 0, mock: true,
    tax: { ssc: [[I, 0.02]], sscDeductible: false, brackets: [[12000, 0], [40000, 0.16], [97000, 0.3], [I, 0.37]] } },
  { id: "melbourne", name: "Melbourne", inName: "in Melbourne", en: "melbourne", country: "Australia", iso: "036", lon: 144.96, lat: -37.81, m2: 9000, cost: [1700, 156, 360, 72, 0, 240, 180], dev: [59500, 85000, 110500], other: 2.39, trip: 800, child: 0, mock: true,
    tax: { ssc: [[I, 0.02]], sscDeductible: false, brackets: [[12000, 0], [40000, 0.16], [97000, 0.3], [I, 0.37]] } },
  { id: "auckland", name: "Auckland", inName: "in Auckland", en: "auckland|új-zéland|new zealand", country: "New Zealand", iso: "554", lon: 174.76, lat: -36.85, m2: 8000, cost: [1500, 156, 360, 72, 0, 240, 180], dev: [49000, 70000, 91000], other: 1.92, trip: 850, child: 0, mock: true,
    tax: { ssc: [[I, 0.016]], sscDeductible: false, brackets: [[10000, 0.105], [45000, 0.175], [I, 0.33]] } },
];

/** Spending per person a month by category, from Eurostat nama_10_cp18 (fact spending:<country>). */
export type SpendingFact = { currency: string; year: number; monthly: Record<"food" | "fun" | "other", number> & { bills?: number } };
export const spendingFact = (country: string) => fact<SpendingFact>(`spending:${country}`);
/** Budapest basket per person in HUF a month (spending:Hungary) and the BKK monthly pass (transport:Budapest). */
const BASKET = spendingFact("Hungary")!.value.monthly;

/** Average wage where Eurostat has none: wage:<iso> facts from national statistics offices (living.json). */
export type WageFact = { iso: string; eur: number; year: number };
for (const f of LIVING_FACTS) {
  if (!f.id.startsWith("wage:") || f.status !== "verified") continue;
  const v = f.value as unknown as WageFact;
  if (!AVG_WAGE[v.iso]) AVG_WAGE[v.iso] = { eur: v.eur, year: v.year };
}

const BUDAPEST_PASS = fact<{ monthly: number }>("transport:Budapest")!.value.monthly;
/** Budapest costs are set in HUF (the source currency) and converted at the app's rate. */
const hufCosts = (huf: Record<CostCat, number>) =>
  Object.fromEntries(Object.entries(huf).map(([k, v]) => [k, Math.round(v / FX_EUR_HUF)])) as Record<CostCat, number>;

const PRECISE: Record<PreciseCityId, LiveCity> = {
  budapest: {
    id: "budapest", en: "budapest", tripCost: 0, lang: null, name: "Budapest", inName: "in Budapest", country: "Hungary", iso: "348", abbr: "BP", lon: 19.04, lat: 47.5,
    pricePerM2: 4291, buyCost: 0.04,
    cost: hufCosts({ rent: 220_000, bills: BASKET.bills!, food: BASKET.food, transport: BUDAPEST_PASS, health: 0, fun: BASKET.fun, flights: 0, other: BASKET.other }),
    devSalary: { junior: 21500, mid: 33800, senior: 46000 }, otherFactor: 1,
    childBenefit: 0, childBenefitLabel: "Family tax allowance (included in net)",
    quality: { democracy: 6.58, gpiRank: 15, efEpi: 585, electricity: 0.114, liveability: "36." },
  },
  vienna: {
    id: "vienna", en: "vienna|wien|ausztri|bécs", tripCost: 60, lang: "german", name: "Vienna", inName: "in Vienna", country: "Austria", iso: "040", abbr: "VI", lon: 16.37, lat: 48.21,
    pricePerM2: 6711, buyCost: 0.1,
    cost: { rent: 1100, bills: 120, food: 300, transport: 39, health: 0, fun: 200, flights: 30, other: 191 },
    devSalary: { junior: 45000, mid: 62000, senior: 78000 }, otherFactor: 2.1,
    childBenefit: 219, childBenefitLabel: "Familienbeihilfe + Kinderabsetzbetrag",
    quality: { democracy: 8.42, gpiRank: 6, efEpi: 600, electricity: 0.326, liveability: "2." },
  },
  munich: {
    id: "munich", en: "munich|münchen|bajor", tripCost: 80, lang: "german", name: "Munich", inName: "in Munich", country: "Germany", iso: "276", abbr: "MU", lon: 11.58, lat: 48.14,
    pricePerM2: 11200, buyCost: 0.1,
    cost: { rent: 1450, bills: 130, food: 320, transport: 63, health: 0, fun: 220, flights: 40, other: 217 },
    devSalary: { junior: 52000, mid: 70000, senior: 88000 }, otherFactor: 2.4,
    childBenefit: 259, childBenefitLabel: "Kindergeld",
    quality: { democracy: 8.73, gpiRank: 28, efEpi: 598, electricity: 0.362, liveability: "—" },
  },
  amsterdam: {
    id: "amsterdam", en: "amsterdam|holland|amszterdam", tripCost: 100, lang: "english", name: "Amsterdam", inName: "in Amsterdam", country: "Netherlands", iso: "528", abbr: "AM", lon: 4.9, lat: 52.37,
    pricePerM2: 8650, buyCost: 0.04,
    cost: { rent: 1650, bills: 140, food: 330, transport: 107, health: 160, fun: 230, flights: 50, other: 33 },
    devSalary: { junior: 50000, mid: 68000, senior: 86000 }, otherFactor: 2.3,
    childBenefit: 110, childBenefitLabel: "Kinderbijslag (estimated)",
    quality: { democracy: 8.93, gpiRank: 17, efEpi: 636, electricity: null, liveability: "—" },
  },
};

/**
 * Cities added 2026-12-11 from official rent + flat-price research (src/data/research, checked by the data-checker;
 * facts in src/data/facts/housing.json). Everything the database does not provide (cost shape before the Eurostat
 * and fact overrides, tax fallback, trip cost, salary factor) is copied from the same country's reference city.
 */
const SAME_COUNTRY: [id: ApproxCityId, name: string, en: string, ref: ApproxCityId, lon: number, lat: number][] = [
  ["porto", "Porto", "porto|oporto", "lisbon", -8.611, 41.1496],
  ["braga", "Braga", "braga", "lisbon", -8.4265, 41.5454],
  ["coimbra", "Coimbra", "coimbra", "lisbon", -8.4103, 40.2033],
  ["faro", "Faro", "faro|algarve", "lisbon", -7.9304, 37.0194],
  ["funchal", "Funchal", "funchal|madeira", "lisbon", -16.9081, 32.6669],
  ["aveiro", "Aveiro", "aveiro", "lisbon", -8.6538, 40.6405],
  ["rome", "Rome", "rome|roma|róma", "milan", 12.4964, 41.9028],
  ["turin", "Turin", "turin|torino", "milan", 7.6869, 45.0703],
  ["bologna", "Bologna", "bologna", "milan", 11.3426, 44.4949],
  ["florence", "Florence", "florence|firenze", "milan", 11.2558, 43.7696],
  ["naples", "Naples", "naples|napoli|nápoly", "milan", 14.2681, 40.8518],
  ["genoa", "Genoa", "genoa|genova", "milan", 8.9463, 44.4056],
  ["lyon", "Lyon", "lyon", "paris", 4.8357, 45.764],
  ["toulouse", "Toulouse", "toulouse", "paris", 1.4442, 43.6047],
  ["bordeaux", "Bordeaux", "bordeaux", "paris", -0.5792, 44.8378],
  ["nantes", "Nantes", "nantes", "paris", -1.5536, 47.2184],
  ["lille", "Lille", "lille", "paris", 3.0573, 50.6292],
  ["nice", "Nice", "nice|nizza", "paris", 7.262, 43.7102],
  ["montpellier", "Montpellier", "montpellier", "paris", 3.8767, 43.611],
  ["rennes", "Rennes", "rennes", "paris", -1.6778, 48.1173],
  ["cologne", "Cologne", "cologne|köln|koln", "berlin", 6.9603, 50.9375],
  ["stuttgart", "Stuttgart", "stuttgart", "berlin", 9.1829, 48.7758],
  ["dresden", "Dresden", "dresden|drezda", "berlin", 13.7373, 51.0504],
  ["espoo", "Espoo", "espoo", "helsinki", 24.6559, 60.2055],
  ["tampere", "Tampere", "tampere", "helsinki", 23.761, 61.4978],
  ["turku", "Turku", "turku", "helsinki", 22.2666, 60.4518],
  ["bergen", "Bergen", "bergen", "oslo", 5.3221, 60.3913],
  ["trondheim", "Trondheim", "trondheim", "oslo", 10.3951, 63.4305],
  ["rijeka", "Rijeka", "rijeka|fiume", "zagreb", 14.4422, 45.3271],
];
const DERIVED_LIST: ApproxIn[] = SAME_COUNTRY.map(([id, name, en, ref, lon, lat]) => {
  const r = APPROX_LIST.find((c) => c.id === ref);
  if (!r) throw new Error(`reference city ${ref} missing`);
  return { ...r, id, name, inName: `in ${name}`, en, lon, lat, verified: undefined, note: undefined, mock: undefined };
});

export const LIVE_CITIES = {
  ...PRECISE,
  ...Object.fromEntries([...APPROX_LIST, ...DERIVED_LIST, ...MOCK_LIST].map((c) => [c.id, approx(c)])),
} as Record<LiveCityId, LiveCity>;

/** Eurostat-scaled categories: cost = Budapest cost × PLI_country ÷ PLI_Hungary */
export const PLI_CATS = ["food", "fun", "other"] as const;
{
  const bp = LIVE_CITIES.budapest, hu = PLI[bp.iso];
  for (const c of Object.values(LIVE_CITIES)) {
    const pli = PLI[c.iso];
    if (c.mock || !pli || c === bp) continue;
    for (const k of PLI_CATS) c.cost[k] = Math.round((bp.cost[k] * pli[k]) / hu[k]);
    c.eurostat = true;
  }
}
export const PLI_SRC = `Eurostat price level ${PLI_YEAR}, national: Budapest × country ÷ Hungary`;

/**
 * Own-country spending (user decision 2026-12-25): where Eurostat publishes what an average person in the country
 * spends (nama_10_cp18, latest complete year), groceries, leisure, other and energy use it instead of the
 * Budapest × price-level scaling above. Countries without it keep the scaling.
 */
for (const c of Object.values(LIVE_CITIES)) {
  if (c.mock || c.id === "budapest") continue;
  const f = spendingFact(c.country);
  if (!f || f.value.currency !== "EUR") continue;
  const m = f.value.monthly;
  c.cost.food = Math.round(m.food); c.cost.fun = Math.round(m.fun); c.cost.other = Math.round(m.other);
  c.eurostat = false;
  c.spendingYear = f.value.year;
  if (m.bills !== undefined) { c.cost.bills = Math.round(m.bills); c.spendingBills = true; }
}

/** Sourced housing facts (src/data/facts/housing.json) replace the built-in rent, flat price and transfer tax. */
const RENT_BASE_M2 = 45; // same as engine BASE_M2: city rent refers to a 45 m² flat
type RentFact = { perM2?: number; perFlat?: number; rooms?: string; currency: string; fxPerEur?: number };
/**
 * A rent fact the app can use: per m², or per flat of the base size (one bedroom or ~45 m²). A bigger flat's rent
 * (e.g. Statistics Canada's two-bedroom) is not used: it would be read as a 45 m² flat's rent.
 */
export function usableRent(id: LiveCityId) {
  const f = fact<RentFact>(`rent:${id}`);
  if (!f) return undefined;
  const rooms = f.value.rooms;
  return f.value.perM2 !== undefined || !rooms || /^(1|one)\b/i.test(rooms) ? f : undefined;
}
for (const c of Object.values(LIVE_CITIES)) {
  const rent = usableRent(c.id);
  if (rent) {
    const v = rent.value, fx = v.currency === "HUF" ? FX_EUR_HUF : v.fxPerEur ?? 1;
    c.cost.rent = Math.round((v.perM2 !== undefined ? v.perM2 * RENT_BASE_M2 : v.perFlat!) / fx);
  }
  const price = fact<{ perM2: number; currency?: string; fxPerEur?: number }>(`price:${c.id}`);
  if (price) {
    const v = price.value, fx = !v.currency || v.currency === "EUR" ? 1 : v.currency === "HUF" ? FX_EUR_HUF : v.fxPerEur;
    if (!fx) throw new Error(`price:${c.id} in ${v.currency} has no fxPerEur`);
    c.pricePerM2 = Math.round(v.perM2 / fx);
  }
  const tt = fact<{ rate: number }>(`transfer-tax:${c.country}`);
  if (tt) c.buyCost = tt.value.rate;
}

/** Quality-of-life indexes for the four main cities come from the database (index:*). */
for (const id of ["budapest", "vienna", "munich", "amsterdam"] as const) {
  const q = LIVE_CITIES[id].quality;
  const v = (k: string) => fact<Record<string, number | null>>(`index:${k}`)?.value[id];
  if (q) Object.assign(q, { democracy: v("democracy") ?? q.democracy, gpiRank: v("peace") ?? q.gpiRank, efEpi: v("english") ?? null, electricity: v("electricity") ?? null });
}

/** Sourced living costs (src/data/facts/living.json): utilities, transport, health insurance, child benefit. */
{
  const bp = LIVE_CITIES.budapest;
  const tpli = fact<{ pli: Record<string, number> }>("transport-pli")!.value.pli;
  for (const c of Object.values(LIVE_CITIES)) {
    if (c === bp) continue;
    const util = c.spendingBills ? undefined : fact<{ monthly2025: number }>(`utilities:${c.country}`);
    if (util) c.cost.bills = Math.round(util.value.monthly2025);
    const geo = PLI[c.iso]?.country;
    if (geo && tpli[geo] && tpli.HU) c.cost.transport = Math.round((bp.cost.transport * tpli[geo]) / tpli.HU);
    const health = fact<{ monthly: number }>(`health:${c.country}`);
    if (health) c.cost.health = health.value.monthly;
    const cb = fact<{ monthly: number }>(`child-benefit:${c.country}`);
    c.childBenefit = cb ? cb.value.monthly : 0;
    c.childBenefitLabel = cb ? `Child benefit (${cb.source.publisher})` : "No sourced child benefit";
  }
}

/**
 * City database (user decision 2026-12-28): rent (1-bed rent per m² × 45 m²), energy, groceries,
 * leisure, other spending and public transport replace everything above. Health insurance is not in it: 0.
 */
for (const c of Object.values(LIVE_CITIES)) {
  const x = xlsxCity(c.id);
  // an incomplete row would count the missing spending as 0: such a city keeps its own sourced data
  if (!x || !xlsxComplete(x)) continue;
  const m = xlsxMonthly(x);
  Object.assign(c.cost, { rent: x.rentPerM2 * RENT_BASE_M2, bills: m.bills, food: m.food, fun: m.fun, other: m.other, transport: m.transport, health: 0 });
  c.xlsx = x;
  c.eurostat = false;
  c.spendingYear = x.spendingYear;
  c.spendingBills = true;
}

/** Data tier: exact engine + verified costs / source-checked / approximate / demo */
export type Tier = "precise" | "verified" | "approx" | "mock";
export const tierOf = (id: LiveCityId): Tier => {
  const c = LIVE_CITIES[id];
  return !c.approx ? "precise" : c.verified ? "verified" : c.mock ? "mock" : "approx";
};
export const TIER_LABEL: Record<Tier, string> = { precise: "Verified data", verified: "Source-checked", approx: "Approximate data", mock: "Demo data" };
export const TIER_GRADE: Record<Tier, Grade> = { precise: "A", verified: "B", approx: "D", mock: "D" };

/**
 * A city is shown only when every number everyone sees comes from a reliable, verified source:
 * rent and flat price (database), tax (law engine or database), and the average wage (KSH or Eurostat).
 * Demo cities never qualify. The rest stay in the data until they are rebuilt from reliable sources.
 */
function hasReliableData(id: LiveCityId): boolean {
  const c = LIVE_CITIES[id];
  if (c.mock || !fact(`price:${id}`)) return false;
  // City database (complete spending only): rent, pay and net pay come from it; the flat price (owning) from the housing facts
  if (c.xlsx) return true;
  // every other city (user decision 2026-12-28): its own sourced rent, average wage and tax, as before the city database
  if (!usableRent(id)) return false;
  const wage = c.country === "Hungary" || !!AVG_WAGE[c.iso];
  const tax = !c.approx || !!TAX_BY_ISO.get(c.iso);
  return wage && tax;
}

/**
 * Cities shown in the app: those in the city database with complete spending (its data), and every other city
 * whose rent, flat price, average wage and tax are sourced (its own facts). Demo cities never. The others stay in
 * the data so they can be restored once sourced (docs/SOURCING.md).
 */
export const HIDDEN = new Set((Object.keys(LIVE_CITIES) as LiveCityId[]).filter((id) => !hasReliableData(id)));
export const ALL_LIVE = (Object.keys(LIVE_CITIES) as LiveCityId[]).filter((id) => !HIDDEN.has(id));
export const ABROAD = ALL_LIVE.filter((id) => id !== "budapest");
/** real (non-demo) cities abroad: Europe */
export const EUROPE_ABROAD = ABROAD.filter((id) => !LIVE_CITIES[id].mock);
export const isLiveCity = (s: unknown): s is LiveCityId => typeof s === "string" && Object.hasOwn(LIVE_CITIES, s) && !HIDDEN.has(s as LiveCityId);

export const COST_CATS: { id: CostCat; label: string; src: string; grade: Grade }[] = [
  { id: "rent", label: "Housing", src: "Rent: 1-bedroom average scaled per m² (Eurostat, Pararius, KSH); owned: mortgage interest (per-country rate: ECB, central banks, Deloitte) + upkeep", grade: "B" },
  { id: "bills", label: "Utilities", src: "Eurostat: average spending per person on electricity, gas and other fuels in the country (nama_10_cp18), scaled by m²", grade: "B" },
  { id: "food", label: "Groceries", src: "Eurostat: average spending per person on food in the country (nama_10_cp18); no data: Budapest × Eurostat food price level", grade: "B" },
  { id: "transport", label: "Transport", src: "Monthly pass: BKK, Wiener Linien, Deutschlandticket, GVB", grade: "B" },
  { id: "health", label: "Health insurance", src: "Included in social contributions in most countries; NL and CH: mandatory basic insurance premium (Rijksoverheid; BAG average adult premium, canton Zurich)", grade: "D" },
  { id: "fun", label: "Leisure & sport", src: "Eurostat: average spending per person on recreation and restaurants in the country (nama_10_cp18); no data: Budapest × price levels", grade: "B" },
  { id: "flights", label: "Trips home", src: "Not counted for now: no reliable source for the fare", grade: "D" },
  { id: "other", label: "Other", src: "Eurostat: average spending per person on clothing, furnishings, communication, insurance and personal care in the country (nama_10_cp18); no data: Budapest × price level", grade: "B" },
];

/** City name in free text (English, local or Hungarian stem). The last match wins. */
const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const CITY_PATTERNS: [RegExp, LiveCityId][] = ALL_LIVE.map((id) => {
  const c = LIVE_CITIES[id];
  const words = [c.name.toLowerCase(), ...c.en.split("|")].filter((w) => w.length >= 3).map(esc);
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
/** for AI prompts: id (name) list */
export const CITY_ID_LIST = ALL_LIVE.map((id) => `${id} (${LIVE_CITIES[id].name})`).join(", ");
