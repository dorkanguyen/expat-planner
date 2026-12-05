"use client";
import { useApp, useResult } from "@/components/AppState";
import { WealthRace } from "@/components/WealthRace";
import { CostBreakdown } from "@/components/CostBreakdown";
import { ItemChecklist } from "@/components/ItemChecklist";
import { AiPanel } from "@/components/AiPanel";
import { Plane } from "lucide-react";
import { CODE, distanceKm } from "@/lib/data/fun";
import { GradeBadge } from "@/components/Badge";
import { ScenarioSwitch } from "@/components/ScenarioSwitch";
import { CitySelect, TileHead } from "@/components/ui";
import { LIVE_CITIES, tierOf, type LiveCityId } from "@/lib/data/cities";
import { MONTHS } from "@/lib/sim/engine";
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
      <BoardingPass id={id} />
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
          {c.deposit > 0 && <p className="mt-3 border-t border-edge-2 pt-3 text-[12px] text-dim">Deposit: about {eur(c.deposit)} (3 months’ rent). You get it back, so it doesn’t reduce wealth, but you need the cash to start.</p>}
        </section>
      </div>
    </div>
  );
}

function BoardingPass({ id }: { id: LiveCityId }) {
  const { setCity, profile } = useApp();
  const r = useResult();
  const home = r.home;
  const H = LIVE_CITIES[home], T = LIVE_CITIES[id];
  const c = r.cities[id], bp = r.cities[home];
  const be = r.breakEven[id];
  const d5 = r.diff[id]![MONTHS];
  const ahead = d5 >= 0;
  const verdict = be !== null && be !== undefined
    ? be > 0 ? <>You catch up with yourself in month <b>{be}</b>, and the lead only grows after that.</> : <>You are ahead from day one.</>
    : <>With the items switched on, you don’t catch up with staying {H.inName} within 5 years.</>;
  const km = Math.round(distanceKm(home, id));
  return (
    <section aria-label={`Boarding pass: ${H.name} – ${T.name}`} className="relative flex flex-col overflow-hidden rounded-[26px] shadow-[0_40px_80px_-40px_rgba(0,0,0,.95)] md:flex-row">
      {/* main part */}
      <div className="paper relative flex-1 p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-2">Boarding pass</span>
          <div className="flex flex-wrap items-center gap-2 [&_select]:border-ink/20 [&_select]:bg-paper-2 [&_select]:text-ink">
            <CitySelect value={id} onChange={setCity} exclude={home} label="Destination" />
            <div className="rounded-full bg-ink p-0.5"><ScenarioSwitch compact /></div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-end gap-3">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-2">From</div>
            <div className="font-display text-[56px] font-semibold leading-[0.9] tracking-[-0.03em] md:text-[84px]">{CODE[home]}</div>
            <div className="mt-1 text-[14px] text-ink-2">{H.name}</div>
          </div>
          <div className="flex flex-col items-center pb-8 text-ink-2">
            <Plane size={22} className="rotate-45" aria-hidden />
            <span className="mt-1 w-[60px] border-t-2 border-dashed border-ink/25 md:w-[140px]" />
            <span className="mt-1 font-mono text-[10px]">{km.toLocaleString("en-GB")} km</span>
          </div>
          <div className="text-right">
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-2">To</div>
            <div className="font-display text-[56px] font-semibold leading-[0.9] tracking-[-0.03em] md:text-[84px]">{CODE[id]}</div>
            <div className="mt-1 text-[14px] text-ink-2">{T.name}</div>
          </div>
        </div>

        <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-dashed border-ink/20 pt-5 sm:grid-cols-4">
          <TF k="Passenger" v={`${profile.occupationLabel}, ${profile.age}`} />
          <TF k="Gross" v={`${ratio(r.grossRatio[id]!)}×`} sub={`${eur(c.grossAnnual)}/yr · ${c.grossSource}`} />
          <TF k="Savings / mo" v={eur(c.month1.savings)} sub={`at home ${eur(bp.month1.savings)}`} tone={c.month1.savings >= bp.month1.savings} />
          <TF k="Break-even" v={be === null || be === undefined ? "never" : be === 0 ? "right away" : `month ${be}`} tone={be !== null && be !== undefined} />
        </dl>
        <p className="mt-5 font-display text-[19px] italic leading-snug text-ink">{verdict}</p>
      </div>

      {/* perforation */}
      <div aria-hidden className="perf hidden w-4 shrink-0 bg-paper md:block" />
      <div aria-hidden className="h-4 bg-paper md:hidden" style={{ backgroundImage: "radial-gradient(circle, var(--color-panel) 4px, transparent 4.5px)", backgroundSize: "16px 100%" }} />

      {/* stub */}
      <div className={`flex flex-col justify-between gap-4 p-6 md:w-[250px] md:p-7 ${ahead ? "bg-acc text-bg" : "bg-behind text-bg"}`}>
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] opacity-70">After 5 years</div>
          <div className="mt-2 font-display text-[44px] font-semibold leading-none tracking-[-0.03em]">{signedEur(d5)}</div>
          <div className="mt-2 text-[13px] opacity-80">{ahead ? "ahead of" : "behind"} staying {H.inName}</div>
        </div>
        <div className="flex items-end justify-between gap-3">
          <Barcode seed={`${home}${id}`} />
          <span className="font-mono text-[11px] font-semibold">{CODE[id]}</span>
        </div>
      </div>
    </section>
  );
}

function TF({ k, v, sub, tone }: { k: string; v: string; sub?: string; tone?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="font-mono text-[9px] uppercase tracking-[0.18em] text-ink-2">{k}</dt>
      <dd className={`mt-1 truncate font-mono text-[17px] font-semibold ${tone === undefined ? "text-ink" : tone ? "text-[#3d7a00]" : "text-[#c2341b]"}`}>{v}</dd>
      {sub && <dd className="truncate text-[11.5px] text-ink-2">{sub}</dd>}
    </div>
  );
}

function Barcode({ seed }: { seed: string }) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const bars = Array.from({ length: 34 }, (_, i) => 1 + ((h >> (i % 24)) & 3) + (i % 5 === 0 ? 1 : 0));
  return (
    <svg width="130" height="46" viewBox="0 0 130 46" aria-hidden>
      {bars.reduce<{ x: number; els: React.ReactNode[] }>((acc, w, i) => {
        if (i % 2 === 0) acc.els.push(<rect key={i} x={acc.x} y={0} width={w} height={46} fill="currentColor" />);
        acc.x += w + 1;
        return acc;
      }, { x: 0, els: [] }).els}
    </svg>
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
