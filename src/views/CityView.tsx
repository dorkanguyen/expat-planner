"use client";
import { useApp, useResult } from "@/components/AppState";
import { WealthRace } from "@/components/WealthRace";
import { CostBreakdown } from "@/components/CostBreakdown";
import { ItemChecklist } from "@/components/ItemChecklist";
import { AiPanel } from "@/components/AiPanel";
import { distanceKm } from "@/lib/data/fun";
import { StatTile, ViewHead } from "@/components/viz";
import { GradeBadge } from "@/components/Badge";
import { ScenarioSwitch } from "@/components/ScenarioSwitch";
import { CitySelect, TileHead } from "@/components/ui";
import { LIVE_CITIES, tierOf, type LiveCityId } from "@/lib/data/cities";
import { depositMonths, MONTHS } from "@/lib/sim/engine";
import { eur, m2, ratio, signedEur } from "@/lib/ui/format";

export function CityView() {
  const { city, profile } = useApp();
  const r = useResult();
  const home = r.home, hn = LIVE_CITIES[home].name;
  const id: LiveCityId = city !== home ? city : profile.targetCity !== home ? profile.targetCity : home === "vienna" ? "budapest" : "vienna";
  const c = r.cities[id], bp = r.cities[home];
  const name = LIVE_CITIES[id].name;
  const tier = tierOf(id);
  const v = LIVE_CITIES[id].verified;

  return (
    <div className="flex flex-col gap-8">
      <CityHeader id={id} />
      {(tier !== "precise" || LIVE_CITIES[id].note) && (
        <p className="-mt-3 px-2 text-[12.5px] leading-relaxed text-dim">
          {tier !== "precise" && TIER_NOTE[tier]}
          {LIVE_CITIES[id].note && <span className="block text-behind/90">{LIVE_CITIES[id].note}</span>}
        </p>
      )}

      {v && (
        <section className="tile grid gap-3 p-5 md:grid-cols-3 md:p-6">
          {([["Tax and contributions", v.tax], ["Rent", v.rent], ["Developer salary", v.salary]] as const).map(([k, s]) => (
            <div key={k} className="flex flex-col gap-1.5">
              <span className="label flex items-center gap-2">{k}<GradeBadge g={s.grade} /></span>
              <span className="text-[12.5px] leading-snug text-fg-2">{s.src}</span>
            </div>
          ))}
        </section>
      )}

      <div className="flex flex-col gap-3 lg:flex-row">
        <section className="tile min-w-0 flex-[2] p-5 md:p-6">
          <TileHead title="Wealth race, 5 years" note={`Net wealth in EUR, starting savings: ${eur(r.startWealth)}`} />
          <WealthRace id={id} />
        </section>
        <section className="tile flex min-w-0 flex-1 flex-col gap-3 p-5 md:p-6">
          <TileHead title="How big a flat could you buy?" />
          <p className="-mt-2 text-[12px] leading-relaxed text-dim">20% down payment + purchase costs, new-build €/m² price (Deloitte Property Index 2026). Older flats are cheaper.</p>
          <div className="flex flex-col">
            {[12, 36, 60].map((m) => {
              const mine = r.m2[id][m], here = r.m2[home][m];
              const max = Math.max(mine, here, 1);
              return (
                <div key={m} className="flex flex-col gap-1.5 border-t border-edge-2 py-3 first:border-t-0">
                  <span className="label">Year {m / 12}</span>
                  <Bar label={hn} v={m2(here)} w={here / max} color="#8fa3bf" />
                  <Bar label={name} v={m2(mine)} w={mine / max} color={mine >= here ? "#c8ff2e" : "#ff6b4a"} strong />
                </div>
              );
            })}
          </div>
          <p className="mt-auto rounded-xl bg-white/[0.03] px-3.5 py-2.5 text-[13px] leading-snug text-fg-2">
            {r.m2[id][MONTHS] < r.m2[home][MONTHS] && c.wealth[MONTHS] > bp.wealth[MONTHS]
              ? `You would have more money ${LIVE_CITIES[id].inName}, yet afford a smaller flat, because new flats there cost ${eur(LIVE_CITIES[id].pricePerM2)}/m².`
              : `Price: ${eur(LIVE_CITIES[id].pricePerM2)}/m² ${LIVE_CITIES[id].inName}, ${eur(LIVE_CITIES[home].pricePerM2)}/m² ${LIVE_CITIES[home].inName}.`}
          </p>
        </section>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-[1.4] flex-col gap-3">
          <AiPanel id={id} />
          <section className="tile p-5 md:p-6">
            <TileHead title="What would you spend each month?" note="Untick what doesn't apply to you: every number updates." />
            <CostBreakdown id={id} />
          </section>
        </div>
        <section className="tile min-w-0 flex-1 p-5 md:p-6">
          <TileHead title="Every item in the calculation" />
          <p className="-mt-1 mb-3 text-[12px] text-dim">Everything is ticked by default. Each item shows its source and A–D data grade.</p>
          <ItemChecklist cityId={id} />
          {c.deposit > 0 && <p className="mt-3 border-t border-edge-2 pt-3 text-[12px] text-dim">Deposit: up to {eur(c.deposit)} ({depositMonths(id)} months’ rent, the legal maximum). You get it back, so it doesn’t reduce wealth, but you need the cash to start.</p>}
        </section>
      </div>
    </div>
  );
}

function CityHeader({ id }: { id: LiveCityId }) {
  const { setCity, profile } = useApp();
  const r = useResult();
  const home = r.home;
  const H = LIVE_CITIES[home], T = LIVE_CITIES[id];
  const c = r.cities[id], bp = r.cities[home];
  const be = r.breakEven[id];
  const d5 = r.diff[id]![MONTHS];
  const km = Math.round(distanceKm(home, id));
  const verdict = be !== null && be !== undefined
    ? be > 0 ? `You catch up with staying ${H.inName} in month ${be}; the lead grows after that.` : "You are ahead from the first month."
    : `With the items switched on, you don’t catch up with staying ${H.inName} within 5 years.`;
  return (
    <div className="flex flex-col gap-4">
      <ViewHead label={`City · ${profile.occupationLabel}, ${profile.age}`} title={<>{H.name} → {T.name}</>}
        sub={<>{verdict} <span className="text-dim">{km.toLocaleString("en-GB")} km apart.</span></>}
        right={<><CitySelect value={id} onChange={setCity} exclude={home} label="Destination" /><ScenarioSwitch compact /></>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile hero label="Difference after 5 years" value={signedEur(d5)} tone={d5 >= 0 ? "good" : "bad"} sub={`vs. staying ${H.inName}`} />
        <StatTile label="Gross salary" value={`${ratio(r.grossRatio[id]!)}×`} sub={`${eur(c.grossAnnual)}/yr · ${c.grossSource}`} />
        <StatTile label="Saved per month" value={eur(c.month1.savings)} delta={signedEur(c.month1.savings - bp.month1.savings)} tone={c.month1.savings >= bp.month1.savings ? "good" : "bad"} sub={`${H.name}: ${eur(bp.month1.savings)}`} />
        <StatTile label="Break-even" value={be === null || be === undefined ? "Not in 5 years" : be === 0 ? "Immediately" : `Month ${be}`} sub="from then on you stay ahead" />
      </div>
    </div>
  );
}

const TIER_NOTE = {
  verified: "Source-checked tax, rent and salary (see below). Other living costs are estimated.",
  approx: "Approximate data: estimated tax model, salaries and costs. Hackathon level, to be refined.",
  mock: "Demo data: rounded, illustrative numbers so the world map is complete. Don't base decisions on it.",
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
