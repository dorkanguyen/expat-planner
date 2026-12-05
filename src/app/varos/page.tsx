"use client";
import { useApp, useResult } from "@/components/AppState";
import { WealthRace } from "@/components/WealthRace";
import { CostBreakdown } from "@/components/CostBreakdown";
import { ItemChecklist } from "@/components/ItemChecklist";
import { AiPanel } from "@/components/AiPanel";
import { ScenarioSwitch } from "@/components/ScenarioSwitch";
import { CityScene } from "@/components/CityScene";
import { ABROAD, LIVE_CITIES, type LiveCityId } from "@/lib/data/cities";
import { MONTHS } from "@/lib/sim/engine";
import { art, eur, m2, ratio, signedEur } from "@/lib/ui/format";

export default function CityPage() {
  const { city, setCity, profile } = useApp();
  const id: LiveCityId = city === "budapest" ? "vienna" : city;
  const r = useResult();
  const c = r.cities[id], bp = r.cities.budapest;
  const be = r.breakEven[id];
  const d5 = r.diff[id]![MONTHS];
  const w12ratio = bp.wealth[12] !== 0 ? c.wealth[12] / bp.wealth[12] : 0;
  const name = LIVE_CITIES[id].name;
  const verdict = be !== null && be !== undefined
    ? `A bruttód ${ratio(r.grossRatio[id]!)}-szeres. ${be > 0 ? `${art(be, true)} ${be}. hónapban éred utol magad,` : "Az első naptól előrébb vagy,"} 5 év múlva ${signedEur(d5)} az előnyöd.`
    : `Bruttóban ${ratio(r.grossRatio[id]!)}-szeres a fizetés, de a bekapcsolt tételekkel 5 év alatt sem éred utol a budapesti utat (${signedEur(d5)}).`;

  const kpis = [
    { label: "Bruttó fizetés", value: `${ratio(r.grossRatio[id]!)}×`, sub: `${eur(c.grossAnnual)}/év · ${c.grossSource}`, tone: "ink" },
    { label: "Vagyon 1 év múlva", value: bp.wealth[12] > 0 ? `${ratio(w12ratio)}×` : signedEur(c.wealth[12] - bp.wealth[12]), sub: `${eur(c.wealth[12])} vs. ${eur(bp.wealth[12])} itthon`, tone: c.wealth[12] >= bp.wealth[12] ? "ahead" : "behind" },
    { label: "Megtérülés", value: be === null || be === undefined ? "5 év alatt nem" : be === 0 ? "azonnal" : `${be}. hónap`, sub: "amikortól végig előrébb vagy", tone: be === null || be === undefined ? "behind" : "ahead" },
    { label: "5 év múlva", value: signedEur(d5), sub: "Budapesthez képest", tone: d5 >= 0 ? "ahead" : "behind" },
  ];

  return (
    <div className="flex flex-col gap-5">
      <CityScene id={id} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="kicker">Városlap · {profile.occupationLabel}, {profile.age} év</div>
          <h1 className="mt-1 text-[26px] font-bold tracking-tight md:text-[30px]">{name} vs. Budapest</h1>
          <p className="mt-1 max-w-[720px] text-[15px] leading-relaxed text-ink-2">{verdict}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex gap-0.5 rounded-[10px] bg-line-2 p-[3px]">
            {ABROAD.map((k) => (
              <button key={k} onClick={() => setCity(k)} className={`h-8 rounded-lg px-3 text-[13px] ${k === id ? "bg-white font-semibold shadow-sm" : "text-muted"}`}>{LIVE_CITIES[k].name}</button>
            ))}
          </div>
          <ScenarioSwitch />
        </div>
      </div>

      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
        {kpis.map((k) => (
          <div key={k.label} className="card flex flex-col gap-1 px-[18px] py-4">
            <div className="text-xs font-medium text-muted">{k.label}</div>
            <div className={`text-[28px] font-semibold leading-tight tracking-tight ${k.tone === "ahead" ? "text-ahead" : k.tone === "behind" ? "text-behind" : ""}`}>{k.value}</div>
            <div className="text-xs text-faint">{k.sub}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-4 lg:flex-row">
        <section className="card min-w-0 flex-[2] p-5">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[15px] font-semibold">Vagyonverseny, 5 év</h2>
            <span className="text-xs text-muted">Nettó vagyon EUR-ban, kezdő megtakarítás: {eur(r.startWealth)}</span>
          </div>
          <WealthRace id={id} />
        </section>
        <section className="card flex min-w-0 flex-1 flex-col gap-3 p-5">
          <h2 className="text-[15px] font-semibold">Mekkora lakásra lenne önerőd?</h2>
          <p className="text-xs text-muted">20% önerő + vásárlási költség, új lakás €/m² ára (Deloitte Property Index 2026). A használt lakás olcsóbb.</p>
          {[12, 36, 60].map((m) => (
            <div key={m} className="flex items-center justify-between border-t border-line-2 pt-2 text-sm">
              <span className="text-muted">{m / 12}. év</span>
              <span className="flex gap-4">
                <span className="text-ink-2">Budapest <b>{m2(r.m2.budapest[m])}</b></span>
                <span>{name} <b className={r.m2[id][m] >= r.m2.budapest[m] ? "text-ahead" : "text-behind"}>{m2(r.m2[id][m])}</b></span>
              </span>
            </div>
          ))}
          <p className="mt-auto rounded-lg bg-canvas px-3 py-2 text-[13px] leading-snug text-ink-2">
            {r.m2[id][MONTHS] < r.m2.budapest[MONTHS] && c.wealth[MONTHS] > bp.wealth[MONTHS]
              ? `${LIVE_CITIES[id].inName} több pénzed lenne, mégis kisebb lakásra futná, mert ott ${eur(LIVE_CITIES[id].pricePerM2)}/m² az új lakás.`
              : `Ár: ${eur(LIVE_CITIES[id].pricePerM2)}/m² ${LIVE_CITIES[id].inName}, ${eur(LIVE_CITIES.budapest.pricePerM2)}/m² Budapesten.`}
          </p>
        </section>
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-[1.4] flex-col gap-4">
          <AiPanel id={id} />
          <section className="card p-5">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[15px] font-semibold">Mire mennyit költenél havonta?</h2>
              <span className="text-xs text-muted">Vedd ki, ami nem igaz rád: minden szám újraszámolódik.</span>
            </div>
            <CostBreakdown id={id} />
          </section>
        </div>
        <section className="card min-w-0 flex-1 p-5">
          <h2 className="text-[15px] font-semibold">A számítás minden tétele</h2>
          <p className="mb-2 mt-0.5 text-xs text-muted">Alapból minden be van pipálva. Forrás és A–D adatminőség minden tétel mellett.</p>
          <ItemChecklist cityId={id} />
          {c.deposit > 0 && <p className="mt-3 border-t border-line-2 pt-3 text-xs text-muted">Kaució: kb. {eur(c.deposit)} (3 hó lakbér). Visszajár, ezért a vagyont nem csökkenti, de az induláshoz kell készpénz.</p>}
        </section>
      </div>
    </div>
  );
}
