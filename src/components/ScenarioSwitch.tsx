"use client";
import { useApp } from "./AppState";
import type { Scenario } from "@/lib/sim/engine";

const LABELS: Record<Scenario, string> = { opt: "Optimista", real: "Reális", pess: "Pesszimista" };

export function ScenarioSwitch({ compact = false }: { compact?: boolean }) {
  const { scenario, setScenario } = useApp();
  return (
    <div className="inline-flex gap-0.5 rounded-[10px] bg-line-2 p-[3px]" role="radiogroup" aria-label="Forgatókönyv">
      {(["opt", "real", "pess"] as Scenario[]).map((s) => (
        <button key={s} role="radio" aria-checked={scenario === s} onClick={() => setScenario(s)}
          className={`${compact ? "h-7 px-2.5 text-xs" : "h-8 px-3 text-[13px]"} rounded-lg ${scenario === s ? "bg-white font-semibold text-ink shadow-sm" : "text-muted"}`}>
          {LABELS[s]}
        </button>
      ))}
    </div>
  );
}
