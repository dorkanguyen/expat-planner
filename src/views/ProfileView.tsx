"use client";
import { askProfile, type ProfileInput } from "@/lib/ai/profileClient";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BadgeCheck, CircleAlert, FileUp, Home, RotateCcw, Search, SlidersHorizontal, Sparkles, Undo2 } from "lucide-react";
import { useApp } from "@/components/AppState";
import { CityCombo } from "@/components/MapControls";
import { Modal } from "@/components/ui";
import { WhatMatters } from "@/components/WhatMatters";
import { AREA_PRESETS, AREAS, areaWeight } from "@/lib/life";
import { DEFAULT_PROFILE, devLabel, EDUCATION, EXAMPLES, isMastersOrUp, type Profile } from "@/lib/sim/profile";
import { FX_EUR_HUF, LIVE_CITIES, type LiveCityId } from "@/lib/data/cities";
import { avgGross, BASE_M2, grossFor, householdScale, partnerGrossFor, SCENARIOS, SPEND_CATS, type SpendCat } from "@/lib/sim/engine";
import { eur, huf } from "@/lib/ui/format";
import { NATIONALITIES, nationalityOf, rightToWork, shortVisit } from "@/lib/visa";
import type { Citation } from "@/lib/facts";

/* ───── profile money: stored in HUF, shown in EUR for non-Hungarian homes ───── */
function useMoney() {
  const { profile } = useApp();
  const hu = profile.home === "budapest";
  return {
    hu,
    unit: hu ? "HUF" : "€",
    show: (hufV: number) => Math.round(hu ? hufV : hufV / FX_EUR_HUF),
    store: (v: number) => (hu ? v : v * FX_EUR_HUF),
    fromEur: (e: number) => Math.round(hu ? e * FX_EUR_HUF : e),
    fmt: (e: number) => (hu ? huf(Math.round((e * FX_EUR_HUF) / 1000) * 1000) : eur(e)),
  };
}

/** Field names shown in the "AI changed …" bar, keyed by the profile fields they cover. */
const FIELD_NAMES: [keyof Profile, string][] = [
  ["age", "Age"], ["nationality", "Citizenship"], ["education", "Education"], ["children", "Children"],
  ["partner", "Partner"], ["partnerHufGross", "Partner’s salary"],
  ["occupationLabel", "Job"], ["level", "Experience"], ["huGrossMonthly", "Salary"], ["savingsHuf", "Savings"],
  ["housing", "Home"], ["flatM2", "Flat size"], ["huRentMonthly", "Rent"], ["english", "English"], ["german", "German"],
  ["tripsPerYear", "Trips home"], ["targetCity", "Destination"], ["offers", "Job offer"], ["hasWorkPermit", "Work permit"],
];

type Patch = Partial<Profile>;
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

  const [mattersOpen, setMattersOpen] = useState(false);
  const avgMonthly = avgGross(profile.home, profile) / 12;
  const avgRent = (home.cost.rent / BASE_M2) * profile.flatM2;
  const work = rightToWork(profile);
  const visit = shortVisit(profile, profile.targetCity);
  const nat = nationalityOf(profile);
  const there = LIVE_CITIES[profile.targetCity];

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3 pr-12 md:pr-14">
        <div className="min-w-0">
          <span className="label">Profile</span>
          <h1 className="mt-1.5 text-[26px] font-semibold leading-[1.05] tracking-[-0.025em] md:text-[34px]">This is you. Or close to it.</h1>
          <p className="mt-1.5 text-[14px] text-fg-2">We start from a typical person {home.inName}. Change anything by hand, or let the AI read your CV.</p>
        </div>
        {changedNames.length > 0 ? (
          <div className="pop-in flex max-w-[560px] flex-wrap items-center gap-x-3 gap-y-2 rounded-[16px] border border-acc/35 bg-acc/[0.05] px-3.5 py-2">
            <p className="min-w-0 flex-1 text-[13px] leading-snug"><b>The AI changed {changedNames.length}:</b> <span className="text-fg-2">{changedNames.join(", ")}</span></p>
            {undo && <button type="button" onClick={() => { setProfile(undo); setUndo(null); setChanged(new Set()); }} className="btn-ghost h-9"><Undo2 size={14} aria-hidden />Undo</button>}
            <button type="button" onClick={() => { setChanged(new Set()); setUndo(null); }} className="btn-acc h-9">Keep</button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => { setProfile({ ...DEFAULT_PROFILE, home: profile.home, targetCity: profile.targetCity }); setChanged(new Set()); setUndo(null); setProfileSource("demo"); }}
              className="btn-ghost"><RotateCcw size={15} aria-hidden />Typical person</button>
          </div>
        )}
      </header>
      <Modal open={mattersOpen} onClose={() => setMattersOpen(false)} title="What matters to you" width={420}>
        <WhatMatters hideTitle />
        <p className="mt-2 text-[12.5px] text-dim">The same setting as on the Ranking tab: change it here or there, it changes everywhere.</p>
      </Modal>

      <div className="grid gap-4 lg:grid-cols-[330px_minmax(0,1fr)] lg:items-stretch">
        <AiCard onResult={applyAi} questions={changedNames.length > 0 ? questions : []} />

        <section aria-label="Your details" className="grid grid-cols-2 content-start gap-2 md:grid-cols-4">
          <div className="glass relative z-20 col-span-2 rounded-[16px]">
            <CityCombo label="From" icon={Home} value={profile.home} placeholder="Start typing…"
              onPick={(id) => id && set({ home: id, targetCity: id === profile.targetCity ? (id === "vienna" ? "budapest" : "vienna") : profile.targetCity })} />
          </div>
          <div className={`glass relative z-10 col-span-2 rounded-[16px] ${hot("targetCity") ? "ring-1 ring-acc" : ""}`}>
            <CityCombo label="To" icon={Search} value={profile.targetCity} exclude={profile.home} placeholder="Start typing…"
              onPick={(id) => { if (id) { set({ targetCity: id }); setCity(id); } }} />
          </div>

          <Card label="What matters to you" hot={false} title="Your priorities for the life score: the same setting as on the Ranking tab">
            <button type="button" onClick={() => setMattersOpen(true)} className="flex items-center gap-1.5 text-left text-[15px] font-semibold text-fg hover:text-acc">
              <SlidersHorizontal size={14} className="shrink-0 text-acc" aria-hidden />
              <span className="truncate">{AREA_PRESETS.find(([, w]) => AREAS.every(([g]) => w[g] === areaWeight(profile, g)))?.[0] ?? "Custom"}</span>
              <span className="shrink-0 text-[12px] font-normal text-acc">· change</span>
            </button>
          </Card>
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
          <Card label="Home" hot={hot("housing")}>
            <Select value={profile.housing} onChange={(v) => set({ housing: v as Profile["housing"] })} aria="Home" options={[["rent", "Renting"], ["own", "Own flat"]]} />
          </Card>
          <Card label="Flat size (m²)" hot={hot("flatM2")}>
            <NumInput value={profile.flatM2} max={250} aria="Flat size in square metres" onChange={(v) => set({ flatM2: v })} />
          </Card>
          <Card label={`Rent / mo (${m.unit})`} hot={hot("huRentMonthly")} off={profile.housing !== "rent"}
            right={<AvgReset on={profile.housing === "rent" && profile.huRentMonthly > 0} onReset={() => set({ huRentMonthly: 0 })} />}>
            {profile.housing === "rent"
              ? <NumInput value={profile.huRentMonthly > 0 ? m.show(profile.huRentMonthly) : null} aria="Rent a month"
                  placeholder={`${m.fromEur(avgRent).toLocaleString("en-GB")} avg`} onChange={(v) => set({ huRentMonthly: v > 0 ? m.store(v) : 0 })} />
              : <span className="text-[15px] text-faint">you own it</span>}
          </Card>

          <SpendFields />

          <Card label="Trips home / year" hot={hot("tripsPerYear")}>
            <NumInput value={profile.tripsPerYear} max={52} aria="Trips home a year" onChange={(v) => set({ tripsPerYear: v })} />
          </Card>
          <div className={`col-span-2 flex items-center gap-3 rounded-[14px] border px-3.5 py-2.5 md:col-span-2 ${work.ok ? "border-acc/30 bg-acc/[0.04]" : "border-behind/40 bg-behind/[0.06]"} ${hot("hasWorkPermit") ? "ring-1 ring-acc" : ""}`}>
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
    <section aria-label="Fill in your profile with AI"
      className="flex flex-col gap-3 rounded-[22px] border border-acc/40 bg-[linear-gradient(160deg,rgba(200,255,46,0.08),rgba(200,255,46,0.01)_55%)] p-4 md:p-5">
      <span className="flex items-center gap-2 text-[12.5px] font-semibold text-acc"><Sparkles size={15} aria-hidden />Fill it in with AI</span>
      <h2 className="text-[19px] font-semibold leading-[1.15] tracking-[-0.02em]">Drop your CV. The AI fills in your profile in seconds.</h2>

      <label
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) readFile(f); }}
        className={`flex min-h-[92px] cursor-pointer flex-col items-center justify-center gap-1 rounded-[16px] border-[1.5px] border-dashed px-4 text-center transition-colors ${
          over ? "border-acc bg-acc/[0.1]" : "border-acc/45 bg-acc/[0.03] hover:bg-acc/[0.06]"}`}>
        <FileUp size={24} strokeWidth={1.7} className={`text-acc ${busy === "cv" ? "animate-pulse" : ""}`} aria-hidden />
        <span className="text-[15px] font-semibold">{busy === "cv" ? "Reading your CV…" : "Drop your CV here"}</span>
        <span className="text-[11.5px] text-fg-2">PDF, image or text · up to {MAX_MB} MB · we don’t store it</span>
        <input ref={fileRef} type="file" accept=".pdf,.txt,.md,.png,.jpg,.jpeg,.webp,application/pdf,text/plain,image/png,image/jpeg,image/webp" className="sr-only" disabled={busy !== null}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) readFile(f); e.target.value = ""; }} />
      </label>

      <form onSubmit={(e) => { e.preventDefault(); if (sentence.trim()) call({ text: sentence }, "text"); }} className="flex flex-col gap-2">
        <label htmlFor="about" className="text-[12.5px] text-fg-2">Or describe yourself in a sentence or two</label>
        <div className="relative">
          <textarea id="about" rows={3} value={sentence} onChange={(e) => setSentence(e.target.value)}
            placeholder="e.g. 29, nurse, Hungarian, 2 kids, my husband earns 500k HUF, good English"
            className="w-full resize-none rounded-[12px] border border-edge bg-bg/70 px-3 pb-11 pt-2 text-[13px] leading-snug outline-none placeholder:text-faint focus:border-acc" />
          <button disabled={busy !== null} className="btn-acc absolute bottom-2 right-2 h-8 px-3.5 text-[13px]"><Sparkles size={14} aria-hidden />{busy === "text" ? "Reading…" : "Fill it in"}</button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-dim">Try:</span>
          {EXAMPLES.map((ex) => (
            <button key={ex.label} type="button" onClick={() => { setSentence(ex.text); call({ text: ex.text }, "text"); }} disabled={busy !== null}
              className="h-7 rounded-full border border-white/10 px-2.5 text-[11px] text-fg-2 transition-colors hover:border-white/25 hover:text-fg">{ex.label}</button>
          ))}
        </div>
      </form>

      <p role="status" aria-live="polite" className={`min-h-[18px] text-[12.5px] leading-snug ${msg?.tone === "err" ? "text-behind" : "text-fg-2"}`}>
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
