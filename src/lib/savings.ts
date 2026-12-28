import type { YearSum } from "./sim/engine";

export interface Term { label: string; value: number }

/**
 * A year's savings as signed whole-euro terms that add up exactly to the result shown.
 * Zero terms are left out; the euro or two lost to rounding goes to "other costs".
 */
export function savingsTerms(y: YearSum, owned: boolean): { terms: Term[]; saved: number } {
  const r = Math.round, saved = r(y.saved);
  const fixed: Term[] = [
    { label: "gross", value: r(y.gross) },
    { label: "tax", value: -r(y.tax) },
    { label: owned ? "housing" : "rent", value: -r(y.rent) },
  ];
  const extra: Term[] = [
    { label: "child benefit", value: r(y.benefit) },
    { label: "from your flat at home", value: r(y.flatIncome) },
    { label: "one-off costs", value: -r(y.oneOff) },
    { label: "interest", value: r(y.interest) },
  ];
  const other = saved - [...fixed, ...extra].reduce((a, t) => a + t.value, 0);
  return { terms: [...fixed, { label: "other costs", value: other }, ...extra].filter((t) => t.value !== 0), saved };
}
