"use client";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useApp, useResult } from "@/components/AppState";
import { GradeBadge } from "@/components/Badge";
import { ScenarioSwitch } from "@/components/ScenarioSwitch";
import { DivBar, SectionHead, ViewHead } from "@/components/viz";
import { ALL_LIVE, EUROPE_ABROAD, LIVE_CITIES, TIER_GRADE, tierOf, type LiveCityId } from "@/lib/data/cities";
import { MONTHS, type SimResult } from "@/lib/sim/engine";
import { lifeScores } from "@/lib/life";
import { eur, plainEur, ratio, signedEur } from "@/lib/ui/format";

type ColId = "life" | "d5" | "save" | "net" | "gross" | "be" | "m2";
interface Col { id: ColId; label: string; get: (r: SimResult, id: LiveCityId, life: Record<LiveCityId, number>) => number; fmt: (v: number) => string; asc?: boolean }

const COLS: Col[] = [
  { id: "life", label: "Life score", get: (_r, id, life) => life[id], fmt: (v) => `${v}` },
  { id: "d5", label: "After 5 years", get: (r, id) => (id === r.home ? 0 : r.diff[id]![MONTHS]), fmt: (v) => (v === 0 ? "base" : signedEur(v)) },
  { id: "save", label: "Saved / mo", get: (r, id) => r.cities[id].month1.savings, fmt: plainEur },
  { id: "net", label: "Net / mo", get: (r, id) => r.cities[id].month1.net, fmt: eur },
  { id: "gross", label: "Gross ×", get: (r, id) => (id === r.home ? 1 : r.grossRatio[id]!), fmt: (v) => `${ratio(v)}×` },
  { id: "be", label: "Break-even", get: (r, id) => (id === r.home ? -1 : r.breakEven[id] ?? 999), fmt: (v) => (v < 0 ? "—" : v === 999 ? "never" : v === 0 ? "now" : `mo ${v}`), asc: true },
  { id: "m2", label: "Flat in 5 yrs", get: (r, id) => r.m2[id][MONTHS], fmt: (v) => `${Math.max(0, Math.round(v))} m²` },
];

export function CompareView() {
  const r = useResult();
  const { setCity, go, city } = useApp();
  const [sort, setSort] = useState<{ col: ColId; desc: boolean }>({ col: "d5", desc: true });
  const [q, setQ] = useState("");
  const [region, setRegion] = useState<"eu" | "world">("eu");
  const { profile } = useApp();
  const life = useMemo(() => lifeScores(r, profile), [r, profile]);
  const home = r.home, H = LIVE_CITIES[home];
  const col = COLS.find((c) => c.id === sort.col)!;
  const euPool = [...EUROPE_ABROAD, "budapest" as LiveCityId].filter((id) => id !== home);
  const pool = region === "eu" ? euPool : ALL_LIVE.filter((id) => id !== home);
  const needle = q.trim().toLowerCase();
  const rows = pool
    .filter((id) => !needle || `${LIVE_CITIES[id].name} ${LIVE_CITIES[id].country}`.toLowerCase().includes(needle))
    .sort((a, b) => (col.get(r, a, life) - col.get(r, b, life)) * (sort.desc ? -1 : 1));
  const ahead = euPool.filter((id) => r.diff[id]![MONTHS] > 0).length;
  const maxAbs = Math.max(...pool.map((id) => Math.abs(r.diff[id]![MONTHS])), 1);
  const open = (id: LiveCityId) => { setCity(id); go("city"); };

  return (
    <div className="flex flex-col gap-6">
      <ViewHead label="Compare" title={`Every destination from ${H.name}`}
        sub={`${ahead} of ${euPool.length} European cities leave you better off after 5 years. Life score is 0–100, weighted by what matters to you (Life swap tab). Click a row for the city page.`}
        right={<ScenarioSwitch />} />

      <section className="tile overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-3.5">
          <div role="radiogroup" aria-label="Region" className="inline-flex rounded-full bg-white/[0.04] p-[3px]">
            {([["eu", `Europe · ${euPool.length}`], ["world", `+ world demo · ${ALL_LIVE.length - 1}`]] as const).map(([v, l]) => (
              <button key={v} role="radio" aria-checked={region === v} onClick={() => setRegion(v)}
                className={`h-8 rounded-full px-3.5 text-[12.5px] transition-colors ${region === v ? "bg-fg font-semibold text-bg" : "text-fg-2 hover:text-fg"}`}>{l}</button>
            ))}
          </div>
          <label className="relative">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-dim" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="City or country" aria-label="Search"
              className="h-9 w-[220px] rounded-full border border-white/[0.08] bg-black/30 pl-8 pr-3 text-[13px] outline-none placeholder:text-faint focus:border-acc/60" />
          </label>
        </div>

        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[960px] text-[13px]">
            <thead>
              <tr className="text-left text-[11.5px] text-dim">
                <th className="px-5 py-3 font-normal">City</th>
                <th className="w-[200px] px-3 py-3 font-normal"><span className="flex justify-between"><span>worse</span><span>5-year difference</span><span>better</span></span></th>
                {COLS.map((c) => {
                  const on = sort.col === c.id;
                  return (
                    <th key={c.id} className="px-3 py-3 text-right font-normal" aria-sort={on ? (sort.desc ? "descending" : "ascending") : "none"}>
                      <button onClick={() => setSort({ col: c.id, desc: on ? !sort.desc : !c.asc })} className={`whitespace-nowrap transition-colors ${on ? "font-semibold text-fg" : "hover:text-fg"}`}>
                        {c.label}{on ? (sort.desc ? " ↓" : " ↑") : ""}
                      </button>
                    </th>
                  );
                })}
                <th className="px-5 py-3 text-right font-normal">Data</th>
              </tr>
            </thead>
            <tbody>
              <Row id={home} r={r} life={life} base maxAbs={maxAbs} />
              {rows.map((id) => <Row key={id} id={id} r={r} life={life} maxAbs={maxAbs} selected={id === city} onOpen={() => open(id)} />)}
            </tbody>
          </table>
          {rows.length === 0 && <p className="px-5 pb-6 text-[13px] text-dim">No matching city.</p>}
        </div>
      </section>

      <LifeTable />
    </div>
  );
}

function Row({ id, r, life, base = false, selected = false, onOpen, maxAbs }: { id: LiveCityId; r: SimResult; life: Record<LiveCityId, number>; base?: boolean; selected?: boolean; onOpen?: () => void; maxAbs: number }) {
  const c = LIVE_CITIES[id];
  const tier = tierOf(id);
  const d5 = base ? 0 : r.diff[id]![MONTHS];
  return (
    <tr onClick={onOpen} onKeyDown={(e) => { if (e.key === "Enter" && onOpen) onOpen(); }} tabIndex={onOpen ? 0 : -1}
      className={`border-t border-white/[0.04] transition-colors ${base ? "bg-white/[0.025]" : "cursor-pointer hover:bg-white/[0.03] focus-visible:bg-white/[0.04]"} ${selected ? "bg-acc/[0.05]" : ""}`}>
      <td className="px-5 py-2.5">
        <span className="font-medium">{c.name}</span>
        <span className="ml-2 text-[11.5px] text-dim">{base ? "your base" : c.country}{tier === "mock" ? " · demo" : ""}</span>
      </td>
      <td className="px-3 py-2.5">{base ? <div className="text-center text-[11px] text-faint">—</div> : <DivBar v={d5} max={maxAbs} />}</td>
      {COLS.map((col) => {
        const v = col.get(r, id, life);
        const tone = col.id === "life" && !base ? (v >= life[r.home] ? "text-ahead" : "text-behind") : col.id === "d5" && !base ? (v >= 0 ? "text-ahead" : "text-behind") : col.id === "save" && v < 0 ? "text-behind" : base ? "text-fg-2" : "text-fg";
        return <td key={col.id} className={`whitespace-nowrap px-3 py-2.5 text-right font-mono text-[12.5px] ${tone}`}>{col.fmt(v)}</td>;
      })}
      <td className="px-5 py-2.5 text-right">
        <span className="inline-flex" title={c.verified ? `Tax: ${c.verified.tax.src}\nRent: ${c.verified.rent.src}\nSalary: ${c.verified.salary.src}` : undefined}><GradeBadge g={TIER_GRADE[tier]} /></span>
      </td>
    </tr>
  );
}

function LifeTable() {
  const ids = ALL_LIVE.filter((id) => LIVE_CITIES[id].quality);
  const rows: { label: string; note: string; get: (id: LiveCityId) => number | null; fmt: (v: number) => string; better: "high" | "low" }[] = [
    { label: "Democracy index", note: "EIU 2025, national", get: (id) => LIVE_CITIES[id].quality!.democracy, fmt: (v) => v.toFixed(2), better: "high" },
    { label: "Peace (GPI rank)", note: "GPI 2026, lower is better", get: (id) => LIVE_CITIES[id].quality!.gpiRank, fmt: (v) => `#${v}`, better: "low" },
    { label: "English proficiency", note: "EF EPI 2025", get: (id) => LIVE_CITIES[id].quality!.efEpi, fmt: (v) => String(v), better: "high" },
    { label: "Electricity price", note: "Eurostat 2026 H1, €/kWh", get: (id) => LIVE_CITIES[id].quality!.electricity, fmt: (v) => v.toFixed(3), better: "low" },
  ];
  return (
    <section className="flex flex-col gap-3">
      <SectionHead title="Quality of life" note="Only for the four cities with fully verified data." />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map((row) => {
          const vals = ids.map((id) => [id, row.get(id)] as const).filter((x): x is readonly [LiveCityId, number] => x[1] !== null);
          const sorted = [...vals].sort((a, b) => (row.better === "high" ? b[1] - a[1] : a[1] - b[1]));
          const max = Math.max(...vals.map((v) => v[1]));
          return (
            <div key={row.label} className="tile p-5">
              <div className="text-[14px] font-semibold">{row.label}</div>
              <div className="text-[11.5px] text-dim">{row.note}</div>
              <ol className="mt-3 flex flex-col gap-2">
                {sorted.map(([id, v], i) => (
                  <li key={id} className="grid grid-cols-[84px_1fr_auto] items-center gap-2 text-[12.5px]">
                    <span className={i === 0 ? "font-medium text-fg" : "text-fg-2"}>{LIVE_CITIES[id].name}</span>
                    <span className="h-1.5 rounded-full" style={{ width: `${(v / max) * 100}%`, background: i === 0 ? "#c8ff2e" : "rgba(255,255,255,0.18)" }} />
                    <span className="font-mono text-fg-2">{row.fmt(v)}</span>
                  </li>
                ))}
              </ol>
            </div>
          );
        })}
      </div>
    </section>
  );
}
