"use client";
import { useEffect, useRef, useState } from "react";

/* 3D column charts: pairs (your city vs the destination) and a one-colour five-column profile. */

const FACES = {
  home: ["#8fa3bf", "#62738b", "#b7c6da"],
  dest: ["#c8ff2e", "#86b015", "#e2ff8f"],
} as const;

export interface ColPair {
  key: string;
  /** label under the pair; "|" breaks the line */
  label: string;
  home: number;
  dest: number;
  aria: string;
}

const pts = (p: [number, number][]) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

function Prism({ x, top, base, bw, dx, dy, face }: { x: number; top: number; base: number; bw: number; dx: number; dy: number; face: readonly string[] }) {
  const [front, side, lid] = face;
  return (
    <g className="col-grow">
      <polygon points={pts([[x + bw, top], [x + bw + dx, top - dy], [x + bw + dx, base - dy], [x + bw, base]])} fill={side} />
      <polygon points={pts([[x, top], [x + dx, top - dy], [x + bw + dx, top - dy], [x + bw, top]])} fill={lid} />
      <rect className="col-front" x={x} y={top} width={bw} height={Math.max(0, base - top)} fill={front} />
    </g>
  );
}

function useSize<T extends Element>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/** Grouped 3D columns on a 0–100 scale. Click (or Enter) on a pair calls onPick with its key. */
export function PairColumns3D({ cats, selected, onPick, label }: { cats: ColPair[]; selected: string | null; onPick: (k: string) => void; label: string }) {
  const [ref, { w: W, h: H }] = useSize<HTMLDivElement>();
  const n = cats.length, m = { l: 26, r: 6, t: 26, b: 38 };
  const gw = (W - m.l - m.r) / Math.max(1, n), bw = Math.min(34, gw * 0.3), dx = Math.min(12, bw * 0.55), dy = dx * 0.62;
  const pw = W - m.l - m.r - dx, y0 = H - m.b, y = (v: number) => y0 - (v / 100) * (y0 - m.t - dy);
  return (
    <div ref={ref} className="relative min-h-0 flex-1">
      {W > 0 && H > 0 && (
        <svg role="group" aria-label={label} width={W} height={H} className="absolute inset-0 overflow-visible" fontSize={gw < 54 ? 11 : 12.5}>
          <polygon points={pts([[m.l, y0], [m.l + pw, y0], [m.l + pw + dx, y0 - dy], [m.l + dx, y0 - dy]])} fill="rgba(255,255,255,.03)" />
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <polyline points={pts([[m.l, y(v)], [m.l + dx, y(v) - dy], [m.l + pw + dx, y(v) - dy]])} fill="none" stroke="var(--color-edge)" strokeDasharray={v ? "2 4" : undefined} />
              <text x={m.l - 6} y={y(v) + 4} textAnchor="end" fill="var(--color-dim)">{v}</text>
            </g>
          ))}
          {cats.map((c, i) => {
            const cx = m.l + gw * i + gw / 2 - dx / 2, on = selected === c.key, dim = selected !== null && !on;
            const lines = c.label.split("|");
            return (
              <g key={c.key} role="button" tabIndex={0} aria-label={c.aria} aria-pressed={on}
                onClick={() => onPick(c.key)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(c.key); } }}
                className={`col cursor-pointer outline-none transition-opacity ${dim ? "opacity-35" : ""} ${on ? "col-on" : ""}`}>
                <rect x={cx - gw / 2 + 2} y={m.t - 12} width={Math.max(0, gw - 4)} height={y0 - m.t + 40} fill="transparent" />
                <Prism x={cx - bw - 2} top={y(c.home)} base={y0} bw={bw} dx={dx} dy={dy} face={FACES.home} />
                <Prism x={cx + 2} top={y(c.dest)} base={y0} bw={bw} dx={dx} dy={dy} face={FACES.dest} />
                <text x={cx - bw / 2 - 2 + dx / 2} y={y(c.home) - dy - 5} textAnchor="middle" fill="var(--color-fg)" fontWeight={600}>{c.home}</text>
                <text x={cx + 2 + bw / 2 + dx / 2} y={y(c.dest) - dy - 5} textAnchor="middle" fill="var(--color-fg)" fontWeight={600}>{c.dest}</text>
                <text x={cx + dx / 2} y={y0 + 15} textAnchor="middle" fill="var(--color-fg-2)">
                  {lines.map((l, j) => <tspan key={j} x={cx + dx / 2} dy={j ? 13 : 0}>{l}</tspan>)}
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

/** Five small one-colour 3D columns: a city's profile across the areas, fixed size. */
export function ProfileColumns3D({ values, width = 300, height = 56 }: { values: number[]; width?: number; height?: number }) {
  const slot = width / values.length, bw = Math.min(24, slot * 0.42), dx = 9, dy = 5.5, y0 = height - 2;
  const y = (v: number) => y0 - (v / 100) * (height - 4 - dy);
  return (
    <svg width={width} height={height} aria-hidden className="shrink-0">
      <line x1={0} x2={width} y1={y0} y2={y0} stroke="var(--color-edge)" />
      {values.map((v, i) => (
        <Prism key={i} x={slot * i + (slot - bw - dx) / 2} top={y(v)} base={y0} bw={bw} dx={dx} dy={dy} face={FACES.dest} />
      ))}
    </svg>
  );
}
