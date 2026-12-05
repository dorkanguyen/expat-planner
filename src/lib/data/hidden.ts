import type { Grade, LiveCityId } from "./cities";
import { LIVE_CITIES } from "./cities";

/**
 * Hidden costs: things people forget when they compare salaries.
 * Every amount here comes from a named source (or is marked as an estimate, grade D).
 * The engine adds them to the monthly costs and the one-offs; the AI only picks which
 * questions to ask and explains them, it never sets an amount.
 */

/** 1 CHF in EUR (ECB reference rate, rounded, Dec 2026) */
export const CHF_EUR = 1.07;
/** 1 GBP in EUR (same rate as the London tax model) */
export const GBP_EUR = 1.16;

export type HiddenQ = "pet" | "car" | "daycare" | "church";

export const HIDDEN_QUESTIONS: Record<HiddenQ, { text: string; options: [string, string][] }> = {
  pet: { text: "Do you have a pet?", options: [["none", "No"], ["dog", "A dog"], ["cat", "A cat"]] },
  car: { text: "Will you keep a car?", options: [["no", "No"], ["yes", "Yes"]] },
  daycare: { text: "Will a child under 6 need daycare?", options: [["no", "No"], ["yes", "Yes"]] },
  church: { text: "Are you a registered church member?", options: [["no", "No"], ["yes", "Yes"]] },
};

export type Answers = Partial<Record<HiddenQ, string>>;

/** amount per city: EUR per month, EUR once, or a share of income tax */
export interface HiddenAmount {
  monthly?: number;
  once?: number;
  /** share of the monthly income tax (church tax) */
  taxShare?: number;
  /** what the number means in this city */
  note?: string;
  src: string;
  url?: string;
  grade: Grade;
}

export interface HiddenItem {
  id: string;
  label: string;
  /** asked question and the answer that switches it on; no question = applies to every household */
  q?: HiddenQ;
  when?: string;
  /** generic one-line reason, used when the AI is not available */
  why: string;
  /** by city id first, then by ISO country code; missing = we have no data there */
  byCity: Partial<Record<LiveCityId, HiddenAmount>>;
  byCountry: Record<string, HiddenAmount>;
}

const yr = (n: number) => n / 12;

export const HIDDEN_ITEMS: HiddenItem[] = [
  {
    id: "tvlevy",
    label: "TV and radio licence fee",
    why: "Every household pays it, whether or not you own a TV.",
    byCity: {},
    byCountry: {
      "276": { monthly: 18.36, src: "Rundfunkbeitrag 2026: €18.36 per household per month (Finanztip)", url: "https://finanztip.de/rundfunkbeitrag/", grade: "A" },
      "040": { monthly: 15.3, note: "plus a state levy in some states, not included", src: "ORF-Beitrag 2026: €15.30 per household per month (oesterreich.gv.at)", url: "https://www.oesterreich.gv.at/themen/bauen_und_wohnen/umzug/5/Seite.180303.html", grade: "A" },
      "756": { monthly: yr(335 * CHF_EUR), src: "Serafe 2026: CHF 335 per household per year (CHF 312 from 2027)", url: "https://www.suedostschweiz.ch/panorama/serafe-gebuehr-sinkt-2027-so-viel-sparen-haushalte-kuenftig-2126193", grade: "A" },
      "826": { monthly: yr(180 * GBP_EUR), src: "TV licence £180 per year from April 2026 (GOV.UK)", url: "https://www.gov.uk/government/news/cost-of-tv-licence-fee-set-for-202627", grade: "A" },
      "348": { monthly: 0, src: "Hungary has no TV licence fee", grade: "B" },
      "528": { monthly: 0, src: "The Netherlands has no TV licence fee", grade: "B" },
    },
  },
  {
    id: "dogtax",
    label: "Dog tax",
    q: "pet", when: "dog",
    why: "Many cities charge a yearly tax per dog.",
    byCity: {
      zurich: { monthly: yr(190 * CHF_EUR), note: "CHF 160 municipal + CHF 30 cantonal per year", src: "Canton of Zurich dog law §23 HuG: CHF 160 + CHF 30 per dog per year (Winterthur fact sheet)", url: "https://stadt.winterthur.ch/themen/leben-in-winterthur/wohnen-und-umzug/hundewesen/ftw-simplelayout-filelistingblock/merkblatt-hundewesen.pdf/download", grade: "B" },
      vienna: { monthly: yr(72), note: "€72 for the first dog in 2026, €120 from 2027", src: "Vienna Hundeabgabe 2026 (vienna.at)", url: "https://www.vienna.at/wien-erhoeht-hundeabgabe-ab-2027-deutlich/11621906", grade: "A" },
      munich: { monthly: yr(144), note: "€144 per dog per year from 2027", src: "City of Munich, Hundesteuer", url: "https://stadt.muenchen.de/infos/hundesteuer", grade: "B" },
      berlin: { monthly: yr(120), note: "€120 for the first dog per year", src: "Berlin Senate finance FAQ, Hundesteuer", url: "https://www.berlin.de/sen/finanzen/steuern/informationen-fuer-steuerzahler/faq-steuern/artikel.8848.php", grade: "A" },
      amsterdam: { monthly: 0, note: "abolished in 2019", src: "Amsterdam abolished the dog tax in 2019 (Rekenmachine Pro)", url: "https://rekenmachinepro.nl/financien/hondenbelasting-gemeente/", grade: "B" },
      budapest: { monthly: 0, src: "Budapest levies no dog tax", grade: "C" },
    },
    byCountry: {},
  },
  {
    id: "doginsurance",
    label: "Mandatory dog liability insurance",
    q: "pet", when: "dog",
    why: "Some places make third-party liability insurance compulsory for dog owners.",
    byCity: {
      zurich: { monthly: yr(80), note: "cover of at least CHF 1 million is compulsory; premium estimated", src: "Canton of Zurich: compulsory, min. CHF 1M cover (zh.ch); premium is our estimate", url: "https://www.zh.ch/de/umwelt-tiere/tiere/haustiere-heimtiere/hunde.html", grade: "D" },
      vienna: { monthly: yr(80), note: "cover of at least €725,000 is compulsory; premium estimated", src: "Vienna: compulsory, min. €725,000 cover (vienna.at); premium is our estimate", url: "https://www.vienna.at/wien-erhoeht-hundeabgabe-ab-2027-deutlich/11621906", grade: "D" },
    },
    byCountry: {},
  },
  {
    id: "dogcourse",
    label: "Mandatory dog-owner course",
    q: "pet", when: "dog",
    why: "Some cantons require a course before or after you bring a dog.",
    byCity: {
      zurich: { once: 400 * CHF_EUR, note: "theory (about 2 h, with exam) + at least 6 practical lessons; price estimated", src: "Canton of Zurich, compulsory since June 2025 (zh.ch); price is our estimate", url: "https://www.zh.ch/de/umwelt-tiere/tiere/haustiere-heimtiere/hunde.html", grade: "D" },
    },
    byCountry: {},
  },
  {
    id: "vignette",
    label: "Motorway vignette",
    q: "car", when: "yes",
    why: "Motorways need a yearly vignette in some countries.",
    byCity: {},
    byCountry: {
      "040": { monthly: yr(106.8), src: "Austria annual vignette 2026: €106.80 (Motorrad & Reisen)", url: "https://www.motorradundreisen.de/technik-ratgeber/vignetten-preise-2026-oesterreich-erhoeht-schweiz-slowenien/9910/", grade: "A" },
      "756": { monthly: yr(40 * CHF_EUR), src: "Switzerland annual vignette 2026: CHF 40 (BAZG)", url: "https://www.bazg.admin.ch/en/swiss-motorway-vignette-two-types", grade: "A" },
      "276": { monthly: 0, src: "Germany has no car vignette", grade: "B" },
      "528": { monthly: 0, src: "The Netherlands has no car vignette", grade: "B" },
    },
  },
  {
    id: "churchtax",
    label: "Church tax",
    q: "church", when: "yes",
    why: "Registered church members pay a surcharge on income tax.",
    byCity: {
      munich: { taxShare: 0.08, note: "8% of income tax in Bavaria", src: "Kirchensteuer: 8% of income tax in Bavaria", grade: "B" },
      berlin: { taxShare: 0.09, note: "9% of income tax in Berlin", src: "Kirchensteuer: 9% of income tax outside Bavaria and Baden-Württemberg", grade: "B" },
    },
    byCountry: {
      "348": { monthly: 0, src: "Hungary has no church tax", grade: "B" },
    },
  },
  {
    id: "daycare",
    label: "Daycare",
    q: "daycare", when: "yes",
    why: "Childcare prices differ a lot: free in some cities, a second rent in others.",
    byCity: {
      munich: { monthly: 105, note: "kindergarten is generally free, you pay €105 for meals; a nursery (under 3) costs more, by income", src: "City of Munich, Kita fees", url: "https://stadt.muenchen.de/infos/kosten-kita-platz.html", grade: "B" },
      zurich: { monthly: 3236 * CHF_EUR, note: "families pay CHF 3,236–5,828 a month; lower end used", src: "Alliance F via IamExpat (May 2025): CHF 3,236–5,828 per month", url: "https://www.iamexpat.ch/expat-info/swiss-news/how-does-switzerland-plan-tackle-europes-highest-childcare-costs", grade: "C" },
    },
    byCountry: {},
  },
];

/** The amount for a city, or null when we have no data there. */
export function hiddenAmount(item: HiddenItem, id: LiveCityId): HiddenAmount | null {
  return item.byCity[id] ?? item.byCountry[LIVE_CITIES[id].iso] ?? null;
}

/** Does the item apply to this household (by the answers)? */
export const itemApplies = (item: HiddenItem, a: Answers) => !item.q || a[item.q] === item.when;

/** Questions that matter for this city or the home city (some item there has data). */
export function relevantQuestions(id: LiveCityId, home: LiveCityId): HiddenQ[] {
  const qs: HiddenQ[] = [];
  for (const it of HIDDEN_ITEMS) {
    if (!it.q || qs.includes(it.q)) continue;
    const a = hiddenAmount(it, id), h = hiddenAmount(it, home);
    const nonZero = (x: HiddenAmount | null) => !!x && ((x.monthly ?? 0) > 0 || (x.once ?? 0) > 0 || (x.taxShare ?? 0) > 0);
    if (nonZero(a) || nonZero(h)) qs.push(it.q);
  }
  return qs;
}
