import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Issue 753: the keynote tick box said "Puff", a shop word a new user does not know.
describe("keynote cloud tick box words (753)", () => {
  const notes = readFileSync("src/sheet/notes.ts", "utf8");
  it("says what the box does in plain words", () => {
    expect(notes).toContain("<span>Cloud around it</span>");
    expect(notes).not.toMatch(/>\s*Puff\s*</);
  });
});
