"use client";
import { useEffect } from "react";
import { StickyNote, Trophy, UserRound, X } from "lucide-react";
import { useApp, type View } from "./AppState";
import { MapView } from "./MapView";

/** The map is the base screen, so it has no button: these open on top of it. */
const NAV: { v: Exclude<View, "map">; label: string; icon: typeof UserRound }[] = [
  { v: "profile", label: "Profile", icon: UserRound },
  { v: "community", label: "Community", icon: StickyNote },
  { v: "ranking", label: "Ranking", icon: Trophy },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const { view, go } = useApp();
  const open = view !== "map";

  useEffect(() => {
    if (!open) return;
    // Escape closes the tab, unless it is closing an open dropdown (city search, lens picker) first
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector('[aria-expanded="true"]')) go("map"); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, go]);

  return (
    <div className="fixed inset-0 overflow-hidden bg-bg">
      <MapView docked={open} />

      {open && (
        // On a laptop the panel takes the right half and the map stays usable on the left;
        // on narrow screens it covers the map, as there is no room for both.
        <section key={view} role="region" aria-label={NAV.find((n) => n.v === view)?.label}
          className="panel-in thin-scroll fixed inset-x-0 bottom-[84px] top-0 z-30 overflow-y-auto overscroll-contain border-edge bg-panel shadow-[0_24px_60px_-24px_rgba(0,0,0,0.8)] lg:bottom-[96px] lg:left-1/2 lg:right-4 lg:top-[76px] lg:rounded-[28px] lg:border">
          <button onClick={() => go("map")} aria-label="Back to the map"
            className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-edge bg-panel-2 text-fg-2 hover:text-fg lg:right-4 lg:top-4">
            <X size={17} />
          </button>
          <div className="px-5 pb-6 pt-6 lg:px-7 lg:pb-5 lg:pt-5">{children}</div>
        </section>
      )}

      <nav aria-label="Main menu" className="pointer-events-none fixed inset-x-0 bottom-3 z-40 flex justify-center px-3 md:bottom-5">
        <ul className="glass no-scrollbar pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full p-1.5">
          {NAV.map((n) => {
            const active = view === n.v;
            const Icon = n.icon;
            return (
              <li key={n.v} className="shrink-0">
                {/* the open tab's button closes it again, back to the bare map */}
                <a href={active ? "#" : `#${n.v}`} onClick={(e) => { e.preventDefault(); go(active ? "map" : n.v); }}
                  aria-current={active ? "page" : undefined} aria-label={active ? `${n.label} (open, click to close)` : n.label} title={n.label}
                  className={`flex h-12 items-center gap-2 rounded-full px-3.5 text-[13.5px] font-medium transition-colors md:px-4 ${
                    active ? "bg-acc text-bg" : "text-fg-2 hover:bg-white/[0.06] hover:text-fg"
                  }`}>
                  <Icon size={18} strokeWidth={1.9} aria-hidden />
                  <span className="hidden sm:inline">{n.label}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
