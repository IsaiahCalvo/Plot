import { describe, expect, it } from "vitest";
import { readStyle } from "./styles.ts";
import { applyAction, createProject } from "../src/document/index.ts";
import {
  CHROME_CLOSED,
  isChromeMenu,
  renderCreateProjectDialogHtml,
  renderEmptyDeskActionsHtml,
  renderFileMenuHtml,
  renderLandingDeskHtml,
  renderOpenPlotsDialogHtml,
  renderViewportEmptyHtml,
  EMPTY_VIEWPORT_COPY,
  sheetNeighbors,
  toggleChrome,
} from "../src/sheet/chrome-ui.ts";
import { renderLayersPanelHtml } from "../src/sheet/layers-panel.ts";
import { renderScheduleHtml } from "../src/sheet/schedule-ui.ts";
import { renderSelectionSectionHtml } from "../src/shell/selection-panel.ts";
import { printPromptFrom, renderPrintDialogHtml } from "../src/sheet/print-ui.ts";
import { renderStencilHtml } from "../src/sheet/stencil.ts";
import { readFileSync } from "node:fs";
import { renderIconSpriteHtml } from "../src/shell/icons.ts";
import { renderTitleBarHtml } from "../src/shell/title-bar.ts";
import { renderToolBarHtml } from "../src/shell/tool-bar.ts";
import { renderStatusStripHtml, cursorReadout, noteFromToastHtml } from "../src/shell/status-strip.ts";
import { renderContextRailHtml } from "../src/shell/context-rail.ts";
import { renderPhoneBottomBarHtml, renderDeskOnlyListHtml, renderPhoneFileDrawerHtml } from "../src/shell/phone-bar.ts";
import { renderZoomControlHtml } from "../src/shell/zoom-control.ts";
import { resetChromeState, setChromeState } from "../src/shell/chrome-state.ts";
import { saveState, statusFacts, ZOOM_CHOICES } from "../src/shell/contracts.ts";

/** A Project with one Sheet in Section B, which is what the chrome is drawn around. */
function jobWithSheet(): ReturnType<typeof createProject> {
  return applyAction({
    document: createProject({ name: "Desk Job" }),
    action: { type: "createSheet", section: "B", name: "Sheet B1", buildingFloor: 1 },
  });
}

function sheetB1(document: ReturnType<typeof createProject>) {
  const sheet = document.sections.flatMap((section) => section.sheets).find((item) => item.id === "B1");
  if (!sheet) {
    throw new Error("Need Sheet B1");
  }
  return sheet;
}

function fileHtml(open = true): string {
  return renderFileMenuHtml({ open, projectName: "Desk Job", renameName: "Desk Job", renameError: "", busy: false });
}

describe("the icon set", () => {
  it("paints the sprite in the frame, so every glyph has something to point at", () => {
    resetChromeState();
    const document = jobWithSheet();
    const sprite = renderIconSpriteHtml();
    const chrome = [
      renderTitleBarHtml({ document, selectedSheetId: "B1", busy: false, fileHtml: fileHtml() }),
      renderToolBarHtml({ tool: "select", hasUnderlay: false }),
      renderContextRailHtml({
        document,
        sheet: sheetB1(document),
        tool: "select",
        pendingMarkerNoteId: null,
        pendingMarkerPuff: false,
      }),
      renderPhoneBottomBarHtml(),
    ].join("");
    const used = new Set([...chrome.matchAll(/href="#ic-([a-z]+)"/g)].map((match) => match[1]));
    expect(used.size).toBeGreaterThan(20);
    for (const name of used) {
      expect(sprite).toContain(`<symbol id="ic-${name}"`);
    }
    // The frame is the one place that paints it, once per repaint.
    expect(readFileSync("src/shell/frame.ts", "utf8")).toContain("renderIconSpriteHtml()");
  });

  it("sizes and strokes a glyph in CSS, never per icon", () => {
    const css = readStyle("chrome");
    expect(css).toMatch(/\.ic \{[^}]*width: 16px/);
    expect(css).toMatch(/\.ic \{[^}]*stroke: currentColor/);
    expect(css).toMatch(/\.ic \{[^}]*fill: none/);
  });
});

describe("title bar", () => {
  it("carries File, the Project name, the Sheet tabs and one Issue button", () => {
    resetChromeState();
    const document = jobWithSheet();
    const html = renderTitleBarHtml({ document, selectedSheetId: "B1", busy: false, fileHtml: fileHtml(false) });
    expect(html).toContain("data-file-menu");
    expect(html).toContain(">Desk Job<");
    expect(html).toContain("data-sheet-tabs");
    expect(html).toContain('data-open-sheet="B1"');
    expect(html).toContain('data-add-sheet="B"');
    expect(html).toContain('id="print-set"');
    expect(html).toContain(">Issue");
    expect(html.match(/btn-primary/g) ?? []).toHaveLength(1);
    expect(html).not.toContain(">More<");
  });

  it("says the save state in the bar, in words as well as a dot", () => {
    saveState.set("unsaved");
    const html = renderTitleBarHtml({ document: jobWithSheet(), selectedSheetId: "B1", busy: false, fileHtml: "" });
    expect(html).toContain('data-save-state="unsaved"');
    expect(html).toContain("is-unsaved");
    expect(html).toContain(">Unsaved<");
    saveState.set("saved");
    expect(renderTitleBarHtml({ document: jobWithSheet(), selectedSheetId: "B1", busy: false, fileHtml: "" })).toContain(">Saved<");
  });

  it("keeps the Sheet menu in the DOM and hidden until he asks for it", () => {
    resetChromeState();
    const document = jobWithSheet();
    const closed = renderTitleBarHtml({ document, selectedSheetId: "B1", busy: false, fileHtml: "" });
    expect(closed).toContain('data-tab-menu="B1"');
    expect(closed).toMatch(/data-tab-menu="B1"[^>]*hidden/);
    expect(closed).toContain("data-duplicate-sheet");
    expect(closed).toContain("data-building-floor");
    setChromeState({ tabMenuSheetId: "B1" });
    const open = renderTitleBarHtml({ document, selectedSheetId: "B1", busy: false, fileHtml: "" });
    expect(open).not.toMatch(/data-tab-menu="B1"[^>]*hidden/);
    resetChromeState();
  });
});

describe("tool bar", () => {
  it("shows every draw tool, with no More and no Draw menu", () => {
    resetChromeState();
    const html = renderToolBarHtml({ tool: "select", hasUnderlay: false });
    for (const tool of ["line", "arrow", "polyline", "arc", "rectangle", "circle", "polygon", "cloud", "pen", "freehand", "text", "callout"]) {
      expect(html, tool).toContain(`data-desk-tool="${tool}"`);
    }
    expect(html).toContain('data-desk-tool="select"');
    expect(html).toContain('data-desk-tool="erase"');
    expect(html).toContain('data-desk-tool="trim"');
    expect(html).not.toContain(">More<");
    expect(html).not.toContain('data-toggle-chrome="draw"');
    expect(html).not.toContain('data-toggle-chrome="more"');
  });

  it("disables Undo and Redo and says why while there is no history", () => {
    const html = renderToolBarHtml({ tool: "select", hasUnderlay: false });
    expect(html).toMatch(/data-history="undo"[^>]*disabled/);
    expect(html).toMatch(/data-history="redo"[^>]*disabled/);
    expect(html).toContain("Nothing to undo yet");
    expect(html).toContain("Nothing to redo");
  });

  it("gives floor-plan upload real file inputs, and Calibrate, Group and Ungroup one bound address each", () => {
    const html = renderToolBarHtml({ tool: "select", hasUnderlay: false });
    expect(html).toContain(">Floor plan<");
    expect((html.match(/data-underlay-file/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect((html.match(/<input type="file"[^>]*data-underlay-file/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(html.match(/\sdata-calibrate-start[\s>]/g) ?? []).toHaveLength(1);
    expect(html.match(/\sdata-group-pick[\s>]/g) ?? []).toHaveLength(1);
    expect(html).toContain('data-forward="[data-calibrate-start]"');
    expect(html).toMatch(/data-calibrate-start[^>]*disabled/);
  });

  it("shows the armed tool on the split face, matching the status strip", () => {
    resetChromeState();
    const rectangle = renderToolBarHtml({ tool: "rectangle", hasUnderlay: false });
    expect(rectangle).toMatch(/class="tool split-face"[^>]*data-desk-tool="rectangle"[^>]*aria-pressed="true"/);
    const cloud = renderToolBarHtml({ tool: "cloud", hasUnderlay: false });
    expect(cloud).toMatch(/class="tool split-face"[^>]*data-desk-tool="cloud"[^>]*aria-pressed="true"/);
    expect(cloud).not.toMatch(/class="tool split-face"[^>]*data-desk-tool="rectangle"/);
  });

  it("puts Snap and the zoom readout hard right", () => {
    statusFacts.set({ ...statusFacts.get(), snapOn: true });
    const html = renderToolBarHtml({ tool: "select", hasUnderlay: true });
    expect(html).toContain("data-snap-toggle");
    expect(html).toMatch(/data-snap-toggle[^>]*aria-pressed="true"/);
    expect(html.indexOf("spacer")).toBeLessThan(html.indexOf("data-snap-toggle"));
    expect(html.indexOf("data-snap-toggle")).toBeLessThan(html.indexOf("data-zoom-readout"));
  });

  it("offers every zoom choice the contract names, and the stepper is live", () => {
    const html = renderZoomControlHtml();
    for (const choice of ZOOM_CHOICES) {
      expect(html, String(choice)).toContain(`data-zoom-choice="${choice}"`);
    }
    expect(html).toContain("Fit sheet");
    expect(html).toContain("Fit width");
    expect(html).not.toContain("Zoom lands with the desk rebuild");
    expect(html).toMatch(/data-zoom-step="1"[^>]*aria-label="Zoom in"/);
    expect(html).not.toMatch(/data-zoom-step="1"[^>]*disabled/);
  });
});

describe("status strip", () => {
  it("states the mode, the tool, the pointer, the Scale and Snap", () => {
    statusFacts.set({ cursor: null, scaleLabel: "None", snapOn: true, paperSize: null, sheetInSet: null, warning: null });
    const document = jobWithSheet();
    const html = renderStatusStripHtml({ tool: "line", document, sheet: sheetB1(document) });
    expect(html).toContain(">Sheet<");
    expect(html).toContain(">Line<");
    expect(html).toContain("data-status-cursor");
    expect(html).toContain(">Scale None<");
    expect(html).toContain(">Snap on<");
    expect(html).toContain("Arch D");
    expect(html).toContain("Sheet 1 of 1");
  });

  it("names the units it is talking in, and only claims plan units once a Scale exists", () => {
    expect(cursorReadout("12 3/8\" × 4\"", "None")).toBe("Paper 12 3/8\" × 4\"");
    expect(cursorReadout("34' 6\" × 12' 0\"", "1/8\" = 1'-0\"")).toBe("Plan 34' 6\" × 12' 0\"");
    expect(cursorReadout(null, "None")).toBe("—");
  });
});

describe("the rails", () => {
  it("gives the Stencil a search, its categories, two-up tiles and Unplaced", () => {
    const document = createProject({ name: "Stencil Job" });
    const html = renderStencilHtml({ document, pendingBlockId: null, selectedDeviceId: null });
    expect(html).toContain("data-stencil-search");
    expect(html).toContain("data-category-tiles");
    expect(html).toContain('class="tiles"');
    expect(html).toContain("data-unplaced-well");
    expect(html).toContain('data-toggle-rail="left"');
    expect(html).toContain("rail-strip");
    expect(html).not.toContain('data-toggle-chrome="stencil"');
    expect(html).not.toContain(">Close<");
  });

  it("keeps Selection on top and all three tabs in the DOM, two hidden", () => {
    resetChromeState();
    const document = jobWithSheet();
    const html = renderContextRailHtml({
      document,
      sheet: sheetB1(document),
      tool: "select",
      pendingMarkerNoteId: null,
      pendingMarkerPuff: false,
    });
    expect(html.indexOf("data-selection-section")).toBeLessThan(html.indexOf("rail-tabs"));
    expect(html).toContain('data-rail-tab="layers"');
    expect(html).toContain('data-rail-tab="notes"');
    expect(html).toContain('data-rail-tab="schedules"');
    expect(html).toMatch(/data-rail-pane="notes"[^>]*hidden/);
    expect(html).not.toMatch(/data-rail-pane="layers"[^>]*hidden/);
    expect(html).toContain('data-open-schedule="camera"');
    expect(html).toContain('data-open-schedule="door"');
    expect(html).toContain('data-open-schedule="patching"');
    expect(html).toContain('data-toggle-rail="right"');
  });

  it("carries two signals for a hidden Layer and two for a locked one", () => {
    const document = jobWithSheet();
    const html = renderLayersPanelHtml({ document, sheet: sheetB1(document) });
    expect(html).toContain("data-layer-hide");
    expect(html).toContain("data-layer-lock");
    expect(html).toContain('aria-label="Hide Cameras"');
    expect(html).toContain('aria-label="Lock Cameras"');
    expect(html).toContain("rail-row");
  });
});

describe("no toast anywhere", () => {
  it("says the last action in the status strip instead of floating it", () => {
    const document = jobWithSheet();
    const toast = `<p class="toast" data-kind="ok" role="status">Saved Sheet B1</p>`;
    const html = renderStatusStripHtml({
      tool: "select",
      document,
      sheet: sheetB1(document),
      note: noteFromToastHtml(toast),
    });
    expect(html).toContain("data-status-note");
    expect(html).toContain("Saved Sheet B1");
    expect(html).not.toContain('class="toast"');
  });

  it("puts an error in the same place, in the error colour", () => {
    const note = noteFromToastHtml(`<p class="toast" data-kind="error">Could not open that PLT</p>`);
    expect(note).toEqual({ text: "Could not open that PLT", kind: "error" });
    expect(readStyle("chrome")).toMatch(/\.status-note\[data-kind="error"\] \{\s*color: var\(--error\)/);
  });

  it("says it on the empty desk too, as a line and not a float", () => {
    const html = renderLandingDeskHtml({ toast: `<p class="toast" data-kind="ok">Opened</p>` });
    expect(html).toContain("landing-note");
    expect(html).toContain("Opened");
    expect(html).not.toContain('class="toast"');
  });
});

describe("the phone", () => {
  it("has five permanent stops and none of them is More", () => {
    resetChromeState();
    const html = renderPhoneBottomBarHtml();
    for (const label of ["Sheets", "Stencil", "Tools", "Layers", "File"]) {
      expect(html, label).toContain(`>${label}</span>`);
    }
    expect(html).not.toContain(">More<");
    expect(html).not.toContain("More</span>");
  });

  it("gives the File stop a drawer of rows, not the desk's menu", () => {
    const html = renderPhoneFileDrawerHtml({ document: jobWithSheet() });
    expect(html).toContain('data-phone-drawer="file"');
    expect(html).toContain('data-forward="#print-set"');
    expect(html).toContain('data-forward="#save-plot"');
    expect(html).toContain('data-forward="[data-add-sheet=&quot;B&quot;]"');
    expect(html).toContain('data-forward="[data-empty-create]"');
    expect(html).toContain('data-forward="[data-open-another]"');
    expect(html).toContain("data-rename-slot");
    expect(html).toContain('data-zoom-choice="fit-sheet"');
    expect(html).toContain('data-zoom-choice="actual"');
    expect(html).toContain("Desk only");
  });

  it("lists the desk-only work as disabled rows that say where to do it", () => {
    const html = renderDeskOnlyListHtml();
    expect(html).toContain("Calibrate the Drawing Scale");
    expect(html).toContain("Trim");
    expect(html).toContain("disabled");
    expect(html).toContain("desk only");
  });
});

describe("File and the dialogs", () => {
  it("File is the Project verbs, with Issue left to the title bar", () => {
    const html = fileHtml();
    expect(html).toContain('id="rename-form"');
    expect(html).toContain('id="save-plot"');
    expect(html).toContain('data-add-sheet="B"');
    expect(html).toContain("data-empty-create");
    expect(html).toContain("data-open-another");
    expect(html).not.toContain('id="print-set"');
    expect(html).not.toContain(">More<");
  });

  it("still toggles one menu at a time and knows its own menu names", () => {
    const file = toggleChrome(CHROME_CLOSED, "file");
    expect(file.file).toBe(true);
    expect(toggleChrome(file, "file").file).toBe(false);
    expect(isChromeMenu("file")).toBe(true);
    expect(isChromeMenu("nonsense")).toBe(false);
    const { prev, next } = sheetNeighbors(jobWithSheet(), "B1");
    expect(prev).toBeNull();
    expect(next).toBeNull();
  });

  it("opens Create Project as its own dialog", () => {
    const html = renderCreateProjectDialogHtml({
      jobFolder: "Adelphi",
      projectName: "Security",
      jobFolders: ["Adelphi"],
      jobError: "",
      nameError: "",
      busy: false,
    });
    expect(html).toContain("data-create-dialog");
    expect(html).toContain('id="create-project-title">Create Project<');
    expect(html).toContain('id="create"');
    expect(html).not.toContain("file-popover");
  });

  it("opens Open as its own PLT list", () => {
    const html = renderOpenPlotsDialogHtml({
      plots: [{ name: "Security.plt", path: "Adelphi/Security.plt", jobFolder: "Adelphi" }],
      openPath: null,
      busy: false,
    });
    expect(html).toContain("data-open-dialog");
    expect(html).toContain('data-open-path="Adelphi/Security.plt"');
    expect(html).not.toContain('id="create-form"');
  });

  it("lands on New Project, Open, and recent jobs, with no chrome around an empty desk", () => {
    const html = renderLandingDeskHtml({
      plots: [{ name: "Security.plt", path: "Adelphi/Security.plt", jobFolder: "Adelphi" }],
    });
    expect(html).toContain('data-desk="empty"');
    expect(html).toContain("data-empty-create");
    expect(html).toContain("data-empty-open");
    expect(html).toContain(">New Project<");
    expect(html).toContain(">Open…<");
    expect(html).toContain("Adelphi · Security.plt");
    expect(html).toContain('data-open-path="Adelphi/Security.plt"');
    expect(html).not.toContain("data-desk-hud");
    expect(html).not.toContain('class="sheet-tools"');
    expect(html).not.toContain("data-file-menu");
  });

  it("tells him how to put a floor plan in an empty Viewport", () => {
    const html = renderViewportEmptyHtml();
    expect(html).toContain("data-viewport-empty");
    expect(html).toContain(EMPTY_VIEWPORT_COPY);
    expect(html).toContain("Place floor plan");
    expect(html).toContain('data-underlay-file');
    expect(html).toContain('type="file"');
  });

  it("puts Add Sheet on a Project with no Sheets", () => {
    const html = renderEmptyDeskActionsHtml("project");
    expect(html).toContain(">Add Sheet<");
    expect(html).toContain('data-add-sheet="B"');
  });

  it("says each empty state in the spec's own words", () => {
    const job = jobWithSheet();
    expect(renderEmptyDeskActionsHtml("project")).toContain("This Project has no Sheets yet.");
    // Nothing selected shows the Project and the Sheet, as Rayon shows Model and Canvas.
    const empty = renderSelectionSectionHtml({ document: job, sheet: sheetB1(job), tool: "select" });
    expect(empty).toContain('data-pp-sect="project"');
    expect(empty).toContain('data-pp-sect="sheet"');
    expect(empty).not.toContain("data-group-pick");
    expect(renderScheduleHtml({ document: job, kind: "camera", selectedDeviceId: null })).toContain(
      "No camera Devices yet. Drag a Block onto the Sheet, or paste rows from Excel.",
    );
  });

  it("names the Issue dialog Issue and keeps table style behind Advanced", () => {
    const html = renderPrintDialogHtml(printPromptFrom(createProject({ name: "Issue Job" })));
    expect(html).toContain('id="print-set-title">Issue<');
    expect(html).toContain("<summary>Advanced</summary>");
    expect(html.indexOf("print-body")).toBeLessThan(html.indexOf("print-advanced"));
  });
});

describe("chrome styles", () => {
  it("takes its colour and its geometry from tokens.css, never a raw value", () => {
    const css = readStyle("chrome");
    const hex = css.match(/#[0-9a-fA-F]{3,8}/g) ?? [];
    expect(hex, hex.join(" ")).toHaveLength(0);
    for (const token of [
      "var(--h-title-bar)",
      "var(--h-tool-bar)",
      "var(--h-status-strip)",
      "var(--w-left-rail)",
      "var(--w-right-rail)",
      "var(--w-rail-strip)",
      "var(--h-phone-bottom-bar)",
    ]) {
      expect(css, token).toContain(token);
    }
  });

  it("caps a phone drawer so the top 40% of the viewport stays clear", () => {
    const css = readStyle("chrome");
    expect(css).toContain("max-height: calc(60vh - var(--h-phone-bottom-bar) - env(safe-area-inset-bottom, 0px))");
  });

  it("never floats chrome over the paper", () => {
    const css = readStyle("chrome");
    expect(css).not.toMatch(/\.desk-hud/);
    expect(css).not.toMatch(/\.sheet-tools/);
    expect(css).not.toMatch(/\.viewport-tools/);
  });
});
