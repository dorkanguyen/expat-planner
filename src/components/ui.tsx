"use client";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, X } from "lucide-react";
import { ALL_LIVE, LIVE_CITIES, tierOf, type LiveCityId } from "@/lib/data/cities";

const ALL_SORTED = [...ALL_LIVE].sort((a, b) => LIVE_CITIES[a].name.localeCompare(LIVE_CITIES[b].name, "en"));

export function PageHead({ label, title, sub, right }: { label: string; title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-5">
      <div className="min-w-0 max-w-[780px]">
        <div className="label pr-12 md:pr-0">{label}</div>
        <h1 className="mt-3 font-display text-[34px] font-semibold leading-[1.02] tracking-[-0.03em] md:text-[48px]">{title}</h1>
        {sub && <p className="mt-3 text-[15px] leading-relaxed text-fg-2 md:text-[16px]">{sub}</p>}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </header>
  );
}

export function Seg<T extends string>({ value, options, onChange, size = "md", label }: {
  value: T; options: [T, string][]; onChange: (v: T) => void; size?: "sm" | "md"; label?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex gap-0.5 rounded-full border border-edge bg-bg/60 p-[3px]">
      {options.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
          className={`${size === "sm" ? "h-7 px-2.5 text-[12px]" : "h-8 px-3.5 text-[13px]"} whitespace-nowrap rounded-full transition-colors ${
            value === v ? "bg-fg font-semibold text-bg" : "text-dim hover:text-fg"
          }`}>
          {l}
        </button>
      ))}
    </div>
  );
}

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "ahead" | "behind" }) {
  return (
    <div className="tile flex flex-col gap-1.5 px-4 py-4 sm:px-5">
      <div className="label">{label}</div>
      <div className={`font-mono text-[20px] font-medium leading-tight tracking-tight sm:text-[26px] md:text-[30px] ${tone === "ahead" ? "text-ahead" : tone === "behind" ? "text-behind" : "text-fg"}`}>{value}</div>
      {sub && <div className="text-[12px] text-dim">{sub}</div>}
    </div>
  );
}

export function TileHead({ title, note }: { title: string; note?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="font-display text-[19px] font-semibold tracking-[-0.01em]">{title}</h2>
      {note && <span className="text-[12px] text-dim">{note}</span>}
    </div>
  );
}

export function CitySelect({ value, onChange, label = "City", exclude }: { value: LiveCityId; onChange: (id: LiveCityId) => void; label?: string; exclude?: LiveCityId }) {
  return (
    <label className="relative inline-flex">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as LiveCityId)}
        className="field h-10 cursor-pointer appearance-none rounded-full pl-4 pr-10 text-[13.5px] font-medium">
        {([["Europe", false], ["World · demo data", true]] as const).map(([g, mock]) => (
          <optgroup key={g} label={g}>
            {ALL_SORTED.filter((id) => id !== exclude && !!LIVE_CITIES[id].mock === mock).map((id) => (
              <option key={id} value={id}>{LIVE_CITIES[id].name} · {LIVE_CITIES[id].country}{tierOf(id) === "approx" ? " (≈)" : ""}</option>
            ))}
          </optgroup>
        ))}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-dim" aria-hidden />
    </label>
  );
}

/** A centred pop-up over the current tab. Escape or a click outside closes it (and only it). */
export function Modal({ open, onClose, title, children, width = 760 }: { open: boolean; onClose: () => void; title: string; children: ReactNode; width?: number }) {
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-6"
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
      <div aria-hidden onClick={onClose} className="fade-in absolute inset-0 bg-bg/70 backdrop-blur-[3px]" />
      <div role="dialog" aria-modal="true" aria-label={title} style={{ maxWidth: width }}
        className="pop-in thin-scroll relative max-h-[92dvh] w-full overflow-y-auto rounded-[26px] border border-edge bg-panel p-5 md:p-7">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">{title}</h2>
          <button type="button" autoFocus onClick={onClose} aria-label="Close" className="glass flex h-10 w-10 items-center justify-center rounded-full text-fg-2 hover:text-fg"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
