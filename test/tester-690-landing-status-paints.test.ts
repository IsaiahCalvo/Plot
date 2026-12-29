import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// #690: on the Projects page no job is open and nothing else repaints, so the suite's
// words (a failed Copy to this computer, "Signed out") waited unseen in state.status.
// Checked in a browser with Survey and the file store stood in: Copy now says why it
// failed, and Sign out replaces the old upload error with "Signed out".
const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");

describe("#690 suite words paint at once", () => {
  it("hands the suite a status hook that paints", () => {
    const landing = main.slice(main.indexOf("startSuiteLanding({"), main.indexOf("installHeaderAccount();"));
    expect(landing).toContain("status: (words, kind, action) => sayNow(words, kind, action)");
  });

  it("paints the toast, or the whole page when no job is open", () => {
    const say = main.slice(main.indexOf("function sayNow("), main.indexOf("function paintSlotOnly("));
    expect(say).toContain("setStatus(words, kind, null, action);");
    expect(say).toMatch(/if \(!paintSlotOnly\("toast", .+\)\) render\(\);/);
    // paintSlotOnly refuses with no job open, so the Projects page takes the whole paint.
    const slot = main.slice(main.indexOf("function paintSlotOnly("));
    expect(slot.slice(0, 300)).toContain("!state.document");
  });
});
