import type { Grade } from "@/lib/data/cities";

const COLORS: Record<Grade, string> = { A: "#c8ff2e", B: "#6cc7ff", C: "#ffc24a", D: "#8a94a6" };
const TITLES: Record<Grade, string> = {
  A: "A: hivatalos szabály vagy statisztika",
  B: "B: elismert index vagy piaci felmérés",
  C: "C: crowdsourced vagy kis minta",
  D: "D: saját becslés vagy feltételezés",
};

export function GradeBadge({ g }: { g: Grade }) {
  const c = COLORS[g];
  return (
    <span title={TITLES[g]} className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border font-mono text-[10.5px] font-semibold"
      style={{ color: c, borderColor: `${c}55`, background: `${c}12` }}>{g}</span>
  );
}
