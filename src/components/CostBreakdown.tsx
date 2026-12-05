"use client";
import { useApp, useResult } from "./AppState";
import { GradeBadge } from "./Badge";
import { COST_CATS, LIVE_CITIES, type LiveCityId } from "@/lib/data/cities";
import { isOn } from "@/lib/sim/engine";
import { eur, plainEur, signedEur } from "@/lib/ui/format";

export function CostBreakdown({ id }: { id: LiveCityId }) {
  const { toggles, toggle } = useApp();
  const r = useResult();
  const c = r.cities[id].month1, b = r.cities[r.home].month1;
  const hn = LIVE_CITIES[r.home].name;
  const max = Math.max(...COST_CATS.map((k) => Math.max(c.costs[k.id], LIVE_CITIES[id].cost[k.id], LIVE_CITIES[r.home].cost[k.id], b.costs[k.id])), 1);
  const extra = c.net - b.net;
  const extraSpend = c.spend - b.spend;
  const top = [...COST_CATS].sort((x, y) => (c.costs[y.id] - b.costs[y.id]) - (c.costs[x.id] - b.costs[x.id]))[0];
  const topShare = extra > 0 ? (c.costs[top.id] - b.costs[top.id]) / extra : 0;
  return (
    <div className="flex flex-col gap-4">
      {extra > 0 && topShare > 0.15 && (
        <p className="rounded-xl bg-white/[0.03] px-3.5 py-2.5 text-[13px] leading-snug text-fg-2">
          A <span className="font-mono text-fg">{signedEur(extra)}</span> havi nettó többletből a <b className="text-fg">{top.label.toLowerCase()}</b> {Math.round(topShare * 100)}%-ot visz el, az összes költés {Math.round((extraSpend / extra) * 100)}%-ot.
        </p>
      )}
      <div className="flex flex-col">
        {COST_CATS.map((k) => {
          const on = isOn(toggles, `cost_${k.id}`);
          const cv = on ? c.costs[k.id] : LIVE_CITIES[id].cost[k.id];
          const bv = on ? b.costs[k.id] : LIVE_CITIES[r.home].cost[k.id];
          const d = cv - bv;
          return (
            <label key={k.id} className={`grid cursor-pointer grid-cols-[18px_minmax(84px,118px)_1fr_auto] items-center gap-x-3 border-t border-edge-2 py-2.5 first:border-t-0 ${on ? "" : "opacity-40"}`}>
              <input type="checkbox" className="h-4 w-4" checked={on} onChange={() => toggle(`cost_${k.id}`)} aria-label={`${k.label} beszámítása`} />
              <span className="flex items-center gap-2">
                <span className="text-[13px] font-medium">{k.label}</span>
                <GradeBadge g={k.grade} />
              </span>
              <span className="flex flex-col gap-1" title={k.src}>
                <span className="flex items-center gap-2">
                  <span className="h-1.5 rounded-full bg-[#8fa3bf]/60 transition-all duration-300" style={{ width: `${(bv / max) * 100}%`, minWidth: bv > 0 ? 2 : 0 }} />
                  <span className="whitespace-nowrap font-mono text-[11px] text-dim">{eur(bv)}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-1.5 rounded-full bg-acc transition-all duration-300" style={{ width: `${(cv / max) * 100}%`, minWidth: cv > 0 ? 2 : 0 }} />
                  <span className="whitespace-nowrap font-mono text-[11px] text-fg">{eur(cv)}</span>
                </span>
              </span>
              <span className={`w-[74px] text-right font-mono text-[12.5px] ${d > 0 ? "text-behind" : d < 0 ? "text-ahead" : "text-faint"}`}>{d === 0 ? "—" : signedEur(d)}</span>
            </label>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-[11px] text-dim">
        <span className="flex items-center gap-2"><span className="h-1.5 w-4 rounded-full bg-[#8fa3bf]/60" />{hn}</span>
        <span className="flex items-center gap-2"><span className="h-1.5 w-4 rounded-full bg-acc" />{LIVE_CITIES[id].name}</span>
        <span>EUR / hó · ugyanazokkal az igényekkel</span>
      </div>
      <table className="w-full text-[13px]">
        <thead><tr className="text-left"><th className="label py-1 font-normal" /><th className="label py-1 text-right font-normal">{hn}</th><th className="label py-1 text-right font-normal">{LIVE_CITIES[id].name}</th></tr></thead>
        <tbody className="font-mono">
          <tr className="border-t border-edge-2"><td className="py-2 font-sans text-fg-2">Nettó (+ juttatás)</td><td className="text-right text-fg-2">{eur(b.net + b.benefit)}</td><td className="text-right">{eur(c.net + c.benefit)}</td></tr>
          <tr className="border-t border-edge-2"><td className="py-2 font-sans text-fg-2">Költés</td><td className="text-right text-fg-2">{eur(b.spend)}</td><td className="text-right">{eur(c.spend)}</td></tr>
          <tr className="border-t border-edge-2"><td className="py-2 font-sans font-semibold">Havi megtakarítás</td><td className="text-right text-fg-2">{plainEur(b.savings)}</td><td className={`text-right ${c.savings >= b.savings ? "text-ahead" : "text-behind"}`}>{plainEur(c.savings)}</td></tr>
        </tbody>
      </table>
    </div>
  );
}
