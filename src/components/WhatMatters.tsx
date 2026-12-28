"use client";
import { useApp } from "./AppState";
import { AREA_PRESETS, AREAS, areaWeight, type Group } from "@/lib/life";

/** "What matters to you": the five area weights. Stored in the shared profile, so the Ranking tab,
 *  the Profile tab and the map's Overall life lens always show the same setting. */
export function WhatMatters({ className = "", hideTitle = false, compact = false }: { className?: string; hideTitle?: boolean; compact?: boolean }) {
  const { profile, patchProfile } = useApp();
  const total = AREAS.reduce((s, [g]) => s + areaWeight(profile, g), 0) || 1;
  const active = AREA_PRESETS.find(([, w]) => AREAS.every(([g]) => w[g] === areaWeight(profile, g)))?.[0];
  const setW = (w: Partial<Record<Group, number>>) => patchProfile({ weights: { ...profile.weights, ...w } });
  if (compact) return (
    // one row of presets and five short sliders side by side: fits above the top 5 in the half-screen panel
    <section aria-label="What matters to you" className={className}>
      <div className="flex flex-wrap items-center gap-1.5">
        <h2 className="mr-1.5 text-[15px] font-semibold">What matters to you</h2>
        {AREA_PRESETS.map(([name, w]) => (
          <button key={name} type="button" aria-pressed={active === name} onClick={() => setW(w)}
            className={`h-7 rounded-full px-2.5 text-[12.5px] transition-colors ${active === name ? "bg-fg font-semibold text-bg" : "border border-edge text-fg-2 hover:text-fg"}`}>{name}</button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-5 gap-3">
        {AREAS.map(([g, label]) => {
          const w = areaWeight(profile, g);
          return (
            <div key={g} title={`${Math.round((w / total) * 100)}% of your score`}>
              <div className="flex items-baseline justify-between gap-1">
                <label htmlFor={`w-${g}`} className="truncate text-[13px] text-fg-2">{label.replace(" costs", "")}</label>
                <b className="text-[13px]">{w}</b>
              </div>
              <input id={`w-${g}`} type="range" min={0} max={10} step={1} value={w} onChange={(e) => setW({ [g]: Number(e.target.value) })}
                aria-label={`${label}: ${Math.round((w / total) * 100)}% of your score`}
                className="scrub mt-1 w-full" style={{ ["--p" as string]: `${w * 10}%` }} />
            </div>
          );
        })}
      </div>
    </section>
  );
  return (
    <section aria-label="What matters to you" className={className}>
      {!hideTitle && <h2 className="text-[17px] font-semibold">What matters to you</h2>}
      <div role="group" aria-label="Presets" className="mb-1 mt-2.5 flex flex-wrap gap-1.5">
        {AREA_PRESETS.map(([name, w]) => (
          <button key={name} type="button" aria-pressed={active === name} onClick={() => setW(w)}
            className={`h-7 rounded-full px-2.5 text-[12.5px] transition-colors ${active === name ? "bg-fg font-semibold text-bg" : "border border-edge text-fg-2 hover:text-fg"}`}>{name}</button>
        ))}
      </div>
      {AREAS.map(([g, label]) => {
        const w = areaWeight(profile, g);
        return (
          <div key={g} className="border-b border-edge py-1.5 last:border-b-0">
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor={`w-${g}`} className="text-[15px]">{label}<span className="ml-2 text-[12.5px] text-dim">{Math.round((w / total) * 100)}% of your score</span></label>
              <b className="text-[15px]">{w}</b>
            </div>
            <input id={`w-${g}`} type="range" min={0} max={10} step={1} value={w} onChange={(e) => setW({ [g]: Number(e.target.value) })}
              className="scrub mt-1.5 w-full" style={{ ["--p" as string]: `${w * 10}%` }} />
          </div>
        );
      })}
      <p className="mt-2 text-[12.5px] leading-snug text-dim [@media(max-height:760px)]:hidden">Each area mixes several items: money is pay, savings and wealth; home is rent, space and buying.</p>
    </section>
  );
}
