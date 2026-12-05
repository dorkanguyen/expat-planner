"use client";
import { useRef, useState, type ReactNode } from "react";
import { BadgeCheck, CircleAlert, FileUp, Home, MapPin, RotateCcw, Search, Sparkles, Undo2 } from "lucide-react";
import { useApp } from "@/components/AppState";
import { CityCombo } from "@/components/MapControls";
import { DEFAULT_PROFILE, devLabel, EDUCATION, EXAMPLES, isMastersOrUp, type Profile } from "@/lib/sim/profile";
import { COST_CATS, FX_EUR_HUF, LIVE_CITIES, type LiveCityId } from "@/lib/data/cities";
import { avgGross, BASE_M2, grossFor, partnerGrossFor, SCENARIOS, SPEND_CATS, type SpendCat } from "@/lib/sim/engine";
import { eur, huf } from "@/lib/ui/format";
import { NATIONALITIES, nationalityOf, rightToWork } from "@/lib/visa";
import { WeightsEditor } from "@/components/Weights";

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

  const applyAi = ({ patch, questions, source }: AiResult) => {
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

  const avgMonthly = avgGross(profile.home, profile) / 12;
  const avgRent = (home.cost.rent / BASE_M2) * profile.flatM2;
  const work = rightToWork(profile);
  const nat = nationalityOf(profile);

  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-wrap items-end justify-between gap-4 pr-12 md:pr-0">
        <div className="max-w-[720px]">
          <span className="label">Profile</span>
          <h1 className="mt-2 text-[30px] font-semibold leading-[1.05] tracking-[-0.025em] md:text-[44px]">This is you. Or close to it.</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-fg-2 md:text-[16px]">
            We start from a typical person {home.inName}. Change anything by hand, or let the AI read your CV.
          </p>
        </div>
        <button type="button" onClick={() => { setProfile({ ...DEFAULT_PROFILE, home: profile.home, targetCity: profile.targetCity }); setChanged(new Set()); setUndo(null); setProfileSource("demo"); }}
          className="btn-ghost"><RotateCcw size={15} aria-hidden />Start from a typical person</button>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.3fr)] lg:items-start">
        <AiCard onResult={applyAi} />

        <section aria-label="Your details" className="flex flex-col gap-5">
          {changedNames.length > 0 && (
            <div className="pop-in flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-acc/35 bg-acc/[0.05] px-4 py-3">
              <p className="text-[14px]">
                <b>The AI changed {changedNames.length} {changedNames.length === 1 ? "field" : "fields"}:</b>{" "}
                <span className="text-fg-2">{changedNames.join(", ")}.</span>
              </p>
              <div className="flex gap-2">
                {undo && <button type="button" onClick={() => { setProfile(undo); setUndo(null); setChanged(new Set()); }} className="btn-ghost"><Undo2 size={15} aria-hidden />Undo</button>}
                <button type="button" onClick={() => { setChanged(new Set()); setUndo(null); }} className="btn-acc">Keep changes</button>
              </div>
            </div>
          )}
          {questions.length > 0 && changedNames.length > 0 && (
            <p className="text-[13.5px] text-fg-2"><b className="text-fg">Worth adding:</b> {questions.join(" ")}</p>
          )}

          <Group title="Your move">
            <Card label="From" hot={false}>
              <div className="glass relative z-20 rounded-[16px]">
                <CityCombo label="From" icon={Home} value={profile.home} placeholder="Start typing…"
                  onPick={(id) => id && set({ home: id, targetCity: id === profile.targetCity ? (id === "vienna" ? "budapest" : "vienna") : profile.targetCity })} />
              </div>
            </Card>
            <Card label="To" hot={hot("targetCity")}>
              <div className="glass relative z-10 rounded-[16px]">
                <CityCombo label="To" icon={Search} value={profile.targetCity} exclude={profile.home} placeholder="Start typing…"
                  onPick={(id) => { if (id) { set({ targetCity: id }); setCity(id); } }} />
              </div>
            </Card>
          </Group>

          <Group title="You">
            <Card label="Age" hot={hot("age")}>
              <NumInput value={profile.age} max={80} onChange={(v) => set({ age: v })} aria="Age" />
            </Card>
            <Card label="Citizenship" hot={hot("nationality")}>
              <Select value={nat} onChange={(v) => set({ nationality: v === home.country ? "" : v })} aria="Citizenship"
                options={NATIONALITIES.map((n) => [n, n])} />
            </Card>
            <Card label="Highest education" hot={hot("education")}>
              <Select value={profile.education} onChange={(v) => set({ education: v as Profile["education"], hasMasters: isMastersOrUp(v as Profile["education"]) })} aria="Highest education"
                options={EDUCATION} />
            </Card>
          </Group>

          <Group title="Family">
            <Card label="Children" hot={hot("children", "isMother")}>
              <Select value={String(Math.min(profile.children, 4))} onChange={(v) => set({ children: Number(v), isMother: Number(v) ? profile.isMother : false })} aria="Children"
                options={[["0", "None"], ["1", "1"], ["2", "2"], ["3", "3"], ["4", "4 or more"]]} />
              {profile.children > 0 && profile.home === "budapest" && (
                <label className="mt-2 flex items-center gap-2 text-[13px] text-fg-2">
                  <input type="checkbox" checked={profile.isMother} onChange={(e) => set({ isMother: e.target.checked })} className="h-4 w-4 accent-[var(--color-acc)]" />
                  I’m their mother (Hungarian tax relief)
                </label>
              )}
            </Card>
            <Card label="Partner" hot={hot("partner")}>
              <Select value={profile.partner ? "yes" : "no"} onChange={(v) => set({ partner: v === "yes" })} aria="Partner"
                options={[["no", "Moving alone"], ["yes", "Moving with a partner"]]} />
            </Card>
            {profile.partner && (
              <Card label={`Partner’s gross salary a month (${m.unit})`} hot={hot("partnerHufGross")}>
                <NumInput value={profile.partnerHufGross > 0 ? m.show(profile.partnerHufGross) : null} aria="Partner’s gross salary a month"
                  placeholder="0 (not working)" onChange={(v) => set({ partnerHufGross: m.store(v) })} />
                <span className="text-[12px] text-dim">
                  {profile.partnerHufGross > 0
                    ? <>{LIVE_CITIES[profile.targetCity].inName} we assume the same job at local pay: about {m.fmt(partnerGrossFor(profile.targetCity, profile, SCENARIOS.real) / 12)} a month.</>
                    : "Leave empty if your partner won’t work at first."}
                </span>
              </Card>
            )}
            <p className="text-[12.5px] leading-relaxed text-dim sm:col-span-2">
              Living costs grow with the household: a partner adds half of one person’s basket, each child 30% (the OECD scale). Trips home are counted for everyone.
            </p>
          </Group>

          <Group title="Work">
            <Card label="Job" hot={hot("occupation", "occupationLabel")}>
              <input value={profile.occupationLabel} aria-label="Job title" placeholder="e.g. nurse, teacher"
                onChange={(e) => set({ occupationLabel: e.target.value })} className={INPUT} />
              <label className="mt-2 flex items-center gap-2 text-[13px] text-fg-2">
                <input type="checkbox" checked={profile.occupation === "dev"} className="h-4 w-4 accent-[var(--color-acc)]"
                  onChange={(e) => set(e.target.checked ? { occupation: "dev", occupationLabel: devLabel(profile.level) } : { occupation: "other", occupationLabel: "average employee" })} />
                Software developer (uses developer salary data)
              </label>
            </Card>
            <Card label="Experience" hot={hot("level")}>
              <Select value={profile.level} aria="Experience"
                onChange={(v) => { const level = v as Profile["level"]; set({ level, occupationLabel: profile.occupation === "dev" ? devLabel(level) : profile.occupationLabel }); }}
                options={[["junior", "Junior · 0–2 yrs"], ["mid", "Mid · 3–5 yrs"], ["senior", "Senior · 6+ yrs"]]} />
            </Card>
            <Card label={`Gross salary a month (${m.unit})`} hot={hot("huGrossMonthly", "salaryAuto")}>
              <NumInput value={profile.salaryAuto ? null : m.show(profile.huGrossMonthly)} aria="Gross salary a month"
                placeholder={`${m.fromEur(avgMonthly).toLocaleString("en-GB")} (average)`}
                onChange={(v) => set(v > 0 ? { salaryAuto: false, huGrossMonthly: m.store(v) } : { salaryAuto: true })} />
              <AvgReset on={!profile.salaryAuto} onReset={() => set({ salaryAuto: true })} />
            </Card>
            <OfferCard id={profile.targetCity} hot={hot("offers")} />
          </Group>

          <Group title="Money and home">
            <Card label={`Savings (${m.unit})`} hot={hot("savingsHuf")}>
              <NumInput value={m.show(profile.savingsHuf)} aria="Savings" onChange={(v) => set({ savingsHuf: m.store(v) })} />
            </Card>
            <Card label="Home" hot={hot("housing")}>
              <Select value={profile.housing} onChange={(v) => set({ housing: v as Profile["housing"] })} aria="Home"
                options={[["rent", "Renting"], ["own", "Own flat"]]} />
            </Card>
            <Card label="Flat size (m²)" hot={hot("flatM2")}>
              <NumInput value={profile.flatM2} max={250} aria="Flat size in square metres" onChange={(v) => set({ flatM2: v })} />
            </Card>
            {profile.housing === "rent" && (
              <Card label={`Rent a month (${m.unit})`} hot={hot("huRentMonthly")}>
                <NumInput value={profile.huRentMonthly > 0 ? m.show(profile.huRentMonthly) : null} aria="Rent a month"
                  placeholder={`${m.fromEur(avgRent).toLocaleString("en-GB")} (average)`}
                  onChange={(v) => set({ huRentMonthly: v > 0 ? m.store(v) : 0 })} />
                <AvgReset on={profile.huRentMonthly > 0} onReset={() => set({ huRentMonthly: 0 })} />
              </Card>
            )}
          </Group>

          <Group title="Languages and trips">
            {(["english", "german"] as const).map((lang) => (
              <Card key={lang} label={lang === "english" ? "English" : "German"} hot={hot(lang)}>
                <Select value={profile[lang]} onChange={(v) => set({ [lang]: v } as Patch)} aria={lang === "english" ? "English level" : "German level"}
                  options={[["none", "None"], ["basic", "Basic (A2–B1)"], ["good", "Good (B2+)"]]} />
              </Card>
            ))}
            <Card label="Trips home a year" hot={hot("tripsPerYear")}>
              <NumInput value={profile.tripsPerYear} max={52} aria="Trips home a year" onChange={(v) => set({ tripsPerYear: v })} />
            </Card>
          </Group>

          <div className={`flex items-start gap-3 rounded-[20px] border p-4 md:p-5 ${work.ok ? "border-acc/30 bg-acc/[0.04]" : "border-behind/40 bg-behind/[0.06]"} ${hot("hasWorkPermit") ? "ring-1 ring-acc" : ""}`}>
            {work.ok ? <BadgeCheck size={22} className="mt-0.5 shrink-0 text-acc" aria-hidden /> : <CircleAlert size={22} className="mt-0.5 shrink-0 text-behind" aria-hidden />}
            <div className="flex flex-col gap-2">
              <span className="label">Right to work {LIVE_CITIES[profile.targetCity].inName}</span>
              <p className="text-[15.5px] leading-relaxed">{work.text}</p>
              {(work.kind === "visa" || work.kind === "permit") && (
                <label className="flex items-center gap-2 text-[13px] text-fg-2">
                  <input type="checkbox" checked={profile.hasWorkPermit} onChange={(e) => set({ hasWorkPermit: e.target.checked })} className="h-4 w-4 accent-[var(--color-acc)]" />
                  I already have a work permit there
                </label>
              )}
              <span className="text-[12px] text-dim">A quick guide, not legal advice. Check the official immigration site before you move.</span>
            </div>
          </div>
        </section>
      </div>

      <details className="tile group p-5 md:p-7">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[17px] font-semibold">
          More details: spending and priorities
          <span className="text-[13px] font-normal text-dim group-open:hidden">optional</span>
        </summary>
        <div className="mt-6 flex flex-col gap-10">
          <div>
            <p className="mb-5 text-[14px] text-fg-2">Leave these and we use the average basket {home.inName}. Elsewhere, the same lifestyle at local prices.</p>
            <SpendFields />
          </div>
          <div>
            <p className="mb-5 text-[14px] text-fg-2">What matters most to you? These weights build your overall life score.</p>
            <WeightsEditor compact />
          </div>
        </div>
      </details>
    </div>
  );
}

/* ───────────── The AI card: drop a CV, or describe yourself ───────────── */

const MAX_MB = 5;

function AiCard({ onResult }: { onResult: (r: AiResult) => void }) {
  const { sentence, setSentence } = useApp();
  const [busy, setBusy] = useState<null | "cv" | "text">(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [over, setOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const call = async (body: object, kind: "cv" | "text") => {
    setBusy(kind); setMsg(null);
    try {
      const r = await fetch("api/profile", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok || j.error) throw new Error(j.error || `Something went wrong (${r.status}).`);
      onResult(j as AiResult);
      const n = Object.keys(j.patch ?? {}).length;
      setMsg({ tone: "ok", text: n === 0 ? "Nothing new found. Fill in the fields by hand." : j.source === "ai" ? "Done. Check the highlighted fields." : "Filled in without AI (no key set). Check the highlighted fields." });
    } catch (e) {
      setMsg({ tone: "err", text: e instanceof Error ? e.message : "Something went wrong." });
    } finally {
      setBusy(null);
    }
  };

  const readFile = (f: File) => {
    const name = f.name.toLowerCase();
    if (/\.(docx?|odt|pages)$/.test(name)) return setMsg({ tone: "err", text: "Please save your CV as a PDF first, then drop it here." });
    const isPdf = f.type === "application/pdf" || name.endsWith(".pdf");
    const isText = f.type.startsWith("text/") || /\.(txt|md)$/.test(name);
    if (!isPdf && !isText) return setMsg({ tone: "err", text: "Use a PDF or a plain text file." });
    if (f.size > MAX_MB * 1024 * 1024) return setMsg({ tone: "err", text: `The file is over ${MAX_MB} MB.` });
    const reader = new FileReader();
    reader.onload = () => {
      const data = String(reader.result).split(",")[1] ?? "";
      call({ file: { name: f.name, mediaType: isPdf ? "application/pdf" : "text/plain", data } }, "cv");
    };
    reader.readAsDataURL(f);
  };

  return (
    <section aria-label="Fill in your profile with AI"
      className="flex flex-col gap-5 rounded-[26px] border border-acc/40 bg-[linear-gradient(160deg,rgba(200,255,46,0.08),rgba(200,255,46,0.01)_55%)] p-5 md:p-7 lg:sticky lg:top-4">
      <span className="flex items-center gap-2 text-[13.5px] font-semibold text-acc"><Sparkles size={17} aria-hidden />Fill it in with AI</span>
      <h2 className="text-[24px] font-semibold leading-[1.12] tracking-[-0.02em] md:text-[28px]">Drop your CV. The AI fills in your profile in seconds.</h2>

      <label
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) readFile(f); }}
        className={`flex min-h-[170px] cursor-pointer flex-col items-center justify-center gap-2 rounded-[20px] border-[1.5px] border-dashed px-4 text-center transition-colors ${
          over ? "border-acc bg-acc/[0.1]" : "border-acc/45 bg-acc/[0.03] hover:bg-acc/[0.06]"}`}>
        <FileUp size={30} strokeWidth={1.7} className={`text-acc ${busy === "cv" ? "animate-pulse" : ""}`} aria-hidden />
        <span className="text-[17px] font-semibold">{busy === "cv" ? "Reading your CV…" : "Drop your CV here"}</span>
        <span className="text-[13px] text-fg-2">PDF or text, up to {MAX_MB} MB · or click to choose</span>
        <input ref={fileRef} type="file" accept=".pdf,.txt,.md,application/pdf,text/plain" className="sr-only" disabled={busy !== null}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) readFile(f); e.target.value = ""; }} />
      </label>

      <div className="flex items-center gap-3 text-[12px] text-dim"><span className="h-px flex-1 bg-white/10" />or<span className="h-px flex-1 bg-white/10" /></div>

      <form onSubmit={(e) => { e.preventDefault(); if (sentence.trim()) call({ text: sentence }, "text"); }} className="flex flex-col gap-3">
        <label htmlFor="about" className="text-[13.5px] text-fg-2">Describe yourself in a sentence or two</label>
        <textarea id="about" rows={3} value={sentence} onChange={(e) => setSentence(e.target.value)}
          placeholder="e.g. 29, nurse, Hungarian, 2 kids, my husband earns 500k HUF, good English"
          className="w-full resize-none rounded-[14px] border border-edge bg-bg/70 p-3 text-[15px] leading-relaxed outline-none placeholder:text-faint focus:border-acc" />
        <div className="flex flex-wrap items-center gap-2">
          {EXAMPLES.map((ex) => (
            <button key={ex.label} type="button" onClick={() => { setSentence(ex.text); call({ text: ex.text }, "text"); }} disabled={busy !== null}
              className="h-9 rounded-full border border-white/10 px-3 text-[12.5px] text-fg-2 transition-colors hover:border-white/25 hover:text-fg">{ex.label}</button>
          ))}
          <button disabled={busy !== null} className="btn-acc ml-auto"><Sparkles size={15} aria-hidden />{busy === "text" ? "Reading…" : "Fill it in"}</button>
        </div>
      </form>

      <p role="status" aria-live="polite" className={`min-h-[20px] text-[13.5px] ${msg?.tone === "err" ? "text-behind" : "text-fg-2"}`}>{msg?.text}</p>
      <p className="text-[12px] leading-relaxed text-dim">Your CV is only read to fill in these fields; we don’t store it. You see every change before you keep it.</p>
    </section>
  );
}

/* ───────────── Fields ───────────── */

const INPUT = "w-full bg-transparent text-[20px] font-semibold tracking-tight text-fg outline-none placeholder:text-[15px] placeholder:font-normal placeholder:text-faint";

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="label mb-3">{title}</legend>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function Card({ label, hot, children }: { label: string; hot: boolean; children: ReactNode }) {
  return (
    <div className={`relative flex flex-col gap-1.5 rounded-[18px] border px-4 py-3.5 transition-colors ${
      hot ? "border-acc/60 bg-acc/[0.05]" : "border-white/[0.07] bg-white/[0.025] focus-within:border-white/20"}`}>
      <span className="flex items-center justify-between text-[12.5px] text-fg-2">
        {label}
        {hot && <span className="flex items-center gap-1 text-[11px] text-acc"><span className="h-2 w-2 rounded-full bg-acc" />AI</span>}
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
    <Card label={`Job offer ${LIVE_CITIES[id].inName} (€ a year, gross)`} hot={hot}>
      <NumInput value={profile.offers[id] ?? null} aria={`${LIVE_CITIES[id].name} annual gross offer`}
        placeholder={`${Math.round(est).toLocaleString("en-GB")} (estimate)`}
        onChange={(v) => {
          const offers = { ...profile.offers };
          if (v > 0) offers[id] = v; else delete offers[id];
          patchProfile({ offers }); setProfileSource("manual");
        }} />
    </Card>
  );
}

function SpendFields() {
  const { profile, patchProfile, setProfileSource } = useApp();
  const m = useMoney();
  const home = LIVE_CITIES[profile.home];
  const setSpend = (cat: SpendCat, v: number | null) => {
    const sp = { ...profile.spend };
    if (v === null) delete sp[cat]; else sp[cat] = m.store(v);
    patchProfile({ spend: sp }); setProfileSource("manual");
  };
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {SPEND_CATS.map((cat) => {
        const own = profile.spend[cat];
        return (
          <Card key={cat} label={`${COST_CATS.find((k) => k.id === cat)!.label} a month (${m.unit})`} hot={false}>
            <NumInput value={own != null ? m.show(own) : null} aria={`${cat} a month`}
              placeholder={`${m.fromEur(home.cost[cat]).toLocaleString("en-GB")} (average)`}
              onChange={(v) => setSpend(cat, v > 0 ? v : null)} />
            <AvgReset on={own != null} onReset={() => setSpend(cat, null)} />
          </Card>
        );
      })}
    </div>
  );
}

function AvgReset({ on, onReset }: { on: boolean; onReset: () => void }) {
  if (!on) return null;
  return <button type="button" onClick={onReset} className="self-start font-mono text-[11px] text-acc hover:underline"><MapPin size={11} className="mr-1 inline" aria-hidden />back to average</button>;
}
