"use client";
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { geoGraticule10, geoNaturalEarth1, geoPath, type GeoProjection } from "d3-geo";
import { feature } from "topojson-client";
import type { FeatureCollection, Geometry } from "geojson";
import type { Topology } from "topojson-specification";
import world110 from "world-atlas/countries-110m.json";
import { ArrowRight, Globe2, Home, Locate, Minus, Pause, Play, Plus, RotateCcw, X } from "lucide-react";
import { useApp, useResult } from "./AppState";
import { ScenarioSwitch } from "./ScenarioSwitch";
import { ALL_LIVE, EUROPE_ABROAD, LIVE_CITIES, TIER_LABEL, tierOf, type LiveCityId } from "@/lib/data/cities";
import { HAPPINESS, SUN, coffeePrice, distanceKm } from "@/lib/data/fun";
import { LENSES, LensPicker, RouteSearch, faceFor, type LensId } from "./MapControls";
import { MONTHS } from "@/lib/sim/engine";
import { eur, plainEur, ratio, signedEur } from "@/lib/ui/format";

type Feat = FeatureCollection<Geometry, { name: string }>;
type Tf = { k: number; x: number; y: number };

const toFeatures = (t: unknown) => feature(t as Topology, (t as Topology).objects.countries) as unknown as Feat;
const WORLD = toFeatures(world110);
const SPHERE = { type: "Sphere" } as const;
const GRATICULE = geoGraticule10();
/** ország ISO-kód → az ott elérhető városok */
const CITIES_BY_ISO = new Map<string, LiveCityId[]>();
for (const id of ALL_LIVE) CITIES_BY_ISO.set(LIVE_CITIES[id].iso, [...(CITIES_BY_ISO.get(LIVE_CITIES[id].iso) ?? []), id]);
/** Az induló keret: Lisszabontól Kijevig, Máltától Helsinkiig */
const EUROPE_FRAME: [number, number][] = [[-9.5, 35.5], [31, 35.5], [-9.5, 60.5], [31, 60.5]];
/** Keskeny kijelzőn szorosabban Közép-Európára */
const EUROPE_FRAME_NARROW: [number, number][] = [[2, 41], [24, 41], [2, 55], [24, 55]];

const COL = { ahead: "#c8ff2e", behind: "#ff6b4a", home: "#8fa3bf" };

/** Címkék elhelyezése ütközésfigyeléssel: a fontosabbak kapnak helyet először, a többi csak pontként látszik. */
type Rect = { x: number; y: number; w: number; h: number };
const LABEL_H = 24;
const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
function layoutLabels(items: { id: LiveCityId; x: number; y: number; w: number }[], vw: number, vh: number, reserved: Rect[]) {
  const placed: Rect[] = [...reserved];
  const dots: Rect[] = items.map((i) => ({ x: i.x - 6, y: i.y - 6, w: 12, h: 12 }));
  const out = new Map<LiveCityId, { x: number; y: number }>();
  for (const it of items) {
    const cands: Rect[] = [
      { x: it.x + 11, y: it.y - LABEL_H / 2, w: it.w, h: LABEL_H },
      { x: it.x - 11 - it.w, y: it.y - LABEL_H / 2, w: it.w, h: LABEL_H },
      { x: it.x - it.w / 2, y: it.y - 12 - LABEL_H, w: it.w, h: LABEL_H },
      { x: it.x - it.w / 2, y: it.y + 12, w: it.w, h: LABEL_H },
    ];
    const ok = cands.find((r) =>
      r.x > 4 && r.y > 4 && r.x + r.w < vw - 4 && r.y + r.h < vh - 4 &&
      !placed.some((q) => hit(r, q)) && !dots.some((d, j) => items[j].id !== it.id && hit(r, d)));
    if (ok) { placed.push(ok); out.set(it.id, { x: ok.x, y: ok.y }); }
  }
  return out;
}
const SCENARIO_HU = { opt: "optimista", real: "reális", pess: "pesszimista" } as const;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function MapView({ interactive }: { interactive: boolean }) {
  const { setCity, scenario, go, patchProfile } = useApp();
  const res = useResult();
  const wrap = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [world, setWorld] = useState<Feat>(WORLD);
  const [tfState, setTfState] = useState<{ key: string; tf: Tf } | null>(null);
  const [step, setStep] = useState(MONTHS); // -1 = bruttó (mítosz), 0..60 hónap
  const [playing, setPlaying] = useState(false);
  const [picked, setPicked] = useState<LiveCityId | null>(null);
  const [lens, setLens] = useState<LensId>("money");
  const hdrRef = useRef<HTMLDivElement>(null);
  const [hdrH, setHdrH] = useState(300);
  useEffect(() => {
    const el = hdrRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHdrH(el.offsetHeight + el.offsetTop));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const anim = useRef<number | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  // Méret
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Részletesebb határok utólag
  useEffect(() => {
    fetch("countries-50m.json").then((r) => r.json()).then((t) => setWorld(toFeatures(t))).catch(() => {});
  }, []);

  // Időgép lejátszás
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setStep((s) => {
        if (s >= MONTHS) { setPlaying(false); return s; }
        return s + 1;
      });
    }, 110);
    return () => clearInterval(id);
  }, [playing]);

  const { w, h } = size;
  const key = `${w}x${h}`;
  const wide = w >= 1024;

  const proj: GeoProjection | null = useMemo(
    () => (w && h ? geoNaturalEarth1().fitExtent([[16, 16], [w - 16, h - 16]], SPHERE) : null),
    [w, h],
  );
  const path = useMemo(() => (proj ? geoPath(proj) : null), [proj]);

  const europe: Tf | null = useMemo(() => {
    if (!proj) return null;
    const pts = (w < 640 ? EUROPE_FRAME_NARROW : EUROPE_FRAME).map((p) => proj(p)!);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const area = wide
      ? { l: 440, r: w - 410, t: 40, b: h - 170 }
      : { l: 12, r: w - 12, t: 170, b: h - 170 };
    const k = Math.min((area.r - area.l) / (x1 - x0), (area.b - area.t) / (y1 - y0));
    return { k, x: (area.l + area.r) / 2 - (k * (x0 + x1)) / 2, y: (area.t + area.b) / 2 - (k * (y0 + y1)) / 2 };
  }, [proj, w, h, wide]);

  const t: Tf = tfState?.key === key ? tfState.tf : europe ?? { k: 1, x: 0, y: 0 };

  const fit = (n: Tf): Tf => {
    if (!path || !europe) return n;
    const [[sx0, sy0], [sx1, sy1]] = path.bounds(SPHERE);
    const k = clamp(n.k, Math.min(1, europe.k), europe.k * 8);
    const x = clamp(n.x, w / 2 - sx1 * k, w / 2 - sx0 * k);
    const y = clamp(n.y, h / 2 - sy1 * k, h / 2 - sy0 * k);
    return { k, x, y };
  };
  const setT = (n: Tf) => setTfState({ key, tf: fit(n) });
  const zoomAt = (from: Tf, factor: number, mx: number, my: number): Tf => {
    const k = clamp(from.k * factor, europe ? Math.min(1, europe.k) : 1, europe ? europe.k * 8 : 8);
    const f = k / from.k;
    return { k, x: mx - (mx - from.x) * f, y: my - (my - from.y) * f };
  };
  const stopAnim = () => { if (anim.current) cancelAnimationFrame(anim.current); anim.current = null; };
  const flyTo = (target: Tf, ms = 750) => {
    stopAnim();
    const from = t;
    const c0 = [(w / 2 - from.x) / from.k, (h / 2 - from.y) / from.k];
    const to = fit(target);
    const c1 = [(w / 2 - to.x) / to.k, (h / 2 - to.y) / to.k];
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      const k = from.k * Math.pow(to.k / from.k, e);
      const cx = c0[0] + (c1[0] - c0[0]) * e, cy = c0[1] + (c1[1] - c0[1]) * e;
      setTfState({ key, tf: { k, x: w / 2 - cx * k, y: h / 2 - cy * k } });
      anim.current = p < 1 ? requestAnimationFrame(tick) : null;
    };
    anim.current = requestAnimationFrame(tick);
  };
  const worldTf = (): Tf => ({ k: europe ? Math.min(1, europe.k) : 1, x: 0, y: 0 });

  // Görgős nagyítás (natív, nem passzív figyelő, hogy a böngésző ne nagyítsa az oldalt)
  const tRef = useRef(t);
  useEffect(() => { tRef.current = t; });
  useEffect(() => {
    const el = svgRef.current;
    if (!el || !interactive) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      stopAnim();
      const r = el.getBoundingClientRect();
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018));
      setT(zoomAt(tRef.current, factor, e.clientX - r.left, e.clientY - r.top));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactive, key, europe, path]);

  const onDown = (e: RPointerEvent<SVGSVGElement>) => {
    stopAnim();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onMove = (e: RPointerEvent<SVGSVGElement>) => {
    const ps = pointers.current;
    const prev = ps.get(e.pointerId);
    if (!prev) return;
    const r = e.currentTarget.getBoundingClientRect();
    if (ps.size === 1) {
      setT({ ...t, x: t.x + e.clientX - prev.x, y: t.y + e.clientY - prev.y });
    } else if (ps.size === 2) {
      const other = [...ps.entries()].find(([id]) => id !== e.pointerId)![1];
      const d0 = Math.hypot(prev.x - other.x, prev.y - other.y);
      const d1 = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      const mx = (e.clientX + other.x) / 2 - r.left, my = (e.clientY + other.y) / 2 - r.top;
      const z = zoomAt(t, d0 > 0 ? d1 / d0 : 1, mx, my);
      setT({ ...z, x: z.x + (e.clientX - prev.x) / 2, y: z.y + (e.clientY - prev.y) / 2 });
    }
    ps.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onUp = (e: RPointerEvent<SVGSVGElement>) => { pointers.current.delete(e.pointerId); };

  // Számok
  const gross = step < 0;
  const month = Math.max(0, step);
  const home = res.home;
  const homeC = LIVE_CITIES[home];
  const diffAt = (id: LiveCityId) =>
    id === home ? 0 : gross ? res.cities[id].grossAnnual - res.cities[home].grossAnnual : res.diff[id]![month];
  const colorOf = (id: LiveCityId) => (id === home ? COL.home : diffAt(id) >= 0 ? COL.ahead : COL.behind);
  const d5 = (id: LiveCityId) => res.diff[id]![MONTHS];
  // a főcím csak a valós (európai) városokról szól, a demóvárosok nem számítanak bele
  const ABROAD = [...EUROPE_ABROAD, "budapest" as LiveCityId].filter((id) => id !== home);
  const best = [...ABROAD].sort((a, b) => d5(b) - d5(a))[0];
  const passed = ABROAD.filter((id) => res.breakEven[id] !== null && res.breakEven[id]! <= month);
  const aheadAt5 = ABROAD.filter((id) => d5(id) > 0).length;

  const headline = gross ? "Bruttóban mindenhol nyersz." : month === 0 ? "Költözés napja." : month === MONTHS ? "5 év múlva." : `${month}. hónap.`;
  let event: string;
  if (gross) event = "Csak a bruttó fizetést nézve ez a mítosz. Indítsd el az időgépet, és nézd, mi marad belőle.";
  else if (month === 0) event = "Kaució, költözés, állásrés: az első napon mindenki mínuszból indul.";
  else if (month === MONTHS) event = d5(best) > 0
    ? `${ABROAD.length} városból ${aheadAt5}-ban lennél előrébb. ${LIVE_CITIES[best].name} vezet: ${signedEur(d5(best))} ahhoz képest, ha ${homeC.inName} maradsz.`
    : `5 év alatt egyik város sem előzi meg azt, ha ${homeC.inName} maradsz.`;
  else {
    const just = ABROAD.find((id) => res.breakEven[id] === month);
    event = just
      ? `${LIVE_CITIES[just].name} most előzte meg az otthoni utat. Már ${passed.length} városban előrébb jársz.`
      : passed.length
        ? `Már ${passed.length} városban előrébb jársz, mint itthon.`
        : `Még egyik város sem előzte meg azt, ha ${homeC.inName} maradsz.`;
  }

  // Nézetek (lencsék): városonkénti érték, 0..1 normálva
  const L = LENSES.find((l) => l.id === lens)!;
  const lensRaw = (id: LiveCityId): number | null => {
    switch (lens) {
      case "happy": return HAPPINESS[LIVE_CITIES[id].iso] ?? null;
      case "save": return res.cities[id].month1.savings;
      case "flat": return res.m2[id][MONTHS];
      case "sun": return SUN[id] ?? null;
      case "coffee": return Math.max(0, res.cities[id].month1.savings) / coffeePrice(id);
      case "far": return id === home ? null : distanceKm(home, id);
      default: return null;
    }
  };
  const lensVals = ALL_LIVE.map(lensRaw).filter((v): v is number => v !== null);
  const [lo, hi] = lens === "happy" ? [3.5, 7.8] : [Math.max(0, Math.min(...lensVals)), Math.max(...lensVals)];
  const lensNorm = (id: LiveCityId) => { const v = lensRaw(id); return v === null ? 0 : clamp((v - lo) / (hi - lo || 1), 0, 1); };
  const lensText = (id: LiveCityId) => {
    const v = lensRaw(id);
    if (v === null) return id === home ? "otthon" : "—";
    switch (lens) {
      case "happy": return `${v.toFixed(1).replace(".", ",")}/10`;
      case "save": return `${plainEur(v)}/hó`;
      case "flat": return `${Math.round(v)} m²`;
      case "sun": return `${v.toLocaleString("hu-HU")} óra`;
      case "coffee": return `${Math.round(v).toLocaleString("hu-HU")} kávé`;
      case "far": return `${Math.round(v).toLocaleString("hu-HU")} km`;
      default: return "";
    }
  };
  /** országos adatnál (boldogság) országonként egy ikon */
  const lensShow = (id: LiveCityId) => lens !== "happy" || CITIES_BY_ISO.get(LIVE_CITIES[id].iso)![0] === id || id === home;
  if (lens !== "money") {
    const ranked = ALL_LIVE.filter((id) => lensRaw(id) !== null && lensShow(id)).sort((a, b) => lensRaw(b)! - lensRaw(a)!);
    const top = ranked.slice(0, 3).map((id) => `${lens === "happy" ? LIVE_CITIES[id].country : LIVE_CITIES[id].name} (${lensText(id)})`);
    event = lens === "far"
      ? `A legmesszebb: ${top.join(", ")}. Minél nagyobb az ikon, annál messzebb lennél ${homeC.inName.replace(/(ban|ben|on|en|ön)$/, "")}-tól.`
      : `Az élen: ${top.join(", ")}. ${lens === "happy" ? homeC.country : homeC.name}: ${lensText(home)}. Minél nagyobb az ikon, annál inkább.`;
  }
  const headlineL = lens === "money" ? headline : L.q;

  // Térképrétegek (a háttér csak méretváltáskor és adatcserekor rajzolódik újra)
  const land = useMemo(() => {
    if (!path) return [];
    return world.features
      .filter((f) => String(f.id) !== "010")
      .map((f) => {
        const name = f.properties?.name ?? "";
        return { id: f.id !== undefined ? String(f.id) : name === "Kosovo" ? "XK" : name, name, d: path(f) ?? "" };
      })
      .filter((p) => p.d);
  }, [world, path]);

  const base = useMemo(() => {
    if (!path) return null;
    return (
      <g>
        <path d={path(SPHERE) ?? ""} fill="url(#ocean)" />
        <path d={path(GRATICULE) ?? ""} fill="none" stroke="#ffffff" strokeOpacity={0.05} strokeWidth={0.6} vectorEffect="non-scaling-stroke" />
        {land.map((p, i) => (
          <path key={i} d={p.d} fill="#141922" stroke="#2b3443" strokeWidth={0.6}
            vectorEffect="non-scaling-stroke" strokeLinejoin="round"><title>{p.name}</title></path>
        ))}
        <path d={path(SPHERE) ?? ""} fill="none" stroke="#2b3443" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      </g>
    );
  }, [path, land]);

  const liveLand = land.filter((p) => CITIES_BY_ISO.has(p.id));
  /** országszín: az ottani legjobb város */
  const countryDiff = (iso: string) => Math.max(...CITIES_BY_ISO.get(iso)!.map(diffAt));
  const sp = (lon: number, lat: number): [number, number] => {
    const p = proj ? proj([lon, lat]) : null;
    return p ? [p[0] * t.k + t.x, p[1] * t.k + t.y] : [-999, -999];
  };
  const showLabels = europe ? t.k >= europe.k * 0.55 : true;
  const [hover, setHover] = useState<LiveCityId | null>(null);
  const valueText = (id: LiveCityId) => lens !== "money" ? lensText(id) :
    id === home ? "bázis" : gross ? `${ratio(res.grossRatio[id] ?? 1)}×` : signedEur(diffAt(id));
  const pts = ALL_LIVE.map((id) => {
    const [x, y] = sp(LIVE_CITIES[id].lon, LIVE_CITIES[id].lat);
    return { id, x, y, w: 22 + LIVE_CITIES[id].name.length * 7.4 + valueText(id).length * 7 };
  }).filter((p) => p.x > -40 && p.y > -40 && p.x < w + 40 && p.y < h + 40)
    // a fejléc szövege alatt ne legyen pont (húzással elérhető)
    .filter((p) => !(wide && p.x < 430 && p.y < hdrH + 30) || p.id === picked)
    .filter((p) => lensShow(p.id));
  const prio = (id: LiveCityId) =>
    id === picked ? 1e9 : id === hover ? 1e8 : id === home ? 1e7 : { precise: 2e6, verified: 1e6, approx: 0, mock: -1e6 }[tierOf(id)] + Math.abs(diffAt(id));
  const reserved: Rect[] = wide
    ? [{ x: 0, y: 0, w: 430, h: hdrH + 30 }, { x: w - 400, y: 0, w: 400, h: picked ? 520 : 70 }]
    : [{ x: 0, y: 0, w, h: hdrH + 20 }, ...(picked ? [{ x: 0, y: h - 600, w, h: 600 }] : [])];
  const labels = showLabels || picked || hover
    ? layoutLabels([...pts].sort((a, b) => prio(b.id) - prio(a.id)).filter((p) => showLabels || p.id === picked || p.id === hover), w, h - 170, reserved)
    : new Map<LiveCityId, { x: number; y: number }>();

  const pickCity = (id: LiveCityId) => { setPicked(id); setCity(id); };
  /** Hova: kiválasztja és odarepül */
  const onDest = (id: LiveCityId | null) => {
    if (!id) { setPicked(null); if (europe) flyTo(europe); return; }
    pickCity(id);
    if (id !== home) patchProfile({ targetCity: id });
    const pp = proj?.([LIVE_CITIES[id].lon, LIVE_CITIES[id].lat]);
    if (pp && europe) {
      const k = Math.max(t.k, europe.k * 1.15);
      const cx = wide ? (440 + (w - 410)) / 2 : w / 2, cy = wide ? h * 0.45 : h * 0.4;
      flyTo({ k, x: cx - pp[0] * k, y: cy - pp[1] * k });
    }
  };
  const play = () => {
    if (playing) { setPlaying(false); return; }
    if (step >= MONTHS) setStep(-1);
    setPlaying(true);
    if (europe && Math.abs(t.k - europe.k) / europe.k > 0.4) flyTo(europe);
  };
  const pct = ((step + 1) / (MONTHS + 1)) * 100;
  const ui = interactive ? "opacity-100" : "pointer-events-none opacity-0";

  return (
    <div ref={wrap} className="absolute inset-0 select-none">
      <svg ref={svgRef} width={w} height={h} className={`absolute inset-0 touch-none ${interactive ? "cursor-grab active:cursor-grabbing" : ""}`}
        onPointerDown={interactive ? onDown : undefined} onPointerMove={interactive ? onMove : undefined}
        onPointerUp={onUp} onPointerCancel={onUp}
        role="img" aria-label="Világtérkép. Az élő városok színe mutatja, előrébb vagy-e ott az otthoni városodhoz képest.">
        <defs>
          <radialGradient id="ocean" cx="50%" cy="45%" r="70%">
            <stop offset="0" stopColor="#0d131c" />
            <stop offset="1" stopColor="#080b10" />
          </radialGradient>
        </defs>
        <g transform={`translate(${t.x},${t.y}) scale(${t.k})`}>
          {base}
          {liveLand.map((p, i) => {
            const isHome = p.id === homeC.iso;
            const d = isHome ? 0 : countryDiff(p.id);
            const lc = lens === "money" ? null : LENSES.find((l) => l.id === lens)!.color;
            const c = lc ?? (isHome ? COL.home : d >= 0 ? COL.ahead : COL.behind);
            const mock = !isHome && CITIES_BY_ISO.get(p.id)!.every((id) => LIVE_CITIES[id].mock);
            const lv = lc ? lensNorm(CITIES_BY_ISO.get(p.id)![0]) : 0;
            const strength = lc ? 0.04 + 0.16 * lv : (isHome ? 0.16 : 0.05 + 0.17 * Math.min(1, Math.abs(gross ? 15000 : d) / 30000)) * (mock ? 0.55 : 1);
            return (
              <path key={`${p.id}-${i}`} d={p.d} fill={c} fillOpacity={strength} stroke={c} strokeOpacity={isHome && !lc ? 0.55 : 0.18 + strength}
                strokeWidth={0.9} strokeDasharray={mock ? "3 3" : undefined} vectorEffect="non-scaling-stroke" style={{ transition: "fill .35s, stroke .35s" }} pointerEvents="none" />
            );
          })}
        </g>
      </svg>

      {/* széleken sötétedés */}
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse 75% 70% at 55% 50%, transparent 55%, rgba(7,9,13,.88) 100%)" }} />

      {/* nézet-ikonok */}
      {lens !== "money" && pts.map(({ id, x, y }) => {
        const v = lensRaw(id);
        const n = lensNorm(id);
        const isHome = id === home;
        const Icon = isHome && lens === "far" ? Home : lens === "happy" && v !== null ? faceFor(v) : L.icon;
        const size = Math.round(16 + 34 * Math.sqrt(n));
        const neg = lens === "save" && v !== null && v < 0;
        const col = neg ? COL.behind : isHome ? COL.home : L.color;
        const sel = picked === id;
        return (
          <button key={id} onClick={() => pickCity(id)} onMouseEnter={() => setHover(id)} onMouseLeave={() => setHover((h0) => (h0 === id ? null : h0))}
            aria-label={`${LIVE_CITIES[id].name}: ${lensText(id)}`}
            className={`pop-in absolute z-[2] -translate-x-1/2 -translate-y-1/2 rounded-full transition-[width,height,opacity] duration-500 ${ui} ${sel ? "ring-2" : ""}`}
            style={{ left: x, top: y, width: size + 10, height: size + 10, ["--tw-ring-color" as string]: col, background: `radial-gradient(circle, ${col}2e 0%, ${col}10 55%, transparent 72%)` }}>
            <Icon size={size} strokeWidth={size > 34 ? 1.6 : 2} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 transition-all duration-500"
              style={{ color: col, filter: `drop-shadow(0 0 ${4 + n * 10}px ${col}aa)`, opacity: LIVE_CITIES[id].mock ? 0.75 : 1 }} />
          </button>
        );
      })}

      {/* élő városok: pontok */}
      {lens === "money" && pts.map(({ id, x, y }) => {
        const col = colorOf(id);
        const d = diffAt(id);
        const isBp = id === home;
        const tier = tierOf(id);
        const precise = tier === "precise" || tier === "verified";
        const mock = tier === "mock";
        const r = isBp ? 0 : Math.min(44, 10 + Math.abs(gross ? 8000 : d) / 700);
        const sel = picked === id;
        return (
          <div key={id} className={`absolute z-[2] transition-opacity ${ui}`} style={{ left: x, top: y }}>
            {!isBp && !mock && (
              <span aria-hidden className="pointer-events-none absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-300"
                style={{ width: 2 * r, height: 2 * r, background: `radial-gradient(circle, ${col}33 0%, ${col}10 45%, ${col}00 70%)` }} />
            )}
            {sel && <span aria-hidden className="pulse pointer-events-none absolute left-0 top-0 h-6 w-6 rounded-full border" style={{ borderColor: col }} />}
            <button onClick={() => pickCity(id)} onMouseEnter={() => setHover(id)} onMouseLeave={() => setHover((h0) => (h0 === id ? null : h0))}
              aria-label={`${LIVE_CITIES[id].name}: ${valueText(id)}`}
              className={`absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors duration-300 ${precise ? "h-3.5 w-3.5" : "h-2.5 w-2.5"}`}
              style={mock
                ? { background: "#07090d", border: `2px solid ${col}`, boxShadow: `0 0 8px ${col}88` }
                : { background: col, boxShadow: `0 0 0 ${precise ? 3 : 2}px #07090d, 0 0 ${precise ? 16 : 10}px ${col}` }} />
          </div>
        );
      })}

      {/* élő városok: címkék */}
      {pts.map(({ id }) => {
        const pos = labels.get(id);
        if (!pos) return null;
        const col = lens === "money" ? colorOf(id) : lens === "save" && (lensRaw(id) ?? 0) < 0 ? COL.behind : L.color;
        const sel = picked === id;
        return (
          <button key={id} onClick={() => pickCity(id)} onMouseEnter={() => setHover(id)} onMouseLeave={() => setHover((h0) => (h0 === id ? null : h0))}
            tabIndex={-1} aria-hidden
            className={`glass absolute z-[3] flex items-center gap-2 whitespace-nowrap rounded-lg px-2 text-left transition-opacity ${ui} ${sel ? "ring-1" : ""}`}
            style={{ left: pos.x, top: pos.y, height: LABEL_H, ["--tw-ring-color" as string]: col }}>
            <span className={`text-[12px] font-semibold ${tierOf(id) === "approx" || tierOf(id) === "mock" ? "text-fg-2" : "text-fg"}`}>{lens === "happy" ? LIVE_CITIES[id].country : LIVE_CITIES[id].name}</span>
            {tierOf(id) === "mock" && <span className="font-mono text-[9.5px] uppercase tracking-wider text-faint">demó</span>}
            <span className="font-mono text-[11.5px]" style={{ color: col }}>{valueText(id)}</span>
          </button>
        );
      })}

      {/* fejléc */}
      <div ref={hdrRef} className={`pointer-events-none absolute left-3 right-[68px] top-3 z-[11] transition-opacity sm:right-[180px] md:left-9 md:top-7 lg:right-auto lg:w-[390px] ${ui}`}>
        <div className="label mb-3 hidden items-center gap-2 md:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-acc shadow-[0_0_10px_#c8ff2e]" />
          Expat planner · {SCENARIO_HU[scenario]} forgatókönyv
        </div>
        <RouteSearch dest={picked && picked !== home ? picked : null} onDest={onDest} />
        <h1 key={headlineL} className="fade-in mt-4 font-display text-[26px] font-semibold leading-[1] tracking-[-0.03em] md:mt-6 md:text-[44px]">{headlineL}</h1>
        <p className="mt-2 hidden max-w-[380px] text-[14px] leading-relaxed text-fg-2 sm:block md:text-[15px]" aria-live="polite">{event}</p>
        {lens !== "money" && <p className="mt-2 hidden font-mono text-[10.5px] text-faint sm:block">Forrás: {L.src}</p>}
      </div>

      {/* nézetválasztó */}
      <div className={`absolute right-3 top-3 z-[12] transition-opacity md:right-5 md:top-5 ${ui}`}>
        <LensPicker value={lens} onChange={setLens} />
      </div>

      {/* jelmagyarázat */}
      <div className={`pointer-events-none absolute bottom-[172px] left-9 hidden flex-col gap-2 transition-opacity ${lens === "money" ? "lg:flex" : ""} ${ui}`}>
        <Key color={COL.ahead} label="előrébb, mint itthon" />
        <Key color={COL.behind} label="hátrébb, mint itthon" />
        <Key color={COL.home} label={`${homeC.name}, a bázis`} />
        <span className="flex items-center gap-2.5 font-mono text-[11px] text-dim"><span className="h-1.5 w-1.5 rounded-full bg-fg-2" />kis pont: közelítő adat</span>
        <span className="flex items-center gap-2.5 font-mono text-[11px] text-dim"><span className="h-2 w-2 rounded-full border-2 border-fg-2" />üres pont: demó adat (Európán kívül)</span>
        <span className="mt-1 font-mono text-[10.5px] text-faint">húzd · görgess · kattints egy városra</span>
      </div>

      {/* nagyítás */}
      <div className={`absolute bottom-[172px] right-5 hidden flex-col gap-1.5 transition-opacity md:flex ${ui}`}>
        <MapBtn label="Nagyítás" onClick={() => flyTo(zoomAt(t, 1.6, w / 2, h / 2), 300)}><Plus size={16} /></MapBtn>
        <MapBtn label="Kicsinyítés" onClick={() => flyTo(zoomAt(t, 1 / 1.6, w / 2, h / 2), 300)}><Minus size={16} /></MapBtn>
        <MapBtn label="Európa" onClick={() => europe && flyTo(europe)}><Locate size={16} /></MapBtn>
        <MapBtn label="Egész világ" onClick={() => flyTo(worldTf())}><Globe2 size={16} /></MapBtn>
      </div>

      {/* városkártya */}
      {picked && <CityCard key={picked} id={picked} step={step} ui={ui} onClose={() => setPicked(null)} onOpen={() => go("varos")} onProfile={() => go("profil")} />}

      {/* időgép */}
      <div style={{ width: "min(780px, calc(100% - 24px))" }} className={`glass absolute bottom-[84px] left-1/2 flex -translate-x-1/2 flex-wrap items-center gap-x-4 gap-y-1 rounded-[22px] py-2.5 pl-2.5 pr-4 transition-opacity md:bottom-[96px] ${ui}`}>
        <button onClick={play} aria-label={playing ? "Szünet" : "Lejátszás"}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-acc text-bg transition-shadow hover:shadow-[0_0_0_5px_rgba(200,255,46,.16)]">
          {playing ? <Pause size={18} fill="currentColor" /> : step >= MONTHS ? <RotateCcw size={18} /> : <Play size={18} fill="currentColor" className="translate-x-px" />}
        </button>
        <div className="w-[92px] shrink-0 font-mono">
          <div className="text-[10px] uppercase tracking-[0.08em] text-dim">időgép</div>
          <div className="text-[14px] text-fg">{gross ? "bruttó" : month === 0 ? "költözés" : `${month}. hó`}</div>
        </div>
        <div className="min-w-[160px] flex-1">
          <input type="range" min={-1} max={MONTHS} step={1} value={step} aria-label="Időgép: hónap"
            onChange={(e) => { setPlaying(false); setStep(parseInt(e.target.value)); }}
            className="scrub" style={{ ["--p" as string]: `${pct}%` }} />
          <div className="relative h-3 font-mono text-[9.5px] text-faint">
            {[[-1, "brt"], [12, "1 év"], [24, "2"], [36, "3"], [48, "4"], [60, "5 év"]].map(([v, l]) => (
              <button key={v} onClick={() => { setPlaying(false); setStep(v as number); }}
                className="absolute -translate-x-1/2 whitespace-nowrap hover:text-fg" style={{ left: `calc(8px + (100% - 16px) * ${((v as number) + 1) / (MONTHS + 1)})` }}>{l}</button>
            ))}
          </div>
        </div>
        <div className="ml-auto max-sm:w-full max-sm:pb-1 max-sm:pl-1"><ScenarioSwitch compact /></div>
      </div>
    </div>
  );
}

function Key({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-2.5 font-mono text-[11px] text-dim">
      <span className="h-2 w-2 rounded-full" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />{label}
    </span>
  );
}

function MapBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} title={label}
      className="glass flex h-10 w-10 items-center justify-center rounded-full text-fg-2 hover:text-fg">{children}</button>
  );
}

const cardPos = "absolute bottom-[150px] left-3 right-3 z-10 max-h-[calc(100%-330px)] overflow-y-auto md:bottom-auto md:left-auto md:right-5 md:top-[76px] md:max-h-none md:w-[370px]";

function CityCard({ id, step, ui, onClose, onOpen, onProfile }: {
  id: LiveCityId; step: number; ui: string; onClose: () => void; onOpen: () => void; onProfile: () => void;
}) {
  const res = useResult();
  const c = LIVE_CITIES[id];
  const month = Math.max(0, step);
  if (id === res.home) {
    const bp = res.cities[id];
    return (
      <div className={`glass pop-in ${cardPos} rounded-[24px] p-5 transition-opacity ${ui}`}>
        <CardTop label={`A bázis · ${c.country}`} onClose={onClose} />
        <div className="mt-1 font-display text-[32px] font-semibold tracking-[-0.03em]">{c.name}</div>
        <p className="mt-2 text-[14px] leading-relaxed text-fg-2">Ha itt maradsz: ehhez mérünk minden várost, ugyanazzal a motorral és ugyanazokkal az igényekkel.</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Mini k="Vagyon 5 év múlva" v={eur(bp.wealth[MONTHS])} />
          <Mini k="Havi megtakarítás" v={plainEur(bp.month1.savings)} />
        </div>
        <button onClick={onProfile} className="btn-ghost mt-4 w-full">Profil szerkesztése</button>
      </div>
    );
  }
  const diff = res.diff[id]!;
  const now = step < 0 ? null : diff[month];
  const be = res.breakEven[id];
  const col = (v: number) => (v >= 0 ? COL.ahead : COL.behind);
  return (
    <div className={`glass pop-in ${cardPos} rounded-[24px] p-5 transition-opacity ${ui}`}>
      <CardTop label={`${TIER_LABEL[tierOf(id)]} · ${c.country}`} onClose={onClose} />
      <div className="mt-1 font-display text-[32px] font-semibold tracking-[-0.03em]">{c.name}</div>
      {c.approx && (
        <p className="mt-1 text-[12px] leading-snug text-dim">
          {{ precise: "", verified: "Adó, lakbér és bér forrásból (Városlapon). A többi költség becsült.", approx: "Becsült adómodell és költések, hackathon-szintű közelítés.", mock: "Illusztratív demóadat, hogy a világtérkép teljes legyen. Nem valós számítás." }[tierOf(id)]}
          {c.note && <span className="mt-1 block text-behind/90">{c.note}</span>}
        </p>
      )}
      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <div className="font-mono text-[30px] leading-none tracking-tight" style={{ color: col(now ?? diff[MONTHS]) }}>{signedEur(now ?? diff[MONTHS])}</div>
          <div className="mt-1.5 text-[12px] text-dim">{now === null ? "5 év múlva" : month === 0 ? "a költözés napján" : `a ${month}. hónapban`}, ahhoz képest, ha {LIVE_CITIES[res.home].inName} maradsz</div>
        </div>
      </div>
      <Spark values={diff} at={step < 0 ? MONTHS : month} be={be} />
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Mini k="Bruttó" v={`${ratio(res.grossRatio[id]!)}×`} />
        <Mini k="Megtérül" v={be === null || be === undefined ? "5 év alatt nem" : be === 0 ? "azonnal" : `${be}. hó`} tone={be === null || be === undefined ? "behind" : undefined} />
        <Mini k="5 év múlva" v={signedEur(diff[MONTHS])} tone={diff[MONTHS] >= 0 ? "ahead" : "behind"} />
      </div>
      <button onClick={onOpen} className="btn-acc mt-4 w-full">Városlap megnyitása <ArrowRight size={16} /></button>
    </div>
  );
}

function CardTop({ label, onClose }: { label: string; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <span className="label">{label}</span>
      <button onClick={onClose} aria-label="Bezárás" className="-mr-1.5 flex h-8 w-8 items-center justify-center rounded-full text-dim hover:bg-white/5 hover:text-fg"><X size={16} /></button>
    </div>
  );
}

function Mini({ k, v, tone }: { k: string; v: string; tone?: "ahead" | "behind" }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2">
      <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">{k}</div>
      <div className={`mt-0.5 font-mono text-[13.5px] ${tone === "ahead" ? "text-ahead" : tone === "behind" ? "text-behind" : "text-fg"}`}>{v}</div>
    </div>
  );
}

function Spark({ values, at, be }: { values: number[]; at: number; be: number | null | undefined }) {
  const W = 330, H = 64, P = 4;
  const lo = Math.min(0, ...values), hi = Math.max(0, ...values);
  const x = (i: number) => P + (i / (values.length - 1)) * (W - 2 * P);
  const y = (v: number) => P + (1 - (v - lo) / (hi - lo || 1)) * (H - 2 * P);
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const end = values[values.length - 1] >= 0 ? COL.ahead : COL.behind;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-4 h-16 w-full" aria-hidden>
      <line x1={P} x2={W - P} y1={y(0)} y2={y(0)} stroke="#ffffff" strokeOpacity={0.15} strokeDasharray="3 4" />
      <polyline points={pts} fill="none" stroke={end} strokeWidth={2} strokeLinejoin="round" />
      <line x1={x(at)} x2={x(at)} y1={P} y2={H - P} stroke="#ffffff" strokeOpacity={0.35} />
      <circle cx={x(at)} cy={y(values[at])} r={3.5} fill="#07090d" stroke={values[at] >= 0 ? COL.ahead : COL.behind} strokeWidth={2} />
      {be !== null && be !== undefined && be > 0 && <circle cx={x(be)} cy={y(values[be])} r={2.5} fill={COL.ahead} />}
    </svg>
  );
}
