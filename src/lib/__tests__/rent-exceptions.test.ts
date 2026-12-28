import { describe, expect, it } from "vitest";
import { ALL_FACTS } from "../facts";

/** User decision 2026-12-26: property-portal rents only where no official new-lease rent exists, and always labelled. */
const ALLOWED = ["rent:dresden", "rent:stuttgart", "rent:zagreb", "rent:athens", "rent:warsaw", "rent:copenhagen", "price:vilnius", "price:stockholm", "price:kyiv", "rent:kyiv"];

describe("unofficial data exceptions", () => {
  const unofficial = ALL_FACTS.filter((f) => (f.value as { unofficial?: boolean })?.unofficial);
  it("only the approved facts are unofficial", () => {
    expect(unofficial.map((f) => f.id).sort()).toEqual([...ALLOWED].sort());
  });
  it("each one says so in its claim and explains the exception", () => {
    for (const f of unofficial) {
      expect(f.claim.startsWith("Unofficial")).toBe(true);
      expect((f.value as { exception?: string }).exception).toMatch(/approved by the user/);
    }
  });
});
