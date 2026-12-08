"use client";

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

const rankSize = (t: number | null, min: number, max: number) => Math.round(min + (max - min) * Math.max(0, Math.min(1, t ?? 0)));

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
