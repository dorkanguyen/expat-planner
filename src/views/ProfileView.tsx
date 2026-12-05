"use client";
import { useState, type ReactNode } from "react";
import {
  ArrowLeft, ArrowRight, Baby, Briefcase, Code2, Globe2, Home, KeyRound, Languages, MapPin, PiggyBank, Plane, Search, ShoppingBasket,
  Sparkles, UserRound, Wallet, type LucideIcon,
} from "lucide-react";
import { useApp, useResult } from "@/components/AppState";
import { CityCombo } from "@/components/MapControls";
import { EXAMPLES, parseProfileFallback, type Profile } from "@/lib/sim/profile";
import { COST_CATS, FX_EUR_HUF, LIVE_CITIES, type LiveCityId } from "@/lib/data/cities";
import { CODE } from "@/lib/data/fun";
import { avgGross, BASE_M2, flatPrice, grossFor, MORTGAGE, SCENARIOS, SPEND_CATS, type SpendCat } from "@/lib/sim/engine";
import { eur, huf } from "@/lib/ui/format";

/* ───── pénz a profilban: Ft-ban tárolva, nem magyar otthonnál euróban mutatva ───── */
function useMoney() {
  const { profile } = useApp();
  const hu = profile.home === "budapest";
  return {
    hu,
    unit: hu ? "Ft" : "€",
    show: (hufV: number) => Math.round(hu ? hufV : hufV / FX_EUR_HUF),
    store: (v: number) => (hu ? v : v * FX_EUR_HUF),
    fromEur: (e: number) => Math.round(hu ? e * FX_EUR_HUF : e),
    fmt: (e: number) => (hu ? huf(Math.round((e * FX_EUR_HUF) / 1000) * 1000) : eur(e)),
  };
}

const SPEND_ICON: Record<SpendCat, LucideIcon> = { food: ShoppingBasket, transport: Plane, fun: Sparkles, other: Wallet };
const rooms = (m2: number) => (m2 < 35 ? "garzon" : m2 < 55 ? "kétszobás" : m2 < 80 ? "háromszobás" : "tágas, 4+ szobás");

export function ProfileView() {
  const [step, setStep] = useState(0);
  const steps = useSteps();
  const s = steps[step];
  const last = step === steps.length - 1;
  const { go } = useApp();

  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-wrap items-end justify-between gap-4 pr-12 md:pr-0">
        <div>
          <span className="label">Profil</span>
          <h1 className="mt-2 font-display text-[40px] font-medium leading-[0.95] tracking-[-0.03em] md:text-[56px]">
            Az <em className="text-acc">útleveled</em>
          </h1>
        </div>
        <p className="max-w-[380px] text-[14px] leading-relaxed text-fg-2">Semmit nem kötelező megadni. Amit átugrasz, ott egy átlagos helyi ember számaival utazol.</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[400px_minmax(0,1fr)] lg:items-start">
        <div className="order-last lg:sticky lg:top-4 lg:order-none"><Passport /></div>

        <section className="tile flex min-h-[560px] flex-col overflow-hidden">
          {/* lépésjelző */}
          <nav aria-label="Kérdések" className="no-scrollbar flex gap-1 overflow-x-auto border-b border-white/[0.06] p-2">
            {steps.map((x, i) => (
              <button key={x.id} onClick={() => setStep(i)} aria-current={i === step ? "step" : undefined} title={x.short}
                className={`flex h-10 shrink-0 items-center gap-2 rounded-full px-3 text-[12.5px] transition-colors ${i === step ? "bg-fg font-semibold text-bg" : i < step ? "text-fg-2 hover:bg-white/[0.05]" : "text-dim hover:bg-white/[0.05]"}`}>
                <x.icon size={15} aria-hidden />
                <span className={i === step ? "inline" : "hidden 2xl:inline"}>{x.short}</span>
              </button>
            ))}
          </nav>

          <div key={s.id} className="pop-in flex flex-1 flex-col gap-6 p-6 md:p-9">
            <div>
              <div className="font-display text-[15px] italic text-dim">{String(step + 1).padStart(2, "0")} / {String(steps.length).padStart(2, "0")}</div>
              <h2 className="mt-2 font-display text-[30px] font-medium leading-[1.05] tracking-[-0.02em] md:text-[40px]">{s.title}</h2>
              {s.sub && <p className="mt-2 max-w-[560px] text-[14.5px] leading-relaxed text-fg-2">{s.sub}</p>}
            </div>
            <div className="flex-1">{s.body}</div>
          </div>

          <footer className="flex items-center justify-between gap-3 border-t border-white/[0.06] px-6 py-4 md:px-9">
            <button onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0} className="btn-ghost disabled:opacity-30"><ArrowLeft size={16} />Vissza</button>
            <div className="hidden h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06] sm:block">
              <div className="h-full rounded-full bg-acc transition-all duration-500" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
            </div>
            {last
              ? <button onClick={() => go("terkep")} className="btn-acc">Indulás a térképre<ArrowRight size={16} /></button>
              : <button onClick={() => setStep(step + 1)} className="btn-acc">Tovább<ArrowRight size={16} /></button>}
          </footer>
        </section>
      </div>
    </div>
  );
}

/* ───────────── Útlevél ───────────── */

function Passport() {
  const { profile } = useApp();
  const res = useResult();
  const m = useMoney();
  const home = LIVE_CITIES[profile.home], target = LIVE_CITIES[profile.targetCity];
  const hr = res.cities[profile.home], tr = res.cities[profile.targetCity];
  const grossM = (profile.salaryAuto ? avgGross(profile.home, profile) : (profile.huGrossMonthly * 12) / FX_EUR_HUF) / 12;
  const spendOwn = Object.keys(profile.spend).length > 0;
  const offers = (Object.keys(profile.offers) as LiveCityId[]).filter((id) => id !== profile.targetCity && id in LIVE_CITIES).slice(0, 2);
  const words = profile.occupationLabel.toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Z ]/g, "").split(" ").filter(Boolean);
  const mrz1 = `P<${CODE[profile.home]}<${(words[1] ?? words[0] ?? "UTAZO")}<<${words[0] ?? ""}`.padEnd(44, "<").slice(0, 44);
  const mrz2 = `${CODE[profile.targetCity]}${String(profile.age).padStart(2, "0")}<<${profile.flatM2}M2<<${profile.housing === "own" ? "SAJAT" : "BERLET"}<<${profile.children}GY`.padEnd(44, "<").slice(0, 44);
  const Photo = profile.occupation === "dev" ? Code2 : Briefcase;

  return (
    <article className="overflow-hidden rounded-[22px] shadow-[0_30px_70px_-30px_rgba(0,0,0,.9)]" aria-label="Útlevél: a profilod összefoglalója">
      <div className="flex items-center justify-between bg-[#5b1a26] px-5 py-3 text-[#f3d9a4]">
        <span className="font-mono text-[10px] uppercase tracking-[0.2em]">Útlevél · Passport</span>
        <Globe2 size={18} aria-hidden />
      </div>
      <div className="guilloche relative px-5 pb-4 pt-5">
        <div className="flex gap-4">
          <div className="flex h-[124px] w-[100px] shrink-0 flex-col items-center justify-center gap-1 rounded-md border border-ink/15 bg-[#e5dcc8] text-ink/70">
            <Photo size={40} strokeWidth={1.4} aria-hidden />
            <span className="font-mono text-[8.5px] uppercase tracking-widest">{profile.level}</span>
          </div>
          <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-3 gap-y-2">
            <PF k="Foglalkozás" v={profile.occupationLabel} wide />
            <PF k="Kor" v={`${profile.age} év`} />
            <PF k="Honnan" v={home.name} />
            <PF k="Bruttó / hó" v={eur(grossM)} avg={profile.salaryAuto} />
            <PF k="Gyerek" v={profile.children ? String(profile.children) : "nincs"} />
          </dl>
        </div>
        <dl className="mt-3 grid grid-cols-3 gap-x-3 gap-y-2 border-t border-ink/10 pt-3">
          <PF k="Lakás" v={`${profile.flatM2} m², ${profile.housing === "own" ? "saját" : "albérlet"}`} wide />
          <PF k="Megtakarítás" v={m.fmt(profile.savingsHuf / FX_EUR_HUF)} />
          <PF k="Költés / hó" v={eur(hr.month1.spend)} avg={!spendOwn} />
          <PF k="Nyelvek" v={`DE ${lvl(profile.german)} · EN ${lvl(profile.english)}`} />
          <PF k="Hazaút" v={`${profile.tripsPerYear}× / év`} />
        </dl>

        {/* pecsétek */}
        <div className="pointer-events-none absolute bottom-3 right-4 flex gap-1">
          <span className="stamp -rotate-[10deg] text-[#b3372f]" style={{ fontSize: 9 }}>
            <span className="text-[8px]">Úti cél</span>
            <span className="text-[20px] font-bold leading-none tracking-[0.06em]">{CODE[profile.targetCity]}</span>
            <span className="text-[8px]">{target.name}</span>
          </span>
          {offers.map((id, i) => (
            <span key={id} className={`stamp text-[#2b5c8a] ${i ? "rotate-[14deg]" : "rotate-[6deg]"}`} style={{ fontSize: 8 }}>
              <span>Ajánlat</span><span className="text-[15px] font-bold leading-none">{CODE[id]}</span>
            </span>
          ))}
        </div>

        <div className="mt-4 rounded-xl bg-ink px-4 py-3 text-paper">
          <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-paper/60">Havi megtakarítás</div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-[13px]">{home.name} <b className="font-mono text-[15px]">{eur(hr.month1.savings)}</b></span>
            <ArrowRight size={14} className="text-paper/50" aria-hidden />
            <span className="text-[13px]">{target.name} <b className={`font-mono text-[15px] ${tr.month1.savings >= hr.month1.savings ? "text-acc" : "text-[#ff8f73]"}`}>{eur(tr.month1.savings)}</b></span>
          </div>
        </div>

        <p aria-hidden className="mt-4 select-none overflow-hidden whitespace-nowrap font-mono text-[10px] leading-[1.6] tracking-[0.02em] text-ink/55 [font-stretch:75%]">{mrz1}<br />{mrz2}</p>
      </div>
    </article>
  );
}
const lvl = (l: Profile["german"]) => (l === "good" ? "B2+" : l === "basic" ? "A2" : "–");

function PF({ k, v, avg = false, wide = false }: { k: string; v: string; avg?: boolean; wide?: boolean }) {
  return (
    <div className={`min-w-0 ${wide ? "col-span-2" : ""}`}>
      <dt className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-ink-2">{k}</dt>
      <dd className="flex items-center gap-1.5 truncate font-display text-[16px] italic leading-tight text-ink">
        <span className="truncate">{v}</span>
        {avg && <span className="shrink-0 rounded-full border border-ink/25 px-1.5 font-mono text-[8px] not-italic uppercase tracking-wider text-ink-2">átlag</span>}
      </dd>
    </div>
  );
}

/* ───────────── Kérdéskártyák ───────────── */

interface Step { id: string; short: string; icon: LucideIcon; title: ReactNode; sub?: string; body: ReactNode; skippable?: boolean }

function useSteps(): Step[] {
  const app = useApp();
  const { profile, patchProfile, setProfileSource, setCity } = app;
  const res = useResult();
  const m = useMoney();
  const set = (p: Partial<Profile>) => { patchProfile(p); setProfileSource("kézi"); };
  const home = LIVE_CITIES[profile.home];
  const avgMonthly = avgGross(profile.home, profile) / 12;

  return [
    { id: "ai", short: "Mesélj", icon: Sparkles, title: <>Mesélj magadról <em className="text-acc">egy mondatban</em></>, sub: "Az AI kitölti az útleveled, te csak átnézed. Vagy lépj tovább, és kattintgass.", body: <AiStep /> },
    {
      id: "home", short: "Honnan", icon: Home, title: "Hol élsz most?", sub: "Ehhez a városhoz mérünk mindent.",
      body: (
        <div className="flex flex-col gap-4">
          <div className="glass relative z-20 max-w-[460px] rounded-[20px]">
            <CityCombo label="Honnan" icon={Home} value={profile.home} placeholder="Kezdd el gépelni…"
              onPick={(id) => id && set({ home: id, targetCity: id === profile.targetCity ? (id === "vienna" ? "budapest" : "vienna") : profile.targetCity })} />
          </div>
          <div className="flex flex-wrap gap-2">
            {(["budapest", "vienna", "berlin", "london", "prague", "warsaw", "bucharest", "amsterdam"] as LiveCityId[]).map((id) => (
              <Pill key={id} active={profile.home === id} onClick={() => set({ home: id, targetCity: id === profile.targetCity ? (id === "vienna" ? "budapest" : "vienna") : profile.targetCity })}>
                <span className="font-mono text-[10.5px] text-dim">{CODE[id]}</span> {LIVE_CITIES[id].name}
              </Pill>
            ))}
          </div>
        </div>
      ),
    },
    {
      id: "you", short: "Rólad", icon: UserRound, title: "Kicsoda utazik?",
      body: (
        <div className="flex flex-col gap-8">
          <Field label="Életkor" value={<>{profile.age}<small> év</small></>}>
            <Slide min={18} max={70} value={profile.age} onChange={(v) => set({ age: v })} />
            {profile.home === "budapest" && profile.age < 25 && <Hint>25 év alatt Magyarországon SZJA-mentes a béred egy plafonig: ezt beszámoljuk.</Hint>}
          </Field>
          <Field label="Gyerekek">
            <div className="grid grid-cols-4 gap-2 sm:max-w-[420px]">
              {[0, 1, 2, 3].map((n) => (
                <Tile key={n} active={Math.min(profile.children, 3) === n} onClick={() => set({ children: n, isMother: n ? profile.isMother : false })}>
                  <span className="flex justify-center gap-0.5">{n === 0 ? <span className="font-display text-[22px] italic">–</span> : Array.from({ length: n }, (_, i) => <Baby key={i} size={18} />)}</span>
                  <span className="text-[12px]">{n === 0 ? "nincs" : n === 3 ? "3+" : n}</span>
                </Tile>
              ))}
            </div>
            {profile.children > 0 && profile.home === "budapest" && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-fg-2">Anya vagy?
                <Pill active={profile.isMother} onClick={() => set({ isMother: true })}>Igen</Pill>
                <Pill active={!profile.isMother} onClick={() => set({ isMother: false })}>Nem</Pill>
              </div>
            )}
          </Field>
        </div>
      ),
    },
    {
      id: "job", short: "Munka", icon: Briefcase, title: "Mivel foglalkozol?",
      body: (
        <div className="flex flex-col gap-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <Tile big active={profile.occupation === "dev"} onClick={() => set({ occupation: "dev", occupationLabel: `${profile.level === "mid" ? "medior" : profile.level} szoftverfejlesztő` })}>
              <Code2 size={28} strokeWidth={1.5} /><b>Szoftverfejlesztő</b><span className="text-[12px] opacity-70">városi bérmediánokkal</span>
            </Tile>
            <Tile big active={profile.occupation === "other"} onClick={() => set({ occupation: "other", occupationLabel: profile.occupationLabel.includes("fejleszt") ? "átlagos munkavállaló" : profile.occupationLabel })}>
              <Briefcase size={28} strokeWidth={1.5} /><b>Bármi más</b><span className="text-[12px] opacity-70">átlagbérrel, városi szorzóval</span>
            </Tile>
          </div>
          {profile.occupation === "other" && (
            <input value={profile.occupationLabel} onChange={(e) => set({ occupationLabel: e.target.value })} aria-label="Szakma" placeholder="pl. ápoló, tanár, grafikus"
              className="field max-w-[360px] text-[16px]" />
          )}
          <Field label="Tapasztalat">
            <div className="flex flex-wrap gap-2">
              {([["junior", "Junior · 0–2 év"], ["mid", "Medior · 3–5 év"], ["senior", "Senior · 6+ év"]] as const).map(([v, l]) => (
                <Pill key={v} active={profile.level === v} onClick={() => set({ level: v, occupationLabel: profile.occupation === "dev" ? `${v === "mid" ? "medior" : v} szoftverfejlesztő` : profile.occupationLabel })}>{l}</Pill>
              ))}
            </div>
          </Field>
        </div>
      ),
    },
    {
      id: "pay", short: "Fizetés", icon: Wallet, skippable: true, title: "Mennyit keresel?", sub: `Ha nem mondod meg, egy átlagos ${home.inName} dolgozó bérével számolunk.`,
      body: (
        <div className="flex flex-col gap-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <Tile big active={profile.salaryAuto} onClick={() => set({ salaryAuto: true })}>
              <span className="font-mono text-[11px] uppercase tracking-wider opacity-70">Átlag</span>
              <b className="font-display text-[28px] font-medium">{m.fmt(avgMonthly)}</b><span className="text-[12px] opacity-70">bruttó / hó</span>
            </Tile>
            <Tile big active={!profile.salaryAuto} onClick={() => set({ salaryAuto: false, huGrossMonthly: profile.salaryAuto ? avgMonthly * FX_EUR_HUF : profile.huGrossMonthly })}>
              <span className="font-mono text-[11px] uppercase tracking-wider opacity-70">Sajátom</span>
              <b className="font-display text-[28px] font-medium">{profile.salaryAuto ? "megadom" : m.fmt(profile.huGrossMonthly / FX_EUR_HUF)}</b><span className="text-[12px] opacity-70">bruttó / hó</span>
            </Tile>
          </div>
          {!profile.salaryAuto && (
            <Field label="Havi bruttó" value={<>{m.show(profile.huGrossMonthly).toLocaleString("hu-HU")}<small> {m.unit}</small></>}>
              <Slide min={m.fromEur(500)} max={m.fromEur(15000)} step={m.hu ? 10000 : 50} value={m.show(profile.huGrossMonthly)} onChange={(v) => set({ huGrossMonthly: m.store(v) })} />
            </Field>
          )}
          <Hint>Ebből {home.inName} nettó <b className="font-mono text-fg">{m.fmt(res.cities[profile.home].month1.net)}</b> marad havonta.</Hint>
        </div>
      ),
    },
    { id: "flat", short: "Lakás", icon: KeyRound, skippable: true, title: "Hogyan laksz?", sub: "Bárhova mész, ugyanekkora lakással és ugyanígy számolunk.", body: <FlatStep /> },
    { id: "spend", short: "Költés", icon: ShoppingBasket, skippable: true, title: "Mire mennyit költesz?", sub: `Ha nem húzod el, ${home.inName} átlagos kosarával számolunk. Máshol ugyanezt az életmódot az ottani árakon.`, body: <SpendStep /> },
    {
      id: "save", short: "Spórolt", icon: PiggyBank, title: "Mennyi pénzzel indulsz?",
      body: (
        <Field label="Megtakarítás most" value={<>{m.show(profile.savingsHuf).toLocaleString("hu-HU")}<small> {m.unit}</small></>}>
          <Slide min={0} max={m.fromEur(100000)} step={m.hu ? 100000 : 250} value={m.show(profile.savingsHuf)} onChange={(v) => set({ savingsHuf: m.store(v) })} c="#ff8fd0" />
          <Hint>Ebből jön ki a kaució, a költözés és az állásrés, a maradék kamatozik.</Hint>
        </Field>
      ),
    },
    {
      id: "go", short: "Hova", icon: Plane, title: <>És <em className="text-acc">hova</em> mennél?</>,
      body: (
        <div className="flex flex-col gap-6">
          <div className="glass relative z-20 max-w-[460px] rounded-[20px]">
            <CityCombo label="Hova" icon={Search} value={profile.targetCity} exclude={profile.home} placeholder="Kezdd el gépelni…"
              onPick={(id) => { if (id) { set({ targetCity: id }); setCity(id); } }} />
          </div>
          <OfferField id={profile.targetCity} />
          <Field label="Nyelvtudás">
            <div className="flex flex-col gap-2">
              {(["german", "english"] as const).map((lang) => (
                <div key={lang} className="flex flex-wrap items-center gap-2">
                  <span className="flex w-[84px] items-center gap-1.5 text-[13px] text-fg-2"><Languages size={14} />{lang === "german" ? "Német" : "Angol"}</span>
                  {([["none", "Nem megy"], ["basic", "Alapfok"], ["good", "Jól, B2+"]] as const).map(([v, l]) => (
                    <Pill key={v} active={profile[lang] === v} onClick={() => set({ [lang]: v } as Partial<Profile>)}>{l}</Pill>
                  ))}
                </div>
              ))}
            </div>
          </Field>
          <Field label="Hazautak évente" value={<>{profile.tripsPerYear}<small>×</small></>}>
            <Slide min={0} max={24} value={profile.tripsPerYear} onChange={(v) => set({ tripsPerYear: v })} c="#b69cff" />
          </Field>
        </div>
      ),
    },
  ];
}

function AiStep() {
  const { sentence, setSentence, setProfile, setQuestions, setProfileSource, setCity, questions, profileSource } = useApp();
  const [loading, setLoading] = useState(false);
  const analyze = async (text: string) => {
    setLoading(true);
    let j: { profile: Profile; questions: string[]; source: "ai" | "fallback" };
    try {
      const r = await fetch("api/profile", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
      if (!r.ok) throw new Error(String(r.status));
      j = await r.json();
    } catch {
      j = { profile: parseProfileFallback(text), questions: [], source: "fallback" };
    }
    setProfile(j.profile); setQuestions(j.questions); setProfileSource(j.source); setCity(j.profile.targetCity);
    setLoading(false);
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); analyze(sentence); }} className="flex flex-col gap-4">
      <div className="paper relative rounded-[18px] p-5 shadow-[0_20px_50px_-25px_rgba(0,0,0,.9)]">
        <span className="absolute -top-3 left-5 rounded-full bg-acc px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-bg">Kedves napló…</span>
        <textarea aria-label="Leírás magadról" rows={3} value={sentence} onChange={(e) => setSentence(e.target.value)}
          className="w-full resize-none bg-transparent font-display text-[20px] italic leading-snug text-ink outline-none placeholder:text-ink-2/60"
          placeholder="pl. 28 éves ápoló vagyok, 650 ezret keresek, albérletben lakom…" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {EXAMPLES.map((ex) => (
          <Pill key={ex.label} active={false} onClick={() => { setSentence(ex.text); analyze(ex.text); }}>{ex.label}</Pill>
        ))}
        <button disabled={loading} className="btn-acc ml-auto"><Sparkles size={15} aria-hidden />{loading ? "Olvasom…" : "Töltsd ki"}</button>
      </div>
      {profileSource === "ai" && <Hint>Kitöltve az AI-val. Nézd meg az útleveled bal oldalt.</Hint>}
      {profileSource === "fallback" && <Hint>Kitöltve szabályalapú olvasással (AI nélkül). Nézd meg az útleveled.</Hint>}
      {questions.length > 0 && <div className="rounded-2xl border border-acc/25 bg-acc/[0.06] p-3 text-[13px] text-fg"><b>Az AI még kérdezne:</b> {questions.join(" ")}</div>}
    </form>
  );
}

function FlatStep() {
  const { profile, patchProfile, setProfileSource } = useApp();
  const m = useMoney();
  const set = (p: Partial<Profile>) => { patchProfile(p); setProfileSource("kézi"); };
  const home = LIVE_CITIES[profile.home];
  const side = Math.round(70 + Math.sqrt(profile.flatM2 / 150) * 110);
  const avgRent = (home.cost.rent / BASE_M2) * profile.flatM2;
  return (
    <div className="flex flex-col gap-7">
      <div className="grid gap-3 sm:grid-cols-2">
        <Tile big active={profile.housing === "rent"} onClick={() => set({ housing: "rent" })}>
          <KeyRound size={28} strokeWidth={1.5} /><b>Albérlet</b><span className="text-[12px] opacity-70">kint is bérelsz, kaucióval</span>
        </Tile>
        <Tile big active={profile.housing === "own"} onClick={() => set({ housing: "own" })}>
          <Home size={28} strokeWidth={1.5} /><b>Saját lakás</b><span className="text-[12px] opacity-70">kint is veszel, hitellel</span>
        </Tile>
      </div>
      <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
        <div className="flex h-[190px] w-[190px] shrink-0 items-center justify-center">
          <div className="relative rounded-[6px] border-2 border-acc/70 bg-acc/[0.07] transition-all duration-300"
            style={{ width: side, height: side, backgroundImage: "linear-gradient(rgba(200,255,46,.14) 1px, transparent 1px), linear-gradient(90deg, rgba(200,255,46,.14) 1px, transparent 1px)", backgroundSize: "18px 18px" }}>
            <span className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <b className="font-display text-[30px] font-medium leading-none">{profile.flatM2}<small className="text-[14px]"> m²</small></b>
              <span className="mt-1 font-mono text-[10px] uppercase tracking-wider text-fg-2">{rooms(profile.flatM2)}</span>
            </span>
          </div>
        </div>
        <div className="flex w-full flex-col gap-5">
          <Field label="Lakásméret">
            <Slide min={20} max={150} step={5} value={profile.flatM2} onChange={(v) => set({ flatM2: v })} />
          </Field>
          {profile.housing === "rent" ? (
            <Field label="Havi albérlet" value={<>{(profile.huRentMonthly > 0 ? m.show(profile.huRentMonthly) : m.fromEur(avgRent)).toLocaleString("hu-HU")}<small> {m.unit}</small></>}>
              <Slide min={m.fromEur(150)} max={m.fromEur(5000)} step={m.hu ? 5000 : 25} value={profile.huRentMonthly > 0 ? m.show(profile.huRentMonthly) : m.fromEur(avgRent)} onChange={(v) => set({ huRentMonthly: m.store(v) })} c="#6cc7ff" />
              <AvgReset on={profile.huRentMonthly > 0} onReset={() => set({ huRentMonthly: 0 })} />
            </Field>
          ) : (
            <Hint>
              {home.inName} ez kb. <b className="font-mono text-fg">{m.fmt(flatPrice(profile.home, profile.flatM2))}</b>. {Math.round(MORTGAGE.down * 100)}% önerő, {MORTGAGE.years} éves, {String(MORTGAGE.rate * 100).replace(".", ",")}%-os hitel:
              havonta a kamat és {MORTGAGE.upkeep * 100}% fenntartás a költség, a tőketörlesztés a tiéd marad.
            </Hint>
          )}
        </div>
      </div>
    </div>
  );
}

function SpendStep() {
  const { profile, patchProfile, setProfileSource } = useApp();
  const m = useMoney();
  const home = LIVE_CITIES[profile.home];
  const setSpend = (cat: SpendCat, v: number | null) => {
    const sp = { ...profile.spend };
    if (v === null) delete sp[cat]; else sp[cat] = m.store(v);
    patchProfile({ spend: sp }); setProfileSource("kézi");
  };
  return (
    <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
      {SPEND_CATS.map((cat) => {
        const avg = m.fromEur(home.cost[cat]);
        const own = profile.spend[cat];
        const v = own != null ? m.show(own) : avg;
        const pct = avg > 0 ? Math.round(((v - avg) / avg) * 100) : 0;
        const Icon = SPEND_ICON[cat];
        return (
          <Field key={cat} label={<span className="flex items-center gap-1.5"><Icon size={13} />{COST_CATS.find((k) => k.id === cat)!.label}</span>}
            value={<>{v.toLocaleString("hu-HU")}<small> {m.unit}</small></>}>
            <Slide min={0} max={Math.max(avg * 3, m.fromEur(50))} step={m.hu ? 1000 : 5} value={v} onChange={(x) => setSpend(cat, x)} c="#ffa53b" />
            <div className="flex items-center justify-between text-[12px] text-dim">
              <span>{own == null ? "átlag" : pct === 0 ? "pont átlag" : `${pct > 0 ? "+" : ""}${pct}% az átlaghoz képest`}</span>
              <AvgReset on={own != null} onReset={() => setSpend(cat, null)} />
            </div>
          </Field>
        );
      })}
    </div>
  );
}

function OfferField({ id }: { id: LiveCityId }) {
  const { profile, patchProfile, setProfileSource } = useApp();
  const est = grossFor(id, { ...profile, offers: {} }, SCENARIOS.real).gross;
  const offer = profile.offers[id];
  return (
    <Field label={`Van ajánlatod ${LIVE_CITIES[id].inName}? (éves bruttó)`}>
      <div className="flex items-center gap-2">
        <input type="number" inputMode="numeric" step={1000} min={0} value={offer ?? ""} placeholder={`becsült: ${Math.round(est).toLocaleString("hu-HU")}`}
          onChange={(e) => {
            const v = Number(e.target.value);
            const offers = { ...profile.offers };
            if (v > 0) offers[id] = v; else delete offers[id];
            patchProfile({ offers }); setProfileSource("kézi");
          }}
          aria-label={`${LIVE_CITIES[id].name} éves bruttó ajánlat`} className="field w-[200px] font-mono text-[15px]" />
        <span className="text-[13px] text-dim">€ / év</span>
        {offer && <span className="stamp rotate-[-6deg] px-2 py-0.5 text-[9px] text-acc mix-blend-normal">ajánlat</span>}
      </div>
    </Field>
  );
}

/* ───────────── apró építőkockák ───────────── */

function Field({ label, value, children }: { label: ReactNode; value?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="label">{label}</span>
        {value && <span className="font-display text-[26px] font-medium leading-none tracking-tight [&_small]:text-[14px] [&_small]:text-dim">{value}</span>}
      </div>
      {children}
    </div>
  );
}

function Slide({ min, max, step = 1, value, onChange, c }: { min: number; max: number; step?: number; value: number; onChange: (v: number) => void; c?: string }) {
  const p = Math.max(0, Math.min(100, ((value - min) / (max - min || 1)) * 100));
  return (
    <input type="range" min={min} max={max} step={step} value={Math.min(max, Math.max(min, value))} onChange={(e) => onChange(Number(e.target.value))}
      className="slide" style={{ ["--p" as string]: `${p}%`, ...(c ? { ["--c" as string]: c } : {}) }} />
  );
}

function Tile({ active, onClick, children, big = false }: { active: boolean; onClick: () => void; children: ReactNode; big?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`flex flex-col items-center justify-center gap-1.5 rounded-[18px] border text-center transition-all ${big ? "min-h-[132px] p-5 text-[16px]" : "h-[76px] p-2"} ${
        active ? "-translate-y-0.5 border-acc bg-acc text-bg shadow-[0_14px_30px_-14px_rgba(200,255,46,.7)]" : "border-white/[0.08] bg-white/[0.02] text-fg-2 hover:border-white/20 hover:text-fg"}`}>
      {children}
    </button>
  );
}

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-[13.5px] transition-colors ${active ? "border-fg bg-fg font-semibold text-bg" : "border-white/[0.1] text-fg-2 hover:border-white/25 hover:text-fg"}`}>
      {children}
    </button>
  );
}

function AvgReset({ on, onReset }: { on: boolean; onReset: () => void }) {
  if (!on) return null;
  return <button type="button" onClick={onReset} className="self-start font-mono text-[11px] text-acc hover:underline"><MapPin size={11} className="mr-1 inline" />vissza az átlagra</button>;
}

function Hint({ children }: { children: ReactNode }) {
  return <p className="text-[13px] leading-relaxed text-dim">{children}</p>;
}
