import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { CHROME_CLOSED, isChromeMenu, renderMoreMenuHtml, renderScheduleMenuHtml, renderSheetPickerHtml, sheetNeighbors, toggleChrome } from "../src/sheet/chrome-ui.ts";
import { renderDeskHtml } from "../src/sheet/desk.ts";
import { renderNotesToolsHtml } from "../src/sheet/notes.ts";
import { printPromptFrom, renderPrintDialogHtml } from "../src/sheet/print-ui.ts";
import { renderOverflowDeskToolsHtml } from "../src/sheet/select-ui.ts";
import { renderStencilHtml } from "../src/sheet/stencil.ts";

describe("desk chrome", () => {
  it("toggles one menu at a time and leaves Stencil independent", () => {
    const sheets = toggleChrome(CHROME_CLOSED, "sheets");
    expect(sheets.sheets).toBe(true);
    expect(sheets.layers).toBe(false);
    const layers = toggleChrome(sheets, "layers");
    expect(layers.layers).toBe(true);
    expect(layers.sheets).toBe(false);
    const stencil = toggleChrome(layers, "stencil");
    expect(stencil.stencil).toBe(true);
    expect(stencil.layers).toBe(false);
    const more = toggleChrome(stencil, "more");
    expect(more.more).toBe(true);
    expect(more.stencil).toBe(true);
    expect(more.layers).toBe(false);
  });

  it("lists named Sheets and hides unused letters", () => {
    const document = applyAction({
      document: createProject({ name: "Chrome Job" }),
      action: { type: "createSheet", section: "B", name: "Sheet B1", buildingFloor: 1 },
    });
    const html = renderSheetPickerHtml({
      document,
      selectedSheetId: "B1",
      open: true,
      newSheetFloor: 2,
      busy: false,
    });
    expect(html).toContain("B1");
    expect(html).toContain("Add Sheet");
    expect(html).not.toContain("Empty slots");
    expect(html).not.toContain(">E<");
    const { prev, next } = sheetNeighbors(document, "B1");
    expect(prev).toBeNull();
    expect(next).toBeNull();
  });

  it("keeps schedule buttons in a popover", () => {
    const html = renderScheduleMenuHtml({ scheduleView: "camera", open: true });
    expect(html).toContain("data-open-schedule=\"camera\"");
    expect(html).toContain("Cameras");
    expect(html).not.toContain("class=\"schedule-nav\"");
  });

  it("parks Erase, Trim, Floor, and Duplicate in More", () => {
    const overflow = renderOverflowDeskToolsHtml({
      tool: "select",
      selectedLabel: null,
      grouped: false,
    });
    const more = renderMoreMenuHtml({ open: true, extraHtml: overflow });
    expect(overflow).toContain("data-desk-tool=\"erase\"");
    expect(overflow).toContain("data-desk-tool=\"trim\"");
    expect(overflow).toContain("data-group-pick");
    expect(overflow).not.toContain("data-desk-tool=\"select\"");
    expect(overflow).not.toContain("<kbd>");
    expect(overflow).toContain("title=\"Erase (E)\"");
    expect(more).toContain("data-toggle-chrome=\"more\"");
    expect(more).toContain("data-desk-tool=\"erase\"");
    expect(isChromeMenu("more")).toBe(true);
  });

  it("keeps Notes on the row and extras in a popover", () => {
    const document = applyAction({
      document: applyAction({
        document: createProject({ name: "Notes Job" }),
        action: { type: "createSheet", section: "B", name: "Sheet B1", buildingFloor: 1 },
      }),
      action: { type: "addNotes", sheetId: "B1" },
    });
    const sheet = document.sections[1]?.sheets[0];
    if (!sheet?.notes) {
      throw new Error("Need Notes on B1");
    }
    const html = renderNotesToolsHtml({
      sheet,
      selection: document.selection,
      pendingMarkerNoteId: null,
      pendingMarkerPuff: false,
      menuOpen: true,
    });
    expect(html).toContain("data-toggle-chrome=\"notes\"");
    expect(html).toContain("data-add-note-item");
    expect(html).toContain("notes-popover");
  });

  it("keeps Add Sheet on an empty desk", () => {
    const html = renderDeskHtml({
      document: createProject({ name: "Empty Job" }),
      sheet: null,
      focus: "viewport",
    });
    expect(html).toContain("data-desk=\"empty\"");
    expect(html).toContain("Add Sheet");
    expect(html).toContain("The desk is empty");
  });

  it("labels Close on the Stencil and keeps Unplaced off the Block rows", () => {
    const document = createProject({ name: "Stencil Job" });
    const html = renderStencilHtml({ document, pendingBlockId: null, selectedDeviceId: null });
    expect(html).toContain(">Close<");
    expect(html).toContain("data-toggle-chrome=\"stencil\"");
    expect(html).toContain("stencil-close");
    expect(html).toContain("data-unplaced-well");
    expect(html).not.toContain("stencil-unplaced");
  });

  it("puts Patching table style behind Advanced and names the dialog Issue", () => {
    const document = createProject({ name: "Issue Job" });
    const html = renderPrintDialogHtml(printPromptFrom(document));
    expect(html).toContain("id=\"print-set-title\">Issue<");
    expect(html).toContain("<summary>Advanced</summary>");
    expect(html).toContain("class=\"print-body\"");
    expect(html).toContain("data-print-confirm");
    expect(html).toContain("data-print-cancel");
    expect(html.indexOf("print-body")).toBeLessThan(html.indexOf("print-advanced"));
    expect(html.indexOf("print-advanced")).toBeLessThan(html.indexOf("print-footer"));
  });
});
