"use client";
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { useApp, useResult } from "@/components/AppState";
import { EXAMPLES, parseProfileFallback, type Profile } from "@/lib/sim/profile";
import { ABROAD, FX_EUR_HUF, LIVE_CITIES, type LiveCityId } from "@/lib/data/cities";
import { grossFor, SCENARIOS } from "@/lib/sim/engine";
import { eur, huf } from "@/lib/ui/format";

export function ProfileView() {
  const { profile, setProfile, patchProfile, sentence, setSentence, questions, setQuestions, profileSource, setProfileSource, setCity, go } = useApp();
  const res = useResult();
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const analyze = async (text: string) => {
    setLoading(true);
    setErr("");
    try {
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
    } catch {
      setErr("Az elemzés most nem sikerült. Töltsd ki kézzel a kártyákat.");
    } finally {
      setLoading(false);
    }
  };

  const bpRelief = res.cities.budapest.reliefs;
  return (
    <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
      <div className="flex min-w-0 flex-[1.3] flex-col gap-5 pt-2">
        <div className="text-[13px] font-semibold tracking-wide text-brand">KÜLFÖLDI MUNKA, VALÓS SZÁMOKKAL</div>
        <h1 className="text-[32px] font-bold leading-[1.08] tracking-tight md:text-[44px]">Kimennél, és meggazdagodnál? Nézzük meg.</h1>
        <p className="max-w-[560px] text-[17px] leading-relaxed text-ink-2">
          Valós 2026-os adó-, bér- és lakbéradatokból számoljuk ki, mennyi pénzed lenne 5 év múlva külföldön ahhoz képest, ha itthon maradsz.
        </p>
        <form onSubmit={(e) => { e.preventDefault(); analyze(sentence); }} className="flex flex-col gap-3">
          <label htmlFor="sentence" className="text-[13px] font-semibold text-ink-2">Mesélj magadról egy-két mondatban</label>
          <textarea id="sentence" rows={3} value={sentence} onChange={(e) => setSentence(e.target.value)}
            className="resize-y rounded-xl border border-[#CBD5E1] bg-white px-4 py-3.5 text-base leading-relaxed outline-none focus:border-brand" />
          <div className="flex flex-wrap gap-1.5">
            <span className="self-center text-xs text-muted">Példák:</span>
            {EXAMPLES.map((ex) => (
              <button type="button" key={ex.label} onClick={() => { setSentence(ex.text); analyze(ex.text); }}
                className="rounded-full border border-line bg-white px-3 py-1 text-xs text-ink-2 hover:border-brand hover:text-brand">{ex.label}</button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button disabled={loading} className="flex h-12 items-center gap-2 rounded-[10px] bg-ink px-5 text-[15px] font-semibold text-white hover:bg-ink-2 disabled:opacity-60">
              <Sparkles size={16} aria-hidden />{loading ? "Az AI olvassa…" : "Profil készítése"}
            </button>
            <button type="button" onClick={() => go("terkep")} className="h-12 rounded-[10px] border border-line bg-white px-5 text-[15px] font-semibold hover:bg-line-2">Időgép →</button>
            <span className="text-[13px] text-muted">Nincs fiók: az adataid a böngésződben maradnak, az AI csak a mondatot kapja meg.</span>
          </div>
          {err && <p className="text-sm text-behind">{err}</p>}
        </form>
      </div>

      <section className="card flex min-w-0 flex-1 flex-col gap-4 p-5" aria-label="Profil">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[15px] font-semibold">Profil</h2>
          <span className="text-xs text-muted">{profileSource === "ai" ? "Az AI töltötte ki, te javítod" : profileSource === "fallback" ? "Szabályalapú olvasás (AI nélkül), javítsd nyugodtan" : profileSource === "demo" ? "Demó-profil" : "Kézzel szerkesztve"}</span>
        </div>
        {questions.length > 0 && (
          <div className="flex flex-col gap-1.5 rounded-[10px] border border-[#CCFBF1] bg-brand-soft p-3">
            <div className="text-xs font-semibold text-[#134E4A]">Az AI pontosítana:</div>
            {questions.map((q) => <div key={q} className="text-[13px] text-[#134E4A]">• {q}</div>)}
            <div className="text-[11.5px] text-[#134E4A]/80">Írd bele a választ a mondatba, vagy javítsd lent a mezőt.</div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Num label="Kor" value={profile.age} onChange={(v) => { patchProfile({ age: v }); setProfileSource("kézi"); }} />
          <Num label="Bruttó / hó (Ft)" value={profile.huGrossMonthly} step={10000} onChange={(v) => { patchProfile({ huGrossMonthly: v }); setProfileSource("kézi"); }} />
          <Num label="Megtakarítás (Ft)" value={profile.savingsHuf} step={100000} onChange={(v) => { patchProfile({ savingsHuf: v }); setProfileSource("kézi"); }} />
          <Num label="Gyerekek száma" value={profile.children} onChange={(v) => { patchProfile({ children: Math.max(0, Math.min(6, v)) }); setProfileSource("kézi"); }} />
          <Sel label="Szakma" value={profile.occupation} options={[["dev", "Szoftverfejlesztő"], ["other", "Más szakma"]]}
            onChange={(v) => patchProfile({ occupation: v as Profile["occupation"], occupationLabel: v === "dev" ? `${profile.level === "mid" ? "medior" : profile.level} szoftverfejlesztő` : profile.occupationLabel.includes("fejleszt") ? "munkavállaló" : profile.occupationLabel })} />
          <Sel label="Szint" value={profile.level} options={[["junior", "Junior"], ["mid", "Medior"], ["senior", "Senior"]]}
            onChange={(v) => patchProfile({ level: v as Profile["level"], occupationLabel: profile.occupation === "dev" ? `${v === "mid" ? "medior" : v} szoftverfejlesztő` : profile.occupationLabel })} />
          <Sel label="Lakás itthon" value={profile.housing} options={[["rent", "Albérlet"], ["own", "Saját lakás"]]} onChange={(v) => patchProfile({ housing: v as Profile["housing"] })} />
          {profile.housing === "rent"
            ? <Num label="Albérlet / hó (Ft)" value={profile.huRentMonthly} step={10000} onChange={(v) => patchProfile({ huRentMonthly: v })} />
            : <Sel label="A lakás, ha kimész" value={profile.flatPlan} options={[["rent_out", "Kiadom"], ["keep", "Üresen tartom"]]} onChange={(v) => patchProfile({ flatPlan: v as Profile["flatPlan"] })} />}
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-[13px]">
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={profile.isMother} onChange={(e) => patchProfile({ isMother: e.target.checked })} />Anya vagyok</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={profile.hasMasters} onChange={(e) => patchProfile({ hasMasters: e.target.checked })} />Mesterdiplomám van</label>
        </div>
        <div className="flex flex-col gap-2 border-t border-line-2 pt-3">
          <div className="text-[13px] font-semibold">Külföldi bér (éves bruttó, EUR)</div>
          {ABROAD.map((id) => <OfferRow key={id} id={id} />)}
          <p className="text-[11.5px] text-muted">Ha nincs ajánlatod, a városi fejlesztői mediánnal (Euro Top Tech, C) vagy a magyar bér becsült szorzójával (D) számolunk, a reális forgatókönyvben {Math.round(SCENARIOS.real.salaryFactor * 100)}%-on.</p>
        </div>
        {bpRelief.length > 0 && (
          <p className="rounded-[10px] border border-[#CCFBF1] bg-brand-soft p-3 text-[13px] leading-snug text-[#134E4A]">
            {bpRelief.map((r) => r.label).join(", ")}: itthon havi {eur(bpRelief.reduce((a, b) => a + b.monthly, 0))}-t ér ({huf(bpRelief.reduce((a, b) => a + b.monthly, 0) * FX_EUR_HUF)}). Kint ezt elveszíted, beszámolom a különbségbe.
            {profile.age < 25 && " 25 éves korodtól itthon is megszűnik, ezt is számoljuk."}
          </p>
        )}
        <button onClick={() => go("terkep")} className="h-11 rounded-[10px] bg-brand text-sm font-semibold text-white hover:bg-brand-dark">Mentés és időgép →</button>
      </section>
    </div>
  );
}

function Num({ label, value, onChange, step = 1 }: { label: string; value: number; onChange: (v: number) => void; step?: number }) {
  return (
    <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">{label}
      <input type="number" inputMode="numeric" value={Number.isFinite(value) ? value : 0} step={step} min={0}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
        className="h-10 rounded-lg border border-line px-2.5 text-[15px] font-medium text-ink outline-none focus:border-brand" />
    </label>
  );
}

function Sel({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">{label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-10 rounded-lg border border-line bg-white px-2 text-[15px] font-medium text-ink outline-none focus:border-brand">
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

function OfferRow({ id }: { id: LiveCityId }) {
  const { profile, patchProfile } = useApp();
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
        }}
        aria-label={`${LIVE_CITIES[id].name} éves bruttó ajánlat`}
        className="h-9 min-w-0 flex-1 rounded-lg border border-line px-2.5 text-[14px] outline-none focus:border-brand" />
      <span className="w-16 shrink-0 text-right text-[11px] text-muted">{offer ? "ajánlat" : "becsült"}</span>
    </div>
  );
}
