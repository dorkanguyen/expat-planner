"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { geoConicConformal, geoNaturalEarth1, geoPath, type GeoProjection } from "d3-geo";
import { feature } from "topojson-client";
import type { FeatureCollection, Geometry } from "geojson";
import type { Topology } from "topojson-specification";
import world110 from "world-atlas/countries-110m.json";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useApp, useResult } from "./AppState";
import { PaintDefs } from "./PaintDefs";
import { ScenarioSwitch } from "./ScenarioSwitch";
import { ItemChecklist } from "./ItemChecklist";
import { ABROAD, ALL_LIVE, LIVE_CITIES, SOON_CITIES, SOON_COUNTRIES, type LiveCityId } from "@/lib/data/cities";
import { MONTHS } from "@/lib/sim/engine";
import { eur, ratio, signedEur } from "@/lib/ui/format";

type Feat = FeatureCollection<Geometry, { name: string }>;
const toFeatures = (t: unknown) => feature(t as Topology, (t as Topology).objects.countries) as unknown as Feat;
const WORLD = toFeatures(world110);

const LIVE_ISO = new Set(ALL_LIVE.map((id) => LIVE_CITIES[id].iso));
const SOON_ISO = new Set(SOON_COUNTRIES);
const EU_SOON = new Set(["london", "dublin", "paris", "berlin", "prague", "warsaw", "zurich", "barcelona", "lisbon", "copenhagen", "stockholm"]);

const W_W = 960, W_H = 480, E_W = 600, E_H = 540;

export function MapView() {
  const { city, setCity, scenario, go } = useApp();
  const res = useResult();
  const [view, setView] = useState<"world" | "europe">("world");
  const [step, setStep] = useState(-1); // -1 = bruttó (mítosz)
  const [playing, setPlaying] = useState(false);
  const [soon, setSoon] = useState<string | null>(null);
  const [europe, setEurope] = useState<Feat | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (view !== "europe" || europe) return;
    fetch("countries-50m.json").then((r) => r.json()).then((t) => setEurope(toFeatures(t))).catch(() => setEurope(WORLD));
  }, [view, europe]);

  useEffect(() => {
    if (!playing) return;
    timer.current = setInterval(() => {
      setStep((s) => {
        if (s >= MONTHS) { setPlaying(false); return s; }
        return s + 1;
      });
    }, 95);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [playing]);

  const play = () => {
    if (playing) { setPlaying(false); return; }
    setView("europe");
    if (step >= MONTHS) setStep(-1);
    setPlaying(true);
  };

  const worldProj = useMemo(() => geoNaturalEarth1().fitExtent([[6, 10], [W_W - 6, W_H - 4]], { type: "Sphere" }), []);
  const euroProj = useMemo(() => {
    const p = geoConicConformal().rotate([-10, 0]).parallels([40, 60]);
    p.fitExtent([[0, 0], [E_W, E_H]], { type: "MultiPoint", coordinates: [[-10, 37], [28, 37], [-6, 60], [26, 60]] });
    return p;
  }, []);

  const gross = step < 0;
  const month = Math.max(0, step);
  const diffAt = (id: LiveCityId) => (id === "budapest" ? 0 : gross ? res.cities[id].grossAnnual - res.cities.budapest.grossAnnual : res.diff[id]![month]);
  const passed = ABROAD.filter((id) => res.breakEven[id] !== null && res.breakEven[id]! <= month);
  const d5 = (id: LiveCityId) => res.diff[id]![MONTHS];
  const best = [...ABROAD].sort((a, b) => d5(b) - d5(a))[0];

  let event = "";
  if (view === "europe") {
    if (gross) event = "Bruttó fizetés alapján: mindenhol többet keresnél. Ez a mítosz. Nyomd meg a lejátszást.";
    else if (month === 0) event = "Költözés napja: kaució, költözés, állásrés. Hol állsz?";
    else {
      const justPassed = ABROAD.find((id) => res.breakEven[id] === month && month > 0);
      event = justPassed
        ? `${month}. hónap: ${LIVE_CITIES[justPassed].name} megelőzte Budapestet`
        : passed.length
          ? `${month}. hónap · már előrébb: ${passed.map((id) => `${LIVE_CITIES[id].name} (${res.breakEven[id]}. hó óta)`).join(", ")}`
          : `${month}. hónap · még egyik város sem előzte meg Budapestet`;
    }
  }

  const sel = LIVE_CITIES[city];
  const selBe = city === "budapest" ? null : res.breakEven[city];

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      <section className="card min-w-0 flex-[2.2] p-4 md:p-5">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="kicker">{view === "world" ? "Világ · 4 élő város" : `Európa · időgép · ${scenario === "real" ? "reális" : scenario === "opt" ? "optimista" : "pesszimista"}`}</div>
            <h1 className="mt-1 text-[22px] font-bold leading-tight tracking-tight md:text-[26px]">
              {view === "world" ? "Hol lennél gazdagabb 5 év múlva?" : gross ? "Bruttóban mindenhol nyersz." : `${month === 0 ? "Költözés napja" : `${month}. hónap`}: hol állsz Budapesthez képest?`}
            </h1>
          </div>
          <div className="flex gap-0.5 rounded-[10px] bg-line-2 p-[3px]" role="tablist">
            {(["world", "europe"] as const).map((v) => (
              <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)}
                className={`h-8 rounded-lg px-3.5 text-[13px] ${view === v ? "bg-white font-semibold shadow-sm" : "text-muted"}`}>
                {v === "world" ? "Világ" : "Európa · időgép"}
              </button>
            ))}
          </div>
        </div>

        {view === "world" ? (
          <WorldMap proj={worldProj} onEurope={() => setView("europe")} best={best} bestVal={d5(best)} soon={soon} setSoon={setSoon} />
        ) : (
          <EuropeMap proj={euroProj} features={europe} diffAt={diffAt} gross={gross} city={city}
            onPick={(id) => { setCity(id); setSoon(null); }} soon={soon} setSoon={setSoon}
            ratioOf={(id) => res.grossRatio[id] ?? 1} event={event} />
        )}

        {view === "europe" && (
          <>
            <div className="mt-3 flex items-center gap-3">
              <button onClick={play} aria-label={playing ? "Szünet" : "Lejátszás"}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-ink text-white hover:bg-ink-2">
                {playing ? <Pause size={18} /> : step >= MONTHS ? <RotateCcw size={18} /> : <Play size={18} />}
              </button>
              <label className="flex min-w-0 flex-1 flex-col gap-1 text-[13px] font-semibold text-ink-2">
                <span className="flex justify-between gap-2">
                  <span>{gross ? "Bruttó fizetés (mítosz)" : month === 0 ? "Költözés napja" : `${month}. hónap`}</span>
                  <span className="font-normal text-muted">0–60 hónap</span>
                </span>
                <input type="range" min={-1} max={MONTHS} step={1} value={step} aria-label="Időgép"
                  onChange={(e) => { setPlaying(false); setStep(parseInt(e.target.value)); }} className="w-full" />
              </label>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line-2 pt-3 text-xs text-muted">
              <Legend color="var(--color-ahead-fill)" label="előrébb, mint itthon" />
              <Legend color="var(--color-behind-fill)" label="hátrébb, mint itthon" />
              <span>Körméret = a különbség nagysága</span>
              <span className="ml-auto"><ScenarioSwitch compact /></span>
            </div>
          </>
        )}

        <CityGrid onPick={(id) => { setCity(id); setSoon(null); setView("europe"); }} onSoon={(id) => { setSoon(id); if (!EU_SOON.has(id)) setView("world"); }} soon={soon} />
      </section>

      <aside className="flex min-w-0 flex-1 flex-col gap-4 lg:max-w-[380px]">
        {soon && <SoonCard id={soon} onClose={() => setSoon(null)} />}
        <div className="card flex flex-col gap-3 p-5">
          <div className="text-xs font-medium text-muted">Kiválasztott város</div>
          <div className="text-[22px] font-bold tracking-tight">{sel.name}</div>
          <p className="text-sm leading-relaxed text-ink-2">
            {city === "budapest"
              ? `A bázis: ha itthon maradsz, 5 év múlva ${eur(res.cities.budapest.wealth[MONTHS])} vagyonod lenne.`
              : `Bruttóban ${ratio(res.grossRatio[city]!)}-szeres fizetés. 5 év múlva ${signedEur(d5(city))} Budapesthez képest. ${selBe !== null && selBe !== undefined ? (selBe === 0 ? "Az első naptól előrébb vagy." : `Megtérülés: ${selBe}. hónap.`) : "5 éven belül nem éri utol Budapestet."}`}
          </p>
          <button onClick={() => go("varos")} className="h-11 rounded-[10px] bg-ink text-sm font-semibold text-white hover:bg-ink-2">Városlap megnyitása →</button>
        </div>
        <div className="card p-5">
          <div className="mb-1.5 text-sm font-semibold">5 év múlva, Budapesthez képest</div>
          {[...ABROAD].sort((a, b) => d5(b) - d5(a)).map((id) => (
            <button key={id} onClick={() => { setCity(id); setView("europe"); }}
              className="flex w-full items-center justify-between gap-2 border-t border-line-2 py-2.5 text-left text-sm first:border-t-0">
              <span className="font-medium">{LIVE_CITIES[id].name}</span>
              <span className="flex items-center gap-3">
                <span className="text-xs text-muted">{res.breakEven[id] !== null ? `${res.breakEven[id]}. hó` : "nem térül meg"}</span>
                <span className={`font-semibold ${d5(id) >= 0 ? "text-ahead" : "text-behind"}`}>{signedEur(d5(id))}</span>
              </span>
            </button>
          ))}
          <button onClick={() => go("osszevetes")} className="mt-2 flex h-9 w-full items-center justify-center rounded-[9px] border border-line text-[13px] font-semibold hover:bg-line-2">Teljes összevetés</button>
        </div>
        <div className="card p-5">
          <div className="text-sm font-semibold">Mi alapján számolunk?</div>
          <p className="mb-2 mt-0.5 text-xs text-muted">Vedd ki, ami nem igaz rád. A térkép élőben frissül.</p>
          <ItemChecklist cityId={city === "budapest" ? "vienna" : city} compact />
        </div>
      </aside>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: color }} />{label}</span>;
}

function WorldMap({ proj, onEurope, best, bestVal, soon, setSoon }: {
  proj: GeoProjection; onEurope: () => void; best: LiveCityId; bestVal: number; soon: string | null; setSoon: (s: string) => void;
}) {
  const path = useMemo(() => geoPath(proj), [proj]);
  const eu = proj([10, 50])!;
  return (
    <div className="relative w-full overflow-hidden rounded-xl" style={{ aspectRatio: `${W_W}/${W_H}`, background: "#CFE3E6" }}>
      <svg viewBox={`0 0 ${W_W} ${W_H}`} className="absolute inset-0 h-full w-full" role="img" aria-label="Világtérkép: zöld az elérhető, homok a következő körös, világos a később jövő országok">
        <PaintDefs id="w" />
        <rect width={W_W} height={W_H} fill="url(#w-sea)" />
        <rect width={W_W} height={W_H} fill="url(#w-waves)" />
        <g filter="url(#w-raise)">
          <g filter="url(#w-paint)" stroke="#D6CBB0" strokeWidth={0.6} strokeLinejoin="round">
            {WORLD.features.map((f, i) => {
              const id = String(f.id);
              const fill = LIVE_ISO.has(id) ? "#7DBBA6" : SOON_ISO.has(id) ? "#DCCFAE" : "#EFE8D6";
              return <path key={i} d={path(f) ?? ""} fill={fill} className="ctry" onClick={LIVE_ISO.has(id) ? onEurope : undefined} style={{ cursor: LIVE_ISO.has(id) ? "pointer" : "default" }}><title>{f.properties?.name}</title></path>;
            })}
          </g>
        </g>
        <rect width={W_W} height={W_H} filter="url(#w-grain)" opacity={0.1} style={{ mixBlendMode: "multiply" }} pointerEvents="none" />
      </svg>
      {SOON_CITIES.filter((c) => !EU_SOON.has(c.id)).map((c) => {
        const [x, y] = proj([c.lon, c.lat])!;
        return (
          <button key={c.id} onClick={() => setSoon(c.id)} aria-label={`${c.name} – hamarosan`} title={c.name}
            className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-white shadow"
            style={{ left: `${(x / W_W) * 100}%`, top: `${(y / W_H) * 100}%`, borderColor: soon === c.id ? "var(--color-brand)" : "#8A9AA8" }} />
        );
      })}
      <button onClick={onEurope} aria-label="Európa megnyitása"
        className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand"
        style={{ left: `${(eu[0] / W_W) * 100}%`, top: `${(eu[1] / W_H) * 100}%`, boxShadow: "0 0 0 5px rgba(15,118,110,.25)" }} />
      <button onClick={onEurope}
        className="absolute flex w-[210px] -translate-x-1/2 items-center gap-2.5 rounded-[10px] border border-line bg-white px-2.5 py-2 text-left shadow-lg hover:border-brand"
        style={{ left: `${(eu[0] / W_W) * 100}%`, top: `calc(${(eu[1] / W_H) * 100}% - 78px)` }}>
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] bg-brand text-[11px] font-bold text-white">EU</span>
        <span className="flex min-w-0 flex-col">
          <span className="text-[13px] font-semibold">Európa · 4 város</span>
          <span className={`whitespace-nowrap text-[11.5px] font-semibold ${bestVal >= 0 ? "text-ahead" : "text-behind"}`}>Legjobb: {LIVE_CITIES[best].name} {signedEur(bestVal)}</span>
        </span>
      </button>
      <div className="absolute bottom-2.5 left-2.5 hidden flex-wrap gap-3.5 rounded-lg border border-line bg-white/90 px-2.5 py-2 text-[11.5px] text-muted sm:flex">
        <Legend color="#7DBBA6" label="Elérhető" />
        <Legend color="#DCCFAE" label="Következő körben" />
        <Legend color="#EFE8D6" label="Később" />
      </div>
    </div>
  );
}

const LABEL_OFFSET: Record<LiveCityId, [number, number]> = {
  budapest: [14, 10], vienna: [-30, -70], munich: [-150, 16], amsterdam: [-70, -66],
};

function EuropeMap({ proj, features, diffAt, gross, city, onPick, soon, setSoon, ratioOf, event }: {
  proj: GeoProjection; features: Feat | null; diffAt: (id: LiveCityId) => number; gross: boolean; city: LiveCityId;
  onPick: (id: LiveCityId) => void; soon: string | null; setSoon: (s: string) => void; ratioOf: (id: LiveCityId) => number; event: string;
}) {
  const path = useMemo(() => geoPath(proj), [proj]);
  const fills: Record<string, string> = {};
  for (const id of ALL_LIVE) {
    const c = LIVE_CITIES[id];
    fills[c.iso] = id === "budapest" ? "#E3D3A8" : diffAt(id) >= 0 ? "#9FD3BF" : "#F2C1B6";
  }
  const paths = useMemo(() => {
    if (!features) return [];
    return features.features
      .map((f) => ({ id: String(f.id), name: f.properties?.name, d: path(f) ?? "" }))
      .filter((p) => p.d && p.d.length > 0);
  }, [features, path]);
  return (
    <div className="relative w-full overflow-hidden rounded-xl max-sm:[--lbl:0.55]" style={{ aspectRatio: `${E_W}/${E_H}`, background: "#CFE3E6", maxHeight: 620 }}>
      <svg viewBox={`0 0 ${E_W} ${E_H}`} className="absolute inset-0 h-full w-full" role="img" aria-label="Európa-térkép: a városok színe mutatja, előrébb vagy-e Budapesthez képest">
        <PaintDefs id="e" />
        <rect width={E_W} height={E_H} fill="url(#e-sea)" />
        <rect width={E_W} height={E_H} fill="url(#e-waves)" />
        <g filter="url(#e-raise)">
          <g filter="url(#e-paint)" stroke="#D6CBB0" strokeWidth={0.8} strokeLinejoin="round">
            {paths.map((p, i) => (
              <path key={i} d={p.d} className="ctry" fill={fills[p.id] ?? (SOON_ISO.has(p.id) ? "#E7DDBF" : "#EFE8D6")}><title>{p.name}</title></path>
            ))}
          </g>
        </g>
        <rect width={E_W} height={E_H} filter="url(#e-grain)" opacity={0.1} style={{ mixBlendMode: "multiply" }} pointerEvents="none" />
      </svg>
      {!features && <div className="absolute inset-0 flex items-center justify-center text-sm text-muted">Térkép betöltése…</div>}
      {SOON_CITIES.filter((c) => EU_SOON.has(c.id)).map((c) => {
        const [x, y] = proj([c.lon, c.lat])!;
        if (x < 0 || x > E_W || y < 0 || y > E_H) return null;
        return (
          <button key={c.id} onClick={() => setSoon(c.id)} aria-label={`${c.name} – hamarosan`} title={`${c.name} – hamarosan`}
            className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-white"
            style={{ left: `${(x / E_W) * 100}%`, top: `${(y / E_H) * 100}%`, borderColor: soon === c.id ? "var(--color-brand)" : "#8A9AA8" }} />
        );
      })}
      {ALL_LIVE.map((id) => {
        const c = LIVE_CITIES[id];
        const [x, y] = proj([c.lon, c.lat])!;
        const isBp = id === "budapest";
        const d = diffAt(id);
        const ahead = d >= 0;
        const col = isBp ? "#475569" : ahead ? "var(--color-ahead)" : "var(--color-behind)";
        const r = isBp ? 0 : Math.min(54, 12 + Math.abs(gross ? 9000 : d) / 380);
        const left = `${(x / E_W) * 100}%`, top = `${(y / E_H) * 100}%`;
        const [ox, oy] = LABEL_OFFSET[id];
        return (
          <div key={id}>
            {!isBp && <span aria-hidden className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-300"
              style={{ left, top, width: 2 * r, height: 2 * r, background: col, opacity: 0.14 }} />}
            <button onClick={() => onPick(id)} aria-label={c.name}
              className="absolute h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white transition-colors duration-300"
              style={{ left, top, background: col, boxShadow: city === id ? `0 0 0 3px #fff, 0 0 0 4.5px ${col}` : "0 1px 3px rgba(15,23,42,.3)" }} />
            <button onClick={() => onPick(id)}
              className={`absolute flex items-center gap-2 rounded-[9px] bg-white px-2 py-1.5 text-left shadow-md max-sm:gap-1 max-sm:px-1 max-sm:py-1 sm:w-[136px] ${city === id ? "border-2 border-brand" : "border border-line"}`}
              style={{ left: `calc(${left} + ${ox}px * var(--lbl, 1))`, top: `calc(${top} + ${oy}px * var(--lbl, 1))` }}>
              <span className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[7px] text-[10.5px] font-bold text-white transition-colors duration-300" style={{ background: col }}>{c.abbr}</span>
              <span className="flex min-w-0 flex-col">
                <span className="text-[12.5px] font-semibold max-sm:hidden">{c.name}</span>
                <span className="text-[11.5px] font-semibold tabular-nums" style={{ color: col }}>{isBp ? "itthon" : gross ? `${ratio(ratioOf(id))}× bruttó` : signedEur(d)}</span>
              </span>
            </button>
          </div>
        );
      })}
      {event && <div aria-live="polite" className="absolute left-3 top-3 max-w-[calc(100%-24px)] rounded-lg border border-line bg-white/95 px-3 py-2 text-[13px] font-medium shadow-sm">{event}</div>}
    </div>
  );
}

function CityGrid({ onPick, onSoon, soon }: { onPick: (id: LiveCityId) => void; onSoon: (id: string) => void; soon: string | null }) {
  const res = useResult();
  const { city } = useApp();
  const [all, setAll] = useState(false);
  const soonList = all ? SOON_CITIES : SOON_CITIES.slice(0, 7);
  return (
    <div className="mt-4 flex flex-col gap-2.5 border-t border-line-2 pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="text-[13px] font-semibold">Városok</div>
        <div className="text-xs text-muted">5 év múlva, Budapesthez képest · szaggatott: hamarosan</div>
      </div>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(165px, 1fr))" }}>
        {[...ABROAD, "budapest" as LiveCityId].map((id) => {
          const d = id === "budapest" ? 0 : res.diff[id]![MONTHS];
          const col = id === "budapest" ? "#64748B" : d >= 0 ? "var(--color-ahead)" : "var(--color-behind)";
          return (
            <button key={id} onClick={() => onPick(id)}
              className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left ${city === id && !soon ? "border-[#99D5C9] bg-brand-soft" : "border-line bg-white hover:bg-line-2"}`}>
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-white" style={{ background: col }}>{LIVE_CITIES[id].abbr}</span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[12.5px] font-semibold">{LIVE_CITIES[id].name}</span>
                <span className="text-[11px] font-semibold" style={{ color: col }}>{id === "budapest" ? "bázis" : signedEur(d)}</span>
              </span>
            </button>
          );
        })}
        {soonList.map((c) => (
          <button key={c.id} onClick={() => onSoon(c.id)}
            className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-faint ${soon === c.id ? "border-faint bg-canvas" : "border-dashed border-line bg-white hover:bg-canvas"}`}>
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-line-2 text-[10px] font-bold">{c.name.slice(0, 2).toUpperCase()}</span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-[12.5px] font-semibold">{c.name}</span>
              <span className="text-[11px]">hamarosan</span>
            </span>
          </button>
        ))}
        {!all && (
          <button onClick={() => setAll(true)} className="flex items-center justify-center rounded-lg border border-dashed border-line bg-white px-2 py-1.5 text-[12.5px] font-semibold text-muted hover:bg-canvas">
            +{SOON_CITIES.length - soonList.length} további hamarosan
          </button>
        )}
      </div>
    </div>
  );
}

function SoonCard({ id, onClose }: { id: string; onClose: () => void }) {
  const c = SOON_CITIES.find((x) => x.id === id)!;
  const [asked, setAsked] = useState(false);
  return (
    <div className="card flex flex-col gap-2.5 p-5">
      <div className="flex items-center justify-between">
        <div className="text-xs font-medium text-muted">Hamarosan</div>
        <button onClick={onClose} className="text-xs text-muted hover:text-ink" aria-label="Bezárás">Bezár</button>
      </div>
      <div className="text-[22px] font-bold tracking-tight">{c.name}</div>
      <p className="text-sm leading-relaxed text-ink-2">{c.text ?? "Ez a város a következő bővítésekben jön. Az adó- és lakbéradatok gyűjtése után kapcsoljuk be."}</p>
      <p className="text-xs text-muted">A térkép és az indexek már ma egész Európára mennek, az adómotor országonként bővül (kb. fél nap tesztekkel).</p>
      <button onClick={() => setAsked(true)} className="h-10 rounded-[10px] border border-line text-sm font-semibold hover:bg-line-2" disabled={asked}>
        {asked ? "Feljegyeztük (demó)" : "Szólj, ha elérhető"}
      </button>
    </div>
  );
}
