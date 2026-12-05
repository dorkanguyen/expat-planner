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
        <label key={it.id} className={`flex items-start gap-2.5 border-t border-line-2 py-2 text-[13px] leading-snug first:border-t-0 ${it.applicable ? "cursor-pointer" : "opacity-55"}`}>
          <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0" checked={isOn(toggles, it.id)} disabled={!it.applicable}
            onChange={() => toggle(it.id)} />
          <span className="min-w-0 flex-1">
            <span className="font-semibold">{it.label}</span>
            <span className="ml-1.5 text-[11px] text-faint">{it.kind}</span>
            <br />
            <span className="text-ink-2">{it.amount}</span>
            {!compact && <><br /><span className="text-[11.5px] text-muted">Forrás: {it.src}</span></>}
          </span>
          <GradeBadge g={it.grade} />
        </label>
      ))}
      {off > 0 && (
        <button onClick={() => setToggles({})} className="mt-2 self-start text-xs font-semibold text-brand hover:underline">
          Minden tétel vissza ({off} kikapcsolva)
        </button>
      )}
    </div>
  );
}
