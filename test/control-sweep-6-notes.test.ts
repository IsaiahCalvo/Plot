import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet } from "../src/document/index.ts";
import { notesGoTo } from "../src/sheet/notes-goto.ts";

/**
 * Control sweep 6: the dock's Notes frame (N) on a Sheet that already has its
 * Note: box only said "This Sheet already has Notes". It now takes him there.
 */
describe("Notes frame on a Sheet that has Notes", () => {
  const made = () => applyAction({ document: createProject({ name: "Sweep Six" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });

  it("adds Notes as before when the Sheet has none", () => {
    const doc = made();
    const sheet = findSheet(doc, "B1")!;
    expect(notesGoTo(sheet.notes ? { ...sheet, notes: undefined } as never : sheet)).toBeNull();
  });

  it("picks note 1 and says where to type when the Sheet has them", () => {
    let doc = made();
    if (!findSheet(doc, "B1")!.notes) doc = applyAction({ document: doc, action: { type: "addNotes", sheetId: "B1" } });
    const sheet = findSheet(doc, "B1")!;
    const goTo = notesGoTo(sheet)!;
    expect(goTo.noteId).toBe(sheet.notes!.notes[0]?.id ?? null);
    expect(goTo.status).toMatch(/^This Page has its Keynotes/);
    expect(goTo.status).not.toMatch(/already/);
  });
});
