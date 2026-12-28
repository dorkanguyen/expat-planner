import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ALL_FACTS } from "../facts";

/** Sites that are never a reliable source (docs/DATA.md "Reliable data only"). */
const BANNED = /numbeo|expatistan|wikipedia|idealista|immowelt|otodom|seloger|moveabroadindex/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const today = new Date().toISOString().slice(0, 10);

describe("data quality: facts used by the app", () => {
  const verified = ALL_FACTS.filter((f) => f.status === "verified");

  it("every verified fact names an https source, a publisher and a title", () => {
    const bad = verified.filter((f) => !f.source?.url?.startsWith("https://") || !f.source.publisher || !f.source.title);
    expect(bad.map((f) => f.id)).toEqual([]);
  });

  it("every verified fact has a valid check date that is not in the future", () => {
    const bad = verified.filter((f) => !DATE.test(f.checked) || f.checked > today);
    expect(bad.map((f) => f.id)).toEqual([]);
  });

  it("no verified fact comes from a banned (unofficial) site", () => {
    // Labelled exceptions the user approved are checked against their own list in rent-exceptions.test.ts.
    const approved = (f: (typeof verified)[number]) => (f.value as { unofficial?: boolean })?.unofficial === true;
    const bad = verified.filter((f) => !approved(f) && (BANNED.test(f.source.url) || BANNED.test(f.source.publisher)));
    expect(bad.map((f) => f.id)).toEqual([]);
  });
});

/** Overnight research candidates (branch data-research). Skipped where the file does not exist. */
const STAGING = join(process.cwd(), "src/data/research/staging.json");
interface Staged {
  id: string; status: string; research: "found" | "not-found"; researchNote?: string;
  source?: { url?: string; publisher?: string }; quote?: string; checked?: string;
  review: null | { verdict: "pass" | "fail"; note: string; date: string };
}

describe.skipIf(!existsSync(STAGING))("data quality: research staging", () => {
  const facts: Staged[] = existsSync(STAGING) ? JSON.parse(readFileSync(STAGING, "utf8")).facts : [];
  const found = facts.filter((f) => f.research === "found");

  it("ids are unique", () => {
    const ids = facts.map((f) => f.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it("nothing in staging is marked verified (only a human moves it into src/data/facts)", () => {
    expect(facts.filter((f) => f.status === "verified").map((f) => f.id)).toEqual([]);
  });

  it("every found entry has an https source, a quote and a check date", () => {
    const bad = found.filter((f) => !f.source?.url?.startsWith("https://") || !f.quote || !DATE.test(f.checked ?? ""));
    expect(bad.map((f) => f.id)).toEqual([]);
  });

  it("every not-found entry says why", () => {
    expect(facts.filter((f) => f.research === "not-found" && !f.researchNote).map((f) => f.id)).toEqual([]);
  });

  it("every review has a verdict, a note and a date", () => {
    const bad = facts.filter((f) => f.review && (!["pass", "fail"].includes(f.review.verdict) || !f.review.note || !DATE.test(f.review.date)));
    expect(bad.map((f) => f.id)).toEqual([]);
  });

  it("no passed entry comes from a banned (unofficial) site", () => {
    const bad = found.filter((f) => f.review?.verdict === "pass" && (BANNED.test(f.source?.url ?? "") || BANNED.test(f.source?.publisher ?? "")));
    expect(bad.map((f) => f.id)).toEqual([]);
  });
});
