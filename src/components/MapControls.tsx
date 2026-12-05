"use client";
import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowDownUp, Check, ChevronDown, Coffee, Frown, Home, Laugh, MapPin, Meh, PiggyBank, Plane, Search, Smile, Sun, Wallet,
  HeartPulse, type LucideIcon,
} from "lucide-react";
import { useApp } from "./AppState";
import { ALL_LIVE, FX_EUR_HUF, LIVE_CITIES, tierOf, type LiveCityId } from "@/lib/data/cities";
import { avgGross } from "@/lib/sim/engine";

/* ───────────── From → to search ───────────── */

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const SORTED = [...ALL_LIVE].sort((a, b) => LIVE_CITIES[a].name.localeCompare(LIVE_CITIES[b].name, "en"));

function matches(q: string, exclude?: LiveCityId) {
  const n = norm(q.trim());
  const list = SORTED.filter((id) => id !== exclude);
  if (!n) return list.filter((id) => !LIVE_CITIES[id].mock);
  const score = (id: LiveCityId) => {
    const c = LIVE_CITIES[id];
    const name = norm(c.name), country = norm(c.country), en = norm(c.en);
    if (name.startsWith(n)) return 0;
    if (en.split("|").some((w) => w.startsWith(n))) return 1;
    if (country.startsWith(n)) return 2;
    if (name.includes(n) || country.includes(n) || en.includes(n)) return 3;
    return 9;
  };
  return list.map((id) => [id, score(id)] as const).filter(([, s]) => s < 9).sort((a, b) => a[1] - b[1]).map(([id]) => id);
}

export function CityCombo({ label, value, placeholder, onPick, exclude, icon: Icon }: {
  label: string; value: LiveCityId | null; placeholder: string; onPick: (id: LiveCityId | null) => void; exclude?: LiveCityId; icon: LucideIcon;
}) {
  const [q, setQ] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const listId = useId();
  const box = useRef<HTMLDivElement>(null);
  const open = q !== null;
  const items = open ? matches(q, exclude).slice(0, 7) : [];
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setQ(null); };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [open]);
  const pick = (id: LiveCityId | null) => { onPick(id); setQ(null); };
  const text = open ? q : value ? LIVE_CITIES[value].name : "";

  return (
    <div ref={box} className="relative">
      <label className="flex items-center gap-3 py-2.5 pl-4 pr-14">
        <Icon size={16} className="shrink-0 text-dim" aria-hidden />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim">{label}</span>
          <input value={text} placeholder={placeholder} role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list"
            onFocus={(e) => { setQ(""); setActive(0); e.currentTarget.select(); }}
            onChange={(e) => { setQ(e.target.value); setActive(0); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(items.length - 1, a + 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
              else if (e.key === "Enter" && items[active]) { e.preventDefault(); pick(items[active]); (e.target as HTMLInputElement).blur(); }
              else if (e.key === "Escape") { setQ(null); (e.target as HTMLInputElement).blur(); }
            }}
            className="w-full bg-transparent text-[16px] font-semibold text-fg outline-none placeholder:font-normal placeholder:text-faint focus-visible:outline-none" />
        </span>
        {value && !open && <span className="shrink-0 font-mono text-[10.5px] text-dim">{LIVE_CITIES[value].country}</span>}
      </label>
      {open && (
        <ul id={listId} role="listbox" className="pop-in thin-scroll absolute left-0 right-0 top-full z-50 mt-1.5 max-h-[300px] overflow-y-auto rounded-2xl border border-white/10 bg-[#0d1117] p-1.5 shadow-[0_24px_60px_-20px_rgba(0,0,0,.9)]">
          {label === "Hova" && !q && (
            <li role="option" aria-selected={false}>
              <button type="button" onClick={() => pick(null)} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[13.5px] text-fg-2 hover:bg-white/[0.06]">
                <MapPin size={14} aria-hidden />Anywhere: show the whole map
              </button>
            </li>
          )}
          {items.map((id, i) => (
            <li key={id} role="option" aria-selected={i === active}>
              <button type="button" onMouseEnter={() => setActive(i)} onClick={() => pick(id)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left ${i === active ? "bg-white/[0.07]" : ""}`}>
                <span className="text-[13.5px] font-medium text-fg">{LIVE_CITIES[id].name}</span>
                <span className="flex items-center gap-2 font-mono text-[10.5px] text-dim">
                  {LIVE_CITIES[id].country}
                  {tierOf(id) === "mock" && <span className="rounded bg-white/[0.06] px-1 text-faint">demo</span>}
                  {id === value && <Check size={12} className="text-acc" />}
                </span>
              </button>
            </li>
          ))}
          {items.length === 0 && <li className="px-3 py-2 text-[13px] text-dim">No such city (yet).</li>}
        </ul>
      )}
    </div>
  );
}

export function RouteSearch({ dest, onDest }: { dest: LiveCityId | null; onDest: (id: LiveCityId | null) => void }) {
  const { profile, patchProfile, go } = useApp();
  const home = profile.home;
  const setHome = (id: LiveCityId) => {
    patchProfile({ home: id, targetCity: id === profile.targetCity ? (id === "vienna" ? "budapest" : "vienna") : profile.targetCity });
    if (dest === id) onDest(null);
  };
  const swap = () => { if (!dest) return; const h = home; setHome(dest); onDest(h); };
  const avg = profile.salaryAuto && profile.occupation === "other" && Object.keys(profile.spend).length === 0;
  const grossM = (profile.salaryAuto ? avgGross(home, profile) : (profile.huGrossMonthly * 12) / FX_EUR_HUF) / 12;

  return (
    <div className="pointer-events-auto flex flex-col gap-2">
      <div className="glass relative z-20 rounded-[22px] focus-within:border-acc/40">
        <CityCombo label="From" icon={Home} value={home} placeholder="Where do you live now?" onPick={(id) => id && setHome(id)} />
        <div className="mx-4 border-t border-white/[0.07]" />
        <CityCombo label="To" icon={Search} value={dest} placeholder="Anywhere" exclude={home} onPick={onDest} />
        <button type="button" onClick={swap} disabled={!dest} aria-label="Swap from and to" title="Swap"
          className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-edge bg-panel-2 text-fg-2 transition-colors hover:border-acc hover:text-acc disabled:opacity-30">
          <ArrowDownUp size={14} />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <div role="radiogroup" aria-label="Housing" className="glass inline-flex gap-0.5 rounded-full p-[3px]">
          {([["rent", "Renting"], ["own", "Owning"]] as const).map(([v, l]) => (
            <button key={v} type="button" role="radio" aria-checked={profile.housing === v} onClick={() => patchProfile({ housing: v })}
              className={`h-7 rounded-full px-3 text-[12px] transition-colors ${profile.housing === v ? "bg-fg font-semibold text-bg" : "text-fg-2 hover:text-fg"}`}>{l}</button>
          ))}
        </div>
        <div className="glass inline-flex h-[34px] items-center gap-1 rounded-full px-1.5">
          <button type="button" aria-label="Smaller flat" onClick={() => patchProfile({ flatM2: Math.max(20, profile.flatM2 - 5) })} className="h-6 w-6 rounded-full text-fg-2 hover:bg-white/10 hover:text-fg">−</button>
          <span className="min-w-[46px] text-center font-mono text-[12px] text-fg">{profile.flatM2} m²</span>
          <button type="button" aria-label="Bigger flat" onClick={() => patchProfile({ flatM2: Math.min(200, profile.flatM2 + 5) })} className="h-6 w-6 rounded-full text-fg-2 hover:bg-white/10 hover:text-fg">+</button>
        </div>
        <button type="button" onClick={() => go("profile")}
          className="glass inline-flex h-[34px] items-center gap-1.5 rounded-full px-3 text-[12px] text-fg-2 hover:text-fg">
          <Wallet size={13} aria-hidden />
          {avg ? `average person, €${Math.round(grossM).toLocaleString("en-GB")} gross/mo` : `${profile.occupationLabel}, ${profile.age}`}
          <span className="text-acc">· edit</span>
        </button>
      </div>
    </div>
  );
}

/* ───────────── Lenses: icons on the map ───────────── */

export type LensId = "money" | "life" | "happy" | "save" | "flat" | "sun" | "coffee" | "far";
export interface Lens { id: LensId; label: string; q: string; icon: LucideIcon; color: string; src: string }

export const LENSES: Lens[] = [
  { id: "money", label: "Money", q: "Where would you be ahead?", icon: Wallet, color: "#c8ff2e", src: "Own engine, 5-year wealth difference" },
  { id: "life", label: "Overall life", q: "Where would your life be best overall?", icon: HeartPulse, color: "#c8ff2e", src: "Weighted score of 16 dimensions, your weights (Life swap tab)" },
  { id: "happy", label: "Happiness", q: "Where would you be happiest?", icon: Smile, color: "#ffd23f", src: "World Happiness Report 2026, national 0–10" },
  { id: "save", label: "Savings", q: "Where would you save the most?", icon: PiggyBank, color: "#ff8fd0", src: "Own engine, first-month savings with your lifestyle" },
  { id: "flat", label: "Flat", q: "Where would your flat be biggest?", icon: Home, color: "#6cc7ff", src: "m² you could buy from 5 years of savings (20% down + costs)" },
  { id: "sun", label: "Sunshine", q: "Where would you get the most sun?", icon: Sun, color: "#ffa53b", src: "Annual sunshine hours, rounded climate normals" },
  { id: "coffee", label: "Coffee", q: "How many coffees would your monthly savings buy?", icon: Coffee, color: "#d6a77a", src: "Monthly savings ÷ estimated cappuccino price (from price level)" },
  { id: "far", label: "Distance", q: "How far from home would you be?", icon: Plane, color: "#b69cff", src: "Straight-line distance from your home city" },
];

/** Happiness face by score */
export const faceFor = (score: number): LucideIcon => (score >= 7 ? Laugh : score >= 6.3 ? Smile : score >= 5.5 ? Meh : Frown);

export function LensPicker({ value, onChange }: { value: LensId; onChange: (l: LensId) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const cur = LENSES.find((l) => l.id === value)!;
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("pointerdown", close); window.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open}
        className="glass flex h-11 items-center gap-2.5 rounded-full pl-2 pr-3.5 text-[13px] font-medium text-fg">
        <span className="flex h-7 w-7 items-center justify-center rounded-full" style={{ background: `${cur.color}22`, color: cur.color }}><cur.icon size={16} /></span>
        <span className="hidden sm:inline"><span className="text-dim">Lens:</span> {cur.label}</span>
        <ChevronDown size={15} className={`text-dim transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul role="listbox" aria-label="Map lens" className="pop-in absolute right-0 top-full z-50 mt-2 w-[270px] rounded-2xl border border-white/10 bg-[#0d1117] p-1.5 shadow-[0_24px_60px_-20px_rgba(0,0,0,.9)]">
          {LENSES.map((l) => (
            <li key={l.id} role="option" aria-selected={l.id === value}>
              <button type="button" onClick={() => { onChange(l.id); setOpen(false); }}
                className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-white/[0.06] ${l.id === value ? "bg-white/[0.05]" : ""}`}>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={{ background: `${l.color}1f`, color: l.color }}><l.icon size={17} /></span>
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-semibold text-fg">{l.label}</span>
                  <span className="block truncate text-[11.5px] text-dim">{l.q}</span>
                </span>
                {l.id === value && <Check size={14} className="ml-auto shrink-0 text-acc" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
