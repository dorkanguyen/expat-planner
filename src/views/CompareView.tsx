"use client";
import { useResult } from "@/components/AppState";
import { GradeBadge } from "@/components/Badge";
import { ScenarioSwitch } from "@/components/ScenarioSwitch";
import { ALL_LIVE, LIVE_CITIES, type Grade, type LiveCityId } from "@/lib/data/cities";
import { MONTHS } from "@/lib/sim/engine";
import { eur, m2, plainEur, ratio, signedEur } from "@/lib/ui/format";

interface Row { label: string; grade: Grade; note?: string; get: (id: LiveCityId) => number | null; fmt: (v: number) => string; better: "high" | "low" | null }

export function CompareView() {
  const r = useResult();
  const rows: Row[] = [
    { label: "Bruttó fizetés / év", grade: "C", get: (id) => r.cities[id].grossAnnual, fmt: eur, better: null },
    { label: "Bruttó szorzó", grade: "C", get: (id) => (id === "budapest" ? 1 : r.grossRatio[id]!), fmt: (v) => `${ratio(v)}×`, better: null },
    { label: "Nettó / hó", grade: "A", get: (id) => r.cities[id].month1.net, fmt: eur, better: "high" },
    { label: "Havi költés", grade: "D", get: (id) => r.cities[id].month1.spend, fmt: eur, better: "low" },
    { label: "Havi megtakarítás", grade: "D", get: (id) => r.cities[id].month1.savings, fmt: plainEur, better: "high" },
    { label: "Egyszeri költségek", grade: "D", get: (id) => r.cities[id].oneOffTotal, fmt: eur, better: "low" },
    { label: "Vagyon 1 év múlva", grade: "D", get: (id) => r.cities[id].wealth[12], fmt: plainEur, better: "high" },
    { label: "Vagyon 5 év múlva", grade: "D", get: (id) => r.cities[id].wealth[MONTHS], fmt: plainEur, better: "high" },
    { label: "Különbség 5 év múlva", grade: "D", get: (id) => (id === "budapest" ? 0 : r.diff[id]![MONTHS]), fmt: (v) => (v === 0 ? "bázis" : signedEur(v)), better: "high" },
    { label: "Megtérülési hónap", grade: "D", get: (id) => (id === "budapest" ? null : r.breakEven[id] ?? -1), fmt: (v) => (v < 0 ? "5 év alatt nem" : `${v}. hó`), better: null },
    { label: "Lakás-önerő 5 év múlva", grade: "B", get: (id) => r.m2[id][MONTHS], fmt: m2, better: "high" },
    { label: "Új lakás ára", grade: "B", note: "Deloitte Property Index 2026", get: (id) => LIVE_CITIES[id].pricePerM2, fmt: (v) => `${eur(v)}/m²`, better: "low" },
    { label: "Demokrácia-index", grade: "B", note: "EIU 2025, országos", get: (id) => LIVE_CITIES[id].quality.democracy, fmt: (v) => v.toFixed(2).replace(".", ","), better: "high" },
    { label: "Global Peace Index helyezés", grade: "B", note: "GPI 2026, országos", get: (id) => LIVE_CITIES[id].quality.gpiRank, fmt: (v) => `${v}.`, better: "low" },
    { label: "Angoltudás (EF EPI)", grade: "B", note: "EF EPI 2025, országos", get: (id) => LIVE_CITIES[id].quality.efEpi, fmt: (v) => String(v), better: "high" },
    { label: "Lakossági áramár", grade: "A", note: "Eurostat 2026 H1, €/kWh", get: (id) => LIVE_CITIES[id].quality.electricity, fmt: (v) => v.toFixed(3).replace(".", ","), better: "low" },
  ];
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="kicker">Összevetés · 4 város</div>
          <h1 className="mt-1 text-[26px] font-bold tracking-tight">Pénz és élet egymás mellett</h1>
          <p className="mt-1 max-w-[680px] text-[15px] text-ink-2">A legjobb érték zöld. Nincs „legjobb város”, csak neked jobb város. Az életminőség-mutatók országosak.</p>
        </div>
        <ScenarioSwitch />
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-line text-left">
              <th className="px-4 py-3 font-semibold">Mutató</th>
              {ALL_LIVE.map((id) => <th key={id} className="px-4 py-3 text-right font-semibold">{LIVE_CITIES[id].name}</th>)}
              <th className="px-4 py-3 text-right font-medium text-muted">Adat</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const vals = ALL_LIVE.map((id) => row.get(id));
              const valid = vals.filter((v): v is number => v !== null && v >= 0);
              const best = row.better === "high" ? Math.max(...valid) : row.better === "low" ? Math.min(...valid) : null;
              return (
                <tr key={row.label} className="border-t border-line-2">
                  <td className="px-4 py-2.5"><div className="font-medium">{row.label}</div>{row.note && <div className="text-[11px] text-muted">{row.note}</div>}</td>
                  {vals.map((v, i) => (
                    <td key={i} className={`px-4 py-2.5 text-right tabular-nums ${best !== null && v === best ? "font-semibold text-ahead" : ""}`}>{v === null ? "—" : row.fmt(v)}</td>
                  ))}
                  <td className="px-4 py-2.5 text-right"><GradeBadge g={row.grade} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
