"use client";
import { useState, type ReactNode } from "react";
import { Calculator, Dices, Receipt, ShieldOff, type LucideIcon } from "lucide-react";
import { GradeBadge } from "@/components/Badge";
import { FX_EUR_HUF } from "@/lib/data/cities";
import { SCENARIOS } from "@/lib/sim/engine";

const SRC = [
  ["Hungarian income tax, social security, under-25 and mothers' exemptions, family allowance", "NAV, PwC Tax Summaries HU 2026", "A", "Real, coded rules"],
  ["Austrian tax bands, 13th–14th salaries, social insurance", "PwC AT, WKO Beitragswesen 2026", "A", "Real"],
  ["German §32a EStG tariff, contributions, Kindergeld", "BMF, TK Rechengrößen 2026, Haufe", "A", "Real; Vorsorgepauschale approximated"],
  ["Dutch Box 1, tax credits, 30% ruling", "KVK, Belastingdienst, Baker Tilly 2026", "A", "Real; credit phase-out approximated"],
  ["Developer salaries by city", "Euro Top Tech (crowdsourced median)", "C", "Small sample; can be overridden with an offer"],
  ["Rent", "Eurostat, Pararius 2026 Q3, München Mietspiegel, KSH", "B", "Converted to a 1-bedroom flat"],
  ["New-build price €/m²", "Deloitte Property Index 2026", "B", "Asking prices, new builds"],
  ["Living costs, leisure, trips home, other", "Own estimate (not Numbeo: paid API, scraping not allowed)", "D", "Estimated, flagged"],
  ["One-off costs, scenarios", "Own estimate", "D", "Assumption, flagged"],
  ["10 source-checked cities (London, Berlin, Dublin, Prague, Warsaw, Bratislava, Zurich, Copenhagen, Stockholm, Paris): tax and contributions", "GOV.UK/LITRG, gov.ie Budget 2026, PwC Tax Summaries, Finančná správa, Skattestyrelsen + kk.dk, Skatteverket, service-public.gouv.fr", "B", "2026 bands and credits; Zurich and Stockholm calibrated approximations"],
  ["Rent and developer salary in those 10 cities", "ONS, Daft.ie, IBB, Bolighub, Investropa, Otodom, Studapart, Global Property Guide; Euro Top Tech (Dec 2026)", "C", "Itemised per city on the City page"],
  ["26 more European cities: tax, salary, rent, living costs, flat prices", "Approximate model: national contribution and tax bands 2025/26, own estimates", "D", "Hackathon level, to be refined per city"],
  ["30 cities outside Europe (Americas, Asia, Africa, Oceania)", "Demo: rounded effective tax rate and price-level estimate", "D", "Only for the world map, not a real calculation"],
  ["Average wage", "KSH 2026 Jan–Aug average gross earnings (≈ HUF 760,000) × city wage multiplier", "B", "Multiplier estimated for other cities"],
  ["Happiness lens", "World Happiness Report 2026 (Happier Lives Institute summary)", "A", "National 0–10 life evaluation"],
  ["Sunshine lens, coffee price, distance", "Rounded climate normals; coffee from the food price level; straight-line distance", "D", "Fun lenses, approximate"],
  [`Exchange rate (${FX_EUR_HUF} HUF/€)`, "Fixed, approximating the ECB reference rate", "D", "Fixed in the demo; live via the Frankfurter API later"],
] as const;

const FORMULAS: { k: string; n: string; t: ReactNode }[] = [
  { k: "Starting point", n: "01", t: <>Start from any city. Whatever you leave out uses the numbers of an <b>average local</b>: gross = KSH 2026 average earnings (HUF 760,000) × the city wage multiplier; spending = the average monthly basket of the city.</> },
  { k: "Same lifestyle", n: "02", t: <>The same flat size and the same consumption everywhere. Rent = 1-bedroom average ÷ 45 m² × your m²; utilities scale with m²; everything else = your home spending × (destination price level ÷ home price level).</> },
  { k: "Owning a flat", n: "03", t: <>Price = m² × new-build €/m². 20% down, 25-year mortgage at 4.5%. The monthly cost is interest + 1%/year upkeep; principal repayment stays as wealth. Purchase taxes are a one-off.</> },
  { k: "Monthly savings", n: "04", t: <>Net + local benefits − (housing + utilities + groceries + transport + health + leisure + trips home + other). A trip home: €50 + €0.07/km.</> },
  { k: "Wealth", n: "05", t: <>Previous month × (1 + return/12) + monthly savings. In month 0 we subtract the one-off costs (double rent, moving, job-search gap, language course); the deposit comes back.</> },
  { k: "Break-even", n: "06", t: <>The first month from which wealth in the destination stays <b>permanently</b> above wealth at home. Home runs through the same engine, month by month.</> },
];

const NOT_MODELLED = [
  "Single taxpayer or a simple family; no church tax, private pension or itemised expenses.",
  "Pension rights, double-taxation details, clawback of Hungarian family loans (babaváró, CSOK Plusz).",
  "Career jumps, emotional costs, childcare.",
  "Quality-of-life indicators are national, not per city.",
];

type Tab = "formula" | "scen" | "src" | "not";
const TABS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: "formula", label: "The formula", icon: Calculator },
  { id: "scen", label: "Scenarios", icon: Dices },
  { id: "src", label: "Sources", icon: Receipt },
  { id: "not", label: "Not modelled", icon: ShieldOff },
];

export function MethodologyView() {
  const [tab, setTab] = useState<Tab>("formula");
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4 pr-12 md:pr-0">
        <div>
          <span className="label">Method</span>
          <h1 className="mt-2 font-display text-[40px] font-medium leading-[0.95] tracking-[-0.03em] md:text-[56px]">
            How we <em className="text-acc">calculate</em>
          </h1>
        </div>
        <p className="max-w-[420px] text-[14px] leading-relaxed text-fg-2">The AI does no maths: it reads your profile and explains the result. Every number comes from a tested, deterministic engine, with an A–D quality grade.</p>
      </header>

      <nav role="tablist" aria-label="Method" className="no-scrollbar flex gap-2 overflow-x-auto">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={`flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-[13.5px] transition-colors ${tab === t.id ? "border-fg bg-fg font-semibold text-bg" : "border-white/[0.1] text-fg-2 hover:text-fg"}`}>
            <t.icon size={15} aria-hidden />{t.label}
          </button>
        ))}
      </nav>

      <div key={tab} role="tabpanel" className="pop-in">
        {tab === "formula" && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FORMULAS.map((f, i) => (
              <article key={f.k} className={`tile relative flex min-h-[210px] flex-col gap-3 overflow-hidden p-6 ${i % 3 === 1 ? "lg:translate-y-4" : ""}`}>
                <span aria-hidden className="pointer-events-none absolute -right-2 -top-6 font-display text-[110px] font-semibold italic leading-none text-white/[0.04]">{f.n}</span>
                <h2 className="font-display text-[23px] font-medium tracking-[-0.01em] text-acc">{f.k}</h2>
                <p className="text-[14px] leading-relaxed text-fg-2 [&_b]:text-fg">{f.t}</p>
              </article>
            ))}
          </div>
        )}
        {tab === "scen" && <Scenarios />}
        {tab === "src" && <Sources />}
        {tab === "not" && (
          <div className="grid gap-3 sm:grid-cols-2">
            {NOT_MODELLED.map((t, i) => (
              <div key={t} className="tile flex items-start gap-4 p-6">
                <span className="font-display text-[34px] italic leading-none text-behind">{i + 1}</span>
                <p className="text-[14.5px] leading-relaxed text-fg-2">{t}</p>
              </div>
            ))}
            <p className="font-mono text-[11px] text-dim sm:col-span-2">For information only, not tax or financial advice. Engine tests: src/lib/sim/__tests__</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Scenarios() {
  const sc = SCENARIOS;
  type S = typeof sc.real;
  const rows: [string, (s: S) => string][] = [
    ["Job search", (s) => `${s.gapMonths} mo`],
    ["Starting pay vs. median", (s) => `${Math.round(s.salaryFactor * 100)}%`],
    ["Double rent", (s) => `${s.doubleRentMonths} mo`],
    ["Rent growth abroad", (s) => `${s.rentGrowthAbroad * 100}%/yr`],
    ["Wage growth in Hungary", (s) => `${s.wageGrowthHu * 100}%/yr`],
    ["Wage growth abroad", (s) => `${s.wageGrowthAbroad * 100}%/yr`],
    ["Forint depreciation", (s) => `${s.fxDrift * 100}%/yr`],
    ["Return on savings", (s) => `${s.returnRate * 100}%/yr`],
    ["Hungarian reliefs", (s) => (s.huReliefsEndYear === null ? "stay" : `end after ${s.huReliefsEndYear} yrs`)],
  ];
  const cards = [
    { s: sc.opt, name: "Optimistic", face: "☀", c: "#c8ff2e", tilt: "-rotate-[1.5deg]" },
    { s: sc.real, name: "Realistic", face: "◐", c: "#f3ecdd", tilt: "md:-translate-y-3" },
    { s: sc.pess, name: "Pessimistic", face: "☂", c: "#ff6b4a", tilt: "rotate-[1.5deg]" },
  ];
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {cards.map((k) => (
        <article key={k.name} className={`tile p-6 transition-transform hover:rotate-0 ${k.tilt}`} style={{ borderColor: `${k.c}33` }}>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[28px] font-medium italic" style={{ color: k.c }}>{k.name}</h2>
            <span aria-hidden className="text-[30px]" style={{ color: k.c }}>{k.face}</span>
          </div>
          <dl className="mt-4 flex flex-col">
            {rows.map(([l, f]) => (
              <div key={l} className="flex items-baseline justify-between gap-3 border-t border-dashed border-white/[0.07] py-2 text-[13px]">
                <dt className="text-fg-2">{l}</dt><dd className="font-mono text-fg">{f(k.s)}</dd>
              </div>
            ))}
          </dl>
        </article>
      ))}
      <p className="text-[12px] text-dim md:col-span-3">All assumptions (D). On the City page the band spans pessimistic to optimistic.</p>
    </div>
  );
}

function Sources() {
  const count = { A: 0, B: 0, C: 0, D: 0 } as Record<"A" | "B" | "C" | "D", number>;
  for (const r of SRC) count[r[2]]++;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px] lg:items-start">
      <div className="paper zigzag-b mx-auto w-full max-w-[760px] px-6 pb-10 pt-7 font-mono text-[12px] shadow-[0_30px_60px_-30px_rgba(0,0,0,.9)] md:px-9">
        <div className="text-center">
          <div className="text-[15px] font-bold tracking-[0.3em]">EXPAT PLANNER</div>
          <div className="mt-1 text-[10.5px] text-ink-2">DATA SOURCES · RECEIPT · 2026</div>
          <div className="my-4 border-t border-dashed border-ink/30" />
        </div>
        <ul className="flex flex-col gap-3">
          {SRC.map(([what, src, g, status]) => (
            <li key={what} className="grid grid-cols-[1fr_auto] gap-x-4">
              <span className="font-sans text-[13px] font-semibold text-ink">{what}</span>
              <span className="row-span-2 self-start rounded-[7px] bg-ink p-[3px]"><GradeBadge g={g} /></span>
              <span className="text-[10.5px] leading-snug text-ink-2">{src} · {status}</span>
            </li>
          ))}
        </ul>
        <div className="my-4 border-t border-dashed border-ink/30" />
        <div className="flex justify-between text-[12px] font-bold"><span>TOTAL</span><span>{SRC.length} ITEMS</span></div>
        <div className="mt-1 text-center text-[10.5px] text-ink-2">THANKS FOR READING TO THE END ✶</div>
      </div>
      <aside className="tile flex flex-col gap-3 p-5 lg:sticky lg:top-4">
        <span className="label">Quality grades</span>
        {([["A", "official rule or statistic"], ["B", "recognised index, market survey"], ["C", "crowdsourced, small sample"], ["D", "own estimate"]] as const).map(([g, l]) => (
          <div key={g} className="flex items-center gap-3 text-[13px] text-fg-2">
            <GradeBadge g={g} /><span className="flex-1">{l}</span><span className="font-mono text-dim">{count[g]}</span>
          </div>
        ))}
      </aside>
    </div>
  );
}
