"use client";
import { Globe2, User, Building2, Columns3, BookOpen, Palmtree } from "lucide-react";
import { useApp, type View } from "./AppState";
import { LIVE_CITIES } from "@/lib/data/cities";

const NAV: { v: View; label: string; icon: typeof Globe2; soon?: boolean }[] = [
  { v: "terkep", label: "Térkép", icon: Globe2 },
  { v: "profil", label: "Profil", icon: User },
  { v: "varos", label: "Városlap", icon: Building2 },
  { v: "osszevetes", label: "Összevetés", icon: Columns3 },
  { v: "modszertan", label: "Módszertan", icon: BookOpen },
  { v: "nyaralas", label: "Nyaralás", icon: Palmtree, soon: true },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const { profile, city, view, go } = useApp();
  const title = view === "varos" ? `Városlap · ${LIVE_CITIES[city === "budapest" ? "vienna" : city].name}` : NAV.find((n) => n.v === view)?.label ?? "";
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <nav aria-label="Fő menü" className="flex shrink-0 flex-col gap-4 border-b border-line bg-white px-3 py-3 md:sticky md:top-0 md:h-screen md:w-[224px] md:border-b-0 md:border-r md:py-5">
        <a href="#" onClick={(e) => { e.preventDefault(); go("terkep"); }} className="flex items-center gap-2.5 px-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white">E</span>
          <span className="text-[15px] font-semibold tracking-tight">Expat planner</span>
        </a>
        <ul className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
          {NAV.map((n) => {
            const active = view === n.v;
            const Icon = n.icon;
            return (
              <li key={n.v} className="shrink-0">
                <a
                  href={`#${n.v}`}
                  onClick={(e) => { e.preventDefault(); go(n.v); }}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-10 items-center gap-2.5 rounded-lg px-3 text-sm transition-colors ${
                    active ? "bg-brand-soft font-semibold text-brand" : n.soon ? "text-faint hover:bg-line-2" : "text-ink-2 hover:bg-line-2"
                  }`}
                >
                  <Icon size={17} strokeWidth={1.8} aria-hidden />
                  <span className="whitespace-nowrap">{n.label}</span>
                  {n.soon && <span className="ml-auto rounded-full bg-line-2 px-2 py-0.5 text-[10.5px] font-semibold text-muted">hamarosan</span>}
                </a>
              </li>
            );
          })}
        </ul>
        <div className="mt-auto hidden rounded-xl border border-line p-3 md:block">
          <div className="text-xs font-semibold">Lefedettség</div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line-2"><div className="h-1.5 w-[4%] rounded-full bg-brand" /></div>
          <p className="mt-2 text-[11.5px] leading-snug text-muted">4 város él, 17 tervben. A cél: a világ összes nagyvárosa.</p>
        </div>
        <p className="hidden px-2 text-[11px] leading-snug text-faint md:block">Tájékoztató eszköz, nem adó- vagy pénzügyi tanácsadás.</p>
      </nav>
      <div className="min-w-0 flex-1">
        <header className="flex h-14 items-center justify-between gap-3 border-b border-line bg-white px-4 md:px-6">
          <h2 className="truncate text-[15px] font-semibold">{title}</h2>
          <a href="#profil" onClick={(e) => { e.preventDefault(); go("profil"); }} className="flex min-w-0 items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 text-xs text-ink-2 hover:bg-line-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-line-2 text-[11px] font-semibold">{profile.age}</span>
            <span className="truncate">{profile.occupationLabel}</span>
          </a>
        </header>
        <main className="mx-auto w-full max-w-[1240px] p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
