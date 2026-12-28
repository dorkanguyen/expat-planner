"use client";
import { askProfile, type ProfileInput } from "@/lib/ai/profileClient";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BadgeCheck, CircleAlert, FileUp, Home, RotateCcw, Search, Sparkles, Undo2 } from "lucide-react";
import { useApp } from "@/components/AppState";
import { CityCombo } from "@/components/MapControls";
import { Modal } from "@/components/ui";
import { WhatMatters } from "@/components/WhatMatters";
import { DEFAULT_PROFILE, devLabel, EDUCATION, EXAMPLES, isMastersOrUp, type Profile } from "@/lib/sim/profile";
import { FX_EUR_HUF, LIVE_CITIES, type LiveCityId } from "@/lib/data/cities";
import { avgGross, avgRent, BASE_M2, flatPrice, grossFor, homeFlatIncome, householdScale, MORTGAGE, partnerGrossFor, rentalTaxShare, SCENARIOS, SPEND_CATS, upkeepMonthly, type SpendCat } from "@/lib/sim/engine";
import { eur } from "@/lib/ui/format";
import { NATIONALITIES, nationalityOf, rightToWork, shortVisit } from "@/lib/visa";
import { cite, fact, type Citation } from "@/lib/facts";

/* ───── profile money: stored in HUF, entered and shown in euros (for now the whole app is in €) ───── */
function useMoney() {
  return {
    unit: "€",
    show: (hufV: number) => Math.round(hufV / FX_EUR_HUF),
    store: (v: number) => v * FX_EUR_HUF,
    fromEur: (e: number) => Math.round(e),
    fmt: (e: number) => eur(e),
  };
}

/** Field names shown in the "AI changed …" bar, keyed by the profile fields they cover. */
const FIELD_NAMES: [keyof Profile, string][] = [
  ["age", "Age"], ["nationality", "Citizenship"], ["education", "Education"], ["children", "Children"],
  ["partner", "Partner"], ["partnerHufGross", "Partner’s salary"],
  ["occupationLabel", "Job"], ["level", "Experience"], ["huGrossMonthly", "Salary"], ["savingsHuf", "Savings"],
  ["homeNow", "Home now"], ["homeM2", "Home size"], ["huRentMonthly", "Rent"], ["housing", "Home there"], ["flatM2", "Size there"], ["english", "English"], ["german", "German"],
  ["tripsPerYear", "Trips home"], ["targetCity", "Destination"], ["offers", "Job offer"], ["hasWorkPermit", "Work permit"],
];

type Patch = Partial<Profile>;

/** The fields come in tabs so the profile fits the half-screen panel; the keys mark a tab whose fields the AI changed. */
type Section = "you" | "work" | "matters" | "home" | "costs";
const SECTIONS: [Section, string, (keyof Profile)[]][] = [
  ["you", "You", ["targetCity", "age", "nationality", "education", "children", "isMother", "partner", "partnerHufGross", "english", "german"]],
  ["work", "Work & pay", ["occupation", "occupationLabel", "level", "huGrossMonthly", "salaryAuto", "offers", "savingsHuf", "hasWorkPermit"]],
  ["matters", "What matters", ["weights"]],
  ["home", "Home", ["homeNow", "homeM2", "huRentMonthly", "homePlan", "housing", "flatM2", "buyWith"]],
  ["costs", "Costs", ["spend", "tripsPerYear"]],
];
interface AiResult { patch: Patch; questions: string[]; source: "ai" | "fallback" }

export function ProfileView() {
  const { profile, setProfile, patchProfile, setProfileSource, setCity, setQuestions, questions } = useApp();
  const m = useMoney();
  const [changed, setChanged] = useState<Set<keyof Profile>>(new Set());
  const [undo, setUndo] = useState<Profile | null>(null);
  const home = LIVE_CITIES[profile.home];
  const set = (p: Patch) => { patchProfile(p); setProfileSource("manual"); };
  const hot = (...keys: (keyof Profile)[]) => keys.some((k) => changed.has(k));

  // the AI call can take a while: apply its answer to the profile as it is then, not as it was when asked
  const latest = useRef(profile);
  useEffect(() => { latest.current = profile; }, [profile]);
  const applyAi = ({ patch, questions, source }: AiResult) => {
    const profile = latest.current;
    const next: Profile = { ...profile, ...patch, offers: patch.offers ? { ...profile.offers, ...patch.offers } : profile.offers };
    if (next.targetCity === next.home) next.targetCity = profile.targetCity;
    const diff = (Object.keys(patch) as (keyof Profile)[]).filter((k) => JSON.stringify(profile[k]) !== JSON.stringify(next[k]));
    setUndo(profile);
    setChanged(new Set(diff));
    setProfile(next);
    setProfileSource(source);
    setQuestions(questions);
    if (patch.targetCity) setCity(next.targetCity);
  };
  const changedNames = FIELD_NAMES.filter(([k]) => changed.has(k)).map(([, n]) => n);

  const [sec, setSec] = useState<Section>("you");
  const avgMonthly = avgGross(profile.home, profile) / 12;
  const work = rightToWork(profile);
  const visit = shortVisit(profile, profile.targetCity);
  const nat = nationalityOf(profile);
  const there = LIVE_CITIES[profile.targetCity];

  return (
    <div className="flex flex-col gap-3">
      <header className="flex flex-wrap items-end justify-between gap-3 pr-12">
        <div className="min-w-0">
          <span className="label">Profile</span>
          <h1 className="mt-1 text-[24px] font-semibold leading-[1.1] tracking-[-0.02em]">This is you. Or close to it.</h1>
          <p className="mt-1 text-[13px] leading-snug text-fg-2">We start from a typical person {home.inName}. Change anything by hand, or let the AI read your CV.</p>
        </div>
        {changedNames.length > 0 ? (
          <div className="pop-in flex max-w-[560px] flex-wrap items-center gap-x-3 gap-y-2 rounded-[16px] border border-acc/35 bg-acc/[0.05] px-3.5 py-2">
            <p className="min-w-0 flex-1 text-[13px] leading-snug"><b>The AI changed {changedNames.length}:</b> <span className="text-fg-2">{changedNames.join(", ")}</span></p>
            {undo && <button type="button" onClick={() => { setProfile(undo); setUndo(null); setChanged(new Set()); }} className="btn-ghost h-9"><Undo2 size={14} aria-hidden />Undo</button>}
            <button type="button" onClick={() => { setChanged(new Set()); setUndo(null); }} className="btn-acc h-9">Keep</button>
          </div>
        ) : null}
      </header>

      <AiCard onResult={applyAi} questions={changedNames.length > 0 ? questions : []} />

      <div className="flex flex-wrap items-center justify-between gap-2">
      <div role="tablist" aria-label="Profile sections" className="flex gap-1 rounded-full bg-panel-2 p-1">
        {SECTIONS.map(([id, label, keys]) => (
          <button key={id} type="button" role="tab" aria-selected={sec === id} onClick={() => setSec(id)}
            className={`flex h-8 items-center gap-1.5 rounded-full px-4 text-[13px] transition-colors ${sec === id ? "bg-fg font-semibold text-bg" : "text-fg-2 hover:text-fg"}`}>
            {label}
            {sec !== id && hot(...keys) && <span className="h-2 w-2 rounded-full bg-acc" aria-label="has fields changed by the AI" />}
          </button>
        ))}
      </div>
        {changedNames.length === 0 && (
          <button type="button" onClick={() => { setProfile({ ...DEFAULT_PROFILE, home: profile.home, targetCity: profile.targetCity }); setChanged(new Set()); setUndo(null); setProfileSource("demo"); }}
            className="btn-ghost h-9 px-3.5 text-[13px]"><RotateCcw size={14} aria-hidden />Typical person</button>
        )}
      </div>

      {sec === "matters" && (
        <section aria-label="What matters to you" className="rounded-[16px] border border-white/[0.07] bg-white/[0.025] p-4">
          <WhatMatters compact />
          <p className="mt-2 text-[12.5px] text-dim">Sets the order on the Ranking tab and the map’s Overall life view. The same setting as on the Ranking tab.</p>
        </section>
      )}
      {sec === "home" && <HomeSection hot={hot} set={set} />}

      <div hidden={sec === "matters" || sec === "home"}>
        <section aria-label="Your details" className="grid grid-cols-2 content-start gap-2 md:grid-cols-3">
          {sec === "you" && <>
          <div className="glass relative z-20 col-span-2 rounded-[16px] md:col-span-1 lg:hidden">
            <CityCombo label="From" icon={Home} value={profile.home} placeholder="Start typing…"
              onPick={(id) => id && set({ home: id, targetCity: id === profile.targetCity ? (id === "vienna" ? "budapest" : "vienna") : profile.targetCity })} />
          </div>
          <div className={`glass relative z-10 col-span-2 rounded-[16px] md:col-span-1 lg:hidden ${hot("targetCity") ? "ring-1 ring-acc" : ""}`}>
            <CityCombo label="To" icon={Search} value={profile.targetCity} exclude={profile.home} placeholder="Start typing…"
              onPick={(id) => { if (id) { set({ targetCity: id }); setCity(id); } }} />
          </div>

          <Card label="Age" hot={hot("age")}>
            <NumInput value={profile.age} max={80} onChange={(v) => set({ age: v })} aria="Age" />
          </Card>
          <Card label="Citizenship" hot={hot("nationality")}>
            <Select value={nat} onChange={(v) => set({ nationality: v === home.country ? "" : v })} aria="Citizenship" options={NATIONALITIES.map((n) => [n, n])} />
          </Card>
          <Card label="Highest education" hot={hot("education")}>
            <Select value={profile.education} onChange={(v) => set({ education: v as Profile["education"], hasMasters: isMastersOrUp(v as Profile["education"]) })} aria="Highest education" options={EDUCATION} />
          </Card>
          <Card label="Children" hot={hot("children", "isMother")}
            right={profile.children > 0 && profile.home === "budapest" ? (
              <label className="flex items-center gap-1 text-[11px]" title="Hungarian tax relief for mothers">
                <input type="checkbox" checked={profile.isMother} onChange={(e) => set({ isMother: e.target.checked })} className="h-3.5 w-3.5 accent-[var(--color-acc)]" />mum
              </label>
            ) : null}>
            <Select value={String(Math.min(profile.children, 4))} onChange={(v) => set({ children: Number(v), isMother: Number(v) ? profile.isMother : false })} aria="Children"
              options={[["0", "None"], ["1", "1"], ["2", "2"], ["3", "3"], ["4", "4 or more"]]} />
          </Card>

          <Card label="Partner" hot={hot("partner")}>
            <Select value={profile.partner ? "yes" : "no"} onChange={(v) => set({ partner: v === "yes" })} aria="Partner"
              options={[["no", "Moving alone"], ["yes", "With a partner"]]} />
          </Card>
          <Card label={`Partner’s gross / mo (${m.unit})`} hot={hot("partnerHufGross")} off={!profile.partner}
            title={profile.partner && profile.partnerHufGross > 0 ? `${there.inName} we assume the same job at local pay: about ${m.fmt(partnerGrossFor(profile.targetCity, profile, SCENARIOS.real) / 12)} a month` : undefined}>
            {profile.partner
              ? <NumInput value={profile.partnerHufGross > 0 ? m.show(profile.partnerHufGross) : null} aria="Partner’s gross salary a month" placeholder="0 = not working" onChange={(v) => set({ partnerHufGross: m.store(v) })} />
              : <span className="text-[15px] text-faint">no partner</span>}
          </Card>
          {(["english", "german"] as const).map((lang) => (
            <Card key={lang} label={lang === "english" ? "English" : "German"} hot={hot(lang)}>
              <Select value={profile[lang]} onChange={(v) => set({ [lang]: v } as Patch)} aria={lang === "english" ? "English level" : "German level"}
                options={[["none", "None"], ["basic", "Basic (A2–B1)"], ["good", "Good (B2+)"]]} />
            </Card>
          ))}
          </>}

          {sec === "work" && <>
          <Card label="Job" hot={hot("occupation", "occupationLabel")}
            right={<label className="flex items-center gap-1 text-[11px]" title="Use software developer salary data">
              <input type="checkbox" checked={profile.occupation === "dev"} className="h-3.5 w-3.5 accent-[var(--color-acc)]"
                onChange={(e) => set(e.target.checked ? { occupation: "dev", occupationLabel: devLabel(profile.level) } : { occupation: "other", occupationLabel: "average employee" })} />dev
            </label>}>
            <input value={profile.occupationLabel} aria-label="Job title" placeholder="e.g. nurse" onChange={(e) => set({ occupationLabel: e.target.value })} className={INPUT} />
          </Card>
          <Card label="Experience" hot={hot("level")}>
            <Select value={profile.level} aria="Experience"
              onChange={(v) => { const level = v as Profile["level"]; set({ level, occupationLabel: profile.occupation === "dev" ? devLabel(level) : profile.occupationLabel }); }}
              options={[["junior", "Junior · 0–2 yrs"], ["mid", "Mid · 3–5 yrs"], ["senior", "Senior · 6+ yrs"]]} />
          </Card>
          <Card label={`Gross / mo (${m.unit})`} hot={hot("huGrossMonthly", "salaryAuto")} right={<AvgReset on={!profile.salaryAuto} onReset={() => set({ salaryAuto: true })} />}>
            <NumInput value={profile.salaryAuto ? null : m.show(profile.huGrossMonthly)} aria="Gross salary a month"
              placeholder={`${m.fromEur(avgMonthly).toLocaleString("en-GB")} avg`}
              onChange={(v) => set(v > 0 ? { salaryAuto: false, huGrossMonthly: m.store(v) } : { salaryAuto: true })} />
          </Card>
          <OfferCard id={profile.targetCity} hot={hot("offers")} />

          <Card label={`Savings (${m.unit})`} hot={hot("savingsHuf")}>
            <NumInput value={m.show(profile.savingsHuf)} aria="Savings" onChange={(v) => set({ savingsHuf: m.store(v) })} />
          </Card>
          </>}

          {sec === "costs" && <>
          <SpendFields />
          <Card label="Trips home / year" hot={hot("tripsPerYear")}>
            <NumInput value={profile.tripsPerYear} max={52} aria="Trips home a year" onChange={(v) => set({ tripsPerYear: v })} />
          </Card>
          </>}

          {sec === "work" && (
          <div className={`col-span-2 flex items-center gap-3 rounded-[14px] border px-3.5 py-2.5 md:col-span-3 ${work.ok ? "border-acc/30 bg-acc/[0.04]" : "border-behind/40 bg-behind/[0.06]"} ${hot("hasWorkPermit") ? "ring-1 ring-acc" : ""}`}>
            {work.ok ? <BadgeCheck size={20} className="shrink-0 text-acc" aria-hidden /> : <CircleAlert size={20} className="shrink-0 text-behind" aria-hidden />}
            <div className="min-w-0 flex-1">
              <p className="text-[13px] leading-snug" title="A quick guide, not legal advice. Check the official immigration site before you move.">
                <b>Right to work {there.inName}:</b> {work.text}
              </p>
              {work.sources.map((c) => <SourceLine key={c.url + c.label} c={c} />)}
              {visit && (
                <p className="mt-1 text-[12px] leading-snug text-fg-2">
                  {visit.text} <SourceLine c={visit.source} inline note={visit.note} />
                </p>
              )}
              {(work.kind === "visa" || work.kind === "permit") && (
                <label className="mt-1 flex items-center gap-1.5 text-[12px] text-fg-2">
                  <input type="checkbox" checked={profile.hasWorkPermit} onChange={(e) => set({ hasWorkPermit: e.target.checked })} className="h-3.5 w-3.5 accent-[var(--color-acc)]" />
                  I already have a work permit there
                </label>
              )}
            </div>
          </div>
          )}
        </section>
      </div>

    </div>
  );
}

/* ───────────── The AI card: drop a CV, or describe yourself ───────────── */

const MAX_MB = 3;

function AiCard({ onResult, questions }: { onResult: (r: AiResult) => void; questions: string[] }) {
  const { sentence, setSentence } = useApp();
  const [busy, setBusy] = useState<null | "cv" | "text">(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [over, setOver] = useState(false);
  const [describing, setDescribing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const call = async (input: ProfileInput, kind: "cv" | "text") => {
    setBusy(kind); setMsg(null);
    try {
      const j = await askProfile(input);
      if (j.error && Object.keys(j.patch).length === 0) throw new Error(j.error);
      onResult(j as AiResult);
      const n = Object.keys(j.patch ?? {}).length;
      setMsg({ tone: "ok", text: j.error ? j.error : n === 0 ? "Nothing new found. Fill in the fields by hand." : j.source === "ai" ? "Done. Check the highlighted fields." : "Filled in without AI (no key set). Check the highlighted fields." });
    } catch (e) {
      setMsg({ tone: "err", text: e instanceof Error ? e.message : "Something went wrong." });
    } finally {
      setBusy(null);
    }
  };

  const readFile = (f: File) => {
    const name = f.name.toLowerCase();
    if (/\.(docx?|odt|pages)$/.test(name)) return setMsg({ tone: "err", text: "Please save your CV as a PDF first, then drop it here." });
    const ok = f.type === "application/pdf" || name.endsWith(".pdf") || f.type.startsWith("text/") || /\.(txt|md)$/.test(name) || /^image\/(png|jpeg|webp)$/.test(f.type);
    if (!ok) return setMsg({ tone: "err", text: "Use a PDF, an image or a plain text file." });
    if (f.size > MAX_MB * 1024 * 1024) return setMsg({ tone: "err", text: `The file is over ${MAX_MB} MB.` });
    call({ file: f }, "cv");
  };

  return (
    // a strip, not a column: the profile has to fit the right half of the screen
    <section aria-label="Fill in your profile with AI"
      className="flex flex-col gap-2 rounded-[16px] border border-acc/40 bg-[linear-gradient(160deg,rgba(200,255,46,0.08),rgba(200,255,46,0.01)_55%)] px-3.5 py-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <label
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) readFile(f); }}
          className={`-m-1 flex min-w-0 flex-1 basis-[300px] cursor-pointer items-center gap-3 rounded-[12px] border-[1.5px] border-dashed p-1 pl-2.5 transition-colors ${
            over ? "border-acc bg-acc/[0.1]" : "border-transparent hover:bg-acc/[0.04]"}`}>
          <FileUp size={22} strokeWidth={1.7} className={`shrink-0 text-acc ${busy === "cv" ? "animate-pulse" : ""}`} aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-semibold leading-tight">{busy === "cv" ? "Reading your CV…" : "Drop your CV. The AI fills in your profile in seconds."}</span>
            <span className="block text-[11.5px] text-fg-2">PDF, image or text · up to {MAX_MB} MB · we don’t store it</span>
          </span>
          <span className="btn-acc h-9 shrink-0 px-3.5 text-[13px]">Choose a file</span>
          <input ref={fileRef} type="file" accept=".pdf,.txt,.md,.png,.jpg,.jpeg,.webp,application/pdf,text/plain,image/png,image/jpeg,image/webp" className="sr-only" disabled={busy !== null}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) readFile(f); e.target.value = ""; }} />
        </label>
        <button type="button" aria-expanded={describing} onClick={() => setDescribing((d) => !d)} className="btn-ghost h-9 shrink-0 px-3.5 text-[13px]">
          <Sparkles size={14} aria-hidden />{describing ? "Hide" : "Or describe yourself"}
        </button>
      </div>

      {describing && (
        <form onSubmit={(e) => { e.preventDefault(); if (sentence.trim()) call({ text: sentence }, "text"); }} className="flex flex-col gap-1.5">
          <div className="flex gap-2">
            <label htmlFor="about" className="sr-only">Describe yourself in a sentence or two</label>
            <input id="about" autoFocus value={sentence} onChange={(e) => setSentence(e.target.value)}
              placeholder="e.g. 29, nurse, Hungarian, 2 kids, my husband earns €1,400 a month, good English"
              className="h-9 min-w-0 flex-1 rounded-[12px] border border-edge bg-bg/70 px-3 text-[13px] outline-none placeholder:text-faint focus:border-acc" />
            <button disabled={busy !== null} className="btn-acc h-9 shrink-0 px-3.5 text-[13px]"><Sparkles size={14} aria-hidden />{busy === "text" ? "Reading…" : "Fill it in"}</button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-dim">Try:</span>
            {EXAMPLES.map((ex) => (
              <button key={ex.label} type="button" onClick={() => { setSentence(ex.text); call({ text: ex.text }, "text"); }} disabled={busy !== null}
                className="h-7 rounded-full border border-white/10 px-2.5 text-[11px] text-fg-2 transition-colors hover:border-white/25 hover:text-fg">{ex.label}</button>
            ))}
          </div>
        </form>
      )}

      {/* always there, so screen readers announce the result; takes no room while empty */}
      <p role="status" aria-live="polite" className={msg || questions.length > 0 ? `text-[12.5px] leading-snug ${msg?.tone === "err" ? "text-behind" : "text-fg-2"}` : "sr-only"}>
        {msg?.text}{questions.length > 0 && <> <b className="text-fg">Worth adding:</b> {questions.join(" ")}</>}
      </p>
    </section>
  );
}

/* ───────────── Fields ───────────── */

const INPUT = "w-full min-w-0 bg-transparent text-[16px] font-semibold tracking-tight text-fg outline-none placeholder:text-[13.5px] placeholder:font-normal placeholder:text-faint";

function Card({ label, hot, right, off = false, title, children }: {
  label: string; hot: boolean; right?: ReactNode; off?: boolean; title?: string; children: ReactNode;
}) {
  return (
    <div title={title} className={`flex min-h-[54px] min-w-0 flex-col justify-center gap-0 rounded-[14px] border px-3 py-1.5 transition-colors ${
      hot ? "border-acc/60 bg-acc/[0.06]" : off ? "border-white/[0.04] bg-transparent" : "border-white/[0.07] bg-white/[0.025] focus-within:border-white/20"}`}>
      <span className="flex items-center justify-between gap-2 text-[11.5px] text-fg-2">
        <span className="truncate">{label}</span>
        <span className="flex shrink-0 items-center gap-2">{right}{hot && <span className="h-2 w-2 rounded-full bg-acc" aria-label="changed by the AI" />}</span>
      </span>
      {children}
    </div>
  );
}

function NumInput({ value, onChange, max, placeholder, aria }: {
  value: number | null; onChange: (v: number) => void; max?: number; placeholder?: string; aria: string;
}) {
  // a text field, so big amounts show thousands separators
  return (
    <input type="text" inputMode="numeric" value={value === null ? "" : value.toLocaleString("en-GB")} placeholder={placeholder} aria-label={aria}
      onChange={(e) => {
        const digits = e.target.value.replace(/[^\d]/g, "");
        const v = digits ? Number(digits) : 0;
        onChange(max ? Math.min(max, v) : v);
      }}
      className={INPUT} />
  );
}

function Select({ value, onChange, options, aria }: { value: string; onChange: (v: string) => void; options: readonly (readonly [string, string])[]; aria: string }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={aria}
      className={`${INPUT} cursor-pointer appearance-none [&>option]:bg-panel [&>option]:text-[15px]`}>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}

function OfferCard({ id, hot }: { id: LiveCityId; hot: boolean }) {
  const { profile, patchProfile, setProfileSource } = useApp();
  const est = grossFor(id, { ...profile, offers: {} }, SCENARIOS.real).gross;
  return (
    <Card label={`Offer ${LIVE_CITIES[id].inName} (€/yr)`} hot={hot} title="A concrete job offer, annual gross">
      <NumInput value={profile.offers[id] ?? null} aria={`${LIVE_CITIES[id].name} annual gross offer`}
        placeholder={`${Math.round(est).toLocaleString("en-GB")} est.`}
        onChange={(v) => {
          const offers = { ...profile.offers };
          if (v > 0) offers[id] = v; else delete offers[id];
          patchProfile({ offers }); setProfileSource("manual");
        }} />
    </Card>
  );
}

const SPEND_LABEL: Record<SpendCat, string> = { food: "Groceries", transport: "Transport", fun: "Going out", other: "Other spending" };

/** Monthly spending, one card per category. Empty = the average basket at home, grown for the household. */
function SpendFields() {
  const { profile, patchProfile, setProfileSource } = useApp();
  const m = useMoney();
  const home = LIVE_CITIES[profile.home];
  const scale = householdScale(profile);
  const setSpend = (cat: SpendCat, v: number | null) => {
    const sp = { ...profile.spend };
    if (v === null) delete sp[cat]; else sp[cat] = m.store(v);
    patchProfile({ spend: sp }); setProfileSource("manual");
  };
  return (
    <>
      {SPEND_CATS.map((cat) => {
        const own = profile.spend[cat];
        return (
          <Card key={cat} label={`${SPEND_LABEL[cat]} / mo (${m.unit})`} hot={false} right={<AvgReset on={own != null} onReset={() => setSpend(cat, null)} />}
            title={`Leave it empty for the average ${home.inName}, sized for your household`}>
            <NumInput value={own != null ? m.show(own) : null} aria={`${SPEND_LABEL[cat]} a month`}
              placeholder={`${m.fromEur(home.cost[cat] * scale).toLocaleString("en-GB")} avg`}
              onChange={(v) => setSpend(cat, v > 0 ? v : null)} />
          </Card>
        );
      })}
    </>
  );
}

function AvgReset({ on, onReset }: { on: boolean; onReset: () => void }) {
  if (!on) return null;
  return <button type="button" onClick={onReset} title="Back to the average" className="font-mono text-[10.5px] text-acc hover:underline">avg</button>;
}

/** "Source: <publisher>, checked <date>" with a link; unverified sources are labelled. See docs/SOURCING.md. */
function SourceLine({ c, inline, note }: { c: Citation; inline?: boolean; note?: string }) {
  const body = (
    <>
      Source: <a href={c.url} target="_blank" rel="noopener noreferrer" className="underline decoration-white/25 underline-offset-2 hover:text-fg">{c.label}</a>, checked {c.checked}
      {c.status === "unverified" && <span className="text-behind" title={note}> · unverified</span>}
    </>
  );
  return inline ? <span className="text-[11px] text-dim">({body})</span> : <p className="mt-0.5 text-[11px] leading-snug text-dim">{body}</p>;
}

/* ───────────── Home: your home now and the home you want there ───────────── */

function Seg<T extends string>({ value, options, onChange, aria, small }: {
  value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; aria: string; small?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={aria} className="grid gap-1 rounded-full bg-bg p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
          className={`rounded-full px-2 transition-colors duration-150 ease-out ${small ? "h-7 text-[12px]" : "h-8 text-[13px]"} ${value === v ? "bg-fg font-semibold text-bg" : "text-fg-2 hover:text-fg"}`}>{l}</button>
      ))}
    </div>
  );
}

function HomeBox({ title, city, hot, children, onDetails }: { title: string; city: string; hot: boolean; children: ReactNode; onDetails: () => void }) {
  return (
    <section aria-label={title} className={`flex min-w-0 flex-col gap-2 rounded-[18px] border bg-white/[0.025] p-3 ${hot ? "border-acc/60" : "border-white/[0.07]"}`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="min-w-0 truncate text-[15px] font-semibold">{title} <span className="text-[13px] font-normal text-dim">· {city}</span></h2>
        <button type="button" onClick={onDetails} aria-haspopup="dialog"
          className="shrink-0 rounded-full border border-edge px-2.5 py-1 text-[12px] text-fg-2 transition-colors duration-150 ease-out hover:border-white/30 hover:text-fg">Details →</button>
      </div>
      {children}
    </section>
  );
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 text-[13px] text-fg-2">
      <span className="shrink-0">{label}</span>
      <span className="w-[110px] rounded-[10px] border border-edge bg-bg px-2.5 py-0.5">{children}</span>
    </div>
  );
}

function Big({ label, value, unit, sub, tone }: { label: string; value: string; unit?: string; sub?: ReactNode; tone?: "good" | "bad" }) {
  return (
    <div className="rounded-[14px] border border-white/[0.06] bg-bg px-3 py-1.5">
      <p className="text-[12px] text-fg-2">{label}</p>
      <p className={`font-mono text-[22px] leading-tight tracking-[-0.02em] ${tone === "good" ? "text-acc" : tone === "bad" ? "text-behind" : "text-fg"}`}>
        {value}{unit && <span className="text-[12.5px] text-fg-2">{unit}</span>}
      </p>
      {sub && <p className="text-[12px] text-dim">{sub}</p>}
    </div>
  );
}

const pct = (x: number) => `${(Math.round(x * 1000) / 10).toLocaleString("en-GB")}%`;
/** Official flat price per m² of the city; an estimate when derived from the price per dwelling ÷ average floor area. */
const priceIsEstimate = (id: LiveCityId) => !!fact<{ derived?: unknown }>(`price:${id}`)?.value.derived;

function HomeSection({ hot, set }: { hot: (...k: (keyof Profile)[]) => boolean; set: (p: Patch) => void }) {
  const { profile: p } = useApp();
  const m = useMoney();
  const [info, setInfo] = useState<null | "now" | "there">(null);
  const home = LIVE_CITIES[p.home];

  // home now
  const rentNow = avgRent(p.home, p.homeM2);
  const flatIncome = homeFlatIncome(p);
  const taxShare = rentalTaxShare(p.home);
  const salePrice = flatPrice(p.home, p.homeM2);
  const upkeepNow = upkeepMonthly(p.home, salePrice);
  const saleTax = fact<{ rate: number; freeAfterYears: number }>(`sale-tax:${home.country}`);

  // home there: any city, so the box shows the rules, not one city's prices
  const buy = p.housing === "own", cash = buy && p.buyWith === "cash";

  const srcs = (ids: string[]) => ids.map((id) => fact(id)).filter((f): f is NonNullable<typeof f> => !!f).map(cite);
  const nowRows: [string, string][] = [
    [`Average rent ${home.inName}`, `${eur(home.cost.rent / BASE_M2)} / m² / month`],
    [`Flat price ${home.inName}`, `${eur(home.pricePerM2)} / m²${priceIsEstimate(p.home) ? " (estimate)" : ""}`],
    ...(p.homeNow === "own" && p.homePlan === "rentOut" ? [
      [`Rent for ${p.homeM2} m², before tax`, `${eur(rentNow)} / month`],
      [taxShare === null ? "Tax on rental income" : `Tax on rental income (${pct(taxShare)} of the rent)`, taxShare === null ? "no reliable data" : `−${eur(rentNow * taxShare)} / month`],
      ["Upkeep", `−${eur(upkeepNow)} / month`],
      ["You keep", taxShare === null ? "not counted" : `${eur(flatIncome)} / month`],
    ] as [string, string][] : []),
    ...(p.homeNow === "own" && p.homePlan === "sell" ? [
      [`Sale price, ${p.homeM2} m² × ${eur(home.pricePerM2)}`, eur(salePrice)],
      ["Tax on the sale", saleTax ? `none after ${saleTax.value.freeAfterYears} years; before: ${pct(saleTax.value.rate)} of the gain` : "no reliable data"],
    ] as [string, string][] : []),
  ];
  const thereRows: [string, string][] = !buy ? [
    ["Rent", "the city’s official average rent per m² × your size"],
    ["Deposit", "the country’s legal maximum, where there is one"],
  ] : [
    ["Price", "the city’s official price per m² × your size"],
    ["Purchase costs", "transfer tax, notary, agent: once, from savings"],
    ...(cash ? [["Paid", "all from your savings (and the sale of your flat)"], ["Not enough for a city?", "that city is counted with a mortgage"]] as [string, string][] : [
      ["Down payment", `${MORTGAGE.down * 100}% of the price, from savings`],
      ["Loan", `the rest, over ${MORTGAGE.years} years`],
      ["Interest rate", "the country’s average for new home loans (ECB)"],
      ["Counted as a cost", "interest and upkeep; the rest of the payment becomes your flat"],
    ] as [string, string][]),
  ];

  return (
    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
      <HomeBox title="Your home now" city={home.name} hot={hot("homeNow", "homeM2", "huRentMonthly")} onDetails={() => setInfo("now")}>
        <Seg aria="Your home now" value={p.homeNow} onChange={(v) => set({ homeNow: v })} options={[["rent", "Renting"], ["own", "I own it"]]} />
        <Line label="Size (m²)"><NumInput value={p.homeM2} max={250} aria="Size of your home now in square metres" onChange={(v) => set({ homeM2: v })} /></Line>
        {p.homeNow === "rent" ? (
          <Line label={`Rent / month (${m.unit})`}>
            <NumInput value={p.huRentMonthly > 0 ? m.show(p.huRentMonthly) : null} aria="Rent a month"
              placeholder={`${m.fromEur(rentNow).toLocaleString("en-GB")} avg`} onChange={(v) => set({ huRentMonthly: v > 0 ? m.store(v) : 0 })} />
          </Line>
        ) : (<>
          <Seg small aria="When you move" value={p.homePlan} onChange={(v) => set({ homePlan: v })} options={[["rentOut", "Rent it out"], ["sell", "Sell it"], ["keep", "Keep it"]]} />
          {p.homePlan === "rentOut" && (taxShare === null
            ? <p className="px-1 text-[12.5px] text-dim">No reliable data on the tax on rental income {home.inName}, so the rent is not counted yet.</p>
            : <Big label="Renting it out brings about" value={`+${eur(flatIncome)}`} unit=" / month" tone="good" />)}
          {p.homePlan === "sell" && <Big label="Selling it brings about" value={eur(salePrice)} sub="Counts as savings for buying there." />}
          {p.homePlan === "keep" && <p className="px-1 text-[12.5px] text-dim">Nothing is counted for it: it stays as it is, for example for family.</p>}
        </>)}
      </HomeBox>

      <HomeBox title="Your home there" city="any city" hot={hot("housing", "flatM2", "buyWith")} onDetails={() => setInfo("there")}>
        <Seg aria="Your home there" value={p.housing} onChange={(v) => set({ housing: v })} options={[["rent", "Rent"], ["own", "Buy"]]} />
        <Line label="Size you want (m²)"><NumInput value={p.flatM2} max={250} aria="Size of the home you want there in square metres" onChange={(v) => set({ flatM2: v })} /></Line>
        {buy && <Seg small aria="Pay with" value={p.buyWith} onChange={(v) => set({ buyWith: v })} options={[["mortgage", "Mortgage"], ["cash", "Savings"]]} />}
        <p className="px-1 text-[12.5px] leading-snug text-dim">
          {!buy ? "Every city is priced with its own official rent for this size: see it on the map or in the city card."
            : cash ? "Paid from your savings where they cover the city’s price; elsewhere it is counted with a mortgage."
            : `Every city is priced with its own flat price and interest rate: ${MORTGAGE.down * 100}% down, ${MORTGAGE.years} years.`}
        </p>
      </HomeBox>

      <Modal open={info !== null} onClose={() => setInfo(null)} width={520}
        title={info === "now" ? (p.homeNow === "own" ? { rentOut: "Renting out your flat", sell: "Selling your flat", keep: "Keeping your flat" }[p.homePlan] : `Housing ${home.inName}`)
          : !buy ? "Renting there" : cash ? "Buying with savings" : "Buying with a mortgage"}>
        <dl className="text-[14px]">
          {(info === "now" ? nowRows : thereRows).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 border-b border-white/[0.05] py-2">
              <dt className="text-fg-2">{k}</dt><dd className="text-right font-mono text-[13px] text-fg">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-[12.5px] leading-relaxed text-dim">
          {info === "now"
            ? p.homeNow === "own" && p.homePlan === "sell"
              ? "The sale price is the city’s average new-flat price for its size; an older flat may sell for less. It counts towards buying a flat there with savings. The results leave your home flat out of your wealth, so selling does not by itself make you richer; the sale tax is not deducted."
              : "Rent is the official average for the city, which you can replace with your own on the card. Upkeep is the national average household spending on repairs."
            : "This works the same for any city. Each city’s own numbers and sources are on the map and in its city card."}
        </p>
        <div className="mt-2">
          {srcs(info === "now"
            ? [`rent:${p.home}`, `price:${p.home}`, `rental-tax:${home.country}`, `sale-tax:${home.country}`, `upkeep:${home.country}`]
            : []
          ).map((c) => <SourceLine key={c.url + c.label} c={c} />)}
        </div>
      </Modal>
    </div>
  );
}
