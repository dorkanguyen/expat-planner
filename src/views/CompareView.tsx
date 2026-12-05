"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { useApp, useResult } from "@/components/AppState";
import { GradeBadge } from "@/components/Badge";
import { ScenarioSwitch } from "@/components/ScenarioSwitch";
import { PageHead, Seg } from "@/components/ui";
import { ALL_LIVE, EUROPE_ABROAD, LIVE_CITIES, TIER_GRADE, tierOf, type LiveCityId } from "@/lib/data/cities";
import { MONTHS, type SimResult } from "@/lib/sim/engine";
import { eur, m2, plainEur, ratio, signedEur } from "@/lib/ui/format";

type ColId = "gross" | "net" | "spend" | "save" | "d5" | "be" | "m2";
interface Col { id: ColId; label: string; get: (r: SimResult, id: LiveCityId) => number; fmt: (v: number) => string; tone?: boolean; asc?: boolean }

const COLS: Col[] = [
  { id: "gross", label: "Bruttó ×", get: (r, id) => (id === r.home ? 1 : r.grossRatio[id]!), fmt: (v) => `${ratio(v)}×` },
  { id: "net", label: "Nettó / hó", get: (r, id) => r.cities[id].month1.net, fmt: eur },
  { id: "spend", label: "Költés / hó", get: (r, id) => r.cities[id].month1.spend, fmt: eur, asc: true },
  { id: "save", label: "Megtakarítás / hó", get: (r, id) => r.cities[id].month1.savings, fmt: plainEur },
  { id: "d5", label: "5 év múlva", get: (r, id) => (id === r.home ? 0 : r.diff[id]![MONTHS]), fmt: (v) => (v === 0 ? "bázis" : signedEur(v)), tone: true },
  { id: "be", label: "Megtérülés", get: (r, id) => (id === r.home ? -1 : r.breakEven[id] ?? 999), fmt: (v) => (v < 0 ? "—" : v === 999 ? "5 év alatt nem" : v === 0 ? "azonnal" : `${v}. hó`), asc: true },
  { id: "m2", label: "Lakás 5 év múlva", get: (r, id) => r.m2[id][MONTHS], fmt: m2 },
];

export function CompareView() {
  const r = useResult();
  const { setCity, go, city } = useApp();
  const [sort, setSort] = useState<{ col: ColId; desc: boolean }>({ col: "d5", desc: true });
  const [q, setQ] = useState("");
  const [region, setRegion] = useState<"eu" | "world">("eu");
  const pool = (region === "eu" ? [...EUROPE_ABROAD, "budapest" as LiveCityId] : ALL_LIVE).filter((id) => id !== r.home);
  const col = COLS.find((c) => c.id === sort.col)!;
  const needle = q.trim().toLowerCase();
  const rows = pool
    .filter((id) => !needle || `${LIVE_CITIES[id].name} ${LIVE_CITIES[id].country}`.toLowerCase().includes(needle))
    .sort((a, b) => (col.get(r, a) - col.get(r, b)) * (sort.desc ? -1 : 1));
  const euPool = [...EUROPE_ABROAD, "budapest" as LiveCityId].filter((id) => id !== r.home);
  const ahead = euPool.filter((id) => r.diff[id]![MONTHS] > 0).length;
  const open = (id: LiveCityId) => { setCity(id); go("varos"); };

  return (
    <div className="flex flex-col gap-8">
      <PageHead label={`Összevetés · ${ALL_LIVE.length} város`} title="Hol jársz jobban?"
        sub={`${euPool.length} európai városból ${ahead}-ban lennél előrébb 5 év múlva, mint ha ${LIVE_CITIES[r.home].inName} maradsz. Kattints egy oszlopra a rendezéshez, egy városra a részletekért.`}
        right={<ScenarioSwitch />} />

      <section className="tile thin-scroll overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-2 pt-5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-[19px] font-semibold tracking-[-0.01em]">Pénz</h2>
            <Seg size="sm" label="Régió" value={region} onChange={setRegion} options={[["eu", `Európa · ${euPool.length}`], ["world", `+ világ demó · ${ALL_LIVE.length - 1}`]]} />
          </div>
          <label className="relative">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-dim" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Város vagy ország…" aria-label="Keresés"
              className="field h-9 w-[220px] rounded-full pl-9 text-[13px]" />
          </label>
        </div>
        <table className="w-full min-w-[900px] text-[13.5px]">
          <thead>
            <tr className="text-left">
              <th className="label px-5 py-3 font-normal">Város</th>
              {COLS.map((c) => {
                const on = sort.col === c.id;
                return (
                  <th key={c.id} className="px-4 py-3 text-right font-normal">
                    <button onClick={() => setSort({ col: c.id, desc: on ? !sort.desc : !c.asc })}
                      className={`label inline-flex items-center gap-1 hover:text-fg ${on ? "text-fg" : ""}`}>
                      {c.label}
                      {on && (sort.desc ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
                    </button>
                  </th>
                );
              })}
              <th className="label px-5 py-3 text-right font-normal">Adat</th>
            </tr>
          </thead>
          <tbody>
            <Row id={r.home} r={r} base />
            {rows.map((id, i) => <Row key={id} id={id} r={r} rank={i + 1} selected={id === city} onOpen={() => open(id)} />)}
          </tbody>
        </table>
        {rows.length === 0 && <p className="px-5 pb-5 text-[13px] text-dim">Nincs ilyen város.</p>}
      </section>

      <LifeTable />
    </div>
  );
}

function Row({ id, r, base = false, rank, selected = false, onOpen }: { id: LiveCityId; r: SimResult; base?: boolean; rank?: number; selected?: boolean; onOpen?: () => void }) {
  const c = LIVE_CITIES[id];
  const tier = tierOf(id);
  return (
    <tr onClick={onOpen} className={`border-t border-edge-2 transition-colors ${base ? "bg-white/[0.03]" : "cursor-pointer hover:bg-white/[0.03]"} ${selected ? "bg-acc/[0.05]" : ""}`}>
      <td className="px-5 py-2.5">
        <div className="flex items-center gap-3">
          <span className="w-5 text-right font-mono text-[11px] text-faint">{base ? "·" : rank}</span>
          <div>
            <div className={base ? "font-semibold text-fg" : "text-fg"}>{c.name}</div>
            <div className="font-mono text-[10.5px] text-dim">{base ? "ha maradsz" : c.country}{tier === "mock" && <span className="ml-1.5 rounded bg-white/[0.06] px-1 text-faint">demó</span>}</div>
          </div>
        </div>
      </td>
      {COLS.map((col) => {
        const v = col.get(r, id);
        const tone = col.tone && !base ? (v >= 0 ? "text-ahead" : "text-behind") : base ? "text-fg-2" : "text-fg";
        return <td key={col.id} className={`px-4 py-2.5 text-right font-mono ${tone}`}>{col.fmt(v)}</td>;
      })}
      <td className="px-5 py-2.5 text-right"><span title={c.verified ? `Adó: ${c.verified.tax.src}\nLakbér: ${c.verified.rent.src}\nBér: ${c.verified.salary.src}` : undefined}><GradeBadge g={TIER_GRADE[tier]} /></span></td>
    </tr>
  );
}

function LifeTable() {
  const ids = ALL_LIVE.filter((id) => LIVE_CITIES[id].quality);
  const rows: { label: string; note: string; get: (id: LiveCityId) => number | null; fmt: (v: number) => string; better: "high" | "low" }[] = [
    { label: "Demokrácia-index", note: "EIU 2025, országos", get: (id) => LIVE_CITIES[id].quality!.democracy, fmt: (v) => v.toFixed(2).replace(".", ","), better: "high" },
    { label: "Global Peace Index helyezés", note: "GPI 2026, országos", get: (id) => LIVE_CITIES[id].quality!.gpiRank, fmt: (v) => `${v}.`, better: "low" },
    { label: "Angoltudás (EF EPI)", note: "EF EPI 2025, országos", get: (id) => LIVE_CITIES[id].quality!.efEpi, fmt: (v) => String(v), better: "high" },
    { label: "Lakossági áramár", note: "Eurostat 2026 H1, €/kWh", get: (id) => LIVE_CITIES[id].quality!.electricity, fmt: (v) => v.toFixed(3).replace(".", ","), better: "low" },
  ];
  return (
    <section className="tile thin-scroll overflow-x-auto">
      <div className="px-5 pt-5">
        <h2 className="font-display text-[19px] font-semibold tracking-[-0.01em]">Élet</h2>
        <p className="mt-1 text-[12px] text-dim">Egyelőre csak az ellenőrzött adatú városoknál. A többi országra később jön.</p>
      </div>
      <table className="mt-2 w-full min-w-[640px] text-[13.5px]">
        <thead>
          <tr className="text-left">
            <th className="label px-5 py-3 font-normal">Mutató</th>
            {ids.map((id) => <th key={id} className="label px-5 py-3 text-right font-normal">{LIVE_CITIES[id].name}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const vals = ids.map((id) => row.get(id));
            const valid = vals.filter((v): v is number => v !== null);
            const best = row.better === "high" ? Math.max(...valid) : Math.min(...valid);
            return (
              <tr key={row.label} className="border-t border-edge-2">
                <td className="px-5 py-3"><div className="text-fg">{row.label}</div><div className="mt-0.5 font-mono text-[10.5px] text-dim">{row.note}</div></td>
                {vals.map((v, i) => (
                  <td key={i} className="px-5 py-3 text-right font-mono">
                    <span className={v === best ? "rounded-md bg-acc/[0.1] px-1.5 py-0.5 text-acc" : "text-fg-2"}>{v === null ? "—" : row.fmt(v)}</span>
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
