"use client";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { DEFAULT_PROFILE, DEMO_SENTENCE, type Profile } from "@/lib/sim/profile";
import { simulateAll, type ItemId, type Scenario, type Toggles } from "@/lib/sim/engine";
import type { LiveCityId } from "@/lib/data/cities";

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
  profileSource: "demo" | "ai" | "fallback" | "kézi";
  setProfileSource: (s: "demo" | "ai" | "fallback" | "kézi") => void;
  hydrated: boolean;
}

const Ctx = createContext<State | null>(null);
const KEY = "expat-planner:v1";

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [sentence, setSentence] = useState(DEMO_SENTENCE);
  const [toggles, setToggles] = useState<Toggles>({});
  const [scenario, setScenario] = useState<Scenario>("real");
  const [city, setCity] = useState<LiveCityId>("vienna");
  const [questions, setQuestions] = useState<string[]>([]);
  const [profileSource, setProfileSource] = useState<State["profileSource"]>("demo");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s.profile) setProfile({ ...DEFAULT_PROFILE, ...s.profile });
        if (s.sentence) setSentence(s.sentence);
        if (s.toggles) setToggles(s.toggles);
        if (s.scenario) setScenario(s.scenario);
        if (s.city) setCity(s.city);
        if (s.profileSource) setProfileSource(s.profileSource);
      }
    } catch {}
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(KEY, JSON.stringify({ profile, sentence, toggles, scenario, city, profileSource }));
  }, [hydrated, profile, sentence, toggles, scenario, city, profileSource]);

  const results = useMemo(() => simulateAll(profile, toggles), [profile, toggles]);

  const value: State = {
    profile, setProfile,
    patchProfile: (p) => setProfile((prev) => ({ ...prev, ...p })),
    sentence, setSentence,
    toggles, setToggles,
    toggle: (id, on) => setToggles((t) => ({ ...t, [id]: on ?? t[id] === false })),
    scenario, setScenario, city, setCity, results, questions, setQuestions,
    profileSource, setProfileSource, hydrated,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error("AppStateProvider hiányzik");
  return c;
}

export function useResult() {
  const { results, scenario } = useApp();
  return results[scenario];
}
