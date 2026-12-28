"use client";
import { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useApp, useResult } from "@/components/AppState";
import { WhatMatters } from "@/components/WhatMatters";
import { PairColumns3D, ProfileColumns3D, type ColPair } from "@/components/Columns3D";
import { ALL_LIVE, LIVE_CITIES, type LiveCityId } from "@/lib/data/cities";
import { AREAS, areaWeight, buildDims, rankCities, type Dim, type Group, type Ranked } from "@/lib/life";
import { MONTHS, type SimResult } from "@/lib/sim/engine";
import type { Profile } from "@/lib/sim/profile";

const TOP = 5;
/** short labels under the duel columns ("|" = line break) and what each item means */
const ITEM: Record<string, [string, string]> = {
  pay: ["Take-|home", "What lands in your account after income tax and social contributions."],
  save: ["Left|over", "Take-home pay minus rent, bills, food, transport, going out and the rest, for the same lifestyle."],
  wealth: ["Wealth", "Your savings plus what you start with, after the one-off moving costs, five years from now."],
  rent: ["Rent", "Rent for a flat the size of yours. Higher rent means a shorter column."],
  space: ["Space", "How many m² the rent you pay now would rent there."],
  flat: ["Buying", "How big a flat your savings after five years cover as a 20% deposit, at new-build prices."],
  food: ["Food", "A month of groceries with the same shopping basket."],
  coffee: ["Coffee", "A cappuccino in an ordinary café."],
  transport: ["Trans-|port", "A monthly public transport pass."],
  fun: ["Going|out", "Restaurants, bars, cinema and culture as often as now."],
  happy: ["Happy", "How people rate their lives, country average (World Happiness Report)."],
  sun: ["Sun", "Sunny hours a year, long-term average."],
  trip: ["Trip|home", "Time and money for one trip back home."],
  gross: ["Salary", "The average gross salary for your job and level there."],
  coffeework: ["Coffee|time", "How many minutes you work to pay for one cappuccino."],
  lang: ["Lan-|guage", "Whether you speak the language most jobs there need, at your current level."],
};
const SHORT: Record<Group, string> = { Money: "Money", Home: "Home", Everyday: "Every-|day", Wellbeing: "Well-|being", Work: "Work" };
const AREA_LABEL = Object.fromEntries(AREAS) as Record<Group, string>;

export function RankingView() {
  const { profile, duel, setDuel } = useApp();
  const r = useResult();
  const ranked = useMemo(() => rankCities(r, profile), [r, profile]);
  return duel && duel !== profile.home
    ? <Duel id={duel} r={r} ranked={ranked} profile={profile} onBack={() => setDuel(null)} />
    : <Ranking ranked={ranked} onOpen={setDuel} />;
}

/* ───────────── Ranking: what matters to you → your top 5 ───────────── */

function Ranking({ ranked, onOpen }: { ranked: Ranked; onOpen: (id: LiveCityId) => void }) {
  const { profile } = useApp();
  const list = ALL_LIVE.filter((id) => !LIVE_CITIES[id].mock && id !== profile.home)
    .sort((a, b) => ranked.overall[b] - ranked.overall[a]).slice(0, TOP);

  return (
    <div className="flex flex-col gap-3">
      <header className="pr-12">
        <span className="label">Ranking · from {LIVE_CITIES[profile.home].name}</span>
        <h1 className="mt-1 text-[24px] font-semibold leading-[1.1] tracking-[-0.02em]">With your priorities, {LIVE_CITIES[list[0]].name} comes first.</h1>
      </header>

      <WhatMatters compact className="rounded-[16px] border border-edge bg-panel-2 px-4 py-2.5" />

      <section aria-label="Your top 5" className="flex flex-col">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h2 className="text-[16px] font-semibold">Your top {TOP}</h2>
          <span className="text-[12.5px] text-dim">Move the sliders and the list re-sorts. Click a city to compare it with {LIVE_CITIES[profile.home].name}.</span>
        </div>
          <div aria-hidden className="mt-1 hidden grid-cols-[22px_140px_200px_minmax(0,1fr)] gap-3 border-b border-edge px-1.5 pb-1 text-[11.5px] text-dim md:grid">
            <span /><span />
            <div className="grid grid-cols-5 items-end pr-[9px] text-center leading-tight">{AREAS.map(([g]) => <span key={g}>{SHORT[g].split("|").map((p, j) => <span key={j} className="block">{p}</span>)}</span>)}</div>
            <span />
          </div>
          <ol className="flex flex-1 flex-col">
            {list.map((id, i) => {
              const c = LIVE_CITIES[id];
              const byScore = AREAS.map(([g]) => [g, ranked.areas[g][id]] as const).sort((a, b) => b[1] - a[1]);
              return (
                <li key={id} className="border-b border-edge last:border-b-0">
                  <button type="button" onClick={() => onOpen(id)}
                    aria-label={`${i + 1}. ${c.name}: ${AREAS.map(([g, l]) => `${l} ${ranked.areas[g][id]}`).join(", ")}. Compare`}
                    className="grid w-full grid-cols-[22px_minmax(0,1fr)] items-center gap-3 rounded-[10px] px-1.5 py-0.5 text-left transition-colors hover:bg-white/[0.035] md:grid-cols-[22px_140px_200px_minmax(0,1fr)]">
                    <span className="text-right text-[14px] text-dim">{i + 1}</span>
                    <span className="truncate text-[15.5px] font-semibold">{c.name}<span className="ml-2 text-[13px] font-normal text-dim">{c.country}</span></span>
                    <span className="hidden md:block"><ProfileColumns3D width={200} height={42} values={AREAS.map(([g]) => ranked.areas[g][id])} /></span>
                    <span className="hidden text-[12.5px] leading-snug text-fg-2 md:block">
                      Strongest in <b className="font-semibold text-fg">{AREA_LABEL[byScore[0][0]].toLowerCase()}</b> and <b className="font-semibold text-fg">{AREA_LABEL[byScore[1][0]].toLowerCase()}</b>
                      <span className="block text-[12.5px] text-dim">weakest: {AREA_LABEL[byScore[4][0]].toLowerCase()}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="mt-1.5 text-[12px] text-dim [@media(max-height:760px)]:hidden">Columns: how each city does in the five areas, 0–100 compared with all {ALL_LIVE.length} cities.</p>
      </section>
    </div>
  );
}

/* ───────────── Duel: your city vs one destination ───────────── */

function Duel({ id, r, ranked, profile, onBack }: { id: LiveCityId; r: SimResult; ranked: Ranked; profile: Profile; onBack: () => void }) {
  const [sel, setSel] = useState<string | null>(null);
  const home = profile.home, H = LIVE_CITIES[home], D = LIVE_CITIES[id];
  const dims = useMemo(() => buildDims(r, profile), [r, profile]);
  const pick = (k: string) => setSel((s) => (s === k ? null : k));
  const it = (dimId: string, city: LiveCityId) => ranked.items[dimId][city] ?? 0;

  const cells: { key: string; title: string; sub: string; cats: ColPair[] }[] = [
    { key: "all", title: "Overall", sub: "with your priorities", cats: AREAS.map(([g, l]) => ({ key: g, label: SHORT[g], home: ranked.areas[g][home], dest: ranked.areas[g][id], aria: `${l}: ${H.name} ${ranked.areas[g][home]}, ${D.name} ${ranked.areas[g][id]}` })) },
    ...AREAS.map(([g, l]) => ({
      key: g, title: l, sub: `${ranked.areas[g][home]} → ${ranked.areas[g][id]}`,
      cats: dims.filter((d) => d.group === g).map((d) => ({ key: d.id, label: ITEM[d.id]?.[0] ?? d.label, home: it(d.id, home), dest: it(d.id, id), aria: `${d.label}: ${H.name} ${it(d.id, home)}, ${D.name} ${it(d.id, id)}` })),
    })),
  ];

  return (
    <div className="flex flex-col gap-3">
      <header className="flex items-end gap-3.5 pr-12">
        <button type="button" onClick={onBack} className="btn-ghost h-9 shrink-0"><ArrowLeft size={15} aria-hidden />Top {TOP}</button>
        <div className="min-w-0">
          <span className="label">Ranking · compare</span>
          <h1 className="mt-1 truncate text-[24px] font-semibold leading-[1.1] tracking-[-0.02em]">{D.name} or {H.name}?</h1>
        </div>
      </header>
      <p className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[12.5px] text-fg-2">
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[2px] bg-home" />{H.name}</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[2px] bg-acc" />{D.name}</span>
        <span className="text-dim">Taller is better for you (cheaper rent is taller). 0–100 among all {ALL_LIVE.length} cities.</span>
      </p>

      <Detail sel={sel} id={id} r={r} ranked={ranked} dims={dims} profile={profile} onBack={() => setSel(null)} />

      <div className="grid grid-cols-2 gap-2 xl:grid-cols-3">
        {cells.map((c) => (
          <section key={c.key} aria-label={c.title}
            className={`flex h-[clamp(140px,calc((100dvh-410px)/2),248px)] flex-col rounded-[16px] border bg-panel-2 px-3 pb-1 pt-2.5 ${c.key === "all" ? "border-acc/35" : "border-edge"}`}>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-[14px] font-semibold">{c.title}</h2>
              <span className="whitespace-nowrap text-[12px] text-dim">{c.sub}</span>
            </div>
            <PairColumns3D cats={c.cats} selected={sel && c.cats.some((x) => x.key === sel) ? sel : sel ? "__none" : null} onPick={pick} label={`${c.title}: ${H.name} and ${D.name}`} />
          </section>
        ))}
      </div>
    </div>
  );
}

function Detail({ sel, id, r, ranked, dims, profile, onBack }: {
  sel: string | null; id: LiveCityId; r: SimResult; ranked: Ranked; dims: Dim[]; profile: Profile; onBack: () => void;
}) {
  const home = profile.home, H = LIVE_CITIES[home], D = LIVE_CITIES[id];
  // one strip above the charts: the verdict, or the column you clicked
  const box = "flex min-h-[76px] flex-wrap items-center gap-x-5 gap-y-2 rounded-[16px] border border-edge bg-panel-2 px-4 py-2.5";
  const back = <button type="button" onClick={onBack} className="btn-ghost h-8 shrink-0 px-3 text-[12.5px]">Back to the verdict</button>;

  const area = AREAS.find(([g]) => g === sel);
  if (area) {
    const [g, label] = area, a = ranked.areas[g][home], b = ranked.areas[g][id];
    const total = AREAS.reduce((s, [x]) => s + areaWeight(profile, x), 0) || 1;
    return (
      <aside aria-live="polite" className={box}>
        <div className="min-w-[120px]">
          <span className="text-[12px] text-dim">Area · {Math.round((areaWeight(profile, g) / total) * 100)}% of your score</span>
          <h2 className="text-[17px] font-semibold leading-tight">{label}</h2>
        </div>
        <Vs h={H.name} d={D.name} a={String(a)} b={String(b)} />
        <Pill dest={D.name} d={b - a} />
        <p className="min-w-0 flex-1 basis-[200px] text-[12.5px] leading-snug text-fg-2">{label} averages its items (the chart with the same name), each ranked among all cities.</p>
        {back}
      </aside>
    );
  }
  const dim = dims.find((d) => d.id === sel);
  if (dim) {
    const hv = dim.get(home), dv = dim.get(id);
    const note = hv !== null && dv !== null ? dim.note?.(hv, dv) : "";
    return (
      <aside aria-live="polite" className={box}>
        <div className="min-w-[110px]">
          <span className="text-[12px] text-dim">{AREA_LABEL[dim.group]} · score {ranked.items[dim.id][home] ?? "–"} → {ranked.items[dim.id][id] ?? "–"}</span>
          <h2 className="text-[17px] font-semibold leading-tight">{dim.label}</h2>
        </div>
        <Vs h={H.name} d={D.name} a={hv === null ? "no data" : dim.fmt(hv)} b={dv === null ? "no data" : dim.fmt(dv)} />
        <Pill dest={D.name} d={(ranked.items[dim.id][id] ?? 0) - (ranked.items[dim.id][home] ?? 0)} />
        <p className="min-w-0 flex-1 basis-[200px] text-[12.5px] leading-snug text-fg-2">{ITEM[dim.id]?.[1]}{note ? ` ${note}.` : ""}</p>
        {back}
      </aside>
    );
  }

  const a = ranked.overall[home], b = ranked.overall[id];
  const money = r.cities[id].wealth[MONTHS] - r.cities[home].wealth[MONTHS];
  const better = AREAS.filter(([g]) => ranked.areas[g][id] > ranked.areas[g][home]).length;
  return (
    <aside aria-live="polite" aria-label="The verdict" className={box}>
      <div>
        <span className="text-[12.5px] text-fg-2">Life score with your priorities</span>
        <p className={`whitespace-nowrap text-[26px] font-semibold leading-none tracking-[-0.03em] ${b >= a ? "text-acc" : "text-behind"}`}>
          {b} <span className="text-[0.55em] text-dim">vs {a} · {b > a ? "better than staying" : b < a ? "worse than staying" : "about the same"}</span>
        </p>
      </div>
      <div>
        <span className="text-[12.5px] text-fg-2">Money after 5 years, vs staying</span>
        <p className={`whitespace-nowrap text-[26px] font-semibold leading-none tracking-[-0.03em] ${money >= 0 ? "text-acc" : "text-behind"}`}>
          {money >= 0 ? "+" : "−"}€{Math.abs(Math.round(money)).toLocaleString("en-GB")}
        </p>
      </div>
      <p className="min-w-0 flex-1 basis-[150px] text-[12.5px] leading-snug text-fg-2">Better in {better} of 5 areas. Click any column for the details.</p>
    </aside>
  );
}

function Vs({ h, d, a, b }: { h: string; d: string; a: string; b: string }) {
  return (
    <div className="grid grid-cols-[auto_auto] items-baseline gap-x-3 gap-y-0.5">
      <span className="flex items-center gap-1.5 text-[12.5px] text-fg-2"><i className="h-2.5 w-2.5 rounded-[2px] bg-home" />{h}</span><b className="text-right text-[16px] font-semibold">{a}</b>
      <span className="flex items-center gap-1.5 text-[12.5px] text-fg-2"><i className="h-2.5 w-2.5 rounded-[2px] bg-acc" />{d}</span><b className="text-right text-[16px] font-semibold">{b}</b>
    </div>
  );
}

function Pill({ d, dest }: { d: number; dest: string }) {
  return (
    <span className={`self-start rounded-full px-3 py-1 text-[13.5px] font-semibold ${d > 0 ? "bg-acc/15 text-acc" : d < 0 ? "bg-behind/15 text-behind" : "bg-white/[0.06]"}`}>
      {d === 0 ? "The same" : `${d > 0 ? "Better" : "Worse"} in ${dest}`}
    </span>
  );
}
