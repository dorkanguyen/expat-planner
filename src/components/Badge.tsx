import type { Grade } from "@/lib/data/cities";

const COLORS: Record<Grade, [string, string, string]> = {
  A: ["#F0FDF4", "#166534", "#BBF7D0"],
  B: ["#EFF6FF", "#1D4ED8", "#BFDBFE"],
  C: ["#FFFBEB", "#92400E", "#FDE68A"],
  D: ["#F8FAFC", "#475569", "#E2E8F0"],
};
const TITLES: Record<Grade, string> = {
  A: "A: hivatalos szabály vagy statisztika",
  B: "B: elismert index vagy piaci felmérés",
  C: "C: crowdsourced vagy kis minta",
  D: "D: saját becslés vagy feltételezés",
};

export function GradeBadge({ g }: { g: Grade }) {
  const [bg, fg, bd] = COLORS[g];
  return (
    <span title={TITLES[g]} className="inline-flex h-[18px] shrink-0 items-center rounded-[5px] border px-1.5 text-[11px] font-semibold"
      style={{ background: bg, color: fg, borderColor: bd }}>{g}</span>
  );
}
