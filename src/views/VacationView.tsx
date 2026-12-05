"use client";
import { useApp, useResult } from "@/components/AppState";
import { LIVE_CITIES } from "@/lib/data/cities";
import { CODE } from "@/lib/data/fun";
import { eur } from "@/lib/ui/format";

export function VacationView() {
  const { profile } = useApp();
  const r = useResult();
  const t = LIVE_CITIES[profile.targetCity];
  const save = r.cities[profile.targetCity].month1.savings;
  return (
    <div className="flex min-h-[70vh] items-center justify-center py-10">
      <article className="paper relative grid w-full max-w-[760px] -rotate-[1.2deg] gap-0 rounded-[6px] p-6 shadow-[0_40px_80px_-30px_rgba(0,0,0,.95)] md:grid-cols-[1.2fr_1fr] md:p-9">
        <div className="flex flex-col gap-4 md:border-r md:border-ink/15 md:pr-8">
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-2">Postcard · coming soon</span>
          <h1 className="font-display text-[44px] font-medium italic leading-[0.95] tracking-[-0.02em] text-ink md:text-[58px]">Greetings from the weekend!</h1>
          <p className="font-display text-[18px] italic leading-snug text-ink-2">
            Living {t.inName}, you’d keep {eur(Math.max(0, save))} a month. We’ll show where that flies you for a weekend, and what it costs out of your 5-year wealth.
          </p>
          <p className="text-[12.5px] text-ink-2">Real fares need a paid API, so this comes after the hackathon.</p>
        </div>
        <div className="relative mt-6 flex flex-col justify-between gap-6 md:mt-0 md:pl-8">
          <div className="ml-auto flex h-[92px] w-[76px] rotate-[4deg] flex-col items-center justify-center border-[3px] border-dotted border-ink/30 bg-[#c8ff2e] text-ink">
            <span className="font-display text-[26px] font-semibold leading-none">{CODE[profile.targetCity]}</span>
            <span className="font-mono text-[8px] uppercase tracking-widest">2027</span>
          </div>
          <span className="stamp absolute right-14 top-12 rotate-[-14deg] text-[#b3372f]" style={{ fontSize: 9 }}>
            <span>Posted</span><span className="text-[14px] font-bold">{t.name}</span>
          </span>
          <div className="flex flex-col gap-4 font-display text-[18px] italic text-ink">
            <span className="border-b border-ink/25 pb-1">To: you, 5 years from now</span>
            <span className="border-b border-ink/25 pb-1">{t.name}, {t.country}</span>
            <span className="border-b border-ink/25 pb-1">&nbsp;</span>
          </div>
        </div>
      </article>
    </div>
  );
}
