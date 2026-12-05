"use client";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { useApp, useResult } from "@/components/AppState";
import { GradeBadge } from "@/components/Badge";
import { ScenarioSwitch } from "@/components/ScenarioSwitch";
import { ALL_LIVE, EUROPE_ABROAD, LIVE_CITIES, TIER_GRADE, tierOf, type LiveCityId } from "@/lib/data/cities";
import { CODE } from "@/lib/data/fun";
import { MONTHS, type SimResult } from "@/lib/sim/engine";
import { eur, plainEur, ratio, signedEur } from "@/lib/ui/format";

type ColId = "d5" | "save" | "net" | "gross" | "be" | "m2";
interface Col { id: ColId; label: string; get: (r: SimResult, id: LiveCityId) => number; fmt: (v: number) => string; asc?: boolean }

const COLS: Col[] = [
  { id: "d5", label: "5 év múlva", get: (r, id) => (id === r.home ? 0 : r.diff[id]![MONTHS]), fmt: (v) => (v === 0 ? "bázis" : signedEur(v)) },
  { id: "save", label: "Félretesz / hó", get: (r, id) => r.cities[id].month1.savings, fmt: plainEur },
  { id: "net", label: "Nettó / hó", get: (r, id) => r.cities[id].month1.net, fmt: eur },
  { id: "gross", label: "Bruttó ×", get: (r, id) => (id === r.home ? 1 : r.grossRatio[id]!), fmt: (v) => `${ratio(v)}×` },
  { id: "be", label: "Megtérül", get: (r, id) => (id === r.home ? -1 : r.breakEven[id] ?? 999), fmt: (v) => (v < 0 ? "—" : v === 999 ? "soha" : v === 0 ? "azonnal" : `${v}. hó`), asc: true },
  { id: "m2", label: "Lakás 5 év", get: (r, id) => r.m2[id][MONTHS], fmt: (v) => `${Math.round(v)} m²` },
];

function useClock() {
  const [t, setT] = useState("--:--");
  useEffect(() => {
    const f = () => setT(new Date().toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" }));
    f();
    const i = setInterval(f, 15000);
    return () => clearInterval(i);
  }, []);
  return t;
}

/** lapozó betűk: a key változásakor újra „pörögnek” */
function Flaps({ text, len, delay = 0 }: { text: string; len: number; delay?: number }) {
  const chars = text.toUpperCase().padEnd(len, " ").slice(0, len).split("");
  return (
    <span aria-hidden className="inline-flex text-[15px] leading-none">
      {chars.map((ch, i) => <span key={i} className="flap" style={{ animationDelay: `${delay + i * 22}ms` }}>{ch === " " ? "\u00a0" : ch}</span>)}
    </span>
  );
}

export function CompareView() {
  const r = useResult();
  const { setCity, go, city } = useApp();
  const [sort, setSort] = useState<{ col: ColId; desc: boolean }>({ col: "d5", desc: true });
  const [q, setQ] = useState("");
  const [region, setRegion] = useState<"eu" | "world">("eu");
  const clock = useClock();
  const home = r.home, H = LIVE_CITIES[home];
  const col = COLS.find((c) => c.id === sort.col)!;
  const euPool = [...EUROPE_ABROAD, "budapest" as LiveCityId].filter((id) => id !== home);
  const pool = region === "eu" ? euPool : ALL_LIVE.filter((id) => id !== home);
  const needle = q.trim().toLowerCase();
  const rows = pool
    .filter((id) => !needle || `${LIVE_CITIES[id].name} ${LIVE_CITIES[id].country} ${CODE[id]}`.toLowerCase().includes(needle))
    .sort((a, b) => (col.get(r, a) - col.get(r, b)) * (sort.desc ? -1 : 1));
  const ahead = euPool.filter((id) => r.diff[id]![MONTHS] > 0).length;
  const open = (id: LiveCityId) => { setCity(id); go("varos"); };
  const spin = `${sort.col}${sort.desc}${region}${r.scenario}`;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4 pr-12 md:pr-0">
        <div>
          <span className="label">Összevetés</span>
          <h1 className="mt-2 font-display text-[40px] font-medium leading-[0.95] tracking-[-0.03em] md:text-[56px]">
            Indulások <em className="text-amber">{H.name}</em> felől
          </h1>
          <p className="mt-3 max-w-[560px] text-[14.5px] text-fg-2">{euPool.length} európai célpontból <b className="text-acc">{ahead}</b> visz előre 5 év alatt. Kattints egy oszlopra a rendezéshez, egy járatra a részletekért.</p>
        </div>
        <ScenarioSwitch />
      </header>

      <section className="overflow-hidden rounded-[22px] border border-white/[0.06] bg-[#0b0c0f] shadow-[0_30px_70px_-30px_rgba(0,0,0,.95)]">
        {/* tábla fejléc */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] bg-[#111317] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span className="rounded-md bg-amber px-2 py-1 font-mono text-[11px] font-bold tracking-[0.18em] text-[#111]">DEPARTURES</span>
            <span className="font-mono text-[22px] font-semibold tracking-[0.1em] text-amber [font-stretch:75%]">{clock}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div role="radiogroup" aria-label="Régió" className="inline-flex rounded-full bg-white/[0.04] p-[3px]">
              {([["eu", `Európa ${euPool.length}`], ["world", `+ világ demó ${ALL_LIVE.length - 1}`]] as const).map(([v, l]) => (
                <button key={v} role="radio" aria-checked={region === v} onClick={() => setRegion(v)}
                  className={`h-8 rounded-full px-3.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${region === v ? "bg-amber font-bold text-[#111]" : "text-dim hover:text-fg"}`}>{l}</button>
              ))}
            </div>
            <label className="relative">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-dim" aria-hidden />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Város, ország, kód…" aria-label="Keresés"
                className="h-9 w-[200px] rounded-full border border-white/[0.08] bg-black/40 pl-8 pr-3 font-mono text-[12px] text-amber outline-none placeholder:text-faint focus:border-amber/60" />
            </label>
          </div>
        </div>

        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[980px] text-[13px]">
            <thead>
              <tr className="text-left">
                <th className="px-5 py-3 font-mono text-[10px] font-normal uppercase tracking-[0.16em] text-dim">Járat</th>
                <th className="px-3 py-3 font-mono text-[10px] font-normal uppercase tracking-[0.16em] text-dim">Úti cél</th>
                {COLS.map((c) => {
                  const on = sort.col === c.id;
                  return (
                    <th key={c.id} className="px-3 py-3 text-right font-normal" aria-sort={on ? (sort.desc ? "descending" : "ascending") : "none"}>
                      <button onClick={() => setSort({ col: c.id, desc: on ? !sort.desc : !c.asc })}
                        className={`whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.12em] transition-colors ${on ? "text-amber" : "text-dim hover:text-fg"}`}>
                        {c.label}{on ? (sort.desc ? " ▾" : " ▴") : ""}
                      </button>
                    </th>
                  );
                })}
                <th className="px-5 py-3 text-right font-mono text-[10px] font-normal uppercase tracking-[0.16em] text-dim">Státusz</th>
              </tr>
            </thead>
            <tbody>
              <BoardRow id={home} r={r} base spin={spin} i={0} />
              {rows.map((id, i) => <BoardRow key={id} id={id} r={r} spin={spin} i={i + 1} selected={id === city} onOpen={() => open(id)} />)}
            </tbody>
          </table>
          {rows.length === 0 && <p className="px-5 pb-6 font-mono text-[12px] text-dim">NINCS ILYEN JÁRAT.</p>}
        </div>
      </section>

      <LifeTable />
    </div>
  );
}

function BoardRow({ id, r, base = false, selected = false, onOpen, spin, i }: { id: LiveCityId; r: SimResult; base?: boolean; selected?: boolean; onOpen?: () => void; spin: string; i: number }) {
  const c = LIVE_CITIES[id];
  const tier = tierOf(id);
  const d5 = base ? 0 : r.diff[id]![MONTHS];
  const status = base ? ["BÁZIS", "#8fa3bf"] : d5 > 0 ? ["ELŐRÉBB", "#c8ff2e"] : ["HÁTRÉBB", "#ff6b4a"];
  const delay = Math.min(i, 14) * 35;
  return (
    <tr onClick={onOpen} onKeyDown={(e) => { if (e.key === "Enter" && onOpen) onOpen(); }} tabIndex={onOpen ? 0 : -1}
      className={`border-t border-white/[0.04] transition-colors ${base ? "bg-white/[0.03]" : "cursor-pointer hover:bg-amber/[0.04] focus-visible:bg-amber/[0.06]"} ${selected ? "bg-amber/[0.06]" : ""}`}>
      <td className="px-5 py-2"><span className="sr-only">{CODE[id]}</span><Flaps key={`c${spin}`} text={CODE[id]} len={3} delay={delay} /></td>
      <td className="px-3 py-2">
        <span className="sr-only">{c.name}</span>
        <span className="flex items-center gap-2"><Flaps key={`n${spin}`} text={c.name} len={11} delay={delay + 60} />
          {tier === "mock" && <span className="font-mono text-[9px] uppercase tracking-wider text-faint">demó</span>}</span>
      </td>
      {COLS.map((col) => {
        const v = col.get(r, id);
        const tone = col.id === "d5" && !base ? (v >= 0 ? "text-ahead" : "text-behind") : col.id === "save" && v < 0 ? "text-behind" : base ? "text-fg-2" : "text-amber";
        return <td key={col.id} className={`whitespace-nowrap px-3 py-2 text-right font-mono text-[13px] ${tone}`}>{col.fmt(v)}</td>;
      })}
      <td className="px-5 py-2 text-right">
        <span className="inline-flex items-center gap-2">
          <span className="whitespace-nowrap font-mono text-[10.5px] font-bold tracking-[0.14em]" style={{ color: status[1] }}>
            <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: status[1], boxShadow: `0 0 8px ${status[1]}` }} />{status[0]}
          </span>
          <span title={c.verified ? `Adó: ${c.verified.tax.src}\nLakbér: ${c.verified.rent.src}\nBér: ${c.verified.salary.src}` : undefined}><GradeBadge g={TIER_GRADE[tier]} /></span>
        </span>
      </td>
    </tr>
  );
}

function LifeTable() {
  const ids = ALL_LIVE.filter((id) => LIVE_CITIES[id].quality);
  const rows: { label: string; note: string; get: (id: LiveCityId) => number | null; fmt: (v: number) => string; better: "high" | "low" }[] = [
    { label: "Demokrácia", note: "EIU 2025", get: (id) => LIVE_CITIES[id].quality!.democracy, fmt: (v) => v.toFixed(2).replace(".", ","), better: "high" },
    { label: "Béke (GPI hely)", note: "GPI 2026", get: (id) => LIVE_CITIES[id].quality!.gpiRank, fmt: (v) => `${v}.`, better: "low" },
    { label: "Angoltudás", note: "EF EPI 2025", get: (id) => LIVE_CITIES[id].quality!.efEpi, fmt: (v) => String(v), better: "high" },
    { label: "Áramár €/kWh", note: "Eurostat 2026 H1", get: (id) => LIVE_CITIES[id].quality!.electricity, fmt: (v) => v.toFixed(3).replace(".", ","), better: "low" },
  ];
  return (
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {rows.map((row) => {
        const vals = ids.map((id) => [id, row.get(id)] as const).filter((x): x is readonly [LiveCityId, number] => x[1] !== null);
        const sorted = [...vals].sort((a, b) => (row.better === "high" ? b[1] - a[1] : a[1] - b[1]));
        return (
          <div key={row.label} className="tile p-5">
            <div className="flex items-baseline justify-between"><h3 className="font-display text-[19px] font-medium">{row.label}</h3><span className="font-mono text-[9.5px] text-faint">{row.note}</span></div>
            <ol className="mt-3 flex flex-col gap-1.5">
              {sorted.map(([id, v], i) => (
                <li key={id} className="flex items-center justify-between text-[13px]">
                  <span className={i === 0 ? "font-semibold text-fg" : "text-fg-2"}>{i === 0 ? "★ " : ""}{LIVE_CITIES[id].name}</span>
                  <span className={`font-mono ${i === 0 ? "text-acc" : "text-dim"}`}>{row.fmt(v)}</span>
                </li>
              ))}
            </ol>
          </div>
        );
      })}
    </section>
  );
}
