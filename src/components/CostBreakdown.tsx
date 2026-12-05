"use client";
import { useApp, useResult } from "./AppState";
import { GradeBadge } from "./Badge";
import { COST_CATS, LIVE_CITIES, type LiveCityId } from "@/lib/data/cities";
import { isOn } from "@/lib/sim/engine";
import { eur, plainEur, signedEur } from "@/lib/ui/format";

export function CostBreakdown({ id }: { id: LiveCityId }) {
  const { toggles, toggle } = useApp();
  const r = useResult();
  const c = r.cities[id].month1, b = r.cities.budapest.month1;
  const max = Math.max(...COST_CATS.map((k) => Math.max(LIVE_CITIES[id].cost[k.id], LIVE_CITIES.budapest.cost[k.id], b.costs[k.id])), 1);
  const extra = c.net - b.net;
  const extraSpend = c.spend - b.spend;
  const top = [...COST_CATS].sort((x, y) => (c.costs[y.id] - b.costs[y.id]) - (c.costs[x.id] - b.costs[x.id]))[0];
  const topShare = extra > 0 ? (c.costs[top.id] - b.costs[top.id]) / extra : 0;
  return (
    <div className="flex flex-col gap-3">
      {extra > 0 && topShare > 0.15 && (
        <p className="rounded-lg bg-canvas px-3 py-2 text-[13px] text-ink-2">
          A {signedEur(extra)} havi nettó többletből a <b>{top.label.toLowerCase()}</b> {Math.round(topShare * 100)}%-ot visz el, az összes költés {Math.round((extraSpend / extra) * 100)}%-ot.
        </p>
      )}
      <div className="flex flex-col">
        {COST_CATS.map((k) => {
          const on = isOn(toggles, `cost_${k.id}`);
          const cv = on ? c.costs[k.id] : LIVE_CITIES[id].cost[k.id];
          const bv = on ? b.costs[k.id] : LIVE_CITIES.budapest.cost[k.id];
          const d = cv - bv;
          return (
            <label key={k.id} className={`grid cursor-pointer grid-cols-[20px_minmax(84px,120px)_1fr_auto] items-center gap-x-3 border-t border-line-2 py-2 first:border-t-0 ${on ? "" : "opacity-45"}`}>
              <input type="checkbox" className="h-4 w-4" checked={on} onChange={() => toggle(`cost_${k.id}`)} aria-label={`${k.label} beszámítása`} />
              <span className="flex flex-col">
                <span className="text-[13px] font-semibold">{k.label}</span>
                <span className="flex items-center gap-1.5 text-[11px] text-muted"><GradeBadge g={k.grade} /></span>
              </span>
              <span className="flex flex-col gap-[3px]" title={k.src}>
                <span className="flex items-center gap-2">
                  <span className="h-2 rounded-r-[3px] bg-[#CBD5E1] transition-all duration-300" style={{ width: `${(bv / max) * 100}%`, minWidth: bv > 0 ? 2 : 0 }} />
                  <span className="whitespace-nowrap text-[11px] text-muted">{eur(bv)}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-2 rounded-r-[3px] bg-brand transition-all duration-300" style={{ width: `${(cv / max) * 100}%`, minWidth: cv > 0 ? 2 : 0 }} />
                  <span className="whitespace-nowrap text-[11px] font-semibold">{eur(cv)}</span>
                </span>
              </span>
              <span className={`w-[72px] text-right text-[12.5px] font-semibold ${d > 0 ? "text-behind" : d < 0 ? "text-ahead" : "text-muted"}`}>{d === 0 ? "—" : signedEur(d)}</span>
            </label>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="h-2 w-4 rounded-sm bg-[#CBD5E1]" />Budapest</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-4 rounded-sm bg-brand" />{LIVE_CITIES[id].name}</span>
        <span>Havi összeg, EUR, egyedülálló, 1 szobás bérlet</span>
      </div>
      <table className="w-full text-[13px]">
        <thead><tr className="text-left text-xs text-muted"><th className="py-1 font-medium" /><th className="py-1 text-right font-medium">Budapest</th><th className="py-1 text-right font-medium">{LIVE_CITIES[id].name}</th></tr></thead>
        <tbody>
          <tr className="border-t border-line-2"><td className="py-1.5">Nettó (+ juttatás, lakásbevétel)</td><td className="text-right">{eur(b.net + b.benefit + b.flatIncome)}</td><td className="text-right">{eur(c.net + c.benefit + c.flatIncome)}</td></tr>
          <tr className="border-t border-line-2"><td className="py-1.5">Költés</td><td className="text-right">{eur(b.spend)}</td><td className="text-right">{eur(c.spend)}</td></tr>
          <tr className="border-t border-line-2 font-semibold"><td className="py-1.5">Havi megtakarítás</td><td className="text-right">{plainEur(b.savings)}</td><td className="text-right">{plainEur(c.savings)}</td></tr>
        </tbody>
      </table>
    </div>
  );
}
