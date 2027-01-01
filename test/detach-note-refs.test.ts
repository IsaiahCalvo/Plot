import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction } from "../src/document/model.ts";
import { noteText } from "../src/document/note-refs.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";

// Control sweep 2 (2026-10-06): after Detach on C01, the plan notes' "See C01 for
// closets" printed "See the riser for closets": the page was still the riser, but
// the note only looked for a riser Plot draws.
describe("a note that names a page he detached", () => {
  it("still prints that page's number", () => {
    const doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    expect(noteText(doc, "See {sheet:riser} for closets")).toBe("See C01 for closets");
    const detached = applyAction({ document: doc, action: { type: "detachPage", sheetId: "C1" } as never });
    expect(noteText(detached, "See {sheet:riser} for closets")).toBe("See C01 for closets");
    // Building the sample takes over 5 s while the rebuild proof or the walk runs beside it (UI audit 19).
  }, 60_000);
});
