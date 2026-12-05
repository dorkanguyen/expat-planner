"use client";
import { useMemo } from "react";
import { ArrowDownUp, Home, Search, type LucideIcon } from "lucide-react";
import { useApp, useResult } from "@/components/AppState";
import { CityCombo } from "@/components/MapControls";
import { ALL_LIVE, LIVE_CITIES, type LiveCityId } from "@/lib/data/cities";
import { MONTHS } from "@/lib/sim/engine";
import { eur, signedEur } from "@/lib/ui/format";
import { buildDims, destOf, lifeScores, score, type Dim, type Group } from "@/lib/life";
import { WeightsEditor } from "@/components/Weights";
import { DEST_C, Dumbbell, HOME_C, PairLegend, RankLegend, SectionHead, ViewHead, WORSE_C, rankColor, rankSize } from "@/components/viz";

export function SwapView() {
  const { profile, patchProfile, setCity } = useApp();
  const r = useResult();
  const home = r.home, dest = destOf(r, profile);
  const H = LIVE_CITIES[home], D = LIVE_CITIES[dest];
  const dims = useMemo(() => buildDims(r, profile), [r, profile]);
  const life = useMemo(() => lifeScores(r, profile), [r, profile]);

  const rows = dims.map((d) => {
    const h = d.get(home), t = d.get(dest);
    const better = h === null || t === null ? 0 : Math.abs(t - h) <= Math.abs(h) * 0.02 ? 0 : (t > h) === (d.better === "high") ? 1 : -1;
    return { d, h, t, better, sh: score(d, home), st: score(d, dest) };
  });
  const wins = rows.filter((x) => x.better > 0).length, losses = rows.filter((x) => x.better < 0).length;
  const hc = r.cities[home], dc = r.cities[dest];
  const d5 = dc.wealth[MONTHS] - hc.wealth[MONTHS];
  const be = r.breakEven[dest];

  const setHome = (id: LiveCityId) => patchProfile({ home: id, targetCity: id === profile.targetCity ? (id === "vienna" ? "budapest" : "vienna") : profile.targetCity });
  const setDest = (id: LiveCityId) => { patchProfile({ targetCity: id }); setCity(id); };
  const swap = () => patchProfile({ home: dest, targetCity: home });

  return (
    <div className="flex flex-col gap-6">
      <ViewHead label="Life swap" title={<>{H.name} → {D.name}</>} sub="What changes for you across work, money, housing, everyday costs and wellbeing, with the same lifestyle in both places." />

      <div className="glass relative z-20 grid max-w-[720px] rounded-[20px] md:grid-cols-[1fr_auto_1fr] md:items-center">
        <CityCombo label="From" icon={Home} value={home} placeholder="Where do you live?" onPick={(id) => id && setHome(id)} />
        <button type="button" onClick={swap} aria-label="Swap from and to" title="Swap"
          className="mx-auto my-1 flex h-9 w-9 items-center justify-center rounded-full border border-edge bg-panel-2 text-fg-2 transition-colors hover:border-acc hover:text-acc md:my-0 md:rotate-90">
          <ArrowDownUp size={15} />
        </button>
        <CityCombo label="To" icon={Search} value={dest} exclude={home} placeholder="Where to?" onPick={(id) => id && setDest(id)} />
      </div>

      <section className="grid gap-3 lg:grid-cols-2">
        <HeadlineCard
          label="Overall life"
          value={<>{life[dest]}<span className="text-[22px] font-normal text-dim"> / 100</span></>}
          delta={`${life[dest] - life[home] >= 0 ? "+" : "−"}${Math.abs(life[dest] - life[home])} points`}
          good={life[dest] >= life[home]}
          sub={`${H.name}: ${life[home]} / 100 · ${wins} of ${rows.length} dimensions improve, ${losses} get worse`}
          action={<a href="#weights" onClick={(e) => { e.preventDefault(); document.getElementById("weights")?.scrollIntoView({ behavior: "smooth" }); }} className="text-[12.5px] text-acc hover:underline">Adjust weights</a>}
          bar={<ScoreBar home={life[home]} dest={life[dest]} homeName={H.name} destName={D.name} />}
        />
        <HeadlineCard
          label="Money"
          value={signedEur(d5)}
          delta={`${signedEur(dc.month1.savings - hc.month1.savings)} saved per month`}
          good={d5 >= 0}
          sub={`after 5 years, vs. staying ${H.inName} · break-even ${be === null || be === undefined ? "not within 5 years" : be === 0 ? "immediately" : `in month ${be}`}`}
          bar={<WealthBars rows={[[H.name, hc.wealth[MONTHS], HOME_C], [D.name, dc.wealth[MONTHS], DEST_C]]} />}
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] xl:items-start">
        <div className="tile flex flex-col gap-2 p-5 md:p-6 xl:sticky xl:top-4">
          <SectionHead title="The shape of your life" note={`Percentile rank among ${ALL_LIVE.length} cities; further out is better on every axis.`} />
          <div className="flex items-center justify-center">
            <Radar key={`${home}-${dest}`} rows={rows.map((x) => ({ label: x.d.label, icon: x.d.icon, a: x.sh, b: x.st }))} />
          </div>
          <div className="flex flex-col gap-2"><PairLegend home={H.name} dest={D.name} /><RankLegend label={`Symbols: ${D.name}’s rank`} /></div>
        </div>

        <div className="tile p-5 md:p-6">
          <SectionHead title="Every dimension" note={`Dots show each city’s rank among all cities (left = worst, right = best). Symbol size and colour = ${D.name}’s rank.`} right={<PairLegend home={H.name} dest={D.name} />} />
          <div className="mt-4 flex flex-col">
            {(["Work", "Money", "Home", "Everyday", "Wellbeing"] as Group[]).map((g) => (
              <div key={g} className="flex flex-col">
                <div className="mt-3 border-b border-white/[0.06] pb-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-dim first:mt-0">{g === "Everyday" ? "Everyday life" : g}</div>
                {rows.filter((x) => x.d.group === g).map((x) => <DimRow key={x.d.id} {...x} homeName={H.name} destName={D.name} />)}
              </div>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-[minmax(0,1.5fr)_minmax(0,1.3fr)_minmax(0,1.2fr)] gap-3 text-[10.5px] text-faint">
            <span /><span className="flex justify-between"><span>worst</span><span>median</span><span>best</span></span><span />
          </div>
        </div>
      </section>

      <section id="weights" className="tile scroll-mt-4 p-5 md:p-6">
        <SectionHead title="What matters to you" note="Set how important each dimension is. The overall life score, the Compare table and the map’s Life lens all use these weights." />
        <div className="mt-4"><WeightsEditor /></div>
      </section>
    </div>
  );
}

function HeadlineCard({ label, value, delta, good, sub, action, bar }: { label: string; value: React.ReactNode; delta: string; good: boolean; sub: string; action?: React.ReactNode; bar?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-[20px] border border-white/[0.06] bg-panel-2 p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] font-medium text-fg-2">{label}</span>
        {action}
      </div>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="text-[44px] font-semibold leading-none tracking-[-0.03em] [font-variant-numeric:proportional-nums] md:text-[52px]">{value}</span>
        <span className={`font-mono text-[13px] ${good ? "text-ahead" : "text-behind"}`}>{delta}</span>
      </div>
      <span className="text-[12.5px] text-dim">{sub}</span>
      {bar && <div className="mt-1">{bar}</div>}
    </div>
  );
}

/** Wealth after 5 years, one bar per city on a shared scale. */
function WealthBars({ rows }: { rows: [string, number, string][] }) {
  const max = Math.max(...rows.map((r) => Math.abs(r[1])), 1);
  return (
    <div className="flex flex-col gap-1.5" role="img" aria-label={rows.map((r) => `${r[0]}: ${eur(r[1])}`).join(", ")}>
      {rows.map(([name, v, c]) => (
        <div key={name} className="grid grid-cols-[80px_1fr_76px] items-center gap-3 text-[11.5px]">
          <span className="truncate text-fg-2">{name}</span>
          <div className="h-2 rounded-full bg-white/[0.05]"><div className="h-full rounded-full" style={{ width: `${(Math.max(0, v) / max) * 100}%`, background: c }} /></div>
          <span className="text-right font-mono text-fg-2">{eur(v)}</span>
        </div>
      ))}
      <span className="text-[11px] text-faint">Wealth after 5 years</span>
    </div>
  );
}

/** Two markers on a 0–100 track. */
function ScoreBar({ home, dest, homeName, destName }: { home: number; dest: number; homeName: string; destName: string }) {
  const lo = Math.min(home, dest), hi = Math.max(home, dest);
  return (
    <div className="flex flex-col gap-1.5" role="img" aria-label={`${homeName} ${home}, ${destName} ${dest} out of 100`}>
      <div className="relative h-2 rounded-full bg-white/[0.07]">
        <div className="absolute inset-y-0 rounded-full" style={{ left: `${lo}%`, width: `${hi - lo}%`, background: dest >= home ? DEST_C : WORSE_C, opacity: 0.45 }} />
        <span className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-panel-2" style={{ left: `${home}%`, background: HOME_C }} />
        <span className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-panel-2" style={{ left: `${dest}%`, background: DEST_C }} />
      </div>
      <div className="flex justify-between text-[11px] text-faint"><span>0</span><span>50</span><span>100</span></div>
    </div>
  );
}

function DimRow({ d, h, t, better, sh, st, homeName, destName }: { d: Dim; h: number | null; t: number | null; better: number; sh: number | null; st: number | null; homeName: string; destName: string }) {
  const pct = h !== null && t !== null && Math.abs(h) > 0.001 ? ((t - h) / Math.abs(h)) * 100 : null;
  const delta = better === 0 ? "≈ same" : d.id === "lang" ? (better > 0 ? "easier" : "harder") : pct !== null && Math.abs(pct) < 1000 ? `${pct > 0 ? "+" : "−"}${Math.abs(Math.round(pct))}%` : better > 0 ? "better" : "worse";
  const note = d.note && h !== null && t !== null ? d.note(h, t) : "";
  const title = `${d.label}. ${homeName}: ${h === null ? "no data" : d.fmt(h)}; ${destName}: ${t === null ? "no data" : d.fmt(t)}${note ? `. ${note}` : ""}`;
  return (
    <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1.3fr)_minmax(0,1.2fr)] items-center gap-3 border-b border-white/[0.04] py-2.5" title={title}>
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex w-[22px] shrink-0 items-center justify-center"><d.icon size={rankSize(st, 12, 20)} color={rankColor(st)} strokeWidth={1.9} aria-hidden /></span>
        <span className="truncate text-[13.5px]">{d.label}</span>
      </div>
      <Dumbbell a={sh} b={st} better={better} title={title} />
      <div className="flex min-w-0 flex-col items-end leading-tight">
        <span className="truncate font-mono text-[12.5px] text-fg">{t === null ? "—" : d.fmt(t)}</span>
        <span className={`max-w-full truncate whitespace-nowrap font-mono text-[11px] ${better > 0 ? "text-ahead" : better < 0 ? "text-behind" : "text-dim"}`}>{delta}<span className="text-faint"> · {h === null ? "—" : d.fmt(h)}</span></span>
      </div>
    </div>
  );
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
        const sz = rankSize(r.b, 13, 25);
        return (
          <g key={r.label} transform={`translate(${x - sz / 2} ${y - sz / 2})`}>
            <title>{`${r.label}: ${r.b === null ? "no data" : `better than ${Math.round(r.b * 100)}% of cities`}`}</title>
            <Icon width={sz} height={sz} color={rankColor(r.b)} strokeWidth={1.8} />
          </g>
        );
      })}
    </svg>
  );
}
