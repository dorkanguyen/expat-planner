import type { Grade } from "@/lib/data/cities";

const COLORS: Record<Grade, string> = { A: "#c8ff2e", B: "#6cc7ff", C: "#ffc24a", D: "#8a94a6" };
const TITLES: Record<Grade, string> = {
  A: "A: official rule or statistic",
  B: "B: recognised index or market survey",
  C: "C: crowdsourced or small sample",
  D: "D: own estimate or assumption",
};

export function GradeBadge({ g }: { g: Grade }) {
  const c = COLORS[g];
  return (
    <span title={TITLES[g]} className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border font-mono text-[10.5px] font-semibold"
      style={{ color: c, borderColor: `${c}55`, background: `${c}12` }}>{g}</span>
  );
}
