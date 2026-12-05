"use client";
import { useApp } from "./AppState";
import { Seg } from "./ui";
import type { Scenario } from "@/lib/sim/engine";

const OPTS: [Scenario, string][] = [["opt", "Optimista"], ["real", "Reális"], ["pess", "Pesszimista"]];

export function ScenarioSwitch({ compact = false }: { compact?: boolean }) {
  const { scenario, setScenario } = useApp();
  return <Seg label="Forgatókönyv" value={scenario} options={OPTS} onChange={setScenario} size={compact ? "sm" : "md"} />;
}
