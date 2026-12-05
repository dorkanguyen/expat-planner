"use client";
import { useState } from "react";
import { Sparkles, ChevronDown } from "lucide-react";
import { useApp, useResult } from "@/components/AppState";
import { EXAMPLES, parseProfileFallback, type Profile } from "@/lib/sim/profile";
import { ABROAD, FX_EUR_HUF, LIVE_CITIES, type LiveCityId } from "@/lib/data/cities";
import { grossFor, SCENARIOS } from "@/lib/sim/engine";
import { huNetMonthly } from "@/lib/sim/tax";
import { eur, huf } from "@/lib/ui/format";

type Opt<T extends string> = [T, string][];

export function ProfileView() {
  const { profile, setProfile, patchProfile, sentence, setSentence, questions, setQuestions, profileSource, setProfileSource, setCity, go } = useApp();
  const res = useResult();
  const [aiOpen, setAiOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const set = (p: Partial<Profile>) => { patchProfile(p); setProfileSource("kézi"); };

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
    setProfile(j.profile);
    setQuestions(j.questions);
    setProfileSource(j.source);
    setCity(j.profile.targetCity);
    setLoading(false);
  };

  const huNet = huNetMonthly(profile.huGrossMonthly, { age: profile.age, children: profile.children, isMother: profile.isMother, reliefs: true });
  const bpRelief = res.cities.budapest.reliefs;
  const occLabel = (o: Profile["occupation"], l: Profile["level"]) => (o === "dev" ? `${l === "mid" ? "medior" : l} szoftverfejlesztő` : profile.occupationLabel.includes("fejleszt") ? "munkavállaló" : profile.occupationLabel);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="kicker">Profil</div>
        <h1 className="mt-1 text-[26px] font-bold tracking-tight md:text-[30px]">Mondd el, honnan indulsz</h1>
        <p className="mt-1 max-w-[680px] text-[15px] leading-relaxed text-ink-2">Ezekből számolunk. Bármikor visszajöhetsz és átírhatod: a térkép, a városlap és az összevetés azonnal frissül. Fiók nincs, az adataid a böngésződben maradnak.</p>
      </div>

      <div className="card overflow-hidden">
        <button onClick={() => setAiOpen((o) => !o)} aria-expanded={aiOpen} className="flex w-full items-center gap-3 px-5 py-4 text-left hover:bg-canvas">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand"><Sparkles size={16} aria-hidden /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Vagy írd le egy mondatban, és kitöltöm helyetted</span>
            <span className="block text-xs text-muted">Az AI kiolvassa a válaszokat, te ellenőrzöd és javítod lent.</span>
          </span>
          <ChevronDown size={18} className={`text-muted transition-transform ${aiOpen ? "rotate-180" : ""}`} aria-hidden />
        </button>
        {aiOpen && (
          <form onSubmit={(e) => { e.preventDefault(); analyze(sentence); }} className="flex flex-col gap-3 border-t border-line-2 px-5 pb-5 pt-4">
            <textarea aria-label="Leírás magadról" rows={2} value={sentence} onChange={(e) => setSentence(e.target.value)}
              className="resize-y rounded-xl border border-[#CBD5E1] bg-white px-4 py-3 text-base leading-relaxed outline-none focus:border-brand" />
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted">Példák:</span>
              {EXAMPLES.map((ex) => (
                <button type="button" key={ex.label} onClick={() => { setSentence(ex.text); analyze(ex.text); }}
                  className="rounded-full border border-line bg-white px-3 py-1 text-xs text-ink-2 hover:border-brand hover:text-brand">{ex.label}</button>
              ))}
              <button disabled={loading} className="ml-auto flex h-10 items-center gap-2 rounded-[10px] bg-ink px-4 text-sm font-semibold text-white disabled:opacity-60">
                <Sparkles size={15} aria-hidden />{loading ? "Olvasom…" : "Kitöltés"}
              </button>
            </div>
            {profileSource === "ai" && <p className="text-xs text-brand">Kitöltve az AI-val. Nézd át a válaszokat lent.</p>}
            {profileSource === "fallback" && <p className="text-xs text-muted">Kitöltve szabályalapú olvasással (AI nélkül). Nézd át a válaszokat lent.</p>}
            {questions.length > 0 && (
              <div className="rounded-[10px] border border-[#CCFBF1] bg-brand-soft p-3 text-[13px] text-[#134E4A]">
                <b>Az AI pontosítana:</b> {questions.join(" ")}
              </div>
            )}
          </form>
        )}
      </div>

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-[1.6] flex-col gap-4">
          <Section title="Rólad">
            <Q label="Hány éves vagy?" hint="25 év alatt itthon SZJA-mentes a béred egy plafonig.">
              <NumIn value={profile.age} onChange={(v) => set({ age: Math.min(80, v) })} suffix="év" />
            </Q>
            <Q label="Hány gyereked van?">
              <Chips value={String(Math.min(profile.children, 3))} options={[["0", "Nincs"], ["1", "1"], ["2", "2"], ["3", "3 vagy több"]]} onChange={(v) => set({ children: Number(v) })} />
            </Q>
            {profile.children > 0 && (
              <Q label="Anya vagy?" hint="2026-tól a 30 év alatti és a kétgyermekes 40 év alatti anyák SZJA-mentesek.">
                <Chips value={profile.isMother ? "y" : "n"} options={[["y", "Igen"], ["n", "Nem"]]} onChange={(v) => set({ isMother: v === "y" })} />
              </Q>
            )}
          </Section>

          <Section title="Munka és pénz">
            <Q label="Mi a szakmád?">
              <Chips value={profile.occupation} options={[["dev", "Szoftverfejlesztő"], ["other", "Más szakma"]]} onChange={(v) => set({ occupation: v as Profile["occupation"], occupationLabel: occLabel(v as Profile["occupation"], profile.level) })} />
              {profile.occupation === "other" && (
                <input value={profile.occupationLabel} onChange={(e) => set({ occupationLabel: e.target.value })} aria-label="Szakma megnevezése" placeholder="pl. ápoló"
                  className="mt-2 h-10 w-full max-w-[280px] rounded-lg border border-line px-3 text-[15px] outline-none focus:border-brand" />
              )}
            </Q>
            <Q label="Milyen szinten?">
              <Chips value={profile.level} options={[["junior", "Junior (0–2 év)"], ["mid", "Medior (3–5 év)"], ["senior", "Senior"]]} onChange={(v) => set({ level: v as Profile["level"], occupationLabel: occLabel(profile.occupation, v as Profile["level"]) })} />
            </Q>
            <Q label="Mennyi a havi bruttó fizetésed most?" hint={`Ebből itthon nettó ${huf(huNet.net)} (${eur(huNet.net / FX_EUR_HUF)}).`}>
              <NumIn value={profile.huGrossMonthly} step={10000} onChange={(v) => set({ huGrossMonthly: v })} suffix="Ft / hó" wide />
            </Q>
            <Q label="Mennyi megtakarításod van?">
              <NumIn value={profile.savingsHuf} step={100000} onChange={(v) => set({ savingsHuf: v })} suffix="Ft" wide />
            </Q>
            <Q label="Van mesterdiplomád?" hint="Hollandiában 30 év alatt alacsonyabb bérküszöbbel jár a 30%-os adókedvezmény.">
              <Chips value={profile.hasMasters ? "y" : "n"} options={[["y", "Igen"], ["n", "Nem"]]} onChange={(v) => set({ hasMasters: v === "y" })} />
            </Q>
          </Section>

          <Section title="Lakás">
            <Q label="Hol laksz most?">
              <Chips value={profile.housing} options={[["rent", "Albérletben"], ["own", "Saját lakásban"]]} onChange={(v) => set({ housing: v as Profile["housing"], huRentMonthly: v === "rent" && !profile.huRentMonthly ? 220000 : profile.huRentMonthly })} />
            </Q>
            {profile.housing === "rent" ? (
              <Q label="Mennyi a havi albérleted?">
                <NumIn value={profile.huRentMonthly} step={10000} onChange={(v) => set({ huRentMonthly: v })} suffix="Ft / hó" wide />
              </Q>
            ) : (
              <Q label="Mi lenne a lakással, ha kimennél?" hint="Kiadva kb. 85%-a marad a budapesti átlagbérleti díjnak (adó és költségek után).">
                <Chips value={profile.flatPlan} options={[["rent_out", "Kiadnám"], ["keep", "Üresen tartanám"]]} onChange={(v) => set({ flatPlan: v as Profile["flatPlan"] })} />
              </Q>
            )}
          </Section>

          <Section title="Kint">
            <Q label="Melyik város érdekel leginkább?">
              <Chips value={profile.targetCity} options={ABROAD.map((id) => [id, LIVE_CITIES[id].name]) as Opt<LiveCityId>} onChange={(v) => { set({ targetCity: v as LiveCityId }); setCity(v as LiveCityId); }} />
            </Q>
            <Q label="Van konkrét ajánlatod? (éves bruttó)" hint="Ha üresen hagyod, a városi mediánnal vagy becsléssel számolunk, és ezt jelöljük.">
              <div className="flex flex-col gap-2">{ABROAD.map((id) => <OfferRow key={id} id={id} />)}</div>
            </Q>
            <Q label="Hogy beszélsz németül?" hint="Bécs, München. Ha nem jól, beszámoljuk a nyelvtanfolyamot.">
              <Chips value={profile.german} options={[["none", "Egyáltalán nem"], ["basic", "Alapfokon"], ["good", "Jól (B2+)"]]} onChange={(v) => set({ german: v as Profile["german"] })} />
            </Q>
            <Q label="És angolul?" hint="Amszterdamban angolul is lehet dolgozni.">
              <Chips value={profile.english} options={[["none", "Egyáltalán nem"], ["basic", "Alapfokon"], ["good", "Jól (B2+)"]]} onChange={(v) => set({ english: v as Profile["english"] })} />
            </Q>
            <Q label="Hányszor járnál haza egy évben?">
              <NumIn value={profile.tripsPerYear} onChange={(v) => set({ tripsPerYear: Math.min(52, v) })} suffix="út / év" />
            </Q>
          </Section>
        </div>

        <aside className="card flex min-w-0 flex-1 flex-col gap-3 p-5 lg:sticky lg:top-4">
          <h2 className="text-[15px] font-semibold">Ezzel számolunk</h2>
          <Row k="Itthoni nettó" v={`${eur(res.cities.budapest.month1.net)} / hó`} />
          <Row k="Itthoni havi megtakarítás" v={`${eur(res.cities.budapest.month1.savings)} / hó`} />
          <Row k="Kezdő vagyon" v={eur(res.startWealth)} />
          {ABROAD.map((id) => (
            <Row key={id} k={`${LIVE_CITIES[id].name}: bruttó`} v={`${eur(res.cities[id].grossAnnual)} / év · ${res.cities[id].grossSource}`} />
          ))}
          {bpRelief.length > 0 && (
            <p className="rounded-[10px] border border-[#CCFBF1] bg-brand-soft p-3 text-[13px] leading-snug text-[#134E4A]">
              {bpRelief.map((r) => r.label).join(", ")}: itthon havi {eur(bpRelief.reduce((a, b) => a + b.monthly, 0))}. Kint ezt elveszíted, beszámoljuk a különbségbe.
              {profile.age < 25 && " 25 éves korodtól itthon is megszűnik, ezt is hónapra pontosan számoljuk."}
            </p>
          )}
          <button onClick={() => go("terkep")} className="h-11 rounded-[10px] bg-brand text-sm font-semibold text-white hover:bg-brand-dark">Időgép →</button>
          <button onClick={() => go("varos")} className="h-10 rounded-[10px] border border-line text-sm font-semibold hover:bg-line-2">{LIVE_CITIES[profile.targetCity].name} városlapja</button>
        </aside>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card p-5">
      <h2 className="mb-1 text-[13px] font-semibold uppercase tracking-wide text-muted">{title}</h2>
      <div className="flex flex-col">{children}</div>
    </section>
  );
}

function Q({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-t border-line-2 py-3.5 first:border-t-0">
      <div className="text-[15px] font-semibold">{label}</div>
      {children}
      {hint && <div className="text-xs text-muted">{hint}</div>}
    </div>
  );
}

function Chips<T extends string>({ value, options, onChange }: { value: T | string; options: Opt<T>; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup">
      {options.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
          className={`h-10 rounded-[10px] border px-3.5 text-sm ${value === v ? "border-brand bg-brand-soft font-semibold text-brand" : "border-line bg-white text-ink-2 hover:border-faint"}`}>
          {l}
        </button>
      ))}
    </div>
  );
}

function NumIn({ value, onChange, step = 1, suffix, wide = false }: { value: number; onChange: (v: number) => void; step?: number; suffix: string; wide?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <input type="number" inputMode="numeric" min={0} step={step} value={Number.isFinite(value) ? value : 0}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
        className={`${wide ? "w-[180px]" : "w-[100px]"} h-10 rounded-lg border border-line px-3 text-base font-medium outline-none focus:border-brand`} />
      <span className="text-sm text-muted">{suffix}</span>
      {wide && value >= 1000 && <span className="text-sm text-faint">= {value.toLocaleString("hu-HU")}</span>}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-3 border-t border-line-2 pt-2 text-[13px] first-of-type:border-t-0"><span className="text-muted">{k}</span><span className="text-right font-semibold">{v}</span></div>;
}

function OfferRow({ id }: { id: LiveCityId }) {
  const { profile, patchProfile, setProfileSource } = useApp();
  const offer = profile.offers[id];
  const est = grossFor(id, { ...profile, offers: {} }, SCENARIOS.real).gross;
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-24 shrink-0 font-medium">{LIVE_CITIES[id].name}</span>
      <input type="number" inputMode="numeric" step={1000} min={0} placeholder={`becsült: ${Math.round(est).toLocaleString("hu-HU")}`} value={offer ?? ""}
        onChange={(e) => {
          const v = Number(e.target.value);
          const offers = { ...profile.offers };
          if (v > 0) offers[id] = v; else delete offers[id];
          patchProfile({ offers });
          setProfileSource("kézi");
        }}
        aria-label={`${LIVE_CITIES[id].name} éves bruttó ajánlat`}
        className="h-10 w-[180px] min-w-0 rounded-lg border border-line px-3 text-[15px] outline-none focus:border-brand" />
      <span className="text-xs text-muted">€ / év {offer ? "· ajánlat" : ""}</span>
    </div>
  );
}
