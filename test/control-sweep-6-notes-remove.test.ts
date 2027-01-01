import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet } from "../src/document/index.ts";
import { notesLibraryHtml } from "../src/sheet/notes-library-pane.ts";

/**
 * Control sweep 6: the notes library's Remove pressed on one of Plot's own
 * notes only said it stays. It is grayed out until a note he saved is picked.
 */
describe("Remove in the EDC notes library", () => {
  it("is grayed out on Plot's own notes, with words that say why", () => {
    let doc = applyAction({ document: createProject({ name: "Sweep Six" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    if (!findSheet(doc, "B1")!.notes) doc = applyAction({ document: doc, action: { type: "addNotes", sheetId: "B1" } });
    const html = notesLibraryHtml(findSheet(doc, "B1")!, null);
    const remove = /<button[^>]*data-nl-lib-remove[^>]*>/.exec(html)![0];
    expect(remove).toMatch(/\sdisabled/);
    expect(remove).toContain("Plot's own keynotes stay");
    expect(html).not.toMatch(/<option[^>]*data-mine/);
  });
});
