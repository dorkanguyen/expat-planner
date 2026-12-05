"use client";
import { useMemo, type ReactNode } from "react";
import {
  ArrowDownUp, Briefcase, Building2, Coffee, Coins, Home, KeyRound, Languages, PartyPopper, PiggyBank, Plane, Ruler, Search,
  ShoppingBasket, Sun, Timer, TrainFront, TrendingUp, type LucideIcon,
} from "lucide-react";
import { useApp, useResult } from "@/components/AppState";
import { CityCombo, faceFor } from "@/components/MapControls";
import { ALL_LIVE, LIVE_CITIES, type LiveCityId } from "@/lib/data/cities";
import { CODE, HAPPINESS, SUN, coffeePrice, distanceKm, tripCostKm } from "@/lib/data/fun";
import { BASE_M2, MONTHS, type SimResult } from "@/lib/sim/engine";
import type { Profile } from "@/lib/sim/profile";
import { eur, num, plainEur } from "@/lib/ui/format";

type Group = "Work" | "Money" | "Home" | "Everyday" | "Wellbeing";
interface Dim {
  id: string;
  group: Group;
  label: string;
  icon: LucideIcon;
  /** value for a city; null = no data */
  get: (id: LiveCityId) => number | null;
  fmt: (v: number) => string;
  /** one pictogram per this much */
  unit: number;
  better: "high" | "low";
  /** optional custom pictogram (e.g. happiness faces) */
  glyph?: (v: number) => LucideIcon;
  note?: (home: number, dest: number) => string;
}

const LEVEL_SCORE = { none: 0, basic: 0.5, good: 1 } as const;
const flightHours = (km: number) => (km < 50 ? 0 : km / 750 + 0.75);

function buildDims(r: SimResult, p: Profile): Dim[] {
  const home = r.home;
  const rpm = (id: LiveCityId) => LIVE_CITIES[id].cost.rent / BASE_M2;
  const c = (id: LiveCityId) => r.cities[id];
  return [
    { id: "gross", group: "Work", label: "Gross salary", icon: Briefcase, get: (id) => c(id).grossAnnual, fmt: (v) => `${eur(v)}/yr`, unit: 6000, better: "high",
      note: (h, d) => `${(d / h).toFixed(1)}× your current gross (${c(destOf(r, p)).grossSource})` },
    { id: "coffeework", group: "Work", label: "Work time for one coffee", icon: Timer, get: (id) => (coffeePrice(id) / (c(id).month1.net / 160)) * 60, fmt: (v) => `${v.toFixed(1)} min`, unit: 1, better: "low",
      note: () => "Cappuccino price ÷ net hourly pay (160 h/month)" },
    { id: "pay", group: "Money", label: "Take-home pay", icon: Coins, get: (id) => c(id).month1.net, fmt: (v) => `${eur(v)}/mo`, unit: 300, better: "high" },
    { id: "save", group: "Money", label: "Left over each month", icon: PiggyBank, get: (id) => c(id).month1.savings, fmt: (v) => `${plainEur(v)}/mo`, unit: 100, better: "high" },
    { id: "wealth", group: "Money", label: "Wealth after 5 years", icon: TrendingUp, get: (id) => c(id).wealth[MONTHS], fmt: plainEur, unit: 5000, better: "high" },
    { id: "rent", group: "Home", label: p.housing === "own" ? "Housing cost (mortgage)" : "Rent for your flat", icon: KeyRound, get: (id) => c(id).month1.costs.rent, fmt: (v) => `${eur(v)}/mo`, unit: 150, better: "low" },
    { id: "space", group: "Home", label: "Today’s rent money buys", icon: Ruler, get: (id) => (p.flatM2 * rpm(home)) / rpm(id), fmt: (v) => `${Math.round(v)} m²`, unit: 5, better: "high",
      note: (h, d) => (d < h ? `Your ${Math.round(h)} m² shrinks to ${Math.round(d)} m² for the same money` : `Your ${Math.round(h)} m² grows to ${Math.round(d)} m² for the same money`) },
    { id: "flat", group: "Home", label: "Flat you could buy in 5 years", icon: Building2, get: (id) => r.m2[id][MONTHS], fmt: (v) => `${Math.max(0, Math.round(v))} m²`, unit: 5, better: "high" },
    { id: "food", group: "Everyday", label: "Groceries", icon: ShoppingBasket, get: (id) => c(id).month1.costs.food, fmt: (v) => `${eur(v)}/mo`, unit: 40, better: "low" },
    { id: "coffee", group: "Everyday", label: "A cappuccino", icon: Coffee, get: (id) => coffeePrice(id), fmt: (v) => `€${v.toFixed(2)}`, unit: 0.5, better: "low",
      note: (_h, d) => `Your monthly savings there = ${num(Math.max(0, c(destOf(r, p)).month1.savings) / d)} coffees` },
    { id: "transport", group: "Everyday", label: "Getting around", icon: TrainFront, get: (id) => c(id).month1.costs.transport, fmt: (v) => `${eur(v)}/mo`, unit: 10, better: "low" },
    { id: "fun", group: "Everyday", label: "Going out", icon: PartyPopper, get: (id) => c(id).month1.costs.fun, fmt: (v) => `${eur(v)}/mo`, unit: 30, better: "low" },
    { id: "happy", group: "Wellbeing", label: "Happiness", icon: faceFor(6.5), get: (id) => HAPPINESS[LIVE_CITIES[id].iso] ?? null, fmt: (v) => `${v.toFixed(1)}/10`, unit: 1, better: "high", glyph: faceFor,
      note: () => "National life evaluation, World Happiness Report 2026" },
    { id: "sun", group: "Wellbeing", label: "Sunshine", icon: Sun, get: (id) => SUN[id], fmt: (v) => `${num(v)} h/yr`, unit: 250, better: "high",
      note: (h, d) => `${d >= h ? "+" : "−"}${Math.round(Math.abs(d - h) / 8)} full sunny days a year` },
    { id: "trip", group: "Wellbeing", label: "Trip back home", icon: Plane, get: (id) => distanceKm(home, id), fmt: (v) => (v < 50 ? "you are home" : `${flightHours(v).toFixed(1)} h · €${tripCostKm(v)}`), unit: 400, better: "low",
      note: (_h, d) => (d < 50 ? "" : `${num(d)} km as the crow flies`) },
    { id: "lang", group: "Work", label: "Work language", icon: Languages, get: (id) => { const l = LIVE_CITIES[id].lang; return l ? LEVEL_SCORE[p[l]] : 1; }, fmt: (v) => (v >= 1 ? "you’re fluent" : v >= 0.5 ? "basic, need to improve" : "you don’t speak it"), unit: 0.25, better: "high",
      note: () => { const l = LIVE_CITIES[destOf(r, p)].lang; return l ? `At work: ${l === "german" ? "German" : "English"}` : "At work: the local language"; } },
  ];
}

const destOf = (r: SimResult, p: Profile): LiveCityId => (p.targetCity !== r.home ? p.targetCity : r.home === "vienna" ? "budapest" : "vienna");

/** percentile 0..1 among all cities, oriented so that 1 = best */
function score(d: Dim, id: LiveCityId): number | null {
  const v = d.get(id);
  if (v === null) return null;
  const all = ALL_LIVE.map(d.get).filter((x): x is number => x !== null);
  const below = all.filter((x) => (d.better === "high" ? x < v : x > v)).length;
  return all.length > 1 ? below / (all.length - 1) : 0.5;
}

export function SwapView() {
  const { profile, patchProfile, setCity } = useApp();
  const r = useResult();
  const home = r.home, dest = destOf(r, profile);
  const H = LIVE_CITIES[home], D = LIVE_CITIES[dest];
  const dims = useMemo(() => buildDims(r, profile), [r, profile]);

  const rows = dims.map((d) => {
    const h = d.get(home), t = d.get(dest);
    const better = h === null || t === null ? 0 : Math.abs(t - h) <= Math.abs(h) * 0.02 ? 0 : (t > h) === (d.better === "high") ? 1 : -1;
    return { d, h, t, better, sh: score(d, home), st: score(d, dest) };
  });
  const wins = rows.filter((x) => x.better > 0).length, losses = rows.filter((x) => x.better < 0).length;

  const setHome = (id: LiveCityId) => patchProfile({ home: id, targetCity: id === profile.targetCity ? (id === "vienna" ? "budapest" : "vienna") : profile.targetCity });
  const setDest = (id: LiveCityId) => { patchProfile({ targetCity: id }); setCity(id); };
  const swap = () => patchProfile({ home: dest, targetCity: home });

  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col gap-5 pr-12 md:pr-0">
        <span className="label">Life swap</span>
        <h1 className="font-display text-[38px] font-medium leading-[0.98] tracking-[-0.03em] md:text-[56px]">
          From <em className="text-fg-2">{H.name}</em> to <em className="text-acc">{D.name}</em>:<br className="hidden md:block" /> what happens to you?
        </h1>
        <div className="glass relative z-20 grid max-w-[720px] rounded-[22px] md:grid-cols-[1fr_auto_1fr] md:items-center">
          <CityCombo label="From" icon={Home} value={home} placeholder="Where do you live?" onPick={(id) => id && setHome(id)} />
          <button type="button" onClick={swap} aria-label="Swap from and to" title="Swap"
            className="mx-auto my-1 flex h-9 w-9 items-center justify-center rounded-full border border-edge bg-panel-2 text-fg-2 transition-colors hover:border-acc hover:text-acc md:my-0 md:rotate-90">
            <ArrowDownUp size={15} />
          </button>
          <CityCombo label="To" icon={Search} value={dest} exclude={home} placeholder="Where to?" onPick={(id) => id && setDest(id)} />
        </div>
      </header>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="tile flex flex-col items-center p-5 md:p-7">
          <div className="flex w-full items-baseline justify-between">
            <h2 className="font-display text-[22px] font-medium">The shape of your life</h2>
            <span className="font-mono text-[10px] text-faint">rank among {ALL_LIVE.length} cities</span>
          </div>
          <Radar key={`${home}-${dest}`} rows={rows.map((x) => ({ label: x.d.label, icon: x.d.icon, a: x.sh, b: x.st }))} />
          <div className="mt-2 flex gap-5 font-mono text-[11px]">
            <span className="flex items-center gap-2 text-fg-2"><span className="h-2.5 w-2.5 rounded-sm border border-[#8fa3bf] bg-[#8fa3bf]/25" />{H.name}</span>
            <span className="flex items-center gap-2 text-acc"><span className="h-2.5 w-2.5 rounded-sm border border-acc bg-acc/25" />{D.name}</span>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="paper relative overflow-hidden rounded-[26px] p-6 md:p-8">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-2">Verdict · {CODE[home]} → {CODE[dest]}</div>
            <div className="mt-3 flex items-end gap-4">
              <span className="font-display text-[88px] font-semibold leading-[0.8] tracking-[-0.04em] text-ink">{wins}</span>
              <span className="pb-1 font-display text-[22px] italic leading-tight text-ink">of {rows.length} things<br />get better</span>
            </div>
            <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-ink/10">
              <div className="bg-[#3d7a00]" style={{ width: `${(wins / rows.length) * 100}%` }} />
              <div className="bg-ink/20" style={{ width: `${((rows.length - wins - losses) / rows.length) * 100}%` }} />
              <div className="bg-[#c2341b]" style={{ width: `${(losses / rows.length) * 100}%` }} />
            </div>
            <div className="mt-2 flex justify-between font-mono text-[10.5px] text-ink-2"><span>{wins} better</span><span>{rows.length - wins - losses} same</span><span>{losses} worse</span></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Pile title="Biggest wins" tone="ahead" items={rows.filter((x) => x.better > 0).sort((a, b) => (b.st ?? 0) - (b.sh ?? 0) - ((a.st ?? 0) - (a.sh ?? 0))).slice(0, 4).map((x) => x.d)} />
            <Pile title="What you give up" tone="behind" items={rows.filter((x) => x.better < 0).sort((a, b) => (a.st ?? 0) - (a.sh ?? 0) - ((b.st ?? 0) - (b.sh ?? 0))).slice(0, 4).map((x) => x.d)} />
          </div>
        </div>
      </section>

      {(["Work", "Money", "Home", "Everyday", "Wellbeing"] as Group[]).map((g) => (
        <section key={g} className="flex flex-col gap-3">
          <h2 className="flex items-baseline gap-3 font-display text-[26px] font-medium italic">
            {g === "Wellbeing" ? "Wellbeing & home ties" : g === "Everyday" ? "Everyday life" : g}
            <span className="h-px flex-1 bg-white/[0.07]" />
          </h2>
          <div className={`grid gap-3 sm:grid-cols-2 ${rows.filter((x) => x.d.group === g).length === 4 ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}>
            {rows.filter((x) => x.d.group === g).map((x, i) => (
              <SwapCard key={x.d.id} {...x} homeName={H.name} destName={D.name} delay={i * 60} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function Pile({ title, items, tone }: { title: string; items: Dim[]; tone: "ahead" | "behind" }) {
  return (
    <div className="tile p-4">
      <div className={`label ${tone === "ahead" ? "!text-ahead" : "!text-behind"}`}>{title}</div>
      <ul className="mt-2 flex flex-col gap-1.5">
        {items.length === 0 && <li className="text-[13px] text-dim">nothing</li>}
        {items.map((d) => (
          <li key={d.id} className="flex items-center gap-2 text-[13.5px] text-fg"><d.icon size={15} className={tone === "ahead" ? "text-ahead" : "text-behind"} />{d.label}</li>
        ))}
      </ul>
    </div>
  );
}

function SwapCard({ d, h, t, better, homeName, destName, delay }: { d: Dim; h: number | null; t: number | null; better: number; homeName: string; destName: string; delay: number }) {
  const col = better > 0 ? "#c8ff2e" : better < 0 ? "#ff6b4a" : "#eceff4";
  const pct = h !== null && t !== null && Math.abs(h) > 0.001 ? ((t - h) / Math.abs(h)) * 100 : null;
  const badge = better === 0 ? "about the same" : d.id === "lang" ? (better > 0 ? "easier" : "harder") : pct !== null && Math.abs(pct) < 1000 ? `${pct > 0 ? "▲" : "▼"} ${Math.abs(Math.round(pct))}%` : better > 0 ? "better" : "worse";
  return (
    <article className="tile pop-in flex flex-col gap-4 p-5" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold"><d.icon size={17} style={{ color: col }} />{d.label}</h3>
        <span className="shrink-0 rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold" style={{ color: col, background: `${col}14`, border: `1px solid ${col}40` }}>{badge}</span>
      </div>
      <Side name={homeName} v={h} d={d} color="#8fa3bf" />
      <Side name={destName} v={t} d={d} color={col} strong />
      {d.note && h !== null && t !== null && d.note(h, t) && <p className="-mt-1 text-[12px] leading-snug text-dim">{d.note(h, t)}</p>}
    </article>
  );
}

function Side({ name, v, d, color, strong = false }: { name: string; v: number | null; d: Dim; color: string; strong?: boolean }) {
  const MAX = 12;
  const n = v === null ? 0 : Math.max(0, Math.round(v / d.unit));
  const shown = Math.min(n, MAX);
  const Icon: LucideIcon = d.glyph && v !== null ? d.glyph(v) : d.icon;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className={`truncate text-[12.5px] ${strong ? "font-semibold text-fg" : "text-fg-2"}`}>{name}</span>
        <span className="shrink-0 font-mono text-[14px]" style={{ color: strong ? color : undefined }}>{v === null ? "no data" : d.fmt(v)}</span>
      </div>
      <Glyphs>
        {Array.from({ length: shown }, (_, i) => <Icon key={i} size={16} strokeWidth={1.8} style={{ color, opacity: strong ? 1 : 0.7 }} aria-hidden />)}
        {n > MAX && <span className="font-mono text-[11px]" style={{ color }}>+{n - MAX}</span>}
        {n === 0 && <span className="font-mono text-[11px] text-faint">—</span>}
      </Glyphs>
    </div>
  );
}

function Glyphs({ children }: { children: ReactNode }) {
  return <div className="flex min-h-[18px] flex-wrap items-center gap-[3px]">{children}</div>;
}

/* ───── radar: two overlapping polygons, one axis per dimension ───── */
function Radar({ rows }: { rows: { label: string; icon: LucideIcon; a: number | null; b: number | null }[] }) {
  const S = 360, C = S / 2, R = 128;
  const n = rows.length;
  const pt = (i: number, f: number) => {
    const ang = -Math.PI / 2 + (i / n) * Math.PI * 2;
    return [C + Math.cos(ang) * R * f, C + Math.sin(ang) * R * f] as const;
  };
  const poly = (k: "a" | "b") => rows.map((r, i) => pt(i, 0.08 + 0.92 * (r[k] ?? 0)).join(",")).join(" ");
  return (
    <svg viewBox={`0 0 ${S} ${S}`} className="mt-2 w-full max-w-[440px]" role="img" aria-label="Radar chart comparing the two cities on every dimension">
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <polygon key={f} points={rows.map((_, i) => pt(i, f).join(",")).join(" ")} fill="none" stroke="rgba(255,255,255,0.06)" />
      ))}
      {rows.map((_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={C} y1={C} x2={x} y2={y} stroke="rgba(255,255,255,0.05)" />; })}
      <polygon points={poly("a")} fill="rgba(143,163,191,0.16)" stroke="#8fa3bf" strokeWidth={1.5} strokeDasharray="4 3" className="fade-in" />
      <polygon points={poly("b")} fill="rgba(200,255,46,0.16)" stroke="#c8ff2e" strokeWidth={2} className="pop-in" style={{ transformOrigin: "center" }} />
      {rows.map((r, i) => {
        const [x, y] = pt(i, 1.17);
        const Icon = r.icon;
        return (
          <g key={r.label} transform={`translate(${x - 9} ${y - 9})`}>
            <title>{r.label}</title>
            <Icon width={18} height={18} color={(r.b ?? 0) >= (r.a ?? 0) ? "#c8ff2e" : "#ff6b4a"} strokeWidth={1.7} />
          </g>
        );
      })}
    </svg>
  );
}
