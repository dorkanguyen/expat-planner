import { GradeBadge } from "@/components/Badge";
import { PageHead } from "@/components/ui";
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

export function MethodologyView() {
  const sc = SCENARIOS;
  return (
    <div className="mx-auto flex max-w-[900px] flex-col gap-8">
      <PageHead label="Módszertan" title="Hogyan számolunk, és mit nem tudunk"
        sub="Az AI nem számol: kiolvassa a profilodat, lefuttatja a determinisztikus motort, és megmagyarázza az eredményt. Minden szám egy tesztelt TypeScript-motorból jön, forrással és A–D minőségi címkével." />

      <section className="tile flex flex-col gap-4 p-6 text-[14.5px] leading-relaxed text-fg-2">
        <h2 className="font-display text-[19px] font-semibold tracking-[-0.01em] text-fg">A képlet</h2>
        <Formula k="Kiindulás">bármelyik városból indulhatsz. Amit nem adsz meg, ott egy átlagos ottani ember számaival számolunk: bruttó = KSH 2026 átlagkereset (760 000 Ft) × a város bérszorzója; költés = a város átlagos havi kosara.</Formula>
        <Formula k="Ugyanaz az életmód">ugyanakkora lakás (m²) és ugyanaz a fogyasztás mindenhol. Lakbér = a város 1 hálószobás átlaga ÷ 45 m² × a lakásod m²-e; rezsi m² szerint; bevásárlás, közlekedés, szórakozás, egyéb = a te otthoni költésed × (célváros árszintje ÷ otthoni árszint).</Formula>
        <Formula k="Saját lakás">ár = m² × új lakás €/m²; 20% önerő, 25 éves 4,5%-os annuitásos hitel. Havi költségnek a kamat + 1% fenntartás/év számít, a tőketörlesztés vagyon marad. Az új városban a vásárlás illetéke és közvetítője egyszeri költség.</Formula>
        <Formula k="Havi megtakarítás">nettó bér + helyi juttatás − (lakhatás + rezsi + bevásárlás + közlekedés + egészségbiztosítás + szórakozás + hazautak + egyéb). Hazaút ára: 50 € + 0,07 €/km.</Formula>
        <Formula k="Vagyon">a hónap végén = előző havi vagyon × (1 + hozam/12) + havi megtakarítás. A 0. hónap a költözés napja: a kezdő megtakarításból levonjuk az egyszeri költségeket (dupla lakbér, költözés, állásrés, nyelvtanfolyam). A kaució visszajár, ezért nem csökkenti a vagyont.</Formula>
        <Formula k="Megtérülési hónap">az első hónap, amelytől a célvárosbeli vagyon végig nagyobb, mint az otthoni.</Formula>
        <Formula k="Lakás m²">vagyon ÷ (új lakás €/m² ára × (20% önerő + vásárlási költség))</Formula>
        <p className="text-[13.5px]">Az otthoni város ugyanezzel a motorral fut. Magyarországon a 25 alatti SZJA-mentesség 25 éves korodban megszűnik, ezt a szimuláció hónapra pontosan követi.</p>
      </section>

      <section className="tile thin-scroll overflow-x-auto p-6">
        <h2 className="mb-3 font-display text-[19px] font-semibold tracking-[-0.01em]">Forgatókönyvek</h2>
        <table className="w-full min-w-[520px] text-[13.5px]">
          <thead><tr className="text-left"><th className="label py-2 font-normal">Paraméter</th><th className="label py-2 text-right font-normal">Optimista</th><th className="label py-2 text-right font-normal">Reális</th><th className="label py-2 text-right font-normal">Pesszimista</th></tr></thead>
          <tbody>
            {([
              ["Álláskeresési rés", (s: typeof sc.real) => `${s.gapMonths} hó`],
              ["Kezdő fizetés a mediánhoz képest", (s: typeof sc.real) => `${Math.round(s.salaryFactor * 100)}%`],
              ["Dupla lakbér", (s: typeof sc.real) => `${s.doubleRentMonths} hó`],
              ["Lakbér-növekedés kint / év", (s: typeof sc.real) => `${s.rentGrowthAbroad * 100}%`],
              ["Bérnövekedés itthon / év (Ft)", (s: typeof sc.real) => `${s.wageGrowthHu * 100}%`],
              ["Bérnövekedés kint / év", (s: typeof sc.real) => `${s.wageGrowthAbroad * 100}%`],
              ["Forint gyengülése / év", (s: typeof sc.real) => `${s.fxDrift * 100}%`],
              ["Hozam a megtakarításon", (s: typeof sc.real) => `${s.returnRate * 100}%`],
              ["Magyar kedvezmények", (s: typeof sc.real) => (s.huReliefsEndYear === null ? "maradnak" : `${s.huReliefsEndYear} év után megszűnnek`)],
            ] as const).map(([l, f]) => (
              <tr key={l} className="border-t border-edge-2"><td className="py-2.5 text-fg-2">{l}</td><td className="text-right font-mono text-fg-2">{f(sc.opt)}</td><td className="text-right font-mono text-fg">{f(sc.real)}</td><td className="text-right font-mono text-fg-2">{f(sc.pess)}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-[12px] text-dim">Ezek feltételezések (D). A városlapon a sáv a pesszimista és optimista közötti tartomány.</p>
      </section>

      <section className="tile thin-scroll overflow-x-auto p-6">
        <h2 className="mb-2 font-display text-[19px] font-semibold tracking-[-0.01em]">Adatforrások és minőség</h2>
        <div className="mb-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[12px] text-dim">
          <span className="flex items-center gap-2"><GradeBadge g="A" />hivatalos szabály vagy statisztika</span>
          <span className="flex items-center gap-2"><GradeBadge g="B" />elismert index vagy piaci felmérés</span>
          <span className="flex items-center gap-2"><GradeBadge g="C" />crowdsourced, kis minta</span>
          <span className="flex items-center gap-2"><GradeBadge g="D" />saját becslés</span>
        </div>
        <table className="w-full min-w-[640px] text-[13.5px]">
          <tbody>
            {SRC.map(([what, src, g, status]) => (
              <tr key={what} className="border-t border-edge-2 align-top">
                <td className="py-2.5 pr-3 text-fg">{what}</td><td className="py-2.5 pr-3 text-fg-2">{src}</td><td className="py-2.5 pr-3"><GradeBadge g={g} /></td><td className="py-2.5 text-dim">{status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="tile flex flex-col gap-3 p-6 text-[14.5px] leading-relaxed text-fg-2">
        <h2 className="font-display text-[19px] font-semibold tracking-[-0.01em] text-fg">Amit szándékosan nem modellezünk</h2>
        <ul className="flex flex-col gap-1.5">
          {[
            "Egyedülálló adózó vagy egyszerű család; nincs egyházi adó, magánnyugdíj, egyéni költségelszámolás.",
            "Nyugdíjjogosultság pontos értéke, kettős adóztatás részletei, babaváró és CSOK Plusz büntetése (csak figyelmeztetés).",
            "Karrierugrás külföldön, érzelmi költségek, gyerekes családok gyermekfelügyeleti költsége.",
            "Az életminőség-mutatók országosak, nem városiak (München = Németország).",
          ].map((t) => <li key={t} className="flex gap-3"><span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-acc" />{t}</li>)}
        </ul>
        <p className="font-mono text-[11.5px] text-dim">Tájékoztató eszköz, nem adó- vagy pénzügyi tanácsadás. A motor tesztjei: src/lib/sim/__tests__</p>
      </section>
    </div>
  );
}

function Formula({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-l-2 border-acc/60 pl-4 md:grid-cols-[170px_1fr] md:gap-4">
      <span className="font-mono text-[12px] uppercase tracking-[0.06em] text-acc">{k}</span>
      <span>{children}</span>
    </div>
  );
}
