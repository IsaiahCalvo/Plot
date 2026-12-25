import { describe, expect, it } from "vitest";
import { kvjobPackage } from "../src/document/kvjob.ts";
import { createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { changedSentence, planWalkImport } from "../src/document/walk-import.ts";
import { renderWalkReviewHtml } from "../src/sheet/walk-review.ts";
import { landed, walkOf } from "./walk-kit.ts";

/** KAL-1005: the note a person wrote about the whole walk reaches Plot, and goes on to Survey. */
const nodes = [{ id: "c1", tag: "C1", category: "Camera", x: 0.2, y: 0.3 }];
const note = "Client wants all work done over spring break\nCall the custodian first";
const html = (plan: Awaited<ReturnType<typeof planWalkImport>>) => renderWalkReviewHtml({ plan, source: "Oak walk" });
const sentOn = (document: PlotDocument) => kvjobPackage(document, [], "2026-12-24T00:00:00Z").job.note;

describe("the walk's own note", () => {
  it("shows in the review, stays with the job and goes out in its job file", async () => {
    const { plan, document } = await landed(createProject({ name: "Note" }), await walkOf({ nodes, note }));
    expect(html(plan)).toContain("Note from the walk");
    expect(html(plan)).toContain(note);
    expect(sentOn(parsePlot(serializePlot(document)))).toBe(note);
    // The same walk again has nothing to say.
    const again = await planWalkImport(document, await walkOf({ nodes, note }));
    expect(again.walkNote).toBeUndefined();
    expect(again.actions).toEqual([]);
    // A walk with no note takes none away.
    expect(sentOn((await landed(document, await walkOf({ nodes: [...nodes, { ...nodes[0]!, id: "c2", tag: "C2", x: 0.5 }] }))).document)).toBe(note);
  });

  it("comes in alone when it is all that changed", async () => {
    const first = (await landed(createProject({ name: "Note" }), await walkOf({ nodes }))).document;
    expect(sentOn(first)).toBeUndefined();
    const { plan, document } = await landed(first, await walkOf({ nodes, note }));
    expect(html(plan)).toContain("Adds the walk's note. Nothing changes until you import.");
    expect(changedSentence(plan)).toBe(" The walk's note is kept with this job.");
    expect(sentOn(document)).toBe(note);
  });
});
