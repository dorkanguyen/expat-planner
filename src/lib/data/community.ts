import type { LiveCityId } from "./cities";

export type Topic = "housing" | "papers" | "work" | "language" | "friends";
export const TOPICS: [Topic, string][] = [
  ["housing", "Housing"],
  ["papers", "Taxes & papers"],
  ["work", "Work"],
  ["language", "Language"],
  ["friends", "Making friends"],
];

export interface Note {
  id: string;
  city: LiveCityId;
  topic: Topic;
  text: string;
  /** seeded notes: a summary of a public source, never presented as a member */
  source?: { label: string; url: string };
  /** notes pinned by people in the app */
  member?: { name: string; from: string; date: string };
  /** demo note built from a sourced fact (see sourcedNotes.ts), shown with a "Demo" tag */
  demo?: boolean;
}

/**
 * Seed notes, written as short summaries of public pages (forums, guides, official sites).
 * Every one links to its source and is labelled "Summarised". They are replaced by members' own notes over time.
 * Checked 2026-12-05.
 */
export const SEED_NOTES: Note[] = [
  {
    id: "vie-register", city: "vienna", topic: "papers",
    text: "Register your address within 3 days of moving in. The owner or main tenant has to sign the form too. It’s free.",
    source: { label: "City of Vienna", url: "https://www.wien.gv.at/en/housing/residence-registration" },
  },
  {
    id: "vie-register-keys", city: "vienna", topic: "papers",
    text: "Book the registration as soon as you get the keys. The form is in German, and you need the confirmation for a bank account and a transport pass.",
    source: { label: "HousingAnywhere guide", url: "https://housinganywhere.com/blog/living/register-austria" },
  },
  {
    id: "vie-deposit", city: "vienna", topic: "housing",
    text: "Expect a deposit of 2–3 months’ gross rent. A fee just for taking over the contract isn’t allowed; a furniture fee only if the furniture is really worth it.",
    source: { label: "University of Vienna welcome guide", url: "https://careers.univie.ac.at/en/welcome-compass/living-in-austria/housing-in-vienna" },
  },
  {
    id: "vie-gross-rent", city: "vienna", topic: "housing",
    text: "Compare flats by gross rent (with Betriebskosten). Heating and electricity usually come on top, billed by the provider.",
    source: { label: "University of Vienna welcome guide", url: "https://careers.univie.ac.at/en/welcome-compass/living-in-austria/housing-in-vienna" },
  },
  {
    id: "vie-altbau", city: "vienna", topic: "housing",
    text: "In an old building (before 1945) the rent is often legally capped. The city’s MieterHilfe checks it for free; act within 3 years of signing.",
    source: { label: "The Local Austria", url: "https://www.thelocal.at/20240424/how-do-i-lower-my-rent-if-i-pay-too-much-in-vienna" },
  },
  {
    id: "vie-yes", city: "vienna", topic: "friends",
    text: "Say yes to every invitation, even when you’re tired. That’s what kept new friends coming.",
    source: { label: "expat.com forum", url: "https://www.expat.com/en/forum/europe/austria/6540-how-to-make-friends-in-austria.html" },
  },
  {
    id: "vie-vhs", city: "vienna", topic: "friends",
    text: "No job or uni yet? Take a Volkshochschule course: it’s the easiest place to meet people outside work.",
    source: { label: "expat.com forum", url: "https://www.expat.com/en/forum/europe/austria/6540-how-to-make-friends-in-austria.html" },
  },
  {
    id: "vie-nebenan", city: "vienna", topic: "friends",
    text: "Try the “Frag nebenan” app to meet neighbours within half a kilometre, or a USI sports course.",
    source: { label: "expat.com guide", url: "https://www.expat.com/en/guide/europe/austria/vienna/21570-developing-your-social-circle-in-vienna.html" },
  },
  {
    id: "vie-tandem", city: "vienna", topic: "language",
    text: "Find a language partner online: you practise your German and make a friend at the same time.",
    source: { label: "expat.com forum", url: "https://www.expat.com/en/forum/europe/austria/6540-how-to-make-friends-in-austria.html" },
  },
];
