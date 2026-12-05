"use client";
import type { ReactNode } from "react";

/** Series colours: home is the de-emphasis grey, the destination is the accent. */
export const HOME_C = "#8fa3bf";
export const DEST_C = "#c8ff2e";
export const WORSE_C = "#ff6b4a";
export const GRID_C = "rgba(255,255,255,0.07)";

/**
 * Rank code shared by every symbol: red (worst) → orange → yellow (best). The yellower, the better.
 * t = percentile rank 0..1 (null = no data). Size grows with the same t.
 */
const RANK_STOPS: [number, number, number][] = [[226, 72, 72], [240, 140, 46], [255, 222, 64]];
export function rankColor(t: number | null): string {
  if (t === null) return "#3a404a";
  const k = Math.max(0, Math.min(1, t)) * (RANK_STOPS.length - 1);
  const i = Math.min(RANK_STOPS.length - 2, Math.floor(k)), f = k - i;
  return "#" + RANK_STOPS[i].map((a, j) => Math.round(a + (RANK_STOPS[i + 1][j] - a) * f).toString(16).padStart(2, "0")).join("");
}
export const rankSize = (t: number | null, min: number, max: number) => Math.round(min + (max - min) * Math.max(0, Math.min(1, t ?? 0)));

/** Legend for the rank code: gradient plus growing dots. */
export function RankLegend({ label = "Rank among all cities" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2.5 text-[11.5px] text-fg-2">
      <span>{label}</span>
      <span className="text-dim">worst</span>
      <span className="flex items-center gap-1">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => <span key={t} className="rounded-full" style={{ width: rankSize(t, 5, 12), height: rankSize(t, 5, 12), background: rankColor(t) }} />)}
      </span>
      <span className="text-dim">best</span>
    </div>
  );
}

/** Stat tile: label, one value, optional signed delta and context line. */
export function StatTile({ label, value, delta, tone, sub, hero = false }: {
  label: string; value: ReactNode; delta?: string; tone?: "good" | "bad" | "neutral"; sub?: ReactNode; hero?: boolean;
}) {
  const tc = tone === "good" ? "text-ahead" : tone === "bad" ? "text-behind" : "text-fg-2";
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-[18px] border border-white/[0.06] bg-panel-2 px-5 py-4">
      <span className="text-[12.5px] text-fg-2">{label}</span>
      <span className={`font-sans font-semibold leading-none tracking-[-0.02em] [font-variant-numeric:proportional-nums] ${hero ? "text-[40px] md:text-[48px]" : "text-[26px]"}`}>{value}</span>
      {(delta || sub) && (
        <span className="flex flex-wrap items-baseline gap-x-2 text-[12.5px]">
          {delta && <span className={`font-mono ${tc}`}>{delta}</span>}
          {sub && <span className="text-dim">{sub}</span>}
        </span>
      )}
    </div>
  );
}

/** Legend for the home / destination pair. */
export function PairLegend({ home, dest }: { home: string; dest: string }) {
  return (
    <div className="flex flex-wrap items-center gap-4 text-[12px] text-fg-2">
      <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: HOME_C }} />{home}</span>
      <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: DEST_C }} />{dest}</span>
    </div>
  );
}

/**
 * Dumbbell on a 0–100 percentile axis: where home and destination rank among all cities.
 * The connector takes the colour of the direction (better = accent, worse = warm).
 */
export function Dumbbell({ a, b, better, title }: { a: number | null; b: number | null; better: number; title: string }) {
  const W = 100;
  const x = (v: number) => 4 + v * (W - 8);
  const conn = better > 0 ? DEST_C : better < 0 ? WORSE_C : "rgba(255,255,255,0.35)";
  return (
    <svg viewBox={`0 0 ${W} 16`} preserveAspectRatio="none" className="h-4 w-full overflow-visible" role="img" aria-label={title}>
      <title>{title}</title>
      <line x1={x(0)} x2={x(1)} y1={8} y2={8} stroke={GRID_C} strokeWidth={1} vectorEffect="non-scaling-stroke" />
      {[0.25, 0.5, 0.75].map((t) => <line key={t} x1={x(t)} x2={x(t)} y1={4} y2={12} stroke={GRID_C} strokeWidth={1} vectorEffect="non-scaling-stroke" />)}
      {a !== null && b !== null && <line x1={x(a)} x2={x(b)} y1={8} y2={8} stroke={conn} strokeOpacity={0.55} strokeWidth={2} vectorEffect="non-scaling-stroke" />}
      {a !== null && <Dot cx={x(a)} c={HOME_C} />}
      {b !== null && <Dot cx={x(b)} c={DEST_C} />}
    </svg>
  );
}
/* circles would stretch with preserveAspectRatio="none", so dots are drawn as zero-length round-capped lines */
function Dot({ cx, c }: { cx: number; c: string }) {
  return (
    <>
      <line x1={cx} x2={cx} y1={8} y2={8} stroke="var(--color-panel-2)" strokeWidth={13} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <line x1={cx} x2={cx} y1={8} y2={8} stroke={c} strokeWidth={9} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </>
  );
}

/** Thin segmented bar: one whole split into parts (8px, 2px surface gaps, no text). */
export function SegBar({ parts, label, height = 8 }: { parts: { v: number; c: string; name: string }[]; label: string; height?: number }) {
  const total = parts.reduce((s, p) => s + Math.max(0, p.v), 0) || 1;
  return (
    <div className="flex w-full gap-[2px]" style={{ height }} role="img" aria-label={label}>
      {parts.filter((p) => p.v > 0).map((p) => (
        <div key={p.name} title={`${p.name}: ${Math.round((p.v / total) * 100)}%`} className="h-full rounded-full" style={{ width: `${(p.v / total) * 100}%`, background: p.c }} />
      ))}
    </div>
  );
}

/** Horizontal diverging bar around zero (for signed values in a table cell). */
export function DivBar({ v, max }: { v: number; max: number }) {
  const w = Math.min(1, Math.abs(v) / (max || 1)) * 50;
  return (
    <div className="relative h-2.5 w-full" aria-hidden>
      <div className="absolute inset-y-[-3px] left-1/2 w-px bg-white/15" />
      <div className="absolute top-0 h-full" style={{ width: `${w}%`, left: v >= 0 ? "50%" : `${50 - w}%`, background: v >= 0 ? DEST_C : WORSE_C, borderRadius: v >= 0 ? "0 4px 4px 0" : "4px 0 0 4px" }} />
    </div>
  );
}

/** Section heading used across views. */
export function SectionHead({ title, note, right }: { title: string; note?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-[19px] font-semibold tracking-[-0.01em]">{title}</h2>
        {note && <p className="mt-1 text-[12.5px] text-dim">{note}</p>}
      </div>
      {right}
    </div>
  );
}

/** Page header: small label, plain sans title, optional right-hand controls. */
export function ViewHead({ label, title, sub, right }: { label: string; title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 pr-12 md:pr-0">
      <div className="min-w-0">
        <span className="label">{label}</span>
        <h1 className="mt-2 text-[30px] font-semibold leading-[1.05] tracking-[-0.025em] md:text-[40px]">{title}</h1>
        {sub && <p className="mt-2 max-w-[640px] text-[14px] leading-relaxed text-fg-2">{sub}</p>}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </header>
  );
}
