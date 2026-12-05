"use client";
import { Area, ComposedChart, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useApp } from "./AppState";
import { LIVE_CITIES, type LiveCityId } from "@/lib/data/cities";
import { MONTHS } from "@/lib/sim/engine";
import { art, plainEur, signedEur } from "@/lib/ui/format";

const BP = "#8fa3bf";
const CITY = "#c8ff2e";
const AXIS = "#7a8596";

// eslint-disable-next-line @typescript-eslint/no-explicit-any, react/display-name
const endLabel = (text: string, strong: boolean) => (p: any) =>
  p.index === MONTHS ? <text x={Number(p.x) + 10} y={Number(p.y) + 4} fontSize={12} fontWeight={strong ? 600 : 400} fill={strong ? "#eceff4" : "#aeb7c5"}>{text}</text> : <g />;

export function WealthRace({ id }: { id: LiveCityId }) {
  const { results, scenario } = useApp();
  const r = results[scenario];
  const be = r.breakEven[id];
  const data = Array.from({ length: MONTHS + 1 }, (_, m) => {
    const lo = Math.min(results.pess.cities[id].wealth[m], results.opt.cities[id].wealth[m]);
    const hi = Math.max(results.pess.cities[id].wealth[m], results.opt.cities[id].wealth[m]);
    return { m, bp: r.cities[r.home].wealth[m], city: r.cities[id].wealth[m], band: [lo, hi] as [number, number] };
  });
  const name = LIVE_CITIES[id].name;
  const hn = LIVE_CITIES[r.home].name;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-[11px] text-dim" aria-hidden>
        <span className="flex items-center gap-2"><svg width="18" height="4"><line x1="0" y1="2" x2="18" y2="2" stroke={BP} strokeWidth="2" strokeDasharray="4 3" /></svg>{hn} (ha maradsz)</span>
        <span className="flex items-center gap-2 text-fg"><svg width="18" height="4"><line x1="0" y1="2" x2="18" y2="2" stroke={CITY} strokeWidth="2" /></svg>{name}</span>
        <span className="flex items-center gap-2"><span className="h-2.5 w-4 rounded-sm" style={{ background: CITY, opacity: 0.15 }} />pesszimista–optimista sáv</span>
      </div>
      <div className="h-[280px] w-full md:h-[330px]" role="img" aria-label={`Vagyonverseny: ${name} és ${hn}, 0–60 hónap. ${be !== null && be !== undefined ? `${name} ${art(be!)} ${be}. hónapban előzi meg ezt: ${hn}.` : `${name} 5 év alatt sem előzi meg ezt: ${hn}.`}`}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 18, right: 96, bottom: 4, left: 4 }}>
            <XAxis dataKey="m" type="number" domain={[0, MONTHS]} ticks={[0, 12, 24, 36, 48, 60]} tickFormatter={(v) => (v === 0 ? "költözés" : `${v / 12}. év`)}
              tick={{ fontSize: 11, fill: AXIS, fontFamily: "var(--font-num)" }} axisLine={{ stroke: "#232b38" }} tickLine={false} />
            <YAxis tickFormatter={(v) => `${Math.round(v / 1000)}e €`} tick={{ fontSize: 11, fill: AXIS, fontFamily: "var(--font-num)" }} axisLine={false} tickLine={false} width={58} />
            <ReferenceLine y={0} stroke="#2b3443" />
            <Area dataKey="band" stroke="none" fill={CITY} fillOpacity={0.1} isAnimationActive={false} activeDot={false} />
            <Line dataKey="bp" stroke={BP} strokeWidth={2} strokeDasharray="5 4" dot={false} animationDuration={600} label={endLabel(hn, false)} />
            <Line dataKey="city" stroke={CITY} strokeWidth={2.5} dot={false} animationDuration={600} label={endLabel(name, true)} />
            {be !== null && be !== undefined && be > 0 && (
              <ReferenceDot x={be} y={data[be].city} r={5} fill="#07090d" stroke={CITY} strokeWidth={2}
                label={{ value: `${be}. hó: előzés`, position: "top", fontSize: 11.5, fill: "#eceff4", fontWeight: 600 }} />
            )}
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as (typeof data)[number];
                return (
                  <div className="glass rounded-xl px-3 py-2 text-[12px]">
                    <div className="mb-1 font-semibold">{label === 0 ? "Költözés napja" : `${label}. hónap`}</div>
                    <div className="flex justify-between gap-5"><span className="text-dim">{name}</span><span className="font-mono">{plainEur(d.city)}</span></div>
                    <div className="flex justify-between gap-5"><span className="text-dim">{hn}</span><span className="font-mono text-fg-2">{plainEur(d.bp)}</span></div>
                    <div className="mt-1 flex justify-between gap-5 border-t border-white/10 pt-1"><span className="text-dim">Különbség</span><span className={`font-mono ${d.city - d.bp >= 0 ? "text-ahead" : "text-behind"}`}>{signedEur(d.city - d.bp)}</span></div>
                  </div>
                );
              }}
              cursor={{ stroke: "#3a4558" }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
