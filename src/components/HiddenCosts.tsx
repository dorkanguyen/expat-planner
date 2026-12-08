"use client";
import { useEffect, useState } from "react";
import { Search, Sparkles } from "lucide-react";
import { useApp, useResult } from "./AppState";
import { HIDDEN_QUESTIONS, type HiddenQ } from "@/lib/data/hidden";
import { LIVE_CITIES, type LiveCityId } from "@/lib/data/cities";
import { hiddenLines } from "@/lib/sim/engine";
import { HUNT_JSON_FORMAT, HUNT_SYSTEM, huntFallback, huntPrompt, sanitizeHunt, type Hunt, type HuntInput } from "@/lib/hiddenHunt";
import { HIDE_CODES, artifactClaude, sampleErrorText, type SampleFn } from "@/lib/ai/artifact";
import { eur } from "@/lib/ui/format";

/**
 * The hidden cost hunter on the city card. The AI (or the rule-based fallback) picks
 * which questions to ask and explains each line; the amounts come from the engine.
 */
export function HiddenCosts({ id }: { id: LiveCityId }) {
  const { profile, patchProfile, toggles, toggle } = useApp();
  const res = useResult();
  const life = profile.life ?? {};
  const input: HuntInput = {
    city: id, home: profile.home, answers: life, children: profile.children,
    partner: profile.partner, occupationLabel: profile.occupationLabel, age: profile.age,
  };
  const key = JSON.stringify(input);
  const [hunt, setHunt] = useState<{ key: string; h: Hunt } | null>(null);
  // Claude in the artifact preview: null = not there, undefined = still checking
  const [sample, setSample] = useState<SampleFn | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [aiUsed, setAiUsed] = useState(false);

  useEffect(() => { let live = true; artifactClaude().then((s) => { if (live) setSample(s); }); return () => { live = false; }; }, []);

  const askClaude = async (s: SampleFn, k: string) => {
    const inp = JSON.parse(k) as HuntInput;
    setBusy(true); setErr(null);
    try {
      const raw = await s.json(`${HUNT_SYSTEM}\n\n${HUNT_JSON_FORMAT}\n\n${huntPrompt(inp).user}`, { modelTier: "quick" });
      setHunt({ key: k, h: sanitizeHunt(raw, inp) });
      setAiUsed(true);
    } catch (e) {
      setErr(sampleErrorText(e));
      if (HIDE_CODES.has((e as { code?: string })?.code ?? "")) setSample(null);
      setHunt({ key: k, h: huntFallback(inp) });
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (sample === undefined) return;
    let live = true;
    const inp = JSON.parse(key) as HuntInput;
    // the preview asks Claude only on a click (see answer / the button)
    if (sample) return;
    fetch("api/hidden", { method: "POST", headers: { "content-type": "application/json" }, body: key })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((h: Hunt) => { if (live) setHunt({ key, h }); })
      .catch(() => { if (live) setHunt({ key, h: huntFallback(inp) }); });
    return () => { live = false; };
  }, [key, sample]);

  const h = hunt?.key === key ? hunt.h : sample ? huntFallback(input) : null;
  const c = res.cities[id];
  const lines = hiddenLines(id, profile, {}, c.month1.incomeTax);
  const homeLines = hiddenLines(profile.home, profile, {}, res.cities[profile.home].month1.incomeTax);
  const setLife = (next: typeof life) => {
    patchProfile({ life: next });
    if (sample && aiUsed) void askClaude(sample, JSON.stringify({ ...input, answers: next }));
  };
  const answer = (q: HiddenQ, v: string) => setLife({ ...life, [q]: v });
  const totalM = lines.reduce((a, l) => a + (toggles[`hid_${l.item.id}`] === false ? 0 : l.monthly), 0);
  const totalOnce = lines.reduce((a, l) => a + (toggles[`hid_${l.item.id}`] === false ? 0 : l.once), 0);

  return (
    <section className="mt-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3.5" aria-label="Hidden costs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[13.5px] font-semibold"><Search size={14} aria-hidden />Hidden cost hunter</div>
        <span className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.08em] text-dim">
          {busy ? "thinking…" : h?.source === "ai" ? <><Sparkles size={11} aria-hidden />AI</> : h ? "rules" : "…"}
        </span>
      </div>

      {sample && h?.source !== "ai" && (
        <button onClick={() => askClaude(sample, key)} disabled={busy}
          className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-full border border-acc/50 bg-acc/[0.06] px-3 py-1.5 text-[12.5px] font-semibold text-acc hover:bg-acc/[0.12] disabled:opacity-60">
          <Sparkles size={13} aria-hidden />{busy ? "Claude is hunting…" : "Hunt with Claude"}
        </button>
      )}
      {err && <p className="mt-1.5 text-[11.5px] text-behind">{err}</p>}

      {h && h.ask.length > 0 && (
        <div className="mt-2.5 space-y-2.5">
          {h.ask.map(({ q, why }) => (
            <div key={q}>
              <div className="text-[13px] font-medium">{HIDDEN_QUESTIONS[q].text}</div>
              <div className="text-[11.5px] leading-snug text-dim">{why}</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {HIDDEN_QUESTIONS[q].options.map(([v, label]) => (
                  <button key={v} onClick={() => answer(q, v)}
                    className="rounded-full border border-white/10 px-3 py-1 text-[12px] text-fg-2 hover:border-acc hover:text-fg">{label}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {Object.keys(life).length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {(Object.entries(life) as [HiddenQ, string][]).map(([q, v]) => (
            <button key={q} title="Change this answer"
              onClick={() => { const next = { ...life }; delete next[q]; setLife(next); }}
              className="rounded-full bg-white/[0.05] px-2.5 py-0.5 text-[11px] text-fg-2 hover:text-fg">
              {HIDDEN_QUESTIONS[q].text.replace(/\?$/, "")}: {HIDDEN_QUESTIONS[q].options.find((o) => o[0] === v)?.[1]} ×
            </button>
          ))}
        </div>
      )}

      <ul className="mt-3 space-y-2">
        {lines.map((l) => {
          const on = toggles[`hid_${l.item.id}`] !== false;
          const hl = homeLines.find((x) => x.item.id === l.item.id);
          const amt = !l.amount ? "no data" : l.amount.once ? `${eur(l.amount.once)} once` : `${eur(l.monthly)}/mo`;
          return (
            <li key={l.item.id} className={`text-[12px] leading-snug ${l.amount ? "" : "opacity-60"}`}>
              <label className="flex items-start gap-2">
                <input type="checkbox" checked={on && !!l.amount} disabled={!l.amount}
                  onChange={() => toggle(`hid_${l.item.id}`)} className="mt-0.5 accent-[var(--color-acc)]" />
                <span className="min-w-0 flex-1">
                  <span className="flex justify-between gap-2">
                    <span className="font-medium text-fg">{l.item.label}</span>
                    <span className="shrink-0 font-mono text-fg">{amt}</span>
                  </span>
                  <span className="block text-dim">{h?.why[l.item.id] ?? l.item.why}{l.amount?.note ? ` (${l.amount.note})` : ""}</span>
                  {l.amount ? (
                    <span className="block text-[11px] text-dim">
                      {l.amount.url ? <a href={l.amount.url} target="_blank" rel="noreferrer" className="underline decoration-dotted hover:text-fg-2">{l.amount.src}</a> : l.amount.src}
                      {" · "}grade {l.amount.grade}
                      {hl && hl.amount && profile.home !== id && ` · ${LIVE_CITIES[profile.home].name}: ${hl.amount.once ? `${eur(hl.amount.once)} once` : `${eur(hl.monthly)}/mo`}`}
                    </span>
                  ) : (
                    <span className="block text-[11px] text-dim">We have no {LIVE_CITIES[id].name} data, so it is not counted. Check it locally.</span>
                  )}
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      {h && h.checks.length > 0 && (
        <div className="mt-3 text-[11.5px] leading-snug text-dim">
          <div className="font-medium text-fg-2">Also worth checking (not counted):</div>
          <ul className="mt-0.5 list-disc pl-4">{h.checks.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      )}

      <div className="mt-3 border-t border-white/[0.06] pt-2 text-[11.5px] text-dim">
        Counted in the result above: <span className="font-mono text-fg">{eur(totalM)}/mo</span>
        {totalOnce > 0 && <> and <span className="font-mono text-fg">{eur(totalOnce)} once</span></>}.
        {" "}The AI only picks the questions; every amount comes from the sources shown.
      </div>
    </section>
  );
}
