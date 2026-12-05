"use client";
import { useApp } from "./AppState";
import { Seg } from "./ui";
import type { Scenario } from "@/lib/sim/engine";

const OPTS: [Scenario, string][] = [["opt", "Optimistic"], ["real", "Realistic"], ["pess", "Pessimistic"]];

export function ScenarioSwitch({ compact = false }: { compact?: boolean }) {
  const { scenario, setScenario } = useApp();
  return <Seg label="Scenario" value={scenario} options={OPTS} onChange={setScenario} size={compact ? "sm" : "md"} />;
}
