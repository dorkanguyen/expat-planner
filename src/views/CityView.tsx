"use client";
import { useApp, useResult } from "@/components/AppState";
import { WealthRace } from "@/components/WealthRace";
import { CostBreakdown } from "@/components/CostBreakdown";
import { ItemChecklist } from "@/components/ItemChecklist";
import { AiPanel } from "@/components/AiPanel";
import { GradeBadge } from "@/components/Badge";
import { ScenarioSwitch } from "@/components/ScenarioSwitch";
import { CitySelect, PageHead, Stat, TileHead } from "@/components/ui";
import { LIVE_CITIES, tierOf, type LiveCityId } from "@/lib/data/cities";
import { MONTHS } from "@/lib/sim/engine";
import { art, eur, m2, ratio, signedEur } from "@/lib/ui/format";

export function CityView() {
  const { city, setCity, profile } = useApp();
  const r = useResult();
  const home = r.home, hn = LIVE_CITIES[home].name;
  const id: LiveCityId = city !== home ? city : profile.targetCity !== home ? profile.targetCity : home === "vienna" ? "budapest" : "vienna";
  const c = r.cities[id], bp = r.cities[home];
  const be = r.breakEven[id];
  const d5 = r.diff[id]![MONTHS];
  const w12ratio = bp.wealth[12] !== 0 ? c.wealth[12] / bp.wealth[12] : 0;
  const name = LIVE_CITIES[id].name;
  const tier = tierOf(id);
  const v = LIVE_CITIES[id].verified;
  const verdict = be !== null && be !== undefined
    ? `A bruttód ${ratio(r.grossRatio[id]!)}-szeres. ${be > 0 ? `${art(be, true)} ${be}. hónapban éred utol magad,` : "Az első naptól előrébb vagy,"} 5 év múlva ${signedEur(d5)} az előnyöd.`
    : `Bruttóban ${ratio(r.grossRatio[id]!)}-szeres a fizetés, de a bekapcsolt tételekkel 5 év alatt sem éred utol azt, ha ${LIVE_CITIES[home].inName} maradsz (${signedEur(d5)}).`;

  return (
    <div className="flex flex-col gap-8">
      <PageHead
        label={`Városlap · ${profile.occupationLabel}, ${profile.age} év`}
        title={<>{name} <span className="text-faint">vs.</span> {hn}</>}
        sub={<>{verdict}{tier !== "precise" && <span className="mt-2 block text-[13px] text-dim">{TIER_NOTE[tier]}{LIVE_CITIES[id].note && <span className="block text-behind/90">{LIVE_CITIES[id].note}</span>}</span>}</>}
        right={<>
          <CitySelect value={id} onChange={setCity} exclude={home} />
          <ScenarioSwitch />
        </>}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Bruttó fizetés" value={`${ratio(r.grossRatio[id]!)}×`} sub={`${eur(c.grossAnnual)}/év · ${c.grossSource}`} />
        <Stat label="Vagyon 1 év múlva" value={bp.wealth[12] > 0 ? `${ratio(w12ratio)}×` : signedEur(c.wealth[12] - bp.wealth[12])}
          sub={`${eur(c.wealth[12])} vs. ${eur(bp.wealth[12])} ${LIVE_CITIES[home].inName}`} tone={c.wealth[12] >= bp.wealth[12] ? "ahead" : "behind"} />
        <Stat label="Megtérülés" value={be === null || be === undefined ? "5 év alatt nem" : be === 0 ? "azonnal" : `${be}. hónap`}
          sub="amikortól végig előrébb vagy" tone={be === null || be === undefined ? "behind" : "ahead"} />
        <Stat label="5 év múlva" value={signedEur(d5)} sub={`${hn}, ha maradsz`} tone={d5 >= 0 ? "ahead" : "behind"} />
      </div>

      {v && (
        <section className="tile grid gap-3 p-5 md:grid-cols-3 md:p-6">
          {([["Adó és járulék", v.tax], ["Lakbér", v.rent], ["Fejlesztői bér", v.salary]] as const).map(([k, s]) => (
            <div key={k} className="flex flex-col gap-1.5">
              <span className="label flex items-center gap-2">{k}<GradeBadge g={s.grade} /></span>
              <span className="text-[12.5px] leading-snug text-fg-2">{s.src}</span>
            </div>
          ))}
        </section>
      )}

      <div className="flex flex-col gap-3 lg:flex-row">
        <section className="tile min-w-0 flex-[2] p-5 md:p-6">
          <TileHead title="Vagyonverseny, 5 év" note={`Nettó vagyon EUR-ban, kezdő megtakarítás: ${eur(r.startWealth)}`} />
          <WealthRace id={id} />
        </section>
        <section className="tile flex min-w-0 flex-1 flex-col gap-3 p-5 md:p-6">
          <TileHead title="Mekkora lakásra futná?" />
          <p className="-mt-2 text-[12px] leading-relaxed text-dim">20% önerő + vásárlási költség, új lakás €/m² ára (Deloitte Property Index 2026). A használt lakás olcsóbb.</p>
          <div className="flex flex-col">
            {[12, 36, 60].map((m) => {
              const mine = r.m2[id][m], here = r.m2[home][m];
              const max = Math.max(mine, here, 1);
              return (
                <div key={m} className="flex flex-col gap-1.5 border-t border-edge-2 py-3 first:border-t-0">
                  <span className="label">{m / 12}. év</span>
                  <Bar label={hn} v={m2(here)} w={here / max} color="#8fa3bf" />
                  <Bar label={name} v={m2(mine)} w={mine / max} color={mine >= here ? "#c8ff2e" : "#ff6b4a"} strong />
                </div>
              );
            })}
          </div>
          <p className="mt-auto rounded-xl bg-white/[0.03] px-3.5 py-2.5 text-[13px] leading-snug text-fg-2">
            {r.m2[id][MONTHS] < r.m2[home][MONTHS] && c.wealth[MONTHS] > bp.wealth[MONTHS]
              ? `${LIVE_CITIES[id].inName} több pénzed lenne, mégis kisebb lakásra futná, mert ott ${eur(LIVE_CITIES[id].pricePerM2)}/m² az új lakás.`
              : `Ár: ${eur(LIVE_CITIES[id].pricePerM2)}/m² ${LIVE_CITIES[id].inName}, ${eur(LIVE_CITIES[home].pricePerM2)}/m² ${LIVE_CITIES[home].inName}.`}
          </p>
        </section>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-[1.4] flex-col gap-3">
          <AiPanel id={id} />
          <section className="tile p-5 md:p-6">
            <TileHead title="Mire mennyit költenél havonta?" note="Vedd ki, ami nem igaz rád: minden szám újraszámolódik." />
            <CostBreakdown id={id} />
          </section>
        </div>
        <section className="tile min-w-0 flex-1 p-5 md:p-6">
          <TileHead title="A számítás minden tétele" />
          <p className="-mt-1 mb-3 text-[12px] text-dim">Alapból minden be van pipálva. Forrás és A–D adatminőség minden tétel mellett.</p>
          <ItemChecklist cityId={id} />
          {c.deposit > 0 && <p className="mt-3 border-t border-edge-2 pt-3 text-[12px] text-dim">Kaució: kb. {eur(c.deposit)} (3 hó lakbér). Visszajár, ezért a vagyont nem csökkenti, de az induláshoz kell készpénz.</p>}
        </section>
      </div>
    </div>
  );
}

const TIER_NOTE = {
  verified: "Forrással ellenőrzött adó, lakbér és bér (lásd lent). A többi megélhetési költség becsült.",
  approx: "Közelítő adat: becsült adómodell, bérek és költések. Hackathon-szint, később pontosítjuk.",
  mock: "Demó adat: kerekített, illusztratív számok, hogy a világtérkép teljes legyen. Döntéshez ne használd.",
} as const;

function Bar({ label, v, w, color, strong = false }: { label: string; v: string; w: number; color: string; strong?: boolean }) {
  return (
    <div className="grid grid-cols-[88px_1fr_64px] items-center gap-2 text-[13px]">
      <span className={strong ? "text-fg" : "text-dim"}>{label}</span>
      <span className="h-1.5 rounded-full bg-white/[0.05]"><span className="block h-1.5 rounded-full transition-all duration-300" style={{ width: `${Math.max(2, w * 100)}%`, background: color }} /></span>
      <span className={`text-right font-mono ${strong ? "text-fg" : "text-fg-2"}`}>{v}</span>
    </div>
  );
}
