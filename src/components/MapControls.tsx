"use client";
import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowDownUp, Check, ChevronDown, Frown, Home, Laugh, MapPin, Meh, PiggyBank, Plane, Search, Smile, Sun, Wallet,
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

export function CityCombo({ label, value, placeholder, onPick, exclude, icon: Icon, allowAny = false }: {
  label: string; value: LiveCityId | null; placeholder: string; onPick: (id: LiveCityId | null) => void; exclude?: LiveCityId; icon: LucideIcon;
  /** offer "Anywhere: show the whole map" to clear the choice */
  allowAny?: boolean;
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
          {allowAny && !q && (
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
        <CityCombo label="To" icon={Search} value={dest} placeholder="Anywhere" exclude={home} onPick={onDest} allowAny />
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

export type LensId = "money" | "life" | "happy" | "save" | "flat" | "sun" | "far";
export interface Lens { id: LensId; label: string; q: string; icon: LucideIcon; color: string; src: string; how: string }

export const LENSES: Lens[] = [
  { id: "money", label: "Money", q: "Where would you be ahead?", icon: Wallet, color: "#c8ff2e", src: "Own engine, 5-year wealth difference", how: "Your savings in that city minus staying home, at the time machine's month: pay after tax, rent, living costs, trips home and one-off moving costs, in the chosen scenario." },
  { id: "life", label: "Overall life", q: "Where would your life be best overall?", icon: HeartPulse, color: "#c8ff2e", src: "Weighted score of 13 items in 5 areas", how: "Each city is ranked among all cities on 13 items (pay, savings, rent, space, prices, happiness, distance, language…), grouped into 5 areas and weighted by your priorities on the Ranking tab. 0–100." },
  { id: "happy", label: "Happiness", q: "Where would you be happiest?", icon: Smile, color: "#c8ff2e", src: "World Happiness Report 2026, national 0–10", how: "World Happiness Report 2026: how people rate their lives, 0–10. A national average, not per city." },
  { id: "save", label: "Savings", q: "Where would you save the most?", icon: PiggyBank, color: "#c8ff2e", src: "Own engine, first-month savings with your lifestyle", how: "What is left in the first month: net pay and benefits minus rent, bills, food, transport, going out and other costs, with your lifestyle." },
  { id: "flat", label: "Flat", q: "Where would your flat be biggest?", icon: Home, color: "#c8ff2e", src: "m² you could buy from 5 years of savings (20% down + costs)", how: "How many m² of a new flat your savings after 5 years buy: 20% down payment plus purchase costs, at the city's price per m²." },
  { id: "sun", label: "Sunshine", q: "Where would you get the most sun?", icon: Sun, color: "#c8ff2e", src: "Sunny hours a year, rounded climate normals (unverified)", how: "Sunny hours in an average year, from long-term climate normals, rounded. Unverified: carried over from an earlier version, not re-checked against the weather services." },
  { id: "far", label: "Distance", q: "How far from home would you be?", icon: Plane, color: "#c8ff2e", src: "Straight-line distance from your home city", how: "Straight-line distance from your home city, in km. Closer counts as better: bigger and brighter." },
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
    <div ref={box} className="relative flex items-center gap-1.5">
      <InfoTip label={`How ${cur.label} is calculated`} text={cur.how} glass />
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open}
        className="glass flex h-11 items-center gap-2.5 rounded-full pl-2 pr-3.5 text-[13px] font-medium text-fg">
        <span className="flex h-7 w-7 items-center justify-center rounded-full" style={{ background: `${cur.color}22`, color: cur.color }}><cur.icon size={16} /></span>
        <span className="hidden sm:inline"><span className="text-dim">Lens:</span> {cur.label}</span>
        <ChevronDown size={15} className={`text-dim transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul role="listbox" aria-label="Map lens" className="pop-in absolute right-0 top-full z-50 mt-2 w-[300px] rounded-2xl border border-white/10 bg-[#0d1117] p-1.5 shadow-[0_24px_60px_-20px_rgba(0,0,0,.9)]">
          {LENSES.map((l) => (
            <li key={l.id} role="option" aria-selected={l.id === value} className="relative flex items-center">
              <button type="button" onClick={() => { onChange(l.id); setOpen(false); }}
                className={`flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-white/[0.06] ${l.id === value ? "bg-white/[0.05]" : ""}`}>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={{ background: `${l.color}1f`, color: l.color }}><l.icon size={17} /></span>
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-semibold text-fg">{l.label}</span>
                  <span className="block truncate text-[11.5px] text-dim">{l.q}</span>
                </span>
                {l.id === value && <Check size={14} className="ml-auto shrink-0 text-acc" />}
              </button>
              <InfoTip label={`How ${l.label} is calculated`} text={l.how} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** A small "i": hover or focus it to read how a lens is calculated. The tip opens to the left. */
function InfoTip({ label, text, glass }: { label: string; text: string; glass?: boolean }) {
  return (
    <span className="group relative shrink-0">
      <button type="button" aria-label={label}
        className={`flex items-center justify-center rounded-full font-serif text-[13px] font-semibold italic text-fg-2 hover:text-fg focus-visible:outline-2 focus-visible:outline-acc ${glass ? "glass h-11 w-11" : "mr-1 h-7 w-7 border border-white/15"}`}>i</button>
      <span role="tooltip" className="pointer-events-none invisible absolute right-full top-1/2 z-[60] mr-2 w-[260px] -translate-y-1/2 rounded-xl border border-white/10 bg-[#0d1117] px-3.5 py-2.5 text-[12.5px] font-normal not-italic leading-relaxed text-fg-2 opacity-0 shadow-[0_18px_40px_-16px_rgba(0,0,0,.9)] transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
        <b className="mb-0.5 block text-[12.5px] font-semibold text-fg">{label}</b>{text}
      </span>
    </span>
  );
}
