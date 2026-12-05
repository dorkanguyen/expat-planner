"use client";
import { Plane } from "lucide-react";
import { useApp, useResult } from "@/components/AppState";
import { ViewHead } from "@/components/viz";
import { LIVE_CITIES } from "@/lib/data/cities";
import { eur } from "@/lib/ui/format";

export function VacationView() {
  const { profile } = useApp();
  const r = useResult();
  const t = LIVE_CITIES[profile.targetCity];
  const save = r.cities[profile.targetCity].month1.savings;
  return (
    <div className="flex flex-col gap-6">
      <ViewHead label="Getaways · coming soon" title="Where your savings could fly you"
        sub={`Living ${t.inName}, you would keep ${eur(Math.max(0, save))} a month. This view will show weekend and week-long trips from ${t.name} and what they cost out of your 5-year wealth.`} />
      <div className="tile flex items-start gap-4 p-6">
        <Plane size={20} className="mt-0.5 shrink-0 text-dim" aria-hidden />
        <p className="text-[14px] leading-relaxed text-fg-2">Real fares need a paid flight-data API, so this arrives after the hackathon.</p>
      </div>
    </div>
  );
}
