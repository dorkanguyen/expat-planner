"use client";
import { useState, type ReactNode } from "react";
import { Calculator, Dices, Receipt, ShieldOff, type LucideIcon } from "lucide-react";
import { GradeBadge } from "@/components/Badge";
import { FX_EUR_HUF } from "@/lib/data/cities";
import { SCENARIOS } from "@/lib/sim/engine";

const SRC = [
  ["Magyar SZJA, TB, 25 alatti és anyák mentessége, családi kedvezmény", "NAV, PwC Tax Summaries HU 2026", "A", "Valós, kódolt szabály"],
  ["Osztrák adósávok, 13–14. havi, társadalombiztosítás", "PwC AT, WKO Beitragswesen 2026", "A", "Valós"],
  ["Német §32a EStG tarifa, járulékok, Kindergeld", "BMF, TK Rechengrößen 2026, Haufe", "A", "Valós, a Vorsorgepauschale közelítve"],
  ["Holland Box 1, adójóváírások, 30%-os szabály", "KVK, Belastingdienst, Baker Tilly 2026", "A", "Valós, a jóváírás-kivezetés közelítve"],
  ["Fejlesztői bérek városonként", "Euro Top Tech (crowdsourced medián)", "C", "Kis minta, felülírható ajánlattal"],
  ["Lakbér", "Eurostat, Pararius 2026 Q3, München Mietspiegel, KSH", "B", "1 szobásra átszámolva"],
  ["Új lakás ára €/m²", "Deloitte Property Index 2026", "B", "Kérárak, újépítésű"],
  ["Megélhetés, szórakozás, hazautak, egyéb", "Saját becslés (Numbeo nem: fizetős API, scrapelés tilos)", "D", "Becsült, jelölve"],
  ["Egyszeri költségek, forgatókönyvek", "Saját becslés", "D", "Feltételezés, jelölve"],
  ["10 forrással ellenőrzött város (London, Berlin, Dublin, Prága, Varsó, Pozsony, Zürich, Koppenhága, Stockholm, Párizs): adó és járulék", "GOV.UK/LITRG, gov.ie Budget 2026, PwC Tax Summaries, Finančná správa, Skattestyrelsen + kk.dk, Skatteverket, service-public.gouv.fr", "B", "Sávok és jóváírások 2026; Zürich és Stockholm kalibrált közelítés"],
  ["A 10 város lakbére és fejlesztői bére", "ONS, Daft.ie, IBB, Bolighub, Investropa, Otodom, Studapart, Global Property Guide; Euro Top Tech (2026. dec.)", "C", "Városonként a Városlapon, tételesen"],
  ["További 26 európai város: adó, bér, lakbér, megélhetés, lakásár", "Közelítő modell: országos járulék- és adósávok 2025/26, saját becslés", "D", "Hackathon-szint, városonként pontosítandó"],
  ["30 Európán kívüli város (Amerika, Ázsia, Afrika, Óceánia)", "Demó: kerekített effektív adókulcs és árszint-becslés", "D", "Csak a világtérképhez, nem valós számítás"],
  ["Átlagbér", "KSH 2026. jan–aug. bruttó átlagkereset (≈760 000 Ft), × városi bérszorzó", "B", "Más városoknál a szorzó becsült"],
  ["Boldogság-nézet", "World Happiness Report 2026 (Happier Lives Institute összesítő)", "A", "Országos 0–10 életértékelés"],
  ["Napsütés-nézet, kávéár, távolság", "Kerekített klímanormálok; kávé az élelmiszer-árszintből; légvonal", "D", "Szórakoztató nézetek, közelítő"],
  [`Árfolyam (${FX_EUR_HUF} Ft/€)`, "Rögzített, az EKB-referencia közelítése", "D", "A demóban fix, élesben Frankfurter API"],
] as const;

const FORMULAS: { k: string; n: string; t: ReactNode }[] = [
  { k: "Kiindulás", n: "01", t: <>Bármelyik városból indulhatsz. Amit nem adsz meg, ott egy <b>átlagos ottani ember</b> számaival számolunk: bruttó = KSH 2026 átlagkereset (760 000 Ft) × a város bérszorzója; költés = a város átlagos havi kosara.</> },
  { k: "Ugyanaz az életmód", n: "02", t: <>Ugyanakkora lakás és ugyanaz a fogyasztás mindenhol. Lakbér = 1 hálószobás átlag ÷ 45 m² × a te m²-ed; rezsi m² szerint; a többi = otthoni költésed × (célváros árszintje ÷ otthoni).</> },
  { k: "Saját lakás", n: "03", t: <>Ár = m² × új lakás €/m². 20% önerő, 25 éves 4,5%-os hitel. Havi költség a kamat + 1%/év fenntartás; a tőketörlesztés vagyon marad. A vásárlás illetéke egyszeri.</> },
  { k: "Havi megtakarítás", n: "04", t: <>Nettó + helyi juttatás − (lakhatás + rezsi + bevásárlás + közlekedés + egészség + szórakozás + hazautak + egyéb). Hazaút: 50 € + 0,07 €/km.</> },
  { k: "Vagyon", n: "05", t: <>Előző hónap × (1 + hozam/12) + havi megtakarítás. A 0. hónapban levonjuk az egyszeri költségeket (dupla lakbér, költözés, állásrés, nyelvtanfolyam); a kaució visszajár.</> },
  { k: "Megtérülés", n: "06", t: <>Az első hónap, amelytől a célvárosbeli vagyon <b>végig</b> nagyobb, mint az otthoni. Az otthon is ugyanezzel a motorral fut, hónapra pontosan.</> },
];

const NOT_MODELLED = [
  "Egyedülálló adózó vagy egyszerű család; nincs egyházi adó, magánnyugdíj, költségelszámolás.",
  "Nyugdíjjogosultság, kettős adóztatás részletei, babaváró és CSOK Plusz büntetése.",
  "Karrierugrás, érzelmi költségek, gyermekfelügyelet.",
  "Az életminőség-mutatók országosak, nem városiak.",
];

type Tab = "formula" | "scen" | "src" | "not";
const TABS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: "formula", label: "A képlet", icon: Calculator },
  { id: "scen", label: "Forgatókönyvek", icon: Dices },
  { id: "src", label: "Források", icon: Receipt },
  { id: "not", label: "Amit nem számolunk", icon: ShieldOff },
];

export function MethodologyView() {
  const [tab, setTab] = useState<Tab>("formula");
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4 pr-12 md:pr-0">
        <div>
          <span className="label">Módszertan</span>
          <h1 className="mt-2 font-display text-[40px] font-medium leading-[0.95] tracking-[-0.03em] md:text-[56px]">
            Hogyan <em className="text-acc">számolunk</em>
          </h1>
        </div>
        <p className="max-w-[420px] text-[14px] leading-relaxed text-fg-2">Az AI nem számol: kiolvassa a profilod és elmagyarázza az eredményt. Minden szám egy tesztelt, determinisztikus motorból jön, A–D minőségi címkével.</p>
      </header>

      <nav role="tablist" aria-label="Módszertan" className="no-scrollbar flex gap-2 overflow-x-auto">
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
            <p className="font-mono text-[11px] text-dim sm:col-span-2">Tájékoztató eszköz, nem adó- vagy pénzügyi tanácsadás. A motor tesztjei: src/lib/sim/__tests__</p>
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
    ["Álláskeresés", (s) => `${s.gapMonths} hó`],
    ["Kezdő bér a mediánhoz", (s) => `${Math.round(s.salaryFactor * 100)}%`],
    ["Dupla lakbér", (s) => `${s.doubleRentMonths} hó`],
    ["Lakbér-növekedés kint", (s) => `${s.rentGrowthAbroad * 100}%/év`],
    ["Bérnövekedés itthon", (s) => `${s.wageGrowthHu * 100}%/év`],
    ["Bérnövekedés kint", (s) => `${s.wageGrowthAbroad * 100}%/év`],
    ["Forint gyengülése", (s) => `${s.fxDrift * 100}%/év`],
    ["Hozam", (s) => `${s.returnRate * 100}%/év`],
    ["Magyar kedvezmények", (s) => (s.huReliefsEndYear === null ? "maradnak" : `${s.huReliefsEndYear} év után vége`)],
  ];
  const cards = [
    { s: sc.opt, name: "Optimista", face: "☀", c: "#c8ff2e", tilt: "-rotate-[1.5deg]" },
    { s: sc.real, name: "Reális", face: "◐", c: "#f3ecdd", tilt: "md:-translate-y-3" },
    { s: sc.pess, name: "Pesszimista", face: "☂", c: "#ff6b4a", tilt: "rotate-[1.5deg]" },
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
      <p className="text-[12px] text-dim md:col-span-3">Mind feltételezés (D). A városlapon a sáv a pesszimista és optimista közötti tartomány.</p>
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
          <div className="mt-1 text-[10.5px] text-ink-2">ADATFORRÁSOK · NYUGTA · 2026</div>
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
        <div className="flex justify-between text-[12px] font-bold"><span>ÖSSZESEN</span><span>{SRC.length} TÉTEL</span></div>
        <div className="mt-1 text-center text-[10.5px] text-ink-2">KÖSZÖNJÜK, HOGY VÉGIGOLVASTAD ✶</div>
      </div>
      <aside className="tile flex flex-col gap-3 p-5 lg:sticky lg:top-4">
        <span className="label">Minőségi címkék</span>
        {([["A", "hivatalos szabály vagy statisztika"], ["B", "elismert index, piaci felmérés"], ["C", "crowdsourced, kis minta"], ["D", "saját becslés"]] as const).map(([g, l]) => (
          <div key={g} className="flex items-center gap-3 text-[13px] text-fg-2">
            <GradeBadge g={g} /><span className="flex-1">{l}</span><span className="font-mono text-dim">{count[g]}</span>
          </div>
        ))}
      </aside>
    </div>
  );
}
