import { LIVE_CITIES, type LiveCityId } from "@/lib/data/cities";
import type { SimResult } from "@/lib/sim/engine";
import { savingsTerms } from "@/lib/savings";
import { eur, plainEur } from "@/lib/ui/format";

/** One formula: what you save in this city in the year the time machine shows. */
export function SavingsLine({ res, id, month, owned }: { res: SimResult; id: LiveCityId; month: number; owned: boolean }) {
  const year = Math.max(1, Math.ceil(month / 12));
  const { terms, saved } = savingsTerms(res.cities[id].years[year - 1], owned);
  return (
    <div>
      <p className="text-[12px] text-dim">Your savings in {LIVE_CITIES[id].name}, year {year}</p>
      <p className="mt-1 text-[13.5px] leading-relaxed text-fg-2">
        {terms.map((t, i) => (
          <span key={t.label}>{i > 0 && (t.value < 0 ? " − " : " + ")}<span className="whitespace-nowrap"><b className="font-semibold text-fg">{eur(t.value)}</b> {t.label}</span></span>
        ))}
        {" = "}<b className={`whitespace-nowrap font-semibold ${saved < 0 ? "text-behind" : "text-ahead"}`}>{plainEur(saved)}</b>
      </p>
    </div>
  );
}
