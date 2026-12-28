"use client";
import { useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useApp } from "@/components/AppState";
import { CitySelect, Modal } from "@/components/ui";
import { LIVE_CITIES } from "@/lib/data/cities";
import { SEED_NOTES, TOPICS, type Note, type Topic } from "@/lib/data/community";
import { sourcedNotes } from "@/lib/data/sourcedNotes";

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

/** One row of notes on short screens, two on taller ones, so the wall never needs scrolling.
 *  On a laptop the tab is the right half of the screen: three notes a row there. */
const onResize = (cb: () => void) => { window.addEventListener("resize", cb); return () => window.removeEventListener("resize", cb); };
function usePageSize() {
  const tall = useSyncExternalStore(onResize, () => window.innerHeight >= 820, () => true);
  // as many notes as the grid has columns: 1 / 2 (sm) / 3 (md and the half-screen panel)
  const cols = useSyncExternalStore(onResize, () => (window.innerWidth >= 768 ? 3 : window.innerWidth >= 640 ? 2 : 1), () => 3);
  return cols * (tall ? 2 : 1);
}

export function CommunityView() {
  const { profile, city, setCity } = useApp();
  const [topic, setTopic] = useState<Topic | "all">("all");
  const [own, setOwn] = useState<Note[]>(loadOwn);
  const [writing, setWriting] = useState(false);
  const [page, setPage] = useState(0);
  const PAGE = usePageSize();
  const target = LIVE_CITIES[city];

  const notes = [...own.filter((n) => n.city === city), ...SEED_NOTES.filter((n) => n.city === city), ...sourcedNotes(city)]
    .filter((n) => topic === "all" || n.topic === topic);
  const pages = Math.max(1, Math.ceil(notes.length / PAGE));
  const at = Math.min(page, pages - 1);
  const shown = notes.slice(at * PAGE, at * PAGE + PAGE);

  const pin = (n: Note) => {
    const next = [n, ...own];
    setOwn(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
    setWriting(false); setTopic("all"); setPage(0);
  };

  return (
    <div className="flex flex-col gap-3">
      <header className="pr-12">
        <span className="label">Community · {LIVE_CITIES[profile.home].name} → {target.name}</span>
        <h1 className="mt-1 text-[24px] font-semibold leading-[1.1] tracking-[-0.02em]">Notes from people who moved to {target.name}.</h1>
        <p className="mt-1 text-[12.5px] leading-snug text-fg-2">Demo data: notes marked “Demo” come from the app’s sourced facts (official statistics, laws, market data), each with its source link. Member notes will appear here once posting is live.</p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <CitySelect value={city} onChange={(c) => { setCity(c); setPage(0); }} label="City" exclude={profile.home} />
        <button type="button" onClick={() => setWriting(true)} className="btn-acc h-10"><Plus size={16} aria-hidden />Pin your tip</button>
        {pages > 1 && (
          <div className="ml-auto flex items-center gap-2 text-[13px] text-fg-2">
            <button type="button" onClick={() => setPage(at - 1)} disabled={at === 0} aria-label="Previous notes" className="btn-ghost h-9 w-9 px-0 disabled:opacity-30"><ChevronLeft size={16} /></button>
            <span className="font-mono">{at + 1} / {pages}</span>
            <button type="button" onClick={() => setPage(at + 1)} disabled={at >= pages - 1} aria-label="More notes" className="btn-ghost h-9 w-9 px-0 disabled:opacity-30"><ChevronRight size={16} /></button>
          </div>
        )}
      </div>

      <div role="radiogroup" aria-label="Topic" className="flex flex-wrap gap-1.5">
        {([["all", "All"], ...TOPICS] as [Topic | "all", string][]).map(([v, l]) => (
          <button key={v} type="button" role="radio" aria-checked={topic === v} onClick={() => { setTopic(v); setPage(0); }}
            className={`h-8 rounded-full px-3 text-[12.5px] transition-colors ${topic === v ? "bg-fg font-semibold text-bg" : "border border-edge text-fg-2 hover:text-fg"}`}>{l}</button>
        ))}
      </div>

      <section aria-label="Notes"
        className="rounded-[22px] bg-[#10151c] bg-[radial-gradient(#1c232d_1px,transparent_1px)] [background-size:18px_18px] px-5 py-5">
        {shown.length === 0 ? (
          <div className="mx-auto flex min-h-[220px] max-w-[420px] flex-col items-center justify-center gap-4 text-center">
            <p className="text-[17px] text-fg-2">No notes about {target.name}{topic === "all" ? "" : " on this topic"} yet.</p>
            <button type="button" onClick={() => setWriting(true)} className="btn-acc"><Plus size={16} aria-hidden />Be the first to pin one</button>
          </div>
        ) : (
          <ul className="grid gap-x-5 gap-y-6 sm:grid-cols-2 md:grid-cols-3">
            {shown.map((n, i) => <PostIt key={n.id} note={n} i={i} />)}
          </ul>
        )}
      </section>

      <Modal open={writing} onClose={() => setWriting(false)} title={`Pin a tip for ${target.name}`} width={620}>
        <NoteForm cityName={target.name} onPin={(topic, text, name) => pin({
          id: `own-${Date.now()}`, city, topic, text,
          member: { name: name || "Anonymous", from: LIVE_CITIES[profile.home].name, date: new Date().toLocaleDateString("en-GB", { month: "short", year: "numeric" }) },
        })} />
      </Modal>
    </div>
  );
}

function PostIt({ note, i }: { note: Note; i: number }) {
  const paper = note.member && !note.demo ? "bg-acc text-[#1d2a10]" : PAPER[i % PAPER.length];
  const topic = TOPICS.find(([t]) => t === note.topic)?.[1];
  return (
    <li className={`relative flex min-h-[172px] flex-col gap-2 px-4 pb-3 pt-6 lg:min-h-[150px] lg:gap-1.5 lg:px-3.5 lg:pt-5 shadow-[0_14px_24px_rgba(0,0,0,0.45)] transition-transform duration-200 hover:z-10 hover:rotate-0 hover:scale-[1.03] ${paper}`}
      style={{ transform: `rotate(${TILT[i % TILT.length]}deg) translateY(${LIFT[i % LIFT.length]}px)` }}>
      <span aria-hidden className="absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full shadow-[0_2px_3px_rgba(0,0,0,0.5)]" style={{ background: PIN[i % PIN.length] }} />
      <span className="flex justify-between gap-2 text-[10.5px] font-bold uppercase tracking-[0.06em] opacity-75">
        {topic}{note.demo ? <span>Demo</span> : note.member && <span>Member</span>}
      </span>
      <p className="font-hand text-[16.5px] leading-[1.28] lg:text-[15px] lg:leading-[1.25]">{note.text}</p>
      <span className="mt-auto text-[10.5px] leading-snug opacity-80">
        {note.source ? (
          <>{note.demo ? "Demo · " : "Summarised from "}{note.source.label} · <a href={note.source.url} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">source</a></>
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
      className="grid gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
      <div className="flex flex-col gap-2">
        <label htmlFor="tip" className="text-[14px] font-semibold">Your tip for people moving to {cityName}</label>
        <textarea id="tip" rows={5} autoFocus maxLength={MAX} value={text} onChange={(e) => setText(e.target.value)}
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
