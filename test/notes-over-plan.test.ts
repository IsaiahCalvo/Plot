import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction } from "../src/document/index.ts";
import { parsePlot } from "../src/document/model.ts";
import { allSheets, viewportBoxInches } from "../src/document/sheet.ts";
import { notesFrameAsPrinted } from "../src/document/notes-fit.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { notesBackingBox } from "../src/document/print-notes.ts";
import { renderNotesFrameHtml } from "../src/sheet/notes.ts";
import type { NotesFrame } from "../src/document/notes.ts";

/**
 * Davion gap 9: a plan placed edge to edge runs under the General Notes, so
 * the notes printed over plan lines. They now print on white the column's
 * width (AutoCAD's MText background mask), the desk shows the same box, and
 * Issue names any Device the notes would cover.
 */
const frame: NotesFrame = { xIn: 20, yIn: 1, widthIn: 8, heightIn: 1, layerId: "notes", notes: [{ id: "n1", number: 1, text: "Home run each cable to its closet." }] } as unknown as NotesFrame;

describe("notes over a plan", () => {
  it("the white box spans the column and the words, with a border", () => {
    const box = notesBackingBox(frame)!;
    expect(box.xIn).toBeLessThan(frame.xIn + 0.2);
    expect(box.xIn + box.widthIn).toBeGreaterThan(frame.xIn + frame.widthIn - 0.2);
    expect(box.yIn).toBeLessThan(frame.yIn + 0.2);
    expect(box.heightIn).toBeGreaterThan(0.1);
    expect(box.heightIn).toBeLessThan(1);
    expect(notesBackingBox({ ...frame, notes: [] } as unknown as NotesFrame)).toBeNull();
  });

  it("the desk draws the same box only when the plan prints under it", () => {
    const html = (backing: boolean) => renderNotesFrameHtml({ frame, markers: [], selection: { kind: "none" } as never, pxPerIn: 96, backing });
    expect(html(true)).toContain("data-notes-backing");
    expect(html(false)).not.toContain("data-notes-backing");
    const box = notesBackingBox(frame)!;
    expect(html(true)).toContain(`width:${box.widthIn * 96}px`);
  });

  it("Issue names a Device under the notes' words, and not one beside them", () => {
    let doc = parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
    doc = applyAction({ document: doc, action: { type: "addNotes", sheetId: "B1" } });
    doc = applyAction({ document: doc, action: { type: "addNoteItem", sheetId: "B1", text: "Verify mounting height." } });
    const sheet = allSheets(doc).find((one) => one.id === "B1")!;
    const view = viewportBoxInches(sheet);
    const words = notesBackingBox(notesFrameAsPrinted(sheet, (text) => text)!)!;
    const before = setWarnings(doc).filter((w) => w.kind === "devicesUnderNotes");
    const blockId = doc.stencil.blocks[0]!.id;
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId, xIn: words.xIn - view.x + 0.4, yIn: words.yIn - view.y + words.heightIn / 2 } as never });
    const found = setWarnings(doc).find((w) => w.kind === "devicesUnderNotes" && w.sheetId === "B1");
    expect(found).toBeTruthy();
    const added = doc.devices[doc.devices.length - 1]!;
    expect(found!.kind === "devicesUnderNotes" && found!.tags).toContain(added.name);
    expect(setWarningText(found!)).toMatch(/under the Notes list on B01, so the notes print over/);
    expect(before.some((w) => w.kind === "devicesUnderNotes" && w.tags.includes(added.name))).toBe(false);
  });
});
