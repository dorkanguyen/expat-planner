"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Globe2, User, Building2, Columns3, BookOpen, Palmtree } from "lucide-react";
import { useApp } from "./AppState";
import { LIVE_CITIES } from "@/lib/data/cities";

const NAV = [
  { href: "/", label: "Térkép", icon: Globe2 },
  { href: "/profil", label: "Profil", icon: User },
  { href: "/varos", label: "Városlap", icon: Building2 },
  { href: "/osszevetes", label: "Összevetés", icon: Columns3 },
  { href: "/modszertan", label: "Módszertan", icon: BookOpen },
  { href: "/nyaralas", label: "Nyaralás", icon: Palmtree, soon: true },
];

const TITLES: Record<string, string> = {
  "/": "Térkép", "/profil": "Profil", "/varos": "Városlap", "/osszevetes": "Összevetés", "/modszertan": "Módszertan", "/nyaralas": "Nyaralás",
};

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { profile, city } = useApp();
  const title = path.startsWith("/varos") ? `Városlap · ${LIVE_CITIES[city].name}` : TITLES[path] ?? "";
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <nav aria-label="Fő menü" className="flex shrink-0 flex-col gap-4 border-b border-line bg-white px-3 py-3 md:sticky md:top-0 md:h-screen md:w-[224px] md:border-b-0 md:border-r md:py-5">
        <Link href="/" className="flex items-center gap-2.5 px-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white">E</span>
          <span className="text-[15px] font-semibold tracking-tight">Expat planner</span>
        </Link>
        <ul className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
          {NAV.map((n) => {
            const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
            const Icon = n.icon;
            return (
              <li key={n.href} className="shrink-0">
                <Link
                  href={n.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-10 items-center gap-2.5 rounded-lg px-3 text-sm transition-colors ${
                    active ? "bg-brand-soft font-semibold text-brand" : n.soon ? "text-faint hover:bg-line-2" : "text-ink-2 hover:bg-line-2"
                  }`}
                >
                  <Icon size={17} strokeWidth={1.8} aria-hidden />
                  <span className="whitespace-nowrap">{n.label}</span>
                  {n.soon && <span className="ml-auto rounded-full bg-line-2 px-2 py-0.5 text-[10.5px] font-semibold text-muted">hamarosan</span>}
                </Link>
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
          <Link href="/profil" className="flex min-w-0 items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 text-xs text-ink-2 hover:bg-line-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-line-2 text-[11px] font-semibold">{profile.age}</span>
            <span className="truncate">{profile.occupationLabel}</span>
          </Link>
        </header>
        <main className="mx-auto w-full max-w-[1240px] p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
