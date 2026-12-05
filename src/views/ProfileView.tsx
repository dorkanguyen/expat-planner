"use client";
import { useState } from "react";
import { Sparkles, ChevronDown } from "lucide-react";
import { useApp, useResult } from "@/components/AppState";
import { EXAMPLES, parseProfileFallback, type Profile } from "@/lib/sim/profile";
import { COST_CATS, FX_EUR_HUF, LIVE_CITIES, type LiveCityId } from "@/lib/data/cities";
import { avgGross, BASE_M2, grossFor, MORTGAGE, SCENARIOS, SPEND_CATS, flatPrice, type SpendCat } from "@/lib/sim/engine";
import { CitySelect, PageHead } from "@/components/ui";
import { eur, huf } from "@/lib/ui/format";

type Opt<T extends string> = [T, string][];

export function ProfileView() {
  const { profile, setProfile, patchProfile, sentence, setSentence, questions, setQuestions, profileSource, setProfileSource, setCity, go } = useApp();
  const res = useResult();
  const [aiOpen, setAiOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const set = (p: Partial<Profile>) => { patchProfile(p); setProfileSource("kézi"); };
  /** ajánlatmező: a célváros és ahol már van ajánlat */
  const offerCities = [profile.targetCity, ...(Object.keys(profile.offers) as LiveCityId[]).filter((id) => id !== profile.targetCity && id in LIVE_CITIES)];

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

  const home = LIVE_CITIES[profile.home];
  const hu = profile.home === "budapest";
  /** a profil összegei Ft-ban tárolódnak; nem magyar otthonnál euróban mutatjuk */
  const unit = hu ? "Ft" : "€";
  const show = (hufV: number) => Math.round(hu ? hufV : hufV / FX_EUR_HUF);
  const store = (v: number) => (hu ? v : v * FX_EUR_HUF);
  const fromEur = (e: number) => Math.round(hu ? e * FX_EUR_HUF : e);
  const money = (e: number) => (hu ? huf(e * FX_EUR_HUF) : eur(e));
  const homeRes = res.cities[profile.home];
  const bpRelief = hu ? homeRes.reliefs : [];
  const avgMonthly = avgGross(profile.home, profile) / 12;
  const price = flatPrice(profile.home, profile.flatM2);
  const occLabel = (o: Profile["occupation"], l: Profile["level"]) => (o === "dev" ? `${l === "mid" ? "medior" : l} szoftverfejlesztő` : profile.occupationLabel.includes("fejleszt") ? "munkavállaló" : profile.occupationLabel);

  return (
    <div className="flex flex-col gap-8">
      <PageHead label="Profil" title="Mondd el, honnan indulsz"
        sub={`Semmit nem kötelező kitölteni: amit üresen hagysz, ott egy átlagos ${home.inName} élő ember számaival számolunk. Ugyanazokkal az igényekkel (lakásméret, költések) tesszük át egy másik városba. Fiók nincs, minden a böngésződben marad.`} />

      <div className="tile overflow-hidden">
        <button onClick={() => setAiOpen((o) => !o)} aria-expanded={aiOpen} className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-white/[0.02]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-acc text-bg"><Sparkles size={16} aria-hidden /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">Vagy írd le egy mondatban, és kitöltöm helyetted</span>
            <span className="block text-[12.5px] text-dim">Az AI kiolvassa a válaszokat, te ellenőrzöd és javítod lent.</span>
          </span>
          <ChevronDown size={18} className={`text-dim transition-transform ${aiOpen ? "rotate-180" : ""}`} aria-hidden />
        </button>
        {aiOpen && (
          <form onSubmit={(e) => { e.preventDefault(); analyze(sentence); }} className="flex flex-col gap-3 border-t border-edge-2 px-5 pb-5 pt-4">
            <textarea aria-label="Leírás magadról" rows={2} value={sentence} onChange={(e) => setSentence(e.target.value)}
              className="field h-auto resize-y py-3 text-[15px] leading-relaxed" />
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="label">Példák</span>
              {EXAMPLES.map((ex) => (
                <button type="button" key={ex.label} onClick={() => { setSentence(ex.text); analyze(ex.text); }}
                  className="rounded-full border border-edge px-3 py-1 text-[12px] text-fg-2 transition-colors hover:border-acc hover:text-acc">{ex.label}</button>
              ))}
              <button disabled={loading} className="btn-acc ml-auto">
                <Sparkles size={15} aria-hidden />{loading ? "Olvasom…" : "Kitöltés"}
              </button>
            </div>
            {profileSource === "ai" && <p className="text-[12px] text-acc">Kitöltve az AI-val. Nézd át a válaszokat lent.</p>}
            {profileSource === "fallback" && <p className="text-[12px] text-dim">Kitöltve szabályalapú olvasással (AI nélkül). Nézd át a válaszokat lent.</p>}
            {questions.length > 0 && (
              <div className="rounded-xl border border-acc/25 bg-acc/[0.06] p-3 text-[13px] text-fg">
                <b>Az AI pontosítana:</b> {questions.join(" ")}
              </div>
            )}
          </form>
        )}
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-[1.6] flex-col gap-3">
          <Section title="Honnan">
            <Q label="Hol élsz most?" hint="Ehhez a városhoz mérünk mindent a térképen is.">
              <CitySelect value={profile.home} label="Honnan" onChange={(v) => { set({ home: v, targetCity: v === profile.targetCity ? (v === "vienna" ? "budapest" : "vienna") : profile.targetCity }); }} />
            </Q>
          </Section>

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
                  className="field mt-2 w-full max-w-[280px] text-[15px]" />
              )}
            </Q>
            <Q label="Milyen szinten?">
              <Chips value={profile.level} options={[["junior", "Junior (0–2 év)"], ["mid", "Medior (3–5 év)"], ["senior", "Senior"]]} onChange={(v) => set({ level: v as Profile["level"], occupationLabel: occLabel(profile.occupation, v as Profile["level"]) })} />
            </Q>
            <Q label="Mennyi a havi bruttó fizetésed most?" hint={`Ebből ${home.inName} nettó ${money(homeRes.month1.net)} / hó.`}>
              <Chips value={profile.salaryAuto ? "avg" : "own"} options={[["avg", `Átlagos: ${money(avgMonthly)}`], ["own", "Megadom a sajátom"]]}
                onChange={(v) => set(v === "avg" ? { salaryAuto: true } : { salaryAuto: false, huGrossMonthly: profile.salaryAuto ? avgMonthly * FX_EUR_HUF : profile.huGrossMonthly })} />
              {!profile.salaryAuto && <NumIn value={show(profile.huGrossMonthly)} step={hu ? 10000 : 100} onChange={(v) => set({ huGrossMonthly: store(v) })} suffix={`${unit} / hó`} wide />}
            </Q>
            <Q label="Mennyi megtakarításod van?">
              <NumIn value={show(profile.savingsHuf)} step={hu ? 100000 : 1000} onChange={(v) => set({ savingsHuf: store(v) })} suffix={unit} wide />
            </Q>
            <Q label="Van mesterdiplomád?" hint="Hollandiában 30 év alatt alacsonyabb bérküszöbbel jár a 30%-os adókedvezmény.">
              <Chips value={profile.hasMasters ? "y" : "n"} options={[["y", "Igen"], ["n", "Nem"]]} onChange={(v) => set({ hasMasters: v === "y" })} />
            </Q>
          </Section>

          <Section title="Lakás">
            <Q label="Albérlet vagy saját lakás?" hint="Ugyanígy laksz majd a másik városban is: albérletben, vagy ott is megveszed.">
              <Chips value={profile.housing} options={[["rent", "Albérlet"], ["own", "Saját (megvett) lakás"]]} onChange={(v) => set({ housing: v as Profile["housing"] })} />
            </Q>
            <Q label="Mekkora lakásban élsz?" hint="Mindenhol ugyanekkora lakással számolunk.">
              <NumIn value={profile.flatM2} step={5} onChange={(v) => set({ flatM2: Math.max(15, Math.min(250, v)) })} suffix="m²" />
            </Q>
            {profile.housing === "rent" ? (
              <Q label="Mennyi a havi albérleted?" hint="Ha üresen hagyod, a városi átlag m²-árával számolunk.">
                <OptNum value={profile.huRentMonthly > 0 ? show(profile.huRentMonthly) : null} placeholder={fromEur((home.cost.rent / BASE_M2) * profile.flatM2)}
                  onChange={(v) => set({ huRentMonthly: v === null ? 0 : store(v) })} suffix={`${unit} / hó`} />
              </Q>
            ) : (
              <p className="border-t border-edge-2 py-4 text-[13px] leading-relaxed text-fg-2">
                Egy {profile.flatM2} m²-es lakás {home.inName} kb. <b className="font-mono text-fg">{money(price)}</b>. {Math.round(MORTGAGE.down * 100)}% önerővel,
                {" "}{MORTGAGE.years} éves {String(MORTGAGE.rate * 100).replace(".", ",")}%-os hitellel számolunk: havi költségnek a kamat és {MORTGAGE.upkeep * 100}% fenntartás számít, a törlesztés tőkerésze a vagyonodat gyarapítja.
              </p>
            )}
          </Section>

          <Section title="Havi költések">
            <p className="pb-1 text-[12.5px] text-dim">Üresen hagyva {home.inName} átlagos költésével számolunk. Más városban ugyanezt az életmódot az ottani árakon számoljuk.</p>
            <div className="grid gap-x-6 sm:grid-cols-2">
              {SPEND_CATS.map((cat) => (
                <Q key={cat} label={COST_CATS.find((k) => k.id === cat)!.label}>
                  <OptNum value={profile.spend[cat] != null ? show(profile.spend[cat]!) : null} placeholder={fromEur(home.cost[cat])}
                    onChange={(v) => { const sp = { ...profile.spend }; if (v === null) delete sp[cat as SpendCat]; else sp[cat as SpendCat] = store(v); set({ spend: sp }); }} suffix={`${unit} / hó`} />
                </Q>
              ))}
            </div>
          </Section>

          <Section title="Kint">
            <Q label="Melyik város érdekel leginkább?">
              <CitySelect value={profile.targetCity} exclude={profile.home} onChange={(v) => { set({ targetCity: v }); setCity(v); }} />
            </Q>
            <Q label="Van konkrét ajánlatod? (éves bruttó)" hint="Ha üresen hagyod, a városi mediánnal vagy becsléssel számolunk, és ezt jelöljük.">
              <div className="flex flex-col gap-2">{offerCities.map((id) => <OfferRow key={id} id={id} />)}</div>
            </Q>
            <Q label="Hogy beszélsz németül?" hint="Német nyelvű városok (Bécs, München, Berlin, Zürich). Ha nem jól, beszámoljuk a nyelvtanfolyamot.">
              <Chips value={profile.german} options={[["none", "Egyáltalán nem"], ["basic", "Alapfokon"], ["good", "Jól (B2+)"]]} onChange={(v) => set({ german: v as Profile["german"] })} />
            </Q>
            <Q label="És angolul?" hint="A többi városban angol munkanyelvvel számolunk.">
              <Chips value={profile.english} options={[["none", "Egyáltalán nem"], ["basic", "Alapfokon"], ["good", "Jól (B2+)"]]} onChange={(v) => set({ english: v as Profile["english"] })} />
            </Q>
            <Q label="Hányszor járnál haza egy évben?">
              <NumIn value={profile.tripsPerYear} onChange={(v) => set({ tripsPerYear: Math.min(52, v) })} suffix="út / év" />
            </Q>
          </Section>
        </div>

        <aside className="tile flex min-w-0 flex-1 flex-col gap-3 p-5 md:p-6 lg:sticky lg:top-6">
          <h2 className="font-display text-[19px] font-semibold tracking-[-0.01em]">Ezzel számolunk</h2>
          <Row k={`${home.name}: nettó`} v={`${eur(homeRes.month1.net)} / hó`} />
          <Row k={`${home.name}: költés`} v={`${eur(homeRes.month1.spend)} / hó`} />
          <Row k={`${home.name}: havi megtakarítás`} v={`${eur(homeRes.month1.savings)} / hó`} />
          <Row k="Kezdő vagyon" v={eur(res.startWealth)} />
          <Row k={`${LIVE_CITIES[profile.targetCity].name}: bruttó`} v={`${eur(res.cities[profile.targetCity].grossAnnual)} / év · ${res.cities[profile.targetCity].grossSource}`} />
          {bpRelief.length > 0 && (
            <p className="rounded-xl border border-acc/25 bg-acc/[0.06] p-3 text-[13px] leading-snug text-fg-2">
              {bpRelief.map((r) => r.label).join(", ")}: Magyarországon havi {eur(bpRelief.reduce((a, b) => a + b.monthly, 0))}. Kint ezt elveszíted, beszámoljuk a különbségbe.
              {profile.age < 25 && " 25 éves korodtól itthon is megszűnik, ezt is hónapra pontosan számoljuk."}
            </p>
          )}
          <button onClick={() => go("terkep")} className="btn-acc mt-1 w-full">Vissza a térképre →</button>
          <button onClick={() => go("varos")} className="btn-ghost w-full">{LIVE_CITIES[profile.targetCity].name} városlapja</button>
        </aside>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="tile p-5 md:p-6">
      <h2 className="label mb-1">{title}</h2>
      <div className="flex flex-col">{children}</div>
    </section>
  );
}

function Q({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 border-t border-edge-2 py-4 first:border-t-0">
      <div className="text-[16px] font-medium text-fg">{label}</div>
      {children}
      {hint && <div className="text-[12px] text-dim">{hint}</div>}
    </div>
  );
}

function Chips<T extends string>({ value, options, onChange }: { value: T | string; options: Opt<T>; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup">
      {options.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
          className={`h-10 rounded-full border px-4 text-[13.5px] transition-colors ${value === v ? "border-acc bg-acc font-semibold text-bg" : "border-edge text-fg-2 hover:border-[#3a4558] hover:text-fg"}`}>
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
        className={`field ${wide ? "w-[180px]" : "w-[100px]"} font-mono text-[15px]`} />
      <span className="text-[13px] text-dim">{suffix}</span>
      {wide && value >= 1000 && <span className="font-mono text-[12.5px] text-faint">= {value.toLocaleString("hu-HU")}</span>}
    </div>
  );
}

/** Üresen hagyható szám: üres = átlag (a placeholder mutatja) */
function OptNum({ value, placeholder, onChange, suffix }: { value: number | null; placeholder: number; onChange: (v: number | null) => void; suffix: string }) {
  return (
    <div className="flex items-center gap-2">
      <input type="number" inputMode="numeric" min={0} value={value ?? ""} placeholder={`átlag: ${placeholder.toLocaleString("hu-HU")}`}
        onChange={(e) => onChange(e.target.value === "" ? null : Math.max(0, Number(e.target.value) || 0))}
        className="field w-[180px] font-mono text-[15px]" />
      <span className="text-[13px] text-dim">{suffix}</span>
      {value !== null && <button type="button" onClick={() => onChange(null)} className="text-[12px] text-dim underline-offset-2 hover:text-fg hover:underline">átlag</button>}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-3 border-t border-edge-2 pt-2.5 text-[13px] first-of-type:border-t-0"><span className="text-dim">{k}</span><span className="text-right font-mono text-fg">{v}</span></div>;
}

function OfferRow({ id }: { id: LiveCityId }) {
  const { profile, patchProfile, setProfileSource } = useApp();
  const offer = profile.offers[id];
  const est = grossFor(id, { ...profile, offers: {} }, SCENARIOS.real).gross;
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-24 shrink-0 text-fg-2">{LIVE_CITIES[id].name}</span>
      <input type="number" inputMode="numeric" step={1000} min={0} placeholder={`becsült: ${Math.round(est).toLocaleString("hu-HU")}`} value={offer ?? ""}
        onChange={(e) => {
          const v = Number(e.target.value);
          const offers = { ...profile.offers };
          if (v > 0) offers[id] = v; else delete offers[id];
          patchProfile({ offers });
          setProfileSource("kézi");
        }}
        aria-label={`${LIVE_CITIES[id].name} éves bruttó ajánlat`}
        className="field w-[180px] min-w-0 font-mono text-[14px]" />
      <span className="text-[12px] text-dim">€ / év {offer ? "· ajánlat" : ""}</span>
    </div>
  );
}
