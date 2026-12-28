import { describe, expect, it } from "vitest";
import { ALL_FACTS } from "../facts";

/** User decisions 2026-12-26 (portals), 2026-12-28 (UBS for Zurich utilities and deposit; cities outside Europe): only where no official figure exists, and always labelled. */
const ALLOWED = ["rent:dresden", "rent:stuttgart", "rent:zagreb", "rent:athens", "rent:warsaw", "rent:copenhagen", "price:vilnius", "price:stockholm", "price:kyiv", "rent:kyiv", "utilities:Switzerland", "deposit:Switzerland",
  // 2026-12-28: cities outside Europe, less verified data where no official figure exists
  "rent:istanbul", "rent:saopaulo", "price:saopaulo", "rent:santiago", "price:santiago", "rent:bogota", "price:bogota",
  "rent:tokyo", "price:tokyo", "price:vancouver", "wage:784",
  "price:toronto", "rent:mexicocity", "price:mexicocity", "rent:riodejaneiro", "price:riodejaneiro"];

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
