import workRights from "../data/facts/work-rights.json";
import taxFacts from "../data/facts/tax.json";
import housingFacts from "../data/facts/housing.json";
import livingFacts from "../data/facts/living.json";

/** See docs/SOURCING.md. */
export type FactStatus = "verified" | "unverified";
export interface Source { url: string; publisher: string; title: string }
export interface Fact<T = unknown> {
  id: string;
  claim: string;
  value: T;
  source: Source;
  /** the exact sentence on the source page the fact rests on */
  quote?: string;
  /** YYYY-MM-DD, when the source was read */
  checked: string;
  status: FactStatus;
  /** the source page's own "last updated" date, when it shows one */
  sourceUpdated?: string;
}
/** What the UI shows under a claim: "Source: <publisher>, checked <date>". */
export interface Citation { label: string; url: string; checked: string; status: FactStatus }

export const WORK_FACTS = workRights.facts as Fact[];
/**
 * Tax and employee social contributions per country (src/data/facts/tax.json), in local currency:
 * "points" = published results at shares of the average wage (Eurostat, OECD); "rules" = tax bands (PwC).
 * fxPerEur converts: local = EUR × fxPerEur. JSON null in a band limit means "no upper limit".
 */
interface TaxBase { iso: string; year: number; currency: string; fxPerEur: number; fxSource?: Source }
export interface TaxPoints extends TaxBase { kind: "points"; pctOfAverage: number[]; points: [gross: number, tax: number, social: number][] }
export interface TaxRules extends TaxBase { kind: "rules"; rules: Record<string, unknown>; simplified?: string }
export type TaxValue = TaxPoints | TaxRules;
export const TAX_FACTS = taxFacts.facts as unknown as Fact<TaxValue>[];
export const TAX_BY_ISO = new Map(TAX_FACTS.map((f) => [f.value.iso, f]));
/** Housing: rent:<city>, price:<city>, transfer-tax:<country>, mortgage:<country>. */
export const HOUSING_FACTS = housingFacts.facts as unknown as Fact<Record<string, unknown>>[];
/** Every fact in the database, for the sourcing tests. */
/** Living costs, benefits, scenarios (used by the calculation). */
export const LIVING_FACTS = livingFacts.facts as unknown as Fact<Record<string, unknown>>[];
export const ALL_FACTS: Fact[] = [...WORK_FACTS, ...TAX_FACTS, ...HOUSING_FACTS, ...LIVING_FACTS];

/**
 * Only verified facts are used by the app. Unverified ones stay in the files as leads for a later
 * rebuild from reliable sources, but fact() never returns them.
 */
const byId = new Map(ALL_FACTS.filter((f) => f.status === "verified").map((f) => [f.id, f]));
export function fact<T = unknown>(id: string): Fact<T> | undefined {
  return byId.get(id) as Fact<T> | undefined;
}
export function mustFact<T = unknown>(id: string): Fact<T> {
  const f = fact<T>(id);
  if (!f) throw new Error(`missing fact ${id}`);
  return f;
}

export const cite = (f: Pick<Fact, "source" | "checked" | "status">): Citation =>
  ({ label: f.source.publisher, url: f.source.url, checked: f.checked, status: f.status });
