"use client";
import { useState } from "react";
import { Calculator, Dices, Receipt, ShieldOff, type LucideIcon } from "lucide-react";
import { GradeBadge } from "@/components/Badge";
import { FX_EUR_HUF } from "@/lib/data/cities";
import { SCENARIOS } from "@/lib/sim/engine";

type L = readonly [name: string, url?: string];
type Row = { what: string; links: readonly L[]; g: "A" | "B" | "C" | "D" };

/** Every external dataset the app uses, grouped. Links checked Dec 2026. */
const SOURCES: { group: string; rows: Row[] }[] = [
  { group: "Tax, contributions and benefits", rows: [
    { what: "Hungary", g: "A", links: [["NAV", "https://nav.gov.hu"]] },
    { what: "Austria", g: "A", links: [["WKO", "https://www.wko.at"], ["oesterreich.gv.at (Familienbeihilfe)", "https://www.oesterreich.gv.at"]] },
    { what: "Germany", g: "A", links: [["§32a EStG", "https://www.gesetze-im-internet.de/estg/__32a.html"], ["BMF", "https://www.bundesfinanzministerium.de"], ["TK", "https://www.tk.de"], ["Haufe", "https://www.haufe.de"], ["Kindergeld", "https://www.arbeitsagentur.de/familie-und-kinder/kindergeld"]] },
    { what: "Netherlands", g: "A", links: [["Belastingdienst", "https://www.belastingdienst.nl"], ["KVK", "https://www.kvk.nl"], ["Baker Tilly", "https://www.bakertilly.com"], ["SVB", "https://www.svb.nl"]] },
    { what: "UK", g: "B", links: [["GOV.UK", "https://www.gov.uk/income-tax-rates"], ["LITRG", "https://www.litrg.org.uk"]] },
    { what: "Ireland", g: "B", links: [["gov.ie (Budget 2026)", "https://www.gov.ie"], ["KPMG", "https://kpmg.com"]] },
    { what: "France", g: "B", links: [["service-public.gouv.fr", "https://www.service-public.gouv.fr"]] },
    { what: "Denmark", g: "B", links: [["Skattestyrelsen", "https://skat.dk"], ["kk.dk", "https://www.kk.dk"]] },
    { what: "Sweden", g: "B", links: [["Skatteverket", "https://www.skatteverket.se"]] },
    { what: "Switzerland (Zurich)", g: "B", links: [["Stadt Zürich", "https://www.stadt-zuerich.ch"]] },
    { what: "Czechia, Poland, Slovakia", g: "B", links: [["PwC Tax Summaries", "https://taxsummaries.pwc.com"], ["KPMG", "https://kpmg.com"], ["Finančná správa", "https://www.financnasprava.sk/en/homepage"]] },
  ] },
  { group: "Salaries", rows: [
    { what: "Hungarian average wage", g: "B", links: [["KSH", "https://www.ksh.hu"]] },
    { what: "Developer salaries", g: "C", links: [["Euro Top Tech", "https://eurotoptech.com"], ["Talentup (Bratislava)"]] },
  ] },
  { group: "Housing", rows: [
    { what: "Rent: Budapest, Vienna, Munich, Amsterdam", g: "B", links: [["Eurostat", "https://ec.europa.eu/eurostat"], ["Pararius", "https://www.pararius.com"], ["München Mietspiegel", "https://stadt.muenchen.de/infos/mietspiegel.html"], ["KSH", "https://www.ksh.hu"]] },
    { what: "Rent: other checked cities", g: "C", links: [["ONS (London)", "https://www.ons.gov.uk"], ["IBB (Berlin)", "https://www.ibb.de"], ["Daft.ie (Dublin)", "https://www.daft.ie"], ["Bolighub (Copenhagen)", "https://bolighub.dk"], ["Studapart (Paris)", "https://www.studapart.com"], ["Otodom (Warsaw)", "https://www.otodom.pl"], ["Investropa (Prague, Bratislava)", "https://investropa.com"], ["Dagens PS (Stockholm)", "https://www.dagensps.se"], ["Global Property Guide (Zurich)", "https://www.globalpropertyguide.com"]] },
    { what: "Flat prices (€/m²)", g: "B", links: [["Deloitte Property Index", "https://www.deloitte.com/cz-sk/en/Industries/real-estate/research/property-index.html"]] },
  ] },
  { group: "Living costs", rows: [
    { what: "Groceries, leisure, other spending", g: "B", links: [["Eurostat price level indices 2025", "https://ec.europa.eu/eurostat/databrowser/view/prc_ppp_ind_1/default/table"]] },
    { what: "Electricity and gas", g: "C", links: [["Eurostat energy prices", "https://ec.europa.eu/eurostat"]] },
    { what: "Public transport passes", g: "B", links: [["BKK", "https://bkk.hu"], ["Wiener Linien", "https://www.wienerlinien.at"], ["Deutschlandticket", "https://deutschlandticket.de"], ["GVB", "https://www.gvb.nl"]] },
  ] },
  { group: "Quality of life", rows: [
    { what: "Happiness", g: "A", links: [["World Happiness Report 2026", "https://worldhappiness.report"], ["Happier Lives Institute", "https://www.happierlivesinstitute.org"]] },
    { what: "Democracy", g: "B", links: [["EIU Democracy Index", "https://www.eiu.com"]] },
    { what: "Peace", g: "B", links: [["Global Peace Index", "https://www.visionofhumanity.org"]] },
    { what: "English proficiency", g: "B", links: [["EF EPI", "https://www.ef.com/wwen/epi/"]] },
  ] },
  { group: "Map and exchange rate", rows: [
    { what: "Country borders", g: "A", links: [["Natural Earth", "https://www.naturalearthdata.com"], ["world-atlas", "https://github.com/topojson/world-atlas"]] },
    { what: `Exchange rate (fixed ${FX_EUR_HUF} HUF/€)`, g: "D", links: [["ECB reference rates", "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html"]] },
  ] },
];

/** What has no external source: our own assumptions (grade D). */
const OWN_ESTIMATES = "The Budapest spending basket; health insurance outside NL; one-off costs; the scenarios; non-developer salary multipliers; sunshine hours and coffee price; tax for the 26 other European cities; living costs in Kosovo, Moldova and Ukraine (no Eurostat data); the 30 demo world cities.";

/** Each step: the formula lines, then a one-line legend. Mirrors src/lib/sim/engine.ts. */
const FORMULAS: { n: string; k: string; f: string[]; note: string }[] = [
  { n: "01", k: "Gross pay", f: [
    "gross = your offer",
    "   or = developer median[level] × s",
    "   or = your gross × wage_dest ÷ wage_home × s",
  ], note: "s = scenario pay factor (1.10 / 0.95 / 0.80). No input → 760,000 Ft × city wage multiplier." },
  { n: "02", k: "Net pay", f: [
    "net = gross − income tax − social contributions",
    "    + partner's net   (taxed separately)",
  ], note: "2026 rules per country. Partner abroad: their pay × wage_dest ÷ wage_home × s. Hungarian reliefs only apply in Hungary. The AI never calculates tax." },
  { n: "03", k: "Monthly costs", f: [
    "rent      = 1-bed rent ÷ 45 m² × your m²",
    "utilities = city utilities × your m² ÷ 45",
    "cost      = your home cost × PLI_dest ÷ PLI_home × h",
    "h         = 1 + 0.5 (partner) + 0.3 × children",
    "trips     = trips/yr × people × (€50 + €0.07 × km) ÷ 12",
  ], note: "“cost” = groceries, leisure, other; PLI = Eurostat country price level; h = household size (OECD scale), not applied to your own entered amounts. Transport uses monthly-pass prices the same way." },
  { n: "04", k: "Owning a flat", f: [
    "price   = m² × €/m²",
    "loan    = 80% × price   (4.5%, 25 yrs)",
    "housing = loan balance × 4.5% ÷ 12 + price × 1% ÷ 12",
  ], note: "Only interest + upkeep count as a cost; repaid principal stays wealth." },
  { n: "05", k: "Monthly savings", f: [
    "savings = net + child benefit − Σ costs",
  ], note: "Wages, rent and prices grow yearly by the scenario rates." },
  { n: "06", k: "Wealth", f: [
    "W₀ = savings today − one-off costs",
    "Wₘ = Wₘ₋₁ × (1 + return ÷ 12) + savingsₘ",
  ], note: "One-offs: moving, double rent, job-search gap, language course. m = 1 … 60." },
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
          <h1 className="mt-2 text-[30px] font-semibold leading-[1.05] tracking-[-0.025em] md:text-[40px]">How we calculate</h1>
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
          <div className="grid gap-3 lg:grid-cols-2">
            {FORMULAS.map((f) => (
              <article key={f.k} className="tile flex flex-col gap-3 p-5">
                <h2 className="flex items-baseline gap-2 text-[15px] font-semibold"><span className="font-mono text-[11px] text-dim">{f.n}</span>{f.k}</h2>
                <pre className="thin-scroll overflow-x-auto rounded-xl bg-white/[0.04] px-4 py-3 font-mono text-[12.5px] leading-relaxed text-fg">{f.f.join("\n")}</pre>
                <p className="text-[12.5px] leading-relaxed text-dim">{f.note}</p>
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
                <span className="font-mono text-[12px] text-dim">{String(i + 1).padStart(2, "0")}</span>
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
  const cols = [["Optimistic", sc.opt], ["Realistic", sc.real], ["Pessimistic", sc.pess]] as const;
  return (
    <div className="tile thin-scroll overflow-x-auto p-5 md:p-6">
      <table className="w-full min-w-[560px] text-[13px]">
        <thead>
          <tr className="text-left text-[12px] text-dim">
            <th className="py-2 font-normal">Assumption</th>
            {cols.map(([n]) => <th key={n} className={`py-2 text-right font-normal ${n === "Realistic" ? "font-semibold text-fg" : ""}`}>{n}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(([l, f]) => (
            <tr key={l} className="border-t border-white/[0.05]">
              <td className="py-2.5 text-fg-2">{l}</td>
              {cols.map(([n, v]) => <td key={n} className={`py-2.5 text-right font-mono ${n === "Realistic" ? "text-fg" : "text-fg-2"}`}>{f(v)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-[12px] text-dim">All assumptions (grade D). On the City page the band spans pessimistic to optimistic.</p>
    </div>
  );
}

function Sources() {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_240px] lg:items-start">
      <div className="flex flex-col gap-3">
        {SOURCES.map((sec) => (
          <section key={sec.group} className="tile p-5 md:p-6">
            <h2 className="mb-2 text-[14px] font-semibold">{sec.group}</h2>
            <ul className="flex flex-col">
              {sec.rows.map((r) => (
                <li key={r.what} className="flex items-start gap-3 border-t border-white/[0.05] py-2.5 text-[13px] first:border-t-0">
                  <span className="w-[38%] shrink-0 font-medium">{r.what}</span>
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
          </section>
        ))}
        <section className="tile p-5 md:p-6">
          <h2 className="mb-2 flex items-center gap-2 text-[14px] font-semibold">Our own estimates <GradeBadge g="D" /></h2>
          <p className="text-[13px] leading-relaxed text-fg-2">{OWN_ESTIMATES}</p>
        </section>
      </div>
      <aside className="tile flex flex-col gap-3 p-5 lg:sticky lg:top-4">
        <span className="text-[13px] font-semibold">Quality grades</span>
        {([["A", "official rule or statistic"], ["B", "recognised index, market survey"], ["C", "crowdsourced, small sample"], ["D", "own estimate"]] as const).map(([g, l]) => (
          <div key={g} className="flex items-center gap-3 text-[13px] text-fg-2">
            <GradeBadge g={g} /><span className="flex-1">{l}</span>
          </div>
        ))}
        <p className="text-[12px] leading-relaxed text-dim">Each city’s exact figures and their sources are shown on its City page.</p>
      </aside>
    </div>
  );
}
