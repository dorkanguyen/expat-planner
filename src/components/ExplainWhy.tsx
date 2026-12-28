"use client";
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { useApp } from "@/components/AppState";
import { SavingsLine } from "@/components/SavingsLine";
import { artifactClaude } from "@/lib/ai/artifact";
import { EXPLAIN_SYSTEM, explainFallback, explainInput, explainPrompt } from "@/lib/ai/explain";
import type { LiveCityId } from "@/lib/data/cities";
import type { SimResult } from "@/lib/sim/engine";

/** answers kept for this visit: one Claude call per city, month and profile */
const cache = new Map<string, { text: string; ai: boolean }>();

/** "Explain why" on the city card: asks Claude only when clicked. */
export function ExplainWhy({ res, id, month }: { res: SimResult; id: LiveCityId; month: number }) {
  const { profile } = useApp();
  const input = explainInput(res, id, month);
  const key = JSON.stringify([input, profile]);
  const [shown, setShown] = useState<{ key: string; text: string; ai: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const cur = shown?.key === key ? shown : null;

  const ask = async () => {
    const hit = cache.get(key);
    if (hit) { setShown({ key, ...hit }); return; }
    setBusy(true);
    let out = { text: explainFallback(input), ai: false };
    try {
      const s = await artifactClaude();
      if (s) out = { text: (await s(`${EXPLAIN_SYSTEM}\n\n${explainPrompt(input)}`, { modelTier: "quick" })).text.trim() || out.text, ai: true };
      else {
        const r = await fetch("api/explain", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
        const j = r.ok ? ((await r.json()) as { text?: string; source?: string }) : null;
        if (j?.text) out = { text: j.text, ai: j.source === "ai" };
      }
    } catch { /* keep the rule-based text */ }
    // only real answers are kept: a failed call is tried again next time
    if (out.ai) cache.set(key, out);
    setShown({ key, ...out });
    setBusy(false);
  };

  return (
    <div className="mt-3 rounded-[14px] border border-edge bg-white/[0.03] p-3">
      <SavingsLine res={res} id={id} month={month} owned={profile.housing === "own"} />
      <div className="mt-2.5 border-t border-edge pt-2.5" aria-live="polite">
      {cur ? (
        <>
          <p className="text-[13.5px] leading-relaxed text-fg-2">{cur.text}</p>
          <p className="mt-1.5 text-[11.5px] text-dim">{cur.ai ? `Claude, from the engine's numbers at month ${month}` : "Rule-based summary (Claude not available)"}</p>
        </>
      ) : (
        <button type="button" onClick={ask} disabled={busy} className="flex w-full items-center gap-2 text-left text-[13.5px] text-fg-2 hover:text-fg disabled:opacity-60">
          <Sparkles size={15} className="text-acc" aria-hidden />
          {busy ? "Claude is reading the numbers…" : `Explain why, at month ${month}`}
        </button>
      )}
      </div>
    </div>
  );
}
