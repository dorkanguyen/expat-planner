"use client";
import { useEffect, useRef, useState } from "react";
import { Sparkles, CornerDownLeft } from "lucide-react";
import { useApp, useResult } from "./AppState";
import { fallbackExplanation, summarize } from "@/lib/ai/summary";
import { whatIfFallback, type WhatIfChange } from "@/lib/ai/whatif";
import type { LiveCityId } from "@/lib/data/cities";

const SUGGESTIONS = ["És ha 26 éves koromig várok?", "És ha nem járok haza?", "München 65 ezer euróval?", "Mi van pesszimista esetben?"];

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
      setNote("A kérdést most nem sikerült feldolgozni. A pipákkal kézzel is módosíthatsz.");
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="card flex flex-col gap-3 p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[15px] font-semibold"><Sparkles size={16} className="text-brand" aria-hidden />AI-magyarázat</div>
        <span className="text-[11px] text-muted">{source === "ai" ? "Claude · a számok a motorból" : source === "fallback" ? "sablon (AI nélkül) · a számok a motorból" : ""}</span>
      </div>
      <p className={`min-h-[96px] text-[14.5px] leading-relaxed text-ink-2 transition-opacity ${loading ? "opacity-50" : ""}`} aria-live="polite">
        {text || "Magyarázat készül…"}
      </p>
      <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="flex flex-col gap-2 border-t border-line-2 pt-3">
        <label htmlFor="whatif" className="text-[13px] font-semibold">Mi lenne, ha…?</label>
        <div className="flex gap-2">
          <input id="whatif" value={q} onChange={(e) => setQ(e.target.value)} placeholder="pl. És ha kiadom a budapesti lakást?"
            className="h-11 min-w-0 flex-1 rounded-[10px] border border-[#CBD5E1] px-3 text-[14px] outline-none focus:border-brand" />
          <button disabled={asking} className="flex h-11 items-center gap-1.5 rounded-[10px] bg-ink px-4 text-sm font-semibold text-white disabled:opacity-60" aria-label="Újraszámolás">
            {asking ? "Számolok…" : <><CornerDownLeft size={15} aria-hidden />Futtatás</>}
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((s) => (
            <button type="button" key={s} onClick={() => ask(s)} disabled={asking}
              className="rounded-full border border-line px-3 py-1 text-xs text-ink-2 hover:border-brand hover:text-brand">{s}</button>
          ))}
        </div>
        {note && <p className="rounded-lg bg-brand-soft px-3 py-2 text-[13px] text-[#134E4A]" aria-live="polite">{note} {scenario !== "real" && "(forgatókönyv: " + (scenario === "opt" ? "optimista" : "pesszimista") + ")"}</p>}
      </form>
    </div>
  );
}
