"use client";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { DEFAULT_PROFILE, DEMO_SENTENCE, moneyToEur, type Profile } from "@/lib/sim/profile";
import { simulateAll, type ItemId, type Scenario, type Toggles } from "@/lib/sim/engine";
import { isLiveCity, type LiveCityId } from "@/lib/data/cities";

export type View = "map" | "profile" | "community" | "ranking";
export const VIEWS: View[] = ["map", "profile", "community", "ranking"];

export interface AiNote { text: string; source: "ai" | "fallback" }

interface State {
  profile: Profile;
  setProfile: (p: Profile) => void;
  patchProfile: (p: Partial<Profile>) => void;
  sentence: string;
  setSentence: (s: string) => void;
  toggles: Toggles;
  toggle: (id: ItemId, on?: boolean) => void;
  setToggles: (t: Toggles) => void;
  scenario: Scenario;
  setScenario: (s: Scenario) => void;
  city: LiveCityId;
  setCity: (c: LiveCityId) => void;
  results: ReturnType<typeof simulateAll>;
  questions: string[];
  setQuestions: (q: string[]) => void;
  profileSource: "demo" | "ai" | "fallback" | "manual";
  setProfileSource: (s: "demo" | "ai" | "fallback" | "manual") => void;
  hydrated: boolean;
  view: View;
  go: (v: View) => void;
  /** the city opened next to your home on the Ranking tab (null = the ranking itself) */
  duel: LiveCityId | null;
  setDuel: (c: LiveCityId | null) => void;
  /** open the Ranking tab straight on one city */
  openDuel: (c: LiveCityId) => void;
}

const Ctx = createContext<State | null>(null);
const KEY = "expat-planner:v3"; // v3: English labels, any home city, average defaults

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [sentence, setSentence] = useState(DEMO_SENTENCE);
  const [toggles, setToggles] = useState<Toggles>({});
  const [scenario, setScenario] = useState<Scenario>("real");
  const [questions, setQuestions] = useState<string[]>([]);
  const [profileSource, setProfileSource] = useState<State["profileSource"]>("demo");
  const [hydrated, setHydrated] = useState(false);
  const [view, setView] = useState<View>("map");
  const [duel, setDuel] = useState<LiveCityId | null>(null);

  useEffect(() => {
    const read = () => {
      const h = window.location.hash.slice(1) as View;
      setView(VIEWS.includes(h) ? h : "map");
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const go = (v: View) => {
    setDuel(null);
    setView(v);
    try { window.location.hash = v === "map" ? "" : v; } catch {}
    window.scrollTo({ top: 0 });
  };

  /* eslint-disable react-hooks/set-state-in-effect -- one-off restore from localStorage */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s.profile) {
          const p = { ...DEFAULT_PROFILE, ...s.profile };
          // profiles saved before "home now" and "home there" were split: the old housing and size were the home now
          if (!s.profile.homeNow) { p.homeNow = s.profile.housing === "own" ? "own" : "rent"; p.homeM2 = s.profile.flatM2 ?? DEFAULT_PROFILE.homeM2; }
          moneyToEur(p, s.profile);
          if (!isLiveCity(p.home)) p.home = DEFAULT_PROFILE.home;
          if (!isLiveCity(p.targetCity) || p.targetCity === p.home) p.targetCity = p.home === "vienna" ? "budapest" : "vienna";
          p.spend = p.spend && typeof p.spend === "object" ? p.spend : {};
          p.weights = p.weights && typeof p.weights === "object" ? p.weights : {};
          p.offers = Object.fromEntries(Object.entries(p.offers ?? {}).filter(([k]) => isLiveCity(k)));
          if (!s.profile.education && s.profile.hasMasters) p.education = "master";
          setProfile(p);
        }
        if (s.sentence) setSentence(s.sentence);
        if (s.toggles) setToggles(s.toggles);
        if (s.scenario) setScenario(s.scenario);
        if (s.profileSource) setProfileSource(s.profileSource);
      }
    } catch {}
    setHydrated(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(KEY, JSON.stringify({ profile, sentence, toggles, scenario, profileSource })); } catch {}
  }, [hydrated, profile, sentence, toggles, scenario, profileSource]);

  const results = useMemo(() => simulateAll(profile, toggles), [profile, toggles]);

  const value: State = {
    profile, setProfile,
    patchProfile: (p) => setProfile((prev) => ({ ...prev, ...p })),
    sentence, setSentence,
    toggles, setToggles,
    toggle: (id, on) => setToggles((t) => ({ ...t, [id]: on ?? t[id] === false })),
    scenario, setScenario, results,
    /* one destination everywhere: the map, Profile "To", Community and the city card all use profile.targetCity */
    city: profile.targetCity,
    setCity: (c) => setProfile((prev) => (c === prev.home || c === prev.targetCity ? prev : { ...prev, targetCity: c })), questions, setQuestions,
    profileSource, setProfileSource, hydrated, view, go,
    duel, setDuel, openDuel: (c) => { go("ranking"); setDuel(c); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error("AppStateProvider missing");
  return c;
}

export function useResult() {
  const { results, scenario } = useApp();
  return results[scenario];
}
