import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import {
  CHROME_CLOSED,
  isChromeMenu,
  renderCreateProjectDialogHtml,
  renderDeskHudHtml,
  renderEmptyDeskActionsHtml,
  renderFileMenuHtml,
  renderLandingDeskHtml,
  renderMoreMenuHtml,
  renderOpenPlotsDialogHtml,
  renderScheduleMenuHtml,
  renderSheetPickerHtml,
  renderSheetTabsHtml,
  sheetNeighbors,
  toggleChrome,
} from "../src/sheet/chrome-ui.ts";
import { renderLayersPanelHtml } from "../src/sheet/layers-panel.ts";
import { renderNotesToolsHtml } from "../src/sheet/notes.ts";
import { printPromptFrom, renderPrintDialogHtml } from "../src/sheet/print-ui.ts";
import { renderOverflowDeskToolsHtml } from "../src/sheet/select-ui.ts";
import { renderStencilHtml } from "../src/sheet/stencil.ts";

function fileHtml(open = true): string {
  return renderFileMenuHtml({
    open,
    projectName: "Desk Job",
    renameName: "Desk Job",
    renameError: "",
    busy: false,
  });
}

describe("desk chrome", () => {
  it("toggles one menu at a time and leaves Stencil independent", () => {
    const sheets = toggleChrome(CHROME_CLOSED, "sheets");
    expect(sheets.sheets).toBe(true);
    expect(sheets.layers).toBe(false);
    expect(sheets.more).toBe(false);
    const layers = toggleChrome(sheets, "layers");
    expect(layers.layers).toBe(true);
    expect(layers.sheets).toBe(false);
    expect(layers.more).toBe(false);
    const stencil = toggleChrome(layers, "stencil");
    expect(stencil.stencil).toBe(true);
    expect(stencil.layers).toBe(false);
    const more = toggleChrome(stencil, "more");
    expect(more.more).toBe(true);
    expect(more.stencil).toBe(true);
    expect(more.layers).toBe(false);
    const file = toggleChrome(CHROME_CLOSED, "file");
    expect(file.file).toBe(true);
    expect(file.more).toBe(false);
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
    expect(html).toContain("Add B");
    expect(html).not.toContain("Empty slots");
    expect(html).not.toContain(">E<");
    const { prev, next } = sheetNeighbors(document, "B1");
    expect(prev).toBeNull();
    expect(next).toBeNull();
  });

  it("puts Sheets on desk tabs", () => {
    const document = applyAction({
      document: createProject({ name: "Tab Job" }),
      action: { type: "createSheet", section: "B", name: "Sheet B1", buildingFloor: 1 },
    });
    const html = renderSheetTabsHtml({ document, selectedSheetId: "B1", busy: false });
    expect(html).toContain("data-sheet-tabs");
    expect(html).toContain("data-open-sheet=\"B1\"");
    expect(html).toContain("aria-label=\"Add Sheet\"");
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

  it("labels Close on the Stencil and puts Unplaced on each Block", () => {
    const document = createProject({ name: "Stencil Job" });
    const html = renderStencilHtml({ document, pendingBlockId: null, selectedDeviceId: null });
    expect(html).toContain(">Close<");
    expect(html).toContain("data-toggle-chrome=\"stencil\"");
    expect(html).toContain("stencil-close");
    expect(html).toContain("stencil-rail");
    expect(html).toContain("data-unplaced-well");
    expect(html).toContain("data-unplaced-block=\"block-c\"");
    expect(html).toContain("stencil-unplaced");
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

  it("lands on Create Project and Open, with no File on the empty desk", () => {
    const html = renderLandingDeskHtml();
    expect(html).toContain("data-desk=\"empty\"");
    expect(html).toContain("data-desk-hud");
    expect(html).toContain("desk-empty-mark");
    expect(html).toContain(">Plot<");
    expect(html).not.toContain("class=\"sheet-tools\"");
    expect(html).toContain(">Create Project<");
    expect(html).toContain(">Open PLT<");
    expect(html).toContain("data-empty-create");
    expect(html).toContain("data-empty-open");
    expect(html).not.toContain("desk-paper-ghost");
    expect(html).not.toContain(">File<");
    expect(html).not.toContain("data-toggle-chrome=\"file\"");
    expect(html).not.toContain("id=\"create-form\"");
    expect(html).not.toContain("Empty desk. File creates or opens a Project.");
    expect(html).not.toContain("File creates or opens");
    expect(html).not.toContain("class=\"drawer\"");
    expect(html).not.toContain("class=\"layout");
    expect(html).not.toContain("class=\"lede\"");
  });

  it("opens Create Project as its own dialog, not the File popover", () => {
    const html = renderCreateProjectDialogHtml({
      jobFolder: "Adelphi",
      projectName: "Security",
      jobFolders: ["Adelphi"],
      jobError: "",
      nameError: "",
      busy: false,
    });
    expect(html).toContain("data-create-dialog");
    expect(html).toContain("id=\"create-project-title\">Create Project<");
    expect(html).toContain("Job folder");
    expect(html).toContain("Project name");
    expect(html).toContain("id=\"create\"");
    expect(html).toContain(">Create<");
    expect(html).not.toContain("file-popover");
    expect(html).not.toContain("data-toggle-chrome=\"file\"");
    expect(html).not.toContain(">Open another<");
  });

  it("opens Open as its own PLT list, not the Create dialog", () => {
    const html = renderOpenPlotsDialogHtml({
      plots: [{ name: "Security.plt", path: "Adelphi/Security.plt", jobFolder: "Adelphi" }],
      openPath: null,
      busy: false,
    });
    expect(html).toContain("data-open-dialog");
    expect(html).toContain("id=\"open-plots-title\">Open PLT<");
    expect(html).toContain("Adelphi · Security.plt");
    expect(html).toContain("data-open-path=\"Adelphi/Security.plt\"");
    expect(html).not.toContain("id=\"create-form\"");
    expect(html).not.toContain("Job folder");
    expect(html).not.toContain("file-popover");
  });

  it("puts Add Sheet on a Project with no Sheets", () => {
    const html = renderEmptyDeskActionsHtml("project");
    expect(html).toContain(">Add Sheet<");
    expect(html).toContain("data-add-sheet=\"B\"");
    expect(html).not.toContain("desk-paper-ghost");
    expect(html).not.toContain("The desk is empty");
    expect(html).not.toContain("File creates or opens");
  });

  it("does not trap popovers in a transformed HUD", () => {
    const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
    expect(css).not.toMatch(/\.desk-hud\s*\{[^}]*transform\s*:/);
    expect(css).not.toMatch(/\.sheet-tools\s*\{[^}]*border-radius:\s*999px/);
    expect(css).toMatch(/--desk:\s*#f4f7fb/);
    expect(css).toMatch(/--accent:\s*#0f61b5/);
  });

  it("keeps one HUD row of drawing tools", () => {
    const html = renderDeskHudHtml({
      hasProject: true,
      stencilOpen: false,
      selectHtml: `<button type="button" data-desk-tool="select">Select</button>`,
      drawHtml: `<button type="button" data-toggle-chrome="draw">Draw</button>`,
      notesHtml: `<button type="button" data-toggle-chrome="notes">Notes</button>`,
      layersHtml: `<button type="button" data-toggle-chrome="layers">Layers</button>`,
      sheetsHtml: `<button type="button" data-toggle-chrome="sheets">Sheets</button>`,
      fileHtml: fileHtml(false),
      overflowHtml: `<button type="button" data-desk-tool="erase">Erase</button>`,
      moreOpen: false,
    });
    const order = ["Select", "Draw", "Notes", "Layers", "Stencil", "Sheets", "File", "More"];
    let cursor = 0;
    for (const label of order) {
      const next = html.indexOf(`>${label}<`, cursor);
      expect(next, label).toBeGreaterThanOrEqual(0);
      cursor = next;
    }
    expect(html).toContain("data-tool-overflow");
    expect(html).toContain("data-desk-tool=\"erase\"");
  });

  it("keeps File off the empty-desk HUD even if a File menu is passed", () => {
    const html = renderDeskHudHtml({
      hasProject: false,
      stencilOpen: false,
      fileHtml: fileHtml(false),
      moreOpen: false,
    });
    expect(html).not.toContain("class=\"sheet-tools\"");
    expect(html).not.toContain(">File<");
    expect(html).not.toContain("data-file-menu");
  });

  it("File after a Project is Save, Rename, Issue, and Open another", () => {
    const html = renderFileMenuHtml({
      open: true,
      projectName: "Desk Job",
      renameName: "Desk Job",
      renameError: "",
      busy: false,
    });
    expect(html).toContain(">Rename<");
    expect(html).toContain(">Save<");
    expect(html).toContain(">Open another<");
    expect(html).toContain("id=\"print-set\"");
    expect(html).not.toContain("id=\"create-form\"");
    expect(html).not.toContain(">Create Project<");
    expect(html).not.toContain("Job folder");
    expect(html).not.toContain("id=\"list-plots\"");
    expect(html).not.toContain("class=\"plots\"");
  });

  it("Layers is a compact name / eye / lock palette", () => {
    const document = applyAction({
      document: createProject({ name: "Layer Job" }),
      action: { type: "createSheet", section: "B", name: "Sheet B1", buildingFloor: 1 },
    });
    const sheet = document.sections[1]?.sheets[0];
    if (!sheet) {
      throw new Error("Need B1");
    }
    const html = renderLayersPanelHtml({ document, sheet, open: true });
    expect(html).toContain("layers-palette");
    expect(html).toContain("layer-eye");
    expect(html).toContain("layer-lock");
    expect(html).toContain("aria-label=\"Hide Cameras\"");
    expect(html).toContain("aria-label=\"Lock Cameras\"");
    expect(html).not.toContain(">Show<");
    expect(html).not.toContain(">Hide<");
    expect(html).not.toContain(">Unlock<");
    expect(html).not.toContain(">Lock<");
    expect(html).not.toContain("Hide or lock on this Sheet");
  });
});
