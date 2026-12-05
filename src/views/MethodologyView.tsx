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
    { what: "All other EU countries, Norway, Iceland, Switzerland", g: "A", links: [["Eurostat net earnings 2025 (CH, NO, IS: 2023)", "https://ec.europa.eu/eurostat/databrowser/view/earn_nt_net/default/table"]] },
    { what: "UK, USA, Canada, Japan, South Korea, Australia, New Zealand, Israel, Chile", g: "A", links: [["OECD Taxing Wages 2025", "https://data-explorer.oecd.org/vis?df[ds]=dsDisseminateFinalDMZ&df[id]=DSD_TAX_WAGES_COU%40DF_TW_COU&df[ag]=OECD.CTP.TPS"]] },
    { what: "Balkans, Moldova, Ukraine and the other countries outside Europe", g: "B", links: [["PwC Worldwide Tax Summaries (reviewed 2026)", "https://taxsummaries.pwc.com"]] },
    { what: "Currency conversion for tax", g: "A", links: [["ECB 2025 averages", "https://data.ecb.europa.eu/data/datasets/EXR"], ["World Bank official rates (others)", "https://data.worldbank.org/indicator/PA.NUS.FCRF"]] },
  ] },
  { group: "Salaries", rows: [
    { what: "Hungarian average wage", g: "B", links: [["KSH", "https://www.ksh.hu"]] },
    { what: "Average wage abroad (non-developers)", g: "A", links: [["Eurostat average earnings 2025", "https://ec.europa.eu/eurostat/databrowser/view/earn_nt_net/default/table"]] },
    { what: "Developer salaries", g: "C", links: [["Euro Top Tech", "https://eurotoptech.com"], ["Talentup (Bratislava)"]] },
  ] },
  { group: "Housing", rows: [
    { what: "Rent (asking): Budapest, Vienna, Munich, Amsterdam", g: "B", links: [["ingatlan.com via economx", "https://www.economx.hu/ingatlan/2026/05/26/sokkolo-mennyibe-kerul-ma-egy-alberlet-a-magyar-fizetesekhez-kepest/"], ["ImmoScout24 Austria", "https://www.immobilienscout24.at/unternehmen/presse/presseaussendungen/2026/13-10-2026-mietpreise.html"], ["City of Munich", "https://lhm.muenchen.swm.de/dam/jcr:37d1fda8-9941-4579-8974-5a69b20dd3b5/Wohnungsmarktbarometer_2026HJ1.pdf"], ["Pararius via NH Nieuws", "https://www.nhnieuws.nl/nieuws/356211/amsterdam-nog-steeds-met-afstand-duurste-stad-huurprijzen-stijgen-met-9-procent"]] },
    { what: "Rent: other checked cities", g: "C", links: [["ONS (London)", "https://www.ons.gov.uk"], ["IBB (Berlin)", "https://www.ibb.de"], ["Daft.ie (Dublin)", "https://www.daft.ie"], ["Bolighub (Copenhagen)", "https://bolighub.dk"], ["Studapart (Paris)", "https://www.studapart.com"], ["Otodom (Warsaw)", "https://www.otodom.pl"], ["Investropa (Prague, Bratislava)", "https://investropa.com"], ["Dagens PS (Stockholm)", "https://www.dagensps.se"], ["Global Property Guide (Zurich)", "https://www.globalpropertyguide.com"]] },
    { what: "Rent: Tallinn, Riga, Vilnius, Ljubljana, Nicosia, Valletta, Reykjavík, Athens, Zagreb and the Balkan capitals", g: "A", links: [["Eurostat city rents 2025, 1-bedroom (good-quality flats)", "https://ec.europa.eu/eurostat/databrowser/view/prc_colc_rents/default/table"]] },
    { what: "Rent: Kyiv, Chișinău", g: "C", links: [["LUN via Glavcom", "https://glavcom.ua/economics/personal-money/tsiny-na-orendu-kvartyr-u-kyievi-v-zhovtni-2026-roku-1147448.html"], ["real-imobil.md (unverified)", "https://www.real-imobil.md/chisinau/chirie/apartament"]] },
    { what: "New-build prices (€/m²), transfer tax", g: "B", links: [["Deloitte Property Index 2026", "https://www.deloitte.com/content/dam/assets-zone2/at/de/docs/studien/2026/deloitte-property-index-2026.pdf"]] },
    { what: "Mortgage rates", g: "A", links: [["ECB interest rate statistics (euro area)", "https://data.ecb.europa.eu/data/datasets/MIR"], ["Deloitte (HU, PL, RO, NO)", "https://www.deloitte.com/content/dam/assets-zone2/at/de/docs/studien/2026/deloitte-property-index-2026.pdf"]] },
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
    { what: `Exchange rate (fixed ${FX_EUR_HUF} HUF/€, ECB 4 Dec 2026)`, g: "B", links: [["ECB reference rates", "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html"]] },
  ] },
];

/** What has no external source: our own assumptions (grade D). */
const OWN_ESTIMATES = "Average wage in the UK and non-EU Europe (multiplier × Eurostat HU average); developer salaries outside the 14 Euro Top Tech cities; flat prices outside Deloitte’s 24 cities; mortgage rates where neither the ECB, a central bank nor Deloitte publishes one. Weaker sources, marked unverified: moving (€2,500, removal price guide) and trips home (€228.50 per person return, Raisin study via NL Times). Not counted at all, because no credible source was found: language course, job-search gap, double rent, a newcomer pay discount.";

/** Each step: the formula lines, then a one-line legend. Mirrors src/lib/sim/engine.ts. */
const FORMULAS: { n: string; k: string; f: string[]; note: string }[] = [
  { n: "01", k: "Gross pay", f: [
    "gross = your offer",
    "   or = developer median[level] × s",
    "   or = your gross ÷ avg_home × avg_dest × s",
  ], note: "avg = average wage: KSH for Hungary (760,000 Ft/month), Eurostat for other countries, fixed in €. s = scenario pay factor (1.10 / 0.95 / 0.80)." },
  { n: "02", k: "Net pay", f: [
    "net = gross − income tax − social contributions",
    "    + partner's net   (taxed separately)",
  ], note: "2026 rules per country. Partner abroad: their pay ÷ avg_home × avg_dest × s. Hungarian reliefs only apply in Hungary. The AI never calculates tax." },
  { n: "03", k: "Monthly costs", f: [
    "rent      = 1-bed rent ÷ 45 m² × your m²",
    "utilities = city utilities × your m² ÷ 45",
    "cost      = your home cost × PLI_dest ÷ PLI_home × h",
    "h         = 1 + 0.5 (partner) + 0.3 × children",
  ], note: "“cost” = groceries, leisure, other; PLI = Eurostat country price level; h = household size (OECD scale), not applied to your own entered amounts. Transport: BKK pass × Eurostat transport price level. Trips home: trips/yr × people × €228.50 return (unverified)." },
  { n: "04", k: "Owning a flat", f: [
    "price   = m² × €/m²",
    "loan    = 80% × price   (rate r, 25 yrs)",
    "housing = loan balance × r ÷ 12 + upkeep ÷ 12",
  ], note: "r = the country’s mortgage rate (ECB, central banks, Deloitte). 20% down = Hungary’s legal loan-to-value limit (MNB). Upkeep = Eurostat household spending on dwelling repairs. Only interest + upkeep count as a cost." },
  { n: "05", k: "Monthly savings", f: [
    "savings = net + child benefit − Σ costs",
  ], note: "Wages, rent and prices grow yearly by the scenario rates." },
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
      <p className="mt-3 text-[12px] text-dim">All assumptions (grade D). The band runs from the pessimistic to the optimistic case.</p>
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
        <p className="text-[12px] leading-relaxed text-dim">Each figure’s source is listed with it above.</p>
      </aside>
    </div>
  );
}
