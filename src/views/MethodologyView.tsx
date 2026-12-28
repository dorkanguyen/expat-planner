"use client";
import { useState } from "react";
import { Calculator, Dices, Receipt, ShieldOff, type LucideIcon } from "lucide-react";
import { GradeBadge } from "@/components/Badge";
import { FX_EUR_HUF } from "@/lib/data/cities";
import { XLSX_FILE, XLSX_READ, XLSX_SOURCES } from "@/lib/data/eurostatCities";
import { SCENARIOS } from "@/lib/sim/engine";

type L = readonly [name: string, url?: string];
type Row = { what: string; links: readonly L[]; g: "A" | "B" | "C" | "D" };

/** Official figure read through the press or another site (quality C in the workbook) */
const viaPress = (x: { url: string }) => /monitor\.al|tradingeconomics\.com|salarytax\.uk|blick\.ch/.test(x.url);

/** Every external dataset the app uses, grouped. Links checked Dec 2026. */
const SOURCES: { group: string; rows: Row[] }[] = [
  { group: "Pay, tax, rent and living costs: Eurostat first, then OECD, then national offices", rows: [
    ...XLSX_SOURCES.map((x): Row => ({ what: `${x.what} (${x.year})`, g: viaPress(x) ? "C" : "A", links: [[x.url.includes("ec.europa.eu") ? `Eurostat ${x.dataset}` : x.dataset, x.url]] })),
    { what: `Imported from ${XLSX_FILE}, read ${XLSX_READ}`, g: "A", links: [] },
  ] },
  { group: "Owning a flat", rows: [
    { what: "New-build prices (€/m²), transfer tax", g: "B", links: [["Deloitte Property Index 2026", "https://www.deloitte.com/content/dam/assets-zone2/at/de/docs/studien/2026/deloitte-property-index-2026.pdf"]] },
    { what: "Mortgage rates", g: "A", links: [["ECB interest rate statistics (euro area)", "https://data.ecb.europa.eu/data/datasets/MIR"], ["Deloitte (HU, PL, RO, NO)", "https://www.deloitte.com/content/dam/assets-zone2/at/de/docs/studien/2026/deloitte-property-index-2026.pdf"]] },
  ] },
  { group: "Map and exchange rate", rows: [
    { what: "Country borders", g: "A", links: [["Natural Earth", "https://www.naturalearthdata.com"], ["world-atlas", "https://github.com/topojson/world-atlas"]] },
    { what: `Exchange rate (fixed ${FX_EUR_HUF} HUF/€, Eurostat 2025 average)`, g: "A", links: [["Eurostat ert_bil_eur_a", "https://ec.europa.eu/eurostat/databrowser/view/ert_bil_eur_a/default/table?lang=en"]] },
  ] },
];

/** What has no external source: our own assumptions (grade D). */
const OWN_ESTIMATES = "Cities from the city database: none of their own; a city uses it only when its spending is complete. Cities outside it (most outside Europe) are shown only with their own sourced rent, flat price, average wage and tax, some labelled unofficial; their bills, food, transport, going-out and other spending are our estimates (Rio de Janeiro\u2019s copied from São Paulo). Outside the EU, pay comes from the OECD or national offices; Tirana\u2019s net pay and London\u2019s city factor were read through the press or another site. Rent per m² uses the middle of Eurostat\u2019s typical size range, so it is an estimate. Your pay, developer or not, is scaled by the city\u2019s average wage. Not in the database, so not counted: health insurance, TV/radio fee (shown only in the hidden-cost hunter), service charges on rent. Not counted at all, because no reliable source was found: moving costs, trips home, language course, job-search gap, double rent, a newcomer pay discount, Dutch child benefit. Demo cities without sourced data are hidden.";

/** Each step: the formula lines, then a one-line legend. Mirrors src/lib/sim/engine.ts. */
const FORMULAS: { n: string; k: string; f: string[]; note: string }[] = [
  { n: "01", k: "Gross pay", f: [
    "gross = your offer",
    "   or = your gross ÷ avg_home × avg_dest",
    "avg   = national average wage × city pay factor",
  ], note: "City pay factor = regional pay per employee ÷ national pay per employee (Eurostat 2023; London, Oslo, Belgrade, Sarajevo: national wage statistics; Podgorica, Tirana: none, national average). All in €." },
  { n: "02", k: "Net pay", f: [
    "net = published net pay at your share of the average wage",
    "    + partner's net   (taxed separately)",
  ], note: "Straight line between Eurostat's six levels (50–167% of the average, single, no children, 2025); outside them the nearest segment is extended. London and Oslo: three OECD levels. Balkan cities outside the EU: the average tax share for every salary. Tax and contributions are shown together. The AI never calculates tax." },
  { n: "03", k: "Monthly costs", f: [
    "rent      = 1-bed rent ÷ 45 m² × your m²",
    "energy    = Eurostat energy spending per person ÷ 12",
    "cost      = your home cost × spend_dest ÷ spend_home × h",
    "h         = 1 + 0.5 (partner) + 0.3 × children",
  ], note: "“cost” = groceries, leisure, other; spend = average spending per person in the country (Eurostat 2025; countries without it: Eurostat price level); h = household size (OECD scale), not applied to your own entered amounts. Rent per m² = Eurostat 1-bed rent ÷ middle of the typical 1-bed size. Transport: Eurostat public transport spending per person, not a pass price. Trips home: trips/yr × people × €228.50 return (unverified)." },
  { n: "04", k: "Owning a flat", f: [
    "price   = m² × €/m²",
    "loan    = 80% × price   (rate r, 25 yrs)",
    "housing = loan balance × r ÷ 12 + upkeep ÷ 12",
  ], note: "r = the country’s mortgage rate (ECB, central banks, Deloitte). 20% down = Hungary’s legal loan-to-value limit (MNB). Upkeep = Eurostat household spending on dwelling repairs. Only interest + upkeep count as a cost." },
  { n: "05", k: "Monthly savings", f: [
    "savings = net + child benefit − Σ costs",
  ], note: "Wages, rents and prices grow yearly by each country's own Eurostat 2015–25 average, less its currency's weakening against the €. Where a city has no figure of its own (e.g. London), the EU scenario rate is used." },
  { n: "06", k: "Wealth", f: [
    "W₀ = savings today − one-off costs (purchase tax when buying)",
    "Wₘ = Wₘ₋₁ × (1 + return ÷ 12) + savingsₘ",
  ], note: "Wages, prices, rents, the forint and the return follow the scenario (Eurostat/ECB 10-year averages ± one standard deviation). m = 1 … 60." },
  { n: "07", k: "Break-even", f: [
    "break-even = first m where W_dest > W_home",
    "             for every month after m",
  ], note: "Your home city runs through the same engine." },
];

const NOT_MODELLED = [
  "Single taxpayer or a simple family; no church tax, private pension or itemised expenses.",
  "Pension rights, double-taxation details, clawback of Hungarian family loans (babaváró, CSOK Plusz).",
  "Career jumps, emotional costs, childcare.",
  "Quality-of-life indicators are national, not per city.",
];

type Tab = "formula" | "scen" | "src" | "not";
const TABS: { id: Tab; label: string; sub: string; icon: LucideIcon }[] = [
  { id: "formula", label: "The formula", sub: "7 steps from pay to wealth", icon: Calculator },
  { id: "scen", label: "Scenarios", sub: "optimistic to pessimistic", icon: Dices },
  { id: "src", label: "Sources", sub: "every dataset, graded A–D", icon: Receipt },
  { id: "not", label: "Not modelled", sub: "what we leave out", icon: ShieldOff },
];

/** "How we calculate": opened from the map's button, in a dialog. */
export function MethodPanel() {
  const [tab, setTab] = useState<Tab>("formula");
  return (
    <div className="grid gap-5 md:grid-cols-[210px_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
        <p className="text-[13.5px] leading-relaxed text-fg-2">The AI does no maths. Every number comes from a tested, deterministic engine, and each source carries an A–D quality grade.</p>
        <nav role="tablist" aria-label="Method" aria-orientation="vertical" className="flex gap-1.5 overflow-x-auto md:flex-col">
          {TABS.map((t) => (
            <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
              className={`flex shrink-0 items-center gap-3 rounded-[14px] border px-3 py-2.5 text-left transition-colors ${tab === t.id ? "border-acc/40 bg-acc/[0.08]" : "border-transparent hover:bg-white/[0.04]"}`}>
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] ${tab === t.id ? "bg-acc text-bg" : "bg-white/[0.06] text-fg-2"}`}><t.icon size={16} aria-hidden /></span>
              <span className="min-w-0">
                <span className={`block text-[14px] ${tab === t.id ? "font-semibold text-fg" : "text-fg-2"}`}>{t.label}</span>
                <span className="hidden text-[12px] text-dim md:block">{t.sub}</span>
              </span>
            </button>
          ))}
        </nav>
      </div>
      <div key={tab} role="tabpanel" aria-label={TABS.find((t) => t.id === tab)!.label} className="pop-in min-h-[min(520px,66dvh)] min-w-0">
        {tab === "formula" && <Formula />}
        {tab === "scen" && <Scenarios />}
        {tab === "src" && <Sources />}
        {tab === "not" && (
          <div className="flex h-full flex-col gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              {NOT_MODELLED.map((t, i) => (
                <div key={t} className="flex items-start gap-4 rounded-[18px] border border-edge bg-panel-2 p-5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.06] font-mono text-[12px] text-fg-2">{i + 1}</span>
                  <p className="text-[14.5px] leading-relaxed text-fg-2">{t}</p>
                </div>
              ))}
            </div>
            <p className="mt-auto text-[12px] text-dim">For information only, not tax or financial advice. Engine tests: src/lib/sim/__tests__</p>
          </div>
        )}
      </div>
    </div>
  );
}

/** A formula line: the name before "=" in lime, the rest plain. */
function FLine({ l }: { l: string }) {
  const i = l.indexOf("=");
  if (i < 0) return <div>{l}</div>;
  const lhs = l.slice(0, i), rhs = l.slice(i + 1);
  return <div><span className={lhs.trim() === "" || lhs.trim() === "or" ? "text-dim" : "font-semibold text-acc"}>{lhs}</span><span className="text-dim">=</span>{rhs}</div>;
}

function Formula() {
  const [i, setI] = useState(0);
  const f = FORMULAS[i];
  return (
    <div className="grid h-full gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
      <ol aria-label="Steps" className="relative flex flex-col">
        <span aria-hidden className="absolute bottom-4 left-[15px] top-4 w-px bg-edge" />
        {FORMULAS.map((x, j) => (
          <li key={x.k}>
            <button type="button" aria-current={i === j ? "step" : undefined} onClick={() => setI(j)}
              className={`relative flex w-full items-center gap-3 rounded-[12px] py-1.5 pr-2 text-left text-[14px] transition-colors ${i === j ? "font-semibold text-fg" : "text-fg-2 hover:text-fg"}`}>
              <span className={`z-[1] flex h-[31px] w-[31px] shrink-0 items-center justify-center rounded-full border font-mono text-[11px] ${i === j ? "border-acc bg-acc text-bg" : j < i ? "border-acc/50 bg-panel text-acc" : "border-edge bg-panel text-dim"}`}>{x.n}</span>
              {x.k}
            </button>
          </li>
        ))}
      </ol>
      <article key={f.k} className="pop-in flex flex-col gap-4 rounded-[20px] border border-edge bg-panel-2 p-5 md:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-[22px] font-semibold tracking-[-0.015em]">{f.k}</h3>
          <span className="font-mono text-[12px] text-dim">step {f.n} of {String(FORMULAS.length).padStart(2, "0")}</span>
        </div>
        <pre className="thin-scroll overflow-x-auto rounded-[14px] border border-white/[0.06] bg-black/30 px-5 py-4 font-mono text-[14px] leading-[1.9] text-fg">
          {f.f.map((l) => <FLine key={l} l={l} />)}
        </pre>
        <p className="text-[14px] leading-relaxed text-fg-2">{f.note}</p>
        <div className="mt-auto flex gap-2">
          <button type="button" className="btn-ghost" disabled={i === 0} onClick={() => setI(i - 1)}>Previous</button>
          <button type="button" className="btn-ghost" disabled={i === FORMULAS.length - 1} onClick={() => setI(i + 1)}>Next step</button>
        </div>
      </article>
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
  const cols = [["Optimistic", sc.opt], ["Realistic", sc.real], ["Pessimistic", sc.pess]] as const;
  return (
    <div className="thin-scroll overflow-x-auto rounded-[20px] border border-edge bg-panel-2 p-5 md:p-6">
      <table className="w-full min-w-[560px] text-[13px]">
        <thead>
          <tr className="text-left text-[12px] text-dim">
            <th className="py-2 font-normal">Assumption</th>
            {cols.map(([n]) => <th key={n} className={`px-3 py-2 text-right font-normal ${n === "Realistic" ? "rounded-t-[10px] bg-acc/[0.08] font-semibold text-acc" : ""}`}>{n}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(([l, f]) => (
            <tr key={l} className="border-t border-white/[0.05]">
              <td className="py-2.5 text-fg-2">{l}</td>
              {cols.map(([n, v]) => <td key={n} className={`px-3 py-2.5 text-right font-mono ${n === "Realistic" ? "bg-acc/[0.08] text-fg" : "text-fg-2"}`}>{f(v)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-[12px] text-dim">All assumptions (grade D). The band runs from the pessimistic to the optimistic case.</p>
    </div>
  );
}

function Sources() {
  const [g, setG] = useState(0);
  const groups = [...SOURCES.map((x) => x.group), "Our own estimates"];
  const sec = SOURCES[g];
  return (
    <div className="flex h-full flex-col gap-3">
      <div role="group" aria-label="Source groups" className="flex flex-wrap gap-1.5">
        {groups.map((name, j) => (
          <button key={name} type="button" aria-pressed={g === j} onClick={() => setG(j)}
            className={`h-8 rounded-full px-3 text-[13px] transition-colors ${g === j ? "bg-fg font-semibold text-bg" : "border border-edge text-fg-2 hover:text-fg"}`}>{name}</button>
        ))}
      </div>
      <section key={g} className="pop-in rounded-[20px] border border-edge bg-panel-2 px-5 py-3">
        {sec ? (
          <ul className="flex flex-col">
            {sec.rows.map((r) => (
              <li key={r.what} className="flex items-start gap-3 border-t border-white/[0.05] py-2.5 text-[13.5px] first:border-t-0">
                <span className="w-[36%] shrink-0 font-medium">{r.what}</span>
                <span className="flex-1 text-fg-2">
                  {r.links.map(([name, url], i) => (
                    <span key={name}>
                      {i > 0 && <span className="text-dim"> · </span>}
                      {url ? <a href={url} target="_blank" rel="noopener noreferrer" className="underline decoration-white/25 underline-offset-2 hover:text-fg">{name}</a> : name}
                    </span>
                  ))}
                </span>
                <GradeBadge g={r.g} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex items-start gap-3 py-2.5 text-[13.5px] leading-relaxed text-fg-2"><GradeBadge g="D" />{OWN_ESTIMATES}</p>
        )}
      </section>
      <div className="mt-auto flex flex-wrap gap-x-5 gap-y-2 text-[12.5px] text-fg-2">
        {([["A", "official rule or statistic"], ["B", "recognised index, market survey"], ["C", "crowdsourced, small sample"], ["D", "own estimate"]] as const).map(([k, l]) => (
          <span key={k} className="flex items-center gap-2"><GradeBadge g={k} />{l}</span>
        ))}
      </div>
    </div>
  );
}
