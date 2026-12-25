import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { coneShortNote } from "../src/sheet/view-cone-panel.ts";

/** KAL-614: Block panel words a new user stumbled on. */
describe("the Block panel's words", () => {
  it("says why a camera view is drawn short and how to show all of it", () => {
    const note = coneShortNote(18, 58);
    expect(note).toBe("The plan shows the first 18 ft of this view so the drawing stays clear. To show all 58 ft, trace the walls, or type 58 in Stop at.");
    expect(note).not.toMatch(/type Stop at/);
  });

  it("keeps the Old tag hint short enough to read in the field", () => {
    const source = readFileSync(path.resolve(import.meta.dirname, "..", "src", "shell", "selection-panel.ts"), "utf8");
    const hint = /label: "Old tag", placeholder: "([^"]+)"/.exec(source)?.[1] ?? "";
    expect(hint).toBe("On old drawings");
    expect(hint.length).toBeLessThanOrEqual(20);
  });
});
