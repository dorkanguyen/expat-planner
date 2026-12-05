"use client";
import { useEffect, useRef, useState } from "react";
import { Sparkles, CornerDownLeft } from "lucide-react";
import { useApp, useResult } from "./AppState";
import { fallbackExplanation, summarize } from "@/lib/ai/summary";
import { whatIfFallback, type WhatIfChange } from "@/lib/ai/whatif";
import type { LiveCityId } from "@/lib/data/cities";

const SUGGESTIONS = ["What if I wait until I'm 26?", "What if I never go home?", "Munich with €65k?", "What about the worst case?"];

export function AiPanel({ id }: { id: LiveCityId }) {
  const { profile, toggles, patchProfile, setToggles, setScenario, setCity, scenario } = useApp();
  const res = useResult();
  const [text, setText] = useState("");
  const [source, setSource] = useState<"ai" | "fallback" | null>(null);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState("");
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const summary = summarize(id, profile, res, toggles);
  const key = JSON.stringify(summary);
  const last = useRef("");

  useEffect(() => {
    if (last.current === key) return;
    const timer = setTimeout(async () => {
      last.current = key;
      setLoading(true);
      try {
        const r = await fetch("api/explain", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ summary }) });
        if (!r.ok) throw new Error(String(r.status));
        const j = await r.json();
        setText(j.text);
        setSource(j.source);
      } catch {
        setText(fallbackExplanation(summary));
        setSource("fallback");
      } finally {
        setLoading(false);
      }
    }, 450);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const ask = async (question: string) => {
    if (!question.trim()) return;
    setAsking(true);
    setNote("");
    try {
      let c: WhatIfChange;
      try {
        const r = await fetch("api/whatif", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question, profile, city: id }) });
        if (!r.ok) throw new Error(String(r.status));
        c = ((await r.json()) as { change: WhatIfChange }).change;
      } catch {
        c = whatIfFallback(question, profile);
      }
      if (Object.keys(c.profilePatch).length) patchProfile(c.profilePatch);
      if (Object.keys(c.toggles).length) setToggles({ ...toggles, ...c.toggles });
      if (c.scenario) setScenario(c.scenario);
      if (c.city) setCity(c.city);
      setNote(c.note);
      setQ("");
    } catch {
      setNote("Couldn't process that question right now. You can still change things with the checkboxes.");
    } finally {
      setAsking(false);
    }
  };

  return (
    <section className="tile flex flex-col gap-4 p-5 md:p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-[19px] font-semibold tracking-[-0.01em]"><Sparkles size={17} className="text-acc" aria-hidden />Mit jelent ez neked?</h2>
        <span className="font-mono text-[10.5px] text-dim">{source === "ai" ? "AI · numbers from the engine" : source === "fallback" ? "template · numbers from the engine" : ""}</span>
      </div>
      <p className={`min-h-[96px] text-[15px] leading-relaxed text-fg-2 transition-opacity ${loading ? "opacity-40" : ""}`} aria-live="polite">
        {text || "Writing the explanation…"}
      </p>
      <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="flex flex-col gap-2.5 border-t border-edge-2 pt-4">
        <label htmlFor="whatif" className="label">What if…?</label>
        <div className="flex gap-2">
          <input id="whatif" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. What if I buy a 70 m² flat?"
            className="field min-w-0 flex-1 rounded-full px-4 text-[14px]" />
          <button disabled={asking} className="btn-acc" aria-label="Recalculate">
            {asking ? "Calculating…" : <><CornerDownLeft size={15} aria-hidden />Run</>}
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((s) => (
            <button type="button" key={s} onClick={() => ask(s)} disabled={asking}
              className="rounded-full border border-edge px-3 py-1 text-[12px] text-fg-2 transition-colors hover:border-acc hover:text-acc">{s}</button>
          ))}
        </div>
        {note && <p className="rounded-xl border border-acc/25 bg-acc/[0.06] px-3.5 py-2.5 text-[13px] text-fg" aria-live="polite">{note} {scenario !== "real" && "(scenario: " + (scenario === "opt" ? "optimistic" : "pessimistic") + ")"}</p>}
      </form>
    </section>
  );
}
