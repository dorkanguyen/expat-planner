"use client";
import { useEffect } from "react";
import { ArrowLeftRight, BookOpen, Building2, Columns3, Map as MapGlyph, Palmtree, StickyNote, UserRound, X } from "lucide-react";
import { useApp, type View } from "./AppState";
import { MapView } from "./MapView";

const NAV: { v: View; label: string; icon: typeof MapGlyph; soon?: boolean }[] = [
  { v: "map", label: "Map", icon: MapGlyph },
  { v: "profile", label: "Profile", icon: UserRound },
  { v: "community", label: "Community", icon: StickyNote },
  { v: "swap", label: "Life swap", icon: ArrowLeftRight },
  { v: "city", label: "City", icon: Building2 },
  { v: "compare", label: "Compare", icon: Columns3 },
  { v: "method", label: "Method", icon: BookOpen },
  { v: "vacation", label: "Getaways", icon: Palmtree, soon: true },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const { view, go } = useApp();
  const open = view !== "map";

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") go("map"); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, go]);

  return (
    <div className="fixed inset-0 overflow-hidden bg-bg">
      <MapView interactive={!open} />

      {open && (
        <>
          <div aria-hidden onClick={() => go("map")} className="fade-in fixed inset-0 z-20 bg-bg/60 backdrop-blur-[3px]" />
          <section key={view} role="dialog" aria-modal="true" aria-label={NAV.find((n) => n.v === view)?.label}
            className="sheet-in thin-scroll fixed inset-x-0 bottom-0 top-0 z-30 mx-auto overflow-y-auto overscroll-contain border-edge bg-panel md:top-5 md:max-w-[1180px] md:rounded-t-[32px] md:border-x md:border-t">
            <div className="pointer-events-none sticky top-0 z-10 flex justify-end p-3 md:p-5">
              <button onClick={() => go("map")} aria-label="Back to the map"
                className="glass pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full text-fg-2 hover:text-fg">
                <X size={18} />
              </button>
            </div>
            <div className="-mt-16 px-5 pb-36 pt-8 md:-mt-20 md:px-10 md:pb-28 md:pt-9">{children}</div>
          </section>
        </>
      )}

      <nav aria-label="Main menu" className="pointer-events-none fixed inset-x-0 bottom-3 z-40 flex justify-center px-3 md:bottom-5">
        <ul className="glass no-scrollbar pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full p-1.5">
          {NAV.map((n) => {
            const active = view === n.v;
            const Icon = n.icon;
            return (
              <li key={n.v} className="shrink-0">
                <a href={`#${n.v === "map" ? "" : n.v}`} onClick={(e) => { e.preventDefault(); go(n.v); }}
                  aria-current={active ? "page" : undefined} aria-label={n.label} title={n.label}
                  className={`flex h-12 items-center gap-2 rounded-full px-3.5 text-[13.5px] font-medium transition-colors md:px-4 ${
                    active ? "bg-acc text-bg" : n.soon ? "text-faint hover:text-dim" : "text-fg-2 hover:bg-white/[0.06] hover:text-fg"
                  }`}>
                  <Icon size={18} strokeWidth={1.9} aria-hidden />
                  <span className={active ? "inline" : "hidden md:inline"}>{n.label}</span>
                  {n.soon && <span className="hidden rounded-full border border-edge px-1.5 py-px font-mono text-[9px] uppercase tracking-wider md:inline">soon</span>}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
