import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { CHROME_CLOSED, renderScheduleMenuHtml, renderSheetPickerHtml, sheetNeighbors, toggleChrome } from "../src/sheet/chrome-ui.ts";
import { printPromptFrom, renderPrintDialogHtml } from "../src/sheet/print-ui.ts";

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
