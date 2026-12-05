import type { LiveCityId } from "@/lib/data/cities";

const SC: Record<LiveCityId, { sky: [string, string]; c: [string, string, string]; sun: number; lm: string }> = {
  budapest: { sky: ["#F6D9B8", "#FBEFE0"], c: ["#C9B79A", "#8C6E54", "#5E4A3B"], sun: 780, lm: "M690 200 L690 130 L720 130 L720 110 Q750 60 780 110 L780 130 L810 130 L810 200 Z M745 70 L750 40 L755 70 Z M600 200 L600 150 L690 150 L690 200 Z M810 200 L810 150 L900 150 L900 200 Z" },
  vienna: { sky: ["#D9E6F2", "#F4EEE4"], c: ["#B9C3CF", "#7C8796", "#4B5563"], sun: 820, lm: "M820 200 m-70 0 a70 70 0 1 1 140 0 a70 70 0 1 1 -140 0 M818 200 L822 200 L822 60 L818 60 Z M760 200 L820 130 L880 200 Z" },
  munich: { sky: ["#E4EEF5", "#F7F1E6"], c: ["#C2CCD4", "#7F8A92", "#4A535A"], sun: 260, lm: "M230 200 L230 90 Q245 55 260 90 L260 200 Z M280 200 L280 90 Q295 55 310 90 L310 200 Z M220 200 L220 140 L320 140 L320 200 Z" },
  amsterdam: { sky: ["#F3DCC9", "#FAF0E6"], c: ["#D2B8A3", "#9A6B53", "#5C3F33"], sun: 300, lm: "M200 200 L200 120 L215 100 L230 120 L230 200 Z M235 200 L235 110 L252 88 L269 110 L269 200 Z M274 200 L274 125 L288 105 L302 125 L302 200 Z M307 200 L307 115 L322 95 L337 115 L337 200 Z" },
};

function layer(seed: number, n: number, hMin: number, hMax: number, wMin: number, wMax: number) {
  let s = seed;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const out: { x: number; y: number; w: number; h: number }[] = [];
  let x = -10;
  while (x < 1110 && out.length < n) {
    const w = wMin + rnd() * (wMax - wMin), h = hMin + rnd() * (hMax - hMin);
    out.push({ x, y: 200 - h, w, h });
    x += w + rnd() * 6;
  }
  return out;
}

export function CityScene({ id }: { id: LiveCityId }) {
  const s = SC[id];
  const seed = ["budapest", "vienna", "munich", "amsterdam"].indexOf(id) * 97 + 13;
  const back = layer(seed, 60, 40, 95, 18, 46);
  const front = layer(seed + 7, 60, 18, 55, 24, 60);
  return (
    <div className="relative min-h-[120px] overflow-hidden rounded-[14px] border border-line" style={{ aspectRatio: "1100/200" }}>
      <svg viewBox="0 0 1100 220" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden>
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={s.sky[0]} /><stop offset="1" stopColor={s.sky[1]} /></linearGradient>
          <filter id="paint2" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="n" /><feDisplacementMap in="SourceGraphic" in2="n" scale="5" /></filter>
          <filter id="grain2"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" /><feColorMatrix type="saturate" values="0" /></filter>
        </defs>
        <rect width="1100" height="220" fill="url(#sky)" />
        <circle cx={s.sun} cy="62" r="30" fill="#FFF4D6" opacity="0.9" />
        <g filter="url(#paint2)">
          {back.map((b, i) => <rect key={`b${i}`} x={b.x} y={b.y} width={b.w} height={b.h} fill={s.c[0]} />)}
          <path d={s.lm} fill={s.c[1]} />
          {front.map((b, i) => <rect key={`f${i}`} x={b.x} y={b.y} width={b.w} height={b.h} fill={s.c[2]} />)}
          <rect x="0" y="200" width="1100" height="20" fill={s.c[2]} />
        </g>
        <rect width="1100" height="220" filter="url(#grain2)" opacity="0.08" style={{ mixBlendMode: "multiply" }} />
      </svg>
      <span className="absolute bottom-2 right-3 rounded-full bg-ink/40 px-2 py-0.5 text-[11px] text-white">Illusztráció helye: előre generált városkép</span>
    </div>
  );
}
