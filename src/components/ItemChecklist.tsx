"use client";
import { useApp, useResult } from "./AppState";
import { GradeBadge } from "./Badge";
import { itemsFor, isOn, type ItemId } from "@/lib/sim/engine";
import type { LiveCityId } from "@/lib/data/cities";

const COMPACT: ItemId[] = ["tax", "huRelief", "nl30", "double", "move", "gap", "lang", "cost_flights"];

export function ItemChecklist({ cityId, compact = false }: { cityId: LiveCityId; compact?: boolean }) {
  const { profile, toggles, toggle, setToggles } = useApp();
  const res = useResult();
  let items = itemsFor(cityId, profile, res);
  if (compact) items = items.filter((i) => COMPACT.includes(i.id) && i.applicable);
  else items = items.filter((i) => !i.id.startsWith("cost_"));
  const off = Object.values(toggles).filter((v) => v === false).length;
  return (
    <div className="flex flex-col">
      {items.map((it) => (
        <label key={it.id} className={`flex items-start gap-3 border-t border-edge-2 py-3 text-[13px] leading-snug first:border-t-0 ${it.applicable ? "cursor-pointer" : "opacity-45"}`}>
          <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0" checked={isOn(toggles, it.id)} disabled={!it.applicable} onChange={() => toggle(it.id)} />
          <span className="min-w-0 flex-1">
            <span className="font-medium text-fg">{it.label}</span>
            <span className="ml-2 font-mono text-[10px] uppercase tracking-wider text-faint">{it.kind}</span>
            <span className="mt-0.5 block font-mono text-[12px] text-fg-2">{it.amount}</span>
            {!compact && <span className="mt-0.5 block text-[11.5px] text-dim">Forrás: {it.src}</span>}
          </span>
          <GradeBadge g={it.grade} />
        </label>
      ))}
      {off > 0 && (
        <button onClick={() => setToggles({})} className="mt-2 self-start font-mono text-[12px] text-acc hover:underline">
          Minden tétel vissza ({off} kikapcsolva)
        </button>
      )}
    </div>
  );
}
