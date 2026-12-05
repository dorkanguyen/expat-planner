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
  [`Árfolyam (${FX_EUR_HUF} Ft/€)`, "Rögzített, az EKB-referencia közelítése", "D", "A demóban fix, élesben Frankfurter API"],
] as const;

export function MethodologyView() {
  const sc = SCENARIOS;
  return (
    <div className="mx-auto flex max-w-[860px] flex-col gap-6">
      <div>
        <div className="kicker">Módszertan</div>
        <h1 className="mt-1 text-[28px] font-bold tracking-tight">Hogyan számolunk, és mit nem tudunk</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
          Az AI nem számol: kiolvassa a profilodat, lefuttatja a determinisztikus motort, és megmagyarázza az eredményt. Minden szám egy tesztelt TypeScript-motorból jön, forrással és A–D minőségi címkével.
        </p>
      </div>
      <section className="card flex flex-col gap-3 p-5 text-[14.5px] leading-relaxed text-ink-2">
        <h2 className="text-[15px] font-semibold text-ink">A képlet</h2>
        <p><b>Havi megtakarítás</b> = nettó bér + helyi juttatás + budapesti lakás bérleti bevétele − (lakbér + rezsi + bevásárlás + közlekedés + egészségbiztosítás + szórakozás + hazautak + egyéb).</p>
        <p><b>Vagyon</b> a hónap végén = előző havi vagyon × (1 + hozam/12) + havi megtakarítás. A 0. hónap a költözés napja: a kezdő megtakarításból levonjuk az egyszeri költségeket (dupla lakbér, költözés, állásrés, nyelvtanfolyam). A kaució visszajár, ezért nem csökkenti a vagyont.</p>
        <p><b>Megtérülési hónap</b>: az első hónap, amelytől a külföldi vagyon végig nagyobb, mint a budapesti.</p>
        <p><b>Lakás m²</b> = vagyon ÷ (új lakás €/m² ára × (20% önerő + vásárlási költség)).</p>
        <p>Budapest ugyanezzel a motorral fut. A 25 alatti SZJA-mentesség 25 éves korodban itthon is megszűnik, ezt a szimuláció hónapra pontosan követi.</p>
      </section>
      <section className="card overflow-x-auto p-5">
        <h2 className="mb-3 text-[15px] font-semibold">Forgatókönyvek</h2>
        <table className="w-full min-w-[520px] text-sm">
          <thead><tr className="text-left text-xs text-muted"><th className="py-1 font-medium">Paraméter</th><th className="py-1 text-right font-medium">Optimista</th><th className="py-1 text-right font-medium">Reális</th><th className="py-1 text-right font-medium">Pesszimista</th></tr></thead>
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
              <tr key={l} className="border-t border-line-2"><td className="py-2">{l}</td><td className="text-right">{f(sc.opt)}</td><td className="text-right">{f(sc.real)}</td><td className="text-right">{f(sc.pess)}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-muted">Ezek feltételezések (D). A városlapon a sáv a pesszimista és optimista közötti tartomány.</p>
      </section>
      <section className="card overflow-x-auto p-5">
        <h2 className="mb-1 text-[15px] font-semibold">Adatforrások és minőség</h2>
        <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <span className="flex items-center gap-1.5"><GradeBadge g="A" />hivatalos szabály vagy statisztika</span>
          <span className="flex items-center gap-1.5"><GradeBadge g="B" />elismert index vagy piaci felmérés</span>
          <span className="flex items-center gap-1.5"><GradeBadge g="C" />crowdsourced, kis minta</span>
          <span className="flex items-center gap-1.5"><GradeBadge g="D" />saját becslés</span>
        </div>
        <table className="w-full min-w-[620px] text-sm">
          <tbody>
            {SRC.map(([what, src, g, status]) => (
              <tr key={what} className="border-t border-line-2 align-top">
                <td className="py-2 pr-3 font-medium">{what}</td><td className="py-2 pr-3 text-ink-2">{src}</td><td className="py-2 pr-3"><GradeBadge g={g} /></td><td className="py-2 text-muted">{status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="card flex flex-col gap-2 p-5 text-[14.5px] leading-relaxed text-ink-2">
        <h2 className="text-[15px] font-semibold text-ink">Amit szándékosan nem modellezünk</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Egyedülálló adózó vagy egyszerű család; nincs egyházi adó, magánnyugdíj, egyéni költségelszámolás.</li>
          <li>Nyugdíjjogosultság pontos értéke, kettős adóztatás részletei, babaváró és CSOK Plusz büntetése (csak figyelmeztetés).</li>
          <li>Karrierugrás külföldön, érzelmi költségek, gyerekes családok gyermekfelügyeleti költsége.</li>
          <li>Az életminőség-mutatók országosak, nem városiak (München = Németország).</li>
        </ul>
        <p className="text-xs text-muted">Tájékoztató eszköz, nem adó- vagy pénzügyi tanácsadás. A motor tesztjei a repó src/lib/sim/__tests__ mappájában vannak.</p>
      </section>
    </div>
  );
}
