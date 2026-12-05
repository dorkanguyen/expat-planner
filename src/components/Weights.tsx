"use client";
import { RotateCcw } from "lucide-react";
import { useApp, useResult } from "./AppState";
import { buildDims, DEFAULT_WEIGHTS, weightOf, type Group } from "@/lib/life";

const GROUPS: Group[] = ["Work", "Money", "Home", "Everyday", "Wellbeing"];
const GROUP_NAME: Record<Group, string> = { Work: "Work", Money: "Money", Home: "Home", Everyday: "Everyday life", Wellbeing: "Wellbeing" };

const PRESETS: { name: string; w: Record<string, number> }[] = [
  { name: "Balanced", w: DEFAULT_WEIGHTS },
  { name: "Money first", w: { ...DEFAULT_WEIGHTS, pay: 16, save: 18, wealth: 18, gross: 8, happy: 4, sun: 2, trip: 3, fun: 2 } },
  { name: "Quality of life", w: { ...DEFAULT_WEIGHTS, happy: 20, sun: 12, space: 10, trip: 10, pay: 4, save: 4, wealth: 4, gross: 2 } },
  { name: "Close to home", w: { ...DEFAULT_WEIGHTS, trip: 22, lang: 10, happy: 10 } },
];

/** Importance sliders for every life dimension. Raw values 0–20, shown as % of the total. */
export function WeightsEditor({ compact = false }: { compact?: boolean }) {
  const { profile, patchProfile } = useApp();
  const r = useResult();
  const dims = buildDims(r, profile);
  const total = dims.reduce((s, d) => s + weightOf(profile, d.id), 0) || 1;
  const set = (id: string, v: number) => patchProfile({ weights: { ...profile.weights, [id]: v } });
  const custom = Object.keys(profile.weights).length > 0;
  const active = PRESETS.find((p) => dims.every((d) => (p.w[d.id] ?? 0) === weightOf(profile, d.id)))?.name;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map((p) => (
          <button key={p.name} type="button" aria-pressed={active === p.name}
            onClick={() => patchProfile({ weights: p.name === "Balanced" ? {} : { ...p.w } })}
            className={`h-8 rounded-full border px-3.5 text-[12.5px] transition-colors ${active === p.name ? "border-fg bg-fg font-semibold text-bg" : "border-white/[0.1] text-fg-2 hover:text-fg"}`}>
            {p.name}
          </button>
        ))}
        {custom && (
          <button type="button" onClick={() => patchProfile({ weights: {} })} className="ml-auto flex items-center gap-1.5 text-[12px] text-dim hover:text-fg">
            <RotateCcw size={13} />Reset
          </button>
        )}
      </div>
      <div className={`grid gap-x-8 gap-y-4 ${compact ? "md:grid-cols-2" : "md:grid-cols-2 xl:grid-cols-3"}`}>
        {GROUPS.map((g) => {
          const gd = dims.filter((d) => d.group === g);
          const share = gd.reduce((s, d) => s + weightOf(profile, d.id), 0) / total;
          return (
            <div key={g} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between border-b border-white/[0.06] pb-1.5">
                <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-dim">{GROUP_NAME[g]}</span>
                <span className="font-mono text-[11px] text-fg-2">{Math.round(share * 100)}%</span>
              </div>
              {gd.map((d) => {
                const w = weightOf(profile, d.id);
                const pct = Math.round((w / total) * 100);
                return (
                  <label key={d.id} className="grid grid-cols-[minmax(0,1fr)_minmax(90px,130px)_34px] items-center gap-3 py-1 text-[13px]">
                    <span className="flex min-w-0 items-center gap-2 text-fg-2"><d.icon size={14} className="shrink-0 text-dim" aria-hidden /><span className="truncate">{d.label}</span></span>
                    <input type="range" min={0} max={20} step={1} value={w} onChange={(e) => set(d.id, Number(e.target.value))}
                      aria-label={`Importance of ${d.label}`} className="slide-thin" style={{ ["--p" as string]: `${(w / 20) * 100}%` }} />
                    <span className="text-right font-mono text-[12px] text-fg">{pct}%</span>
                  </label>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
