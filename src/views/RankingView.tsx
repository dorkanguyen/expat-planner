"use client";
import { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useApp, useResult } from "@/components/AppState";
import { PairColumns3D, ProfileColumns3D, type ColPair } from "@/components/Columns3D";
import { ALL_LIVE, LIVE_CITIES, type LiveCityId } from "@/lib/data/cities";
import { AREA_PRESETS, AREAS, areaWeight, buildDims, rankCities, type Dim, type Group, type Ranked } from "@/lib/life";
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
  const { profile, patchProfile } = useApp();
  const list = ALL_LIVE.filter((id) => !LIVE_CITIES[id].mock && id !== profile.home)
    .sort((a, b) => ranked.overall[b] - ranked.overall[a]).slice(0, TOP);
  const total = AREAS.reduce((s, [g]) => s + areaWeight(profile, g), 0) || 1;
  const active = AREA_PRESETS.find(([, w]) => AREAS.every(([g]) => w[g] === areaWeight(profile, g)))?.[0];
  const setW = (w: Partial<Record<Group, number>>) => patchProfile({ weights: { ...profile.weights, ...w } });

  return (
    <div className="flex flex-col gap-3.5">
      <header className="pr-12 md:pr-14">
        <span className="label">Ranking · from {LIVE_CITIES[profile.home].name}</span>
        <h1 className="mt-1.5 text-[26px] font-semibold leading-[1.05] tracking-[-0.025em] md:text-[30px] xl:text-[34px]">With your priorities, {LIVE_CITIES[list[0]].name} comes first.</h1>
        <p className="mt-1.5 text-[14px] text-fg-2">Every European city, ranked by what matters to you. Move the sliders and the list re-sorts. Click a city to see it next to {LIVE_CITIES[profile.home].name}.</p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[330px_minmax(0,1fr)]">
        <section aria-label="What matters to you" className="rounded-[20px] border border-edge bg-panel-2 px-5 py-3.5">
          <h2 className="text-[17px] font-semibold">What matters to you</h2>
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

        <section aria-label="Your top 5" className="flex flex-col rounded-[20px] border border-edge bg-panel-2 px-5 py-3.5">
          <h2 className="text-[17px] font-semibold">Your top {TOP}</h2>
          <div aria-hidden className="mt-2 hidden grid-cols-[28px_150px_270px_minmax(0,1fr)] gap-4 border-b border-edge px-1.5 pb-1 text-[12px] text-dim md:grid">
            <span /><span />
            <div className="grid grid-cols-5 pr-[9px] text-center">{AREAS.map(([g]) => <span key={g}>{g}</span>)}</div>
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
                    className="grid w-full grid-cols-[28px_minmax(0,1fr)] items-center gap-4 rounded-[10px] px-1.5 py-1 text-left transition-colors hover:bg-white/[0.035] md:grid-cols-[28px_150px_270px_minmax(0,1fr)]">
                    <span className="text-right text-[14px] text-dim">{i + 1}</span>
                    <span className="truncate text-[15.5px] font-semibold">{c.name}<span className="ml-2 text-[13px] font-normal text-dim">{c.country}</span></span>
                    <span className="hidden md:block"><ProfileColumns3D width={270} height={50} values={AREAS.map(([g]) => ranked.areas[g][id])} /></span>
                    <span className="hidden text-[13.5px] leading-snug text-fg-2 md:block">
                      Strongest in <b className="font-semibold text-fg">{AREA_LABEL[byScore[0][0]].toLowerCase()}</b> and <b className="font-semibold text-fg">{AREA_LABEL[byScore[1][0]].toLowerCase()}</b>
                      <span className="block text-[13px] text-dim">weakest: {AREA_LABEL[byScore[4][0]].toLowerCase()}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="mt-2 text-[12.5px] text-dim [@media(max-height:760px)]:hidden">Columns: how each city does in the five areas, 0–100 compared with all {ALL_LIVE.length} cities. Click a city for the details.</p>
        </section>
      </div>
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
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3 pr-12 md:pr-14">
        <div className="min-w-0">
          <span className="label">Ranking · compare</span>
          <h1 className="mt-1.5 text-[26px] font-semibold leading-[1.05] tracking-[-0.025em] md:text-[34px]">{D.name} or {H.name}?</h1>
          <p className="mt-1.5 text-[14px] text-fg-2">Taller is better for you (cheaper rent counts as taller). Scores 0–100 compare each city with all {ALL_LIVE.length} cities.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex gap-3.5 text-[13px] text-fg-2">
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[2px] bg-home" />{H.name}</span>
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[2px] bg-acc" />{D.name}</span>
          </span>
          <button type="button" onClick={onBack} className="btn-ghost"><ArrowLeft size={15} aria-hidden />Back to ranking</button>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {cells.map((c) => (
            <section key={c.key} aria-label={c.title}
              className={`flex h-[clamp(190px,calc((100dvh-330px)/2),248px)] flex-col rounded-[18px] border bg-panel-2 px-3.5 pb-1.5 pt-3 ${c.key === "all" ? "border-acc/35" : "border-edge"}`}>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-[15.5px] font-semibold">{c.title}</h2>
                <span className="whitespace-nowrap text-[12.5px] text-dim">{c.sub}</span>
              </div>
              <PairColumns3D cats={c.cats} selected={sel && c.cats.some((x) => x.key === sel) ? sel : sel ? "__none" : null} onPick={pick} label={`${c.title}: ${H.name} and ${D.name}`} />
            </section>
          ))}
        </div>
        <Detail sel={sel} id={id} r={r} ranked={ranked} dims={dims} profile={profile} onBack={() => setSel(null)} />
      </div>
    </div>
  );
}

function Detail({ sel, id, r, ranked, dims, profile, onBack }: {
  sel: string | null; id: LiveCityId; r: SimResult; ranked: Ranked; dims: Dim[]; profile: Profile; onBack: () => void;
}) {
  const home = profile.home, H = LIVE_CITIES[home], D = LIVE_CITIES[id];
  const box = "flex flex-col gap-3 rounded-[20px] border border-edge bg-panel-2 px-5 py-4";
  const back = <button type="button" onClick={onBack} className="btn-ghost mt-auto self-start">Back to the verdict</button>;

  const area = AREAS.find(([g]) => g === sel);
  if (area) {
    const [g, label] = area, a = ranked.areas[g][home], b = ranked.areas[g][id];
    const total = AREAS.reduce((s, [x]) => s + areaWeight(profile, x), 0) || 1;
    return (
      <aside aria-live="polite" className={box}>
        <span className="text-[13px] text-dim">Area · {Math.round((areaWeight(profile, g) / total) * 100)}% of your score</span>
        <h2 className="text-[21px] font-semibold leading-tight">{label}</h2>
        <Vs h={H.name} d={D.name} a={String(a)} b={String(b)} />
        <Pill dest={D.name} d={b - a} />
        <p className="text-[14.5px] text-fg-2">{label} averages its items (the chart with the same name), each ranked among all cities.</p>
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
        <span className="text-[13px] text-dim">{AREA_LABEL[dim.group]}</span>
        <h2 className="text-[21px] font-semibold leading-tight">{dim.label}</h2>
        <Vs h={H.name} d={D.name} a={hv === null ? "no data" : dim.fmt(hv)} b={dv === null ? "no data" : dim.fmt(dv)} />
        <Pill dest={D.name} d={(ranked.items[dim.id][id] ?? 0) - (ranked.items[dim.id][home] ?? 0)} />
        <p className="text-[14.5px] text-fg-2">{ITEM[dim.id]?.[1]}{note ? ` ${note}.` : ""}</p>
        <p className="text-[12.5px] text-dim">Score {ranked.items[dim.id][home] ?? "–"} → {ranked.items[dim.id][id] ?? "–"}: where the city ranks among all cities, 100 = best for you.</p>
        {back}
      </aside>
    );
  }

  const a = ranked.overall[home], b = ranked.overall[id];
  const money = r.cities[id].wealth[MONTHS] - r.cities[home].wealth[MONTHS];
  const better = AREAS.filter(([g]) => ranked.areas[g][id] > ranked.areas[g][home]).length;
  return (
    <aside aria-live="polite" className={box}>
      <span className="text-[13px] text-dim">The verdict</span>
      <h2 className="text-[21px] font-semibold leading-tight">{D.name} vs {H.name}</h2>
      <div className="border-t border-edge pt-2.5">
        <span className="text-[13.5px] text-fg-2">Life score with your priorities</span>
        <p className={`mt-0.5 whitespace-nowrap text-[clamp(28px,2.8vw,38px)] font-semibold leading-none tracking-[-0.03em] ${b >= a ? "text-acc" : "text-behind"}`}>
          {b} <span className="text-[0.5em] text-dim">vs {a}</span>
        </p>
        <span className="text-[13.5px] text-dim">{b > a ? "better than staying" : b < a ? "worse than staying" : "about the same as staying"}</span>
      </div>
      <div className="border-t border-edge pt-2.5">
        <span className="text-[13.5px] text-fg-2">Money after 5 years</span>
        <p className={`mt-0.5 whitespace-nowrap text-[clamp(28px,2.8vw,38px)] font-semibold leading-none tracking-[-0.03em] ${money >= 0 ? "text-acc" : "text-behind"}`}>
          {money >= 0 ? "+" : "−"}€{Math.abs(Math.round(money)).toLocaleString("en-GB")}
        </p>
        <span className="text-[13.5px] text-dim">compared with staying in {H.name}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {AREAS.map(([g, l]) => {
          const up = ranked.areas[g][id] > ranked.areas[g][home];
          return <span key={g} className={`rounded-full px-2.5 py-0.5 text-[12.5px] ${up ? "bg-acc/12 text-acc" : "bg-behind/12 text-behind"}`}>{up ? "▲" : "▼"} {l}</span>;
        })}
      </div>
      <p className="text-[14px] text-fg-2">Better in {better} of 5 areas. Click any column for the details.</p>
    </aside>
  );
}

function Vs({ h, d, a, b }: { h: string; d: string; a: string; b: string }) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3.5 gap-y-1.5 border-t border-edge pt-2.5">
      <span className="flex items-center gap-2 text-[14px] text-fg-2"><i className="h-2.5 w-2.5 rounded-[2px] bg-home" />{h}</span><b className="text-right text-[19px] font-semibold">{a}</b>
      <span className="flex items-center gap-2 text-[14px] text-fg-2"><i className="h-2.5 w-2.5 rounded-[2px] bg-acc" />{d}</span><b className="text-right text-[19px] font-semibold">{b}</b>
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
