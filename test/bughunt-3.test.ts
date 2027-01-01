import { afterEach, describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { renderPlacingStackHtml, setPlacing } from "../src/shell/place-bar.ts";
import { splitSlots } from "../src/shell/paint-slots.ts";
import { modalShown } from "../src/shell/modal-trap.ts";
import { pdfEscape, pdfUnprintable } from "../src/document/pdf-write.ts";
import { titleBlockUnprintable } from "../src/document/title-block-fit.ts";
import { unprintableHtml } from "../src/sheet/print-ui.ts";
import { sheetHoldsText } from "../src/sheet/sheet-delete.ts";

/** Bughunt 3 (docs/ui/build-v4/BUGHUNT-3.md): one test per fix. */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

describe("bughunt 3", () => {
  afterEach(() => {
    delete (globalThis as { document?: unknown }).document;
  });

  it("a Loop drop changes only the place prompt's slot, so the app patches instead of painting in full", () => {
    let doc = newProjectDocument({ name: "Loop" });
    const sheet = () => doc.sections.flatMap((section) => section.sheets).find((item) => item.id === "B1")!;
    setPlacing(doc, sheet(), "block-c");
    const before = splitSlots(renderPlacingStackHtml());
    doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 5, yIn: 5 });
    setPlacing(doc, sheet(), "block-c");
    const after = splitSlots(renderPlacingStackHtml());
    expect(before.slots.get("place-prompt")).toContain("C-1-01");
    expect(after.slots.get("place-prompt")).toContain("C-1-02");
    expect(after.skeleton).toBe(before.skeleton);
    setPlacing(null, null, null);
  });

  it("modalShown is true only while a modal dialog is drawn", () => {
    const shown = { isConnected: true, getClientRects: () => [{}] };
    const hidden = { isConnected: true, getClientRects: () => [] };
    let modals: unknown[] = [];
    (globalThis as { document?: unknown }).document = { querySelectorAll: () => modals };
    expect(modalShown()).toBe(false);
    modals = [hidden];
    expect(modalShown()).toBe(false);
    modals = [hidden, shown];
    expect(modalShown()).toBe(true);
  });

  it("lists the title block letters the PDF prints as ?, one row per field", () => {
    expect(pdfUnprintable("Café Ñandú — Phase 2 ✓")).toEqual(["✓"]);
    expect(pdfUnprintable("2ND FLOOR 日本語 日")).toEqual(["日", "本", "語"]);
    expect(pdfUnprintable("Bulletin 8 – 04/24 “ok” · 12V−")).toEqual([]);
    for (const ch of pdfUnprintable("✓ 日")) expect(pdfEscape(ch)).toBe("?");
    let doc = newProjectDocument({ name: "Café ✓" });
    doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 2 });
    doc = act(doc, { type: "editTitleBlockField", sheetId: "B2", edit: { field: "drawingTitle", value: "2ND 日本" } });
    const sheets = doc.sections.flatMap((section) => section.sheets);
    const found = titleBlockUnprintable(sheets);
    expect(found.find((item) => item.sheetId === "B2" && item.field === "drawingTitle")?.letters).toEqual(["日", "本"]);
    const html = unprintableHtml({ unprintable: found });
    expect(html).toContain("B02 Drawing Title: 日 本 print as ?.");
    expect(html).toContain(`Project, on ${found.filter((item) => item.field === "projectName").length} Pages: ✓ prints as ?.`);
    expect(unprintableHtml({ unprintable: [] })).toBe("");
  });

  it("the Delete Sheet question agrees with one Shape", () => {
    const facts = { devices: 0, shapes: 1, notes: 0, markers: 0, views: 0, patching: 0 };
    expect(sheetHoldsText(facts)).toBe("Its 1 Annotation goes with it.");
    expect(sheetHoldsText({ ...facts, shapes: 2 })).toBe("Its 2 Annotations go with it.");
    expect(sheetHoldsText({ ...facts, notes: 1 })).toBe("Its 1 Annotation and 1 keynote go with it.");
  });
});
