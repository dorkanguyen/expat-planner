"use client";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { useApp } from "@/components/AppState";
import { CitySelect, PageHead } from "@/components/ui";
import { LIVE_CITIES } from "@/lib/data/cities";
import { SEED_NOTES, TOPICS, type Note, type Topic } from "@/lib/data/community";

const KEY = "expat-planner:notes";
const MAX = 280;

/* Post-it look: pastel paper, dark ink, a pin. Members' own notes are lime. */
const PAPER = ["bg-[#f4e27c] text-[#1e1a08]", "bg-[#a8d8f0] text-[#08202c]", "bg-[#f6b8c8] text-[#2c0c16]", "bg-[#ffc98a] text-[#2c1704]", "bg-[#cfe6a8] text-[#15200a]"];
const PIN = ["#d9483b", "#2e5fd0", "#1e7a4a", "#1e1e1e"];
const TILT = [-2, 1.5, -1, 2, -1.5, 1, -0.5];
const LIFT = [0, 10, 0, 6, 12, 0, 4];

function loadOwn(): Note[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Note[]; } catch { return []; }
}

export function CommunityView() {
  const { profile, city, setCity } = useApp();
  const [topic, setTopic] = useState<Topic | "all">("all");
  const [own, setOwn] = useState<Note[]>(loadOwn);
  const [writing, setWriting] = useState(false);
  const target = LIVE_CITIES[city];

  const notes = [...own.filter((n) => n.city === city), ...SEED_NOTES.filter((n) => n.city === city)]
    .filter((n) => topic === "all" || n.topic === topic);

  const pin = (n: Note) => {
    const next = [n, ...own];
    setOwn(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
    setWriting(false);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHead label={`Community · ${LIVE_CITIES[profile.home].name} → ${target.name}`}
        title={<>Notes from people who moved to {target.name}.</>}
        sub="Tips pinned by people who did it. To start the wall, we summarised public guides and expat forums; each of those notes links to its source."
        right={<>
          <CitySelect value={city} onChange={setCity} label="City" exclude={profile.home} />
          <button type="button" onClick={() => setWriting((w) => !w)} className="btn-acc">
            {writing ? <X size={16} aria-hidden /> : <Plus size={16} aria-hidden />}{writing ? "Close" : "Pin your tip"}
          </button>
        </>} />

      {writing && <NoteForm cityName={target.name} onPin={(topic, text, name) => pin({
        id: `own-${Date.now()}`, city, topic, text,
        member: { name: name || "Anonymous", from: LIVE_CITIES[profile.home].name, date: new Date().toLocaleDateString("en-GB", { month: "short", year: "numeric" }) },
      })} />}

      <div role="radiogroup" aria-label="Topic" className="flex flex-wrap gap-2">
        {([["all", "All"], ...TOPICS] as [Topic | "all", string][]).map(([v, l]) => (
          <button key={v} type="button" role="radio" aria-checked={topic === v} onClick={() => setTopic(v)}
            className={`h-11 rounded-full px-4 text-[14px] transition-colors ${topic === v ? "bg-fg font-semibold text-bg" : "border border-edge text-fg-2 hover:text-fg"}`}>{l}</button>
        ))}
      </div>

      <section aria-label="Notes"
        className="rounded-[26px] bg-[#10151c] bg-[radial-gradient(#1c232d_1px,transparent_1px)] [background-size:18px_18px] px-5 py-9 md:px-9 md:py-12">
        {notes.length === 0 ? (
          <div className="mx-auto flex max-w-[420px] flex-col items-center gap-4 py-10 text-center">
            <p className="text-[17px] text-fg-2">No notes about {target.name}{topic === "all" ? "" : " on this topic"} yet.</p>
            <button type="button" onClick={() => setWriting(true)} className="btn-acc"><Plus size={16} aria-hidden />Be the first to pin one</button>
          </div>
        ) : (
          <ul className="grid gap-x-9 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {notes.map((n, i) => <PostIt key={n.id} note={n} i={i} />)}
          </ul>
        )}
      </section>
    </div>
  );
}

function PostIt({ note, i }: { note: Note; i: number }) {
  const paper = note.member ? "bg-acc text-[#1d2a10]" : PAPER[i % PAPER.length];
  const topic = TOPICS.find(([t]) => t === note.topic)?.[1];
  return (
    <li className={`relative flex min-h-[200px] flex-col gap-3 px-5 pb-4 pt-7 shadow-[0_14px_24px_rgba(0,0,0,0.45)] transition-transform duration-200 hover:z-10 hover:rotate-0 hover:scale-[1.03] ${paper}`}
      style={{ transform: `rotate(${TILT[i % TILT.length]}deg) translateY(${LIFT[i % LIFT.length]}px)` }}>
      <span aria-hidden className="absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full shadow-[0_2px_3px_rgba(0,0,0,0.5)]" style={{ background: PIN[i % PIN.length] }} />
      <span className="flex justify-between text-[11.5px] font-bold uppercase tracking-[0.06em] opacity-75">
        {topic}{note.member && <span>From a member</span>}
      </span>
      <p className="font-hand text-[21px] leading-[1.28]">{note.text}</p>
      <span className="mt-auto text-[12px] opacity-80">
        {note.source ? (
          <>Summarised from {note.source.label} · <a href={note.source.url} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">source</a></>
        ) : note.member ? (
          <>{note.member.name} · moved from {note.member.from} · {note.member.date}</>
        ) : null}
      </span>
    </li>
  );
}

function NoteForm({ cityName, onPin }: { cityName: string; onPin: (topic: Topic, text: string, name: string) => void }) {
  const [topic, setTopic] = useState<Topic>("housing");
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) onPin(topic, text.trim(), name.trim()); }}
      className="pop-in tile grid gap-4 p-5 md:grid-cols-[minmax(0,1fr)_260px] md:p-6">
      <div className="flex flex-col gap-2">
        <label htmlFor="tip" className="text-[14px] font-semibold">Your tip for people moving to {cityName}</label>
        <textarea id="tip" rows={3} maxLength={MAX} value={text} onChange={(e) => setText(e.target.value)}
          placeholder="One thing you wish you had known before the move…"
          className="w-full resize-none rounded-[14px] border border-edge bg-bg/70 p-3 text-[15px] leading-relaxed outline-none placeholder:text-faint focus:border-acc" />
        <span className="self-end font-mono text-[11px] text-dim">{text.length}/{MAX}</span>
      </div>
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 text-[13px] text-fg-2">Topic
          <select value={topic} onChange={(e) => setTopic(e.target.value as Topic)} className="field cursor-pointer">
            {TOPICS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] text-fg-2">Your first name (optional)
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} className="field" placeholder="Anonymous" />
        </label>
        <button disabled={!text.trim()} className="btn-acc mt-auto">Pin it</button>
        <span className="text-[11.5px] text-dim">For now your note is saved on this device only.</span>
      </div>
    </form>
  );
}
