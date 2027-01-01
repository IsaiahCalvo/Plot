import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { headActionsHtml } from "../src/shell/context-rail.ts";
import { renderNotesListHtml } from "../src/sheet/notes.ts";
import { renderScheduleClashDialogHtml } from "../src/sheet/schedule-ui.ts";
import { withoutDefaultNotes } from "./bare-sheet.ts";

/** Workflow audit 2, 14 and 15: the pieces that render without a browser. */

describe("Issue with no Sheets", () => {
  it("is off until the Project has a Sheet", () => {
    const empty = createProject({ name: "Maple" });
    expect(headActionsHtml({ document: empty, busy: false })).toMatch(/id="print-set" data-head-item="issue" disabled/);
    const withSheet = applyAction({ document: empty, action: { type: "createSheet", section: "B" } });
    expect(headActionsHtml({ document: withSheet, busy: false })).not.toMatch(/id="print-set" data-head-item="issue" disabled/);
  });
});

describe("Notes list rows", () => {
  it("renders each note as a field and names the picked note on Place marker", () => {
    let document = applyAction({ document: createProject({ name: "Maple" }), action: { type: "createSheet", section: "B" } });
    document = applyAction({ document: withoutDefaultNotes(document), action: { type: "addNotes", sheetId: "B1" } });
    document = applyAction({ document, action: { type: "addNoteItem", sheetId: "B1", text: "Door contacts in head" } });
    const sheet = document.sections.find((section) => section.letter === "B")!.sheets[0]!;
    const second = sheet.notes!.notes[1]!;
    const html = renderNotesListHtml({ sheet, pendingMarkerNoteId: null, pendingMarkerPuff: false, selectedNoteId: second.id });
    expect(html.match(/<textarea class="nl-text" [^>]*data-nl-text=/g)).toHaveLength(2);
    expect(html).toContain(">Door contacts in head</textarea>");
    expect(html).toContain("Place keynote 2");
    const armed = renderNotesListHtml({ sheet, pendingMarkerNoteId: second.id, pendingMarkerPuff: false, selectedNoteId: second.id });
    expect(armed).toContain("Placing keynote 2 · Esc stops");
  });

  it("names the note typed last when the picked note is the blank one under it", () => {
    let document = applyAction({ document: createProject({ name: "Maple" }), action: { type: "createSheet", section: "B" } });
    document = applyAction({ document: withoutDefaultNotes(document), action: { type: "addNotes", sheetId: "B1" } });
    document = applyAction({ document, action: { type: "addNoteItem", sheetId: "B1", text: "Door contacts in head" } });
    document = applyAction({ document, action: { type: "addNoteItem", sheetId: "B1", text: "" } });
    const sheet = document.sections.find((section) => section.letter === "B")!.sheets[0]!;
    const blank = sheet.notes!.notes.at(-1)!;
    expect(blank.text).toBe("");
    const html = renderNotesListHtml({ sheet, pendingMarkerNoteId: null, pendingMarkerPuff: false, selectedNoteId: blank.id });
    expect(html).toContain(`Place keynote ${sheet.notes!.notes.at(-2)!.number}`);
  });
});

describe("clash dialog", () => {
  const clash = (tag: string) => ({ tag, field: "ip", mine: "10.0.0.1", excel: "10.0.0.2" });
  it("offers one choice for the whole list and says what else goes in", () => {
    const html = renderScheduleClashDialogHtml({ kind: "patching", clashes: [clash("C-1-01"), clash("C-1-02")], choices: {}, others: 3 });
    expect(html).toContain("Keep Plot for all");
    expect(html).toContain("Keep Excel for all");
    expect(html).toContain("Also applying 3 other changes from Excel.");
  });
  it("keeps a single clash plain", () => {
    const html = renderScheduleClashDialogHtml({ kind: "patching", clashes: [clash("C-1-01")], choices: {} });
    expect(html).not.toContain("Keep Plot for all");
    expect(html).not.toContain("Also applying");
  });
});
