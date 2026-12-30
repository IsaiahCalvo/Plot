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
  renderLandingResultsHtml,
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
import { renderSheetTabsHtml, setSaveDetailsOpen } from "../src/shell/title-bar.ts";
import { renderToolBarHtml } from "../src/shell/tool-bar.ts";
import { promptHtml } from "../src/shell/command-bar.ts";
import { searchCommands } from "../src/shell/command-registry.ts";
import { renderCanvasReadoutHtml, noteFromToastHtml, renderToastHtml } from "../src/shell/status-strip.ts";
import { headActionsHtml, renderContextRailHtml, renderPropsHeaderHtml } from "../src/shell/context-rail.ts";
import { phoneLayerPane, renderLeftSideHtml } from "../src/shell/left-panel.ts";
import { railFootHtml } from "../src/shell/rail-foot.ts";
import { renderPhoneBottomBarHtml, renderPhoneFileDrawerHtml, renderPhoneToolsHtml } from "../src/shell/phone-bar.ts";
import { renderZoomControlHtml } from "../src/shell/zoom-control.ts";
import { chromeState, resetChromeState, setChromeState, toggleLeftPanel } from "../src/shell/chrome-state.ts";
import { armTool, saveState, statusFacts, ZOOM_CHOICES } from "../src/shell/contracts.ts";
import { TOOL_FACTS, TOOL_KEYS } from "../src/shell/tool-labels.ts";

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

function leftSide(document = jobWithSheet()): string {
  return renderLeftSideHtml({
    document,
    sheet: sheetB1(document),
    busy: false,
    stencilHtml: renderStencilHtml({ document, pendingBlockId: null, selectedDeviceId: null }),
    fileHtml: fileHtml(false),
    fileOpen: false,
    pendingMarkerNoteId: null,
    pendingMarkerPuff: false,
  });
}

/** The right side of the frame: the panel, and the head actions at the tab strip's right end above it (open-tabs.ts). */
function rightPanel(document = jobWithSheet()): string {
  return renderContextRailHtml({ document, sheet: sheetB1(document), tool: "select", pendingMarkerNoteId: null, pendingMarkerPuff: false }) + headActionsHtml({ document, busy: false });
}

describe("the icon set", () => {
  it("paints the sprite in the frame, so every glyph has something to point at", () => {
    resetChromeState();
    const document = jobWithSheet();
    const sprite = renderIconSpriteHtml();
    const chrome = [leftSide(document), renderToolBarHtml({ tool: "select", hasUnderlay: false }), rightPanel(document), renderPhoneBottomBarHtml()].join("");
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

// Version 3 moved the title bar's contents (Rayon has no title bar): File to the
// rail's Menu, the name, save state and Issue to the properties header, and the
// sheet tabs to the top-left of the canvas.
describe("the frame's header pieces", () => {
  it("puts the Menu in the rail and the name, save state and one Issue in the properties header", () => {
    resetChromeState();
    const left = leftSide();
    expect(left).toContain("data-rail-file");
    expect(left).toContain("data-file-menu");
    const right = rightPanel();
    expect(right).toContain(">Desk Job<");
    expect(right).toContain('id="print-set"');
    // Issue names the revision it makes (Plot audit, Dec 7): a new job's first is revision 0.
    expect(right).toContain(">Issue Revision 0…<");
    // A row of Share's menu, not a blue button (Isaiah, Dec 30, KAL-1071).
    expect(right).not.toContain("p-btn is-primary");
    // The header has no More menu; the rail's own More row (rail-more.ts) sits at the body's foot.
    expect(renderPropsHeaderHtml({ document: jobWithSheet(), busy: false })).not.toContain(">More<");
  });

  // Owner 2026-12-08: the chip is the dot on your picture, so no spinner: saving is the amber dot.
  it("shows the save state as Survey's avatar dot: amber while saving, Survey's words", () => {
    saveState.set("unsaved");
    setSaveDetailsOpen(false);
    const html = railFootHtml();
    expect(html).toContain('data-save-state="unsaved"');
    expect(html).toContain("save-dot is-unsaved");
    expect(html).not.toContain("save-spin");
    expect(html).toContain('data-tip="Saving..."');
    saveState.set("failed");
    expect(railFootHtml()).toContain('save-dot is-failed');
    expect(railFootHtml()).toContain('data-tip="Not saved"');
    saveState.set("saved");
    const saved = railFootHtml();
    expect(saved).toContain('save-dot is-saved');
    expect(saved).toContain('data-tip="Up to date"');
    expect(saved).toContain('aria-label="Up to date. Plot saves every change to the job file as you work."');
  });

  it("opens the save details dialog in every state (including Up to date) and only sets aria-controls when open", () => {
    saveState.set("saved");
    setSaveDetailsOpen(false);
    const closed = railFootHtml();
    expect(closed).not.toContain('class="save-details"');
    expect(closed).not.toContain('aria-controls="save-details"');
    expect(closed).toContain('aria-expanded="false"');

    setSaveDetailsOpen(true);
    const savedOpen = railFootHtml();
    expect(savedOpen).toContain('class="save-details"');
    expect(savedOpen).toContain('id="save-details"');
    expect(savedOpen).toContain('aria-controls="save-details"');
    expect(savedOpen).toContain('aria-expanded="true"');
    expect(savedOpen).toContain('<h2 class="save-details-title" id="save-details-title">Save status details</h2>');
    expect(savedOpen).toContain("data-save-close");
    expect(savedOpen).toContain('<span class="save-details-word">Up to date</span>');
    expect(savedOpen).not.toContain("data-save-retry");

    saveState.set("failed");
    const failedOpen = railFootHtml();
    expect(failedOpen).toContain('class="save-details"');
    expect(failedOpen).toContain('<h2 class="save-details-title" id="save-details-title">Save status details</h2>');
    expect(failedOpen).toContain('<span class="save-details-word">Not saved</span>');
    expect(failedOpen).toContain("data-save-retry");
    expect(failedOpen).toContain('aria-expanded="true"');
    setSaveDetailsOpen(false);
  });

  it("draws the sheet tabs with a +, and keeps the Sheet menu hidden until he asks", () => {
    resetChromeState();
    const document = jobWithSheet();
    const closed = renderSheetTabsHtml({ document, selectedSheetId: "B1", busy: false });
    expect(closed).toContain("data-sheet-tabs");
    expect(closed).toContain('data-open-sheet="B1"');
    expect(closed).toContain('data-add-sheet="B"');
    expect(closed).toMatch(/data-tab-menu="B1"[^>]*hidden/);
    expect(closed).toContain("data-duplicate-sheet");
    expect(closed).toContain("data-building-floor");
    setChromeState({ tabMenuSheetId: "B1" });
    expect(renderSheetTabsHtml({ document, selectedSheetId: "B1", busy: false })).not.toMatch(/data-tab-menu="B1"[^>]*hidden/);
    resetChromeState();
  });
});

describe("the dock", () => {
  it("reaches every tool from a face or a group menu, with no More and no Draw menu", () => {
    resetChromeState();
    const html = renderToolBarHtml({ tool: "select", hasUnderlay: false });
    // Freehand is Pen under its old name (KAL-1001): the bar shows Pen once.
    // Zoom window is a view tool: it lives in the zoom menu with Zoom previous, as AutoCAD's ZOOM does.
    for (const tool of Object.keys(TOOL_FACTS).filter((t) => t !== "zoomwindow" && t !== "freehand")) {
      expect(html, tool).toContain(`data-desk-tool="${tool}"`);
    }
    expect(html).not.toContain(">More<");
    expect(html).not.toContain('data-toggle-chrome="draw"');
    expect(html).toContain("data-open-command-line");
  });

  it("groups faces 2 x 2 with a caret menu that opens above", () => {
    resetChromeState();
    const html = renderToolBarHtml({ tool: "select", hasUnderlay: false });
    // Survey's five groups, then Elements, Modify and Edit (KAL-1001).
    expect(html.match(/class="dock-grp"/g) ?? []).toHaveLength(8);
    expect(html).toMatch(/data-flyout="g-shapes"[^>]*aria-expanded="false"/);
    setChromeState({ flyout: "g-shapes" });
    expect(renderToolBarHtml({ tool: "select", hasUnderlay: false })).toMatch(/aria-label="Shapes" >/);
    resetChromeState();
    expect(readStyle("chrome")).toMatch(/\.popover\.dock-menu,\s*\.popover\.strip-menu \{\s*animation-name: plot-pop-up/);
  });

  it("gives floor-plan upload real file inputs, and Calibrate, Group and Ungroup one bound address each", () => {
    const html = renderToolBarHtml({ tool: "select", hasUnderlay: false });
    expect((html.match(/<input type="file"[^>]*data-underlay-file/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(html.match(/\sdata-calibrate-start[\s>]/g) ?? []).toHaveLength(1);
    expect(html.match(/\sdata-group-pick[\s>]/g) ?? []).toHaveLength(1);
    expect(html).toContain('data-forward="[data-calibrate-start]"');
    expect(html).toMatch(/data-calibrate-start[^>]*disabled/);
  });

  it("shows the armed tool pressed on its face", () => {
    resetChromeState();
    expect(renderToolBarHtml({ tool: "select", hasUnderlay: false })).toMatch(/data-desk-tool="select" aria-pressed="true"/);
  });

  it("stays under the command bar while a command runs, as Survey's tools do", () => {
    resetChromeState();
    const html = renderToolBarHtml({ tool: "rectangle", hasUnderlay: false });
    expect(html).toContain('data-slot-shows="command"');
    expect(html).toContain("data-command-bar");
    expect(html).toContain("data-command-done");
    expect(html.indexOf("data-command-bar")).toBeLessThan(html.indexOf("data-dock>"));
    expect(html).toMatch(/data-desk-tool="rectangle" aria-pressed="true"/);
    const circle = renderToolBarHtml({ tool: "circle", hasUnderlay: false, circle: "diameter" });
    expect(circle).toMatch(/data-circle-construction="diameter" aria-pressed="true"/);
    const line = renderToolBarHtml({ tool: "line", hasUnderlay: false });
    expect(line).toContain("data-command-distance");
    expect(line).toContain("data-command-angle");
  });

  it("sets the nouns of a prompt in bold, as Rayon does", () => {
    expect(promptHtml("Set another point or type a distance")).toBe("Set another <b>point</b> or type a <b>distance</b>");
  });

  it("puts the command line in the dock slot when it is open", () => {
    resetChromeState();
    setChromeState({ commandLine: { open: true, query: "rec", active: 0 } });
    const html = renderToolBarHtml({ tool: "select", hasUnderlay: false });
    expect(html).toContain('data-slot-shows="command-line"');
    expect(html).toContain("data-command-input");
    expect(html).toContain(">Actions<");
    resetChromeState();
  });
});

describe("the command line", () => {
  it("ranks the exact shortcut first, then names that start with what he typed", () => {
    // The app provides the slot at boot; with no slot every tool reads as disabled.
    const release = armTool.provide(() => {});
    expect(searchCommands("l")[0]?.id).toBe("tool:line");
    expect(searchCommands("rec")[0]?.id).toBe("tool:rectangle");
    expect(searchCommands("issue")[0]?.id).toBe("issue");
    expect(searchCommands("s").length).toBeLessThanOrEqual(5);
    expect(searchCommands("")).toEqual([]);
    release();
  });

  it("keeps §11's letters: t Text box, x Trim, g Cloud, and no letter twice", () => {
    expect(TOOL_KEYS.t).toBe("text");
    expect(TOOL_KEYS.x).toBe("trim");
    expect(TOOL_KEYS.g).toBe("cloud");
    expect(TOOL_KEYS.z).toBe("zone");
    expect(TOOL_KEYS.h).toBe("hatch");
    expect(TOOL_KEYS.op).toBe("opening");
    // Keys the app keeps for itself: n Notes frame, b Marker. M is Move, as in AutoCAD.
    expect(TOOL_KEYS.n).toBeUndefined();
    expect(TOOL_KEYS.b).toBeUndefined();
    expect(TOOL_KEYS.m).toBe("move");
    const keys = Object.values(TOOL_FACTS).map((facts) => facts.key).filter(Boolean);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("the bottom-right strip", () => {
  it("carries Undo, Redo, Snap and the scale menu, disabled with a reason while there is no history", () => {
    statusFacts.set({ ...statusFacts.get(), snapOn: true });
    const html = rightPanel();
    expect(html).toMatch(/data-history="undo"[^>]*disabled/);
    expect(html).toContain("Nothing to undo yet");
    expect(html).toMatch(/data-snap-toggle aria-pressed="true"/);
    expect(html.indexOf("data-history")).toBeLessThan(html.indexOf("data-snap-toggle"));
    expect(html.indexOf("data-snap-toggle")).toBeLessThan(html.indexOf("data-zoom-readout"));
  });

  it("offers every zoom choice the contract names, and calibration beside them", () => {
    const html = renderZoomControlHtml({ hasUnderlay: true });
    for (const choice of ZOOM_CHOICES) {
      expect(html, String(choice)).toContain(`data-zoom-choice="${choice}"`);
    }
    expect(html).toContain("Fit page");
    expect(html).toContain("Fit width");
    expect(html).toMatch(/data-zoom-step="1"/);
    // AutoCAD's ZOOM Window and Previous, by their typed names ZW and ZP.
    expect(html).toMatch(/data-zoom-window><span>Zoom window<\/span><kbd>ZW ↵<\/kbd>/);
    expect(html).toMatch(/data-zoom-previous><span>Zoom previous<\/span><kbd>ZP ↵<\/kbd>/);
    expect(html).toContain('data-forward="[data-calibrate-start]"');
  });
});

describe("over the canvas", () => {
  it("shows no mode word over the canvas (the strip says it), and never shows the pointer's position", () => {
    // Isaiah, 2026-10-02: "I don't need to see where my mouse is at all times."
    statusFacts.set({ scaleLabel: "None", snapOn: true, paperSize: null, sheetInSet: null, warning: null });
    const html = renderCanvasReadoutHtml();
    expect(html).not.toContain("data-status-mode");
    expect(html).not.toContain("data-status-cursor");
  });

  // Version 2 banned toasts. Version 3 copies Rayon, whose last-action notice is
  // a small toast at the top center of the canvas.
  it("says the last action as a Rayon toast, and an error in the error color", () => {
    const html = renderToastHtml(noteFromToastHtml(`<p class="toast" data-kind="ok">Saved Sheet B1</p>`));
    expect(html).toContain("data-status-note");
    expect(html).toContain("Saved Sheet B1");
    expect(noteFromToastHtml(`<p class="toast" data-kind="error">Could not open that PLT</p>`)).toEqual({ text: "Could not open that PLT", kind: "error" });
    // Survey's toast: an error is a red tint inside a red edge, the icon red (KAL-810).
    expect(readStyle("chrome")).toMatch(/\.toast\[data-kind="error"\] \{\s*border-color: color-mix\(in srgb, var\(--error\) 45%, transparent\);\s*background: var\(--error-wash\);/);
    expect(readStyle("chrome")).toMatch(/\.toast\[data-kind="error"\] \.ic \{\s*color: var\(--error\);/);
  });

  it("says it on the empty desk too, as a line and not a float", () => {
    const html = renderLandingDeskHtml({ toast: `<p class="toast" data-kind="ok">Opened</p>` });
    expect(html).toContain("landing-note");
    expect(html).toContain("Opened");
    expect(html).not.toContain('class="toast"');
  });
});

describe("the rail and the panels", () => {
  it("gives the Stencil a search, its categories, tiles and Unplaced", () => {
    const document = createProject({ name: "Stencil Job" });
    const html = renderStencilHtml({ document, pendingBlockId: null, selectedDeviceId: null });
    expect(html).toContain("data-stencil-search");
    expect(html).toContain("data-category-tiles");
    expect(html).toContain("data-unplaced-well");
    expect(html).not.toContain('data-toggle-chrome="stencil"');
    expect(html).not.toContain(">Close<");
  });

  // Owner 2026-12-30 (KAL-1070): "Why do we have a Home tab in the left rail, and then right above it
  // there's another Home tab?" Home is the tab; the Menu keeps its row, which the phone's drawer presses.
  it("has no Home button in the rail, only the tab over it and the Menu's row", () => {
    resetChromeState();
    expect(leftSide()).not.toMatch(/class="rail-btn"[^>]*(data-return-home|aria-label="Home")/);
    expect(renderFileMenuHtml({ open: false, projectName: "Job", renameName: "Job", renameError: "", busy: false })).toContain("data-return-home");
  });

  // Version 2's right rail held Layers, Notes and Schedules as tabs. Version 3
  // follows Rayon: one left panel at a time, chosen from the icon rail.
  it("renders every pane once and shows only the one he opened", () => {
    resetChromeState();
    const closed = leftSide();
    for (const pane of ["sheets", "layers", "stencil", "schedules", "notes"]) {
      expect(closed, pane).toContain(`data-left-panel="${pane}"`);
      expect(closed, pane).toMatch(new RegExp(`data-left-pane="${pane}"[^>]*hidden`));
    }
    expect(closed).toMatch(/data-left-panel-host hidden/);
    toggleLeftPanel("layers");
    const open = leftSide();
    expect(open).not.toMatch(/data-left-pane="layers"[^>]*hidden/);
    expect(open).toMatch(/data-left-panel="layers" aria-pressed="true"/);
    // Only the open pane is built; a shut one carries the mark that builds it when opened.
    expect(open).toMatch(/data-left-pane="schedules"[^>]*hidden>[\s\S]*?data-pane-unbuilt/);
    toggleLeftPanel("schedules");
    const schedules = leftSide();
    expect(schedules).not.toMatch(/data-left-pane="schedules"[^>]*hidden/);
    expect(schedules).toContain('data-open-schedule="camera"');
    expect(schedules).toContain('data-open-schedule="door"');
    expect(schedules).toContain('data-open-schedule="patching"');
    toggleLeftPanel("schedules");
    expect(chromeState().leftPanel).toBeNull();
  });

  it("keeps the properties panel for what is selected, over the bottom strip", () => {
    resetChromeState();
    const html = rightPanel();
    expect(html).toContain("data-selection-section");
    expect(html.indexOf("data-selection-section")).toBeLessThan(html.indexOf("data-bottom-strip"));
  });

  it("carries two signals for a hidden Layer and two for a locked one", () => {
    const document = jobWithSheet();
    const html = renderLayersPanelHtml({ document, sheet: sheetB1(document) });
    expect(html).toContain("data-layer-hide");
    expect(html).toContain("data-layer-lock");
    expect(html).toContain('aria-label="Hide Cameras"');
    expect(html).toContain('aria-label="Lock Cameras"');
  });
});

describe("the phone", () => {
  it.each(["typicals", "closets", "notes", "schedules", "links", "layers"] as const)(
    "reopens the Layers drawer on %s", (pane) => {
      expect(phoneLayerPane(pane)).toBe(pane);
    },
  );

  it("opens Layers after closing another drawer", () => {
    expect(phoneLayerPane("sheets")).toBe("layers");
    expect(phoneLayerPane("stencil")).toBe("layers");
    expect(phoneLayerPane(null)).toBe("layers");
  });

  it("has five permanent stops and none of them is More", () => {
    resetChromeState();
    const html = renderPhoneBottomBarHtml();
    for (const label of ["Pages", "Template", "Tools", "Layers", "File"]) {
      expect(html, label).toContain(`>${label}</span>`);
    }
    expect(html).not.toContain("More</span>");
  });

  it("gives the File stop a drawer of rows, not the desk's menu", () => {
    const html = renderPhoneFileDrawerHtml({ document: jobWithSheet() });
    expect(html).toContain('data-phone-drawer="file"');
    expect(html).toContain('data-forward="#print-set"');
    expect(html).toContain('data-open-export aria-haspopup="dialog"');
    expect(html).toContain("<b>Export</b>");
    expect(html).toContain('data-forward="[data-import-walk]"');
    expect(html).toContain('data-forward="[data-import-field-changes]"');
    expect(html).toContain('data-forward="#save-plot"');
    expect(html).toContain('data-forward="[data-add-sheet=&quot;B&quot;]"');
    expect(html).toContain('data-forward="[data-empty-create]"');
    expect(html).toContain('data-forward="[data-open-another]"');
    expect(html).toContain("data-rename-slot");
  });

  // Audit D-1: a verb was live in one drawer and disabled in another. The
  // phone now offers a short site kit and leaves desk-only work out entirely.
  it("offers a short site kit and never a disabled copy of a live verb", () => {
    const tools = renderPhoneToolsHtml("select");
    for (const tool of ["select", "cloud", "text", "pen"]) {
      expect(tools, tool).toContain(`data-desk-tool="${tool}"`);
    }
    expect(tools).not.toContain('data-desk-tool="trim"');
    expect(tools).not.toContain("disabled");
    expect(renderPhoneFileDrawerHtml({ document: jobWithSheet() })).not.toContain("disabled");
  });
});

describe("File and the dialogs", () => {
  it("File is the Project verbs, with Issue left to the properties header", () => {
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
    expect(html).toContain('id="create-project-title">New Document<');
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

  it("shows New / Import, Open, and drawings on Documents with no editor chrome", () => {
    const html = renderLandingDeskHtml({
      destination: "documents",
      plots: [{ name: "Security.plt", path: "Adelphi/Security.plt", jobFolder: "Adelphi", projectLabel: "Adelphi" }],
    });
    expect(html).toContain('data-desk="empty"');
    expect(html).toContain("data-empty-create");
    // Open is in New / Import's dialog (Open existing document…), as Survey's head has no Open (KAL-907 round 5).
    expect(html).not.toContain("data-empty-open");
    expect(html).toContain(">New / Import<");
    expect(html).toContain('landing-row-title">Security<');
    expect(html).toContain('landing-row-job">Adelphi<');
    expect(html).toContain('data-landing-sort-key="project" aria-pressed="false">Project</button>');
    expect(html).toContain('data-open-path="Adelphi/Security.plt"');
    expect(html).not.toContain("data-desk-hud");
    expect(html).not.toContain('class="sheet-tools"');
    expect(html).not.toContain("data-file-menu");
  });

  it("lists Projects last saved first, by name on request, and finds them by name or job folder (UI audit 25)", () => {
    const plots = [
      { name: "Security.plt", path: "Adelphi/Security.plt", jobFolder: "Adelphi", modifiedAt: "2026-09-29T10:00:00Z" },
      { name: "Oak Ridge.plt", path: "Oak Ridge/Oak Ridge.plt", jobFolder: "Oak Ridge", modifiedAt: "2026-10-12T10:00:00Z" },
      { name: "Brick Church.plt", path: "Brick Church/Brick Church.plt", jobFolder: "Brick Church" },
    ];
    const order = (html: string) => [...html.matchAll(/data-open-path="([^"]+)"/g)].map((m) => m[1]);
    const page = renderLandingDeskHtml({ destination: "documents", plots });
    expect(page).toContain("data-landing-search");
    expect(page).toContain('data-landing-sort-key="saved" aria-pressed="true"');
    expect(order(page)).toEqual(["Oak Ridge/Oak Ridge.plt", "Adelphi/Security.plt", "Brick Church/Brick Church.plt"]);
    expect(order(renderLandingResultsHtml(plots, { sort: "name", query: "" }))).toEqual(["Brick Church/Brick Church.plt", "Oak Ridge/Oak Ridge.plt", "Adelphi/Security.plt"]);
    expect(order(renderLandingResultsHtml(plots, { sort: "saved", query: "adelphi" }))).toEqual(["Adelphi/Security.plt"]);
    expect(renderLandingResultsHtml(plots, { sort: "saved", query: "zzz" })).toContain("No documents match your search");
    // Survey's Project column: the row's job folder when it has no Project.
    expect(page).toContain('class="home-c-project landing-row-job">Oak Ridge<');
    expect(page).toContain('class="home-c-project landing-row-job">Adelphi<');
    // KAL-907: the search stays in the head so it never moves, held back while there is nothing to search.
    expect(renderLandingDeskHtml({ plots: [] })).toMatch(/data-landing-search[^>]*disabled/);
  });

  it("tells him how to put a floor plan in an empty Viewport", () => {
    const html = renderViewportEmptyHtml();
    expect(html).toContain("data-viewport-empty");
    expect(html).toContain(EMPTY_VIEWPORT_COPY);
    expect(html).toContain("Import plan or data");
    expect(html).toContain('data-underlay-file');
    expect(html).toContain('type="file"');
  });

  it("puts Add Sheet on a Project with no Sheets", () => {
    const html = renderEmptyDeskActionsHtml("project");
    expect(html).toContain(">Add Page<");
    expect(html).toContain('data-add-sheet="B"');
  });

  it("says each empty state in the spec's own words", () => {
    const job = jobWithSheet();
    expect(renderEmptyDeskActionsHtml("project")).toContain("This Project has no Pages yet.");
    // Nothing selected shows this page only (right-rail redesign); the Project is in its own window.
    const empty = renderSelectionSectionHtml({ document: job, sheet: sheetB1(job), tool: "select" });
    expect(empty).not.toContain('data-pp-sect="project"');
    expect(empty).toContain('data-pp-sect="page-card"');
    expect(rightPanel(job)).toContain('data-rail-window-pop="project"');
    expect(empty).not.toContain("data-group-pick");
    expect(renderScheduleHtml({ document: job, kind: "camera", selectedDeviceId: null })).toContain(
      "No camera Blocks yet. Drag a Block onto the Page, or paste rows from Excel.",
    );
  });

  it("keeps the Issue range row in place when switching page choices", () => {
    const prompt = printPromptFrom(jobWithSheet());
    const wholeSet = renderPrintDialogHtml({ ...prompt, kind: "all" });
    const pageRange = renderPrintDialogHtml({ ...prompt, kind: "range" });
    for (const html of [wholeSet, pageRange]) {
      expect(html).toContain('<div class="p-row print-range">');
    }
    expect(wholeSet).toMatch(/data-print-from[^>]*disabled/);
    expect(pageRange).not.toMatch(/data-print-from[^>]*disabled/);
  });

  it("names the dialog Issue Revision and keeps table style behind Advanced", () => {
    const html = renderPrintDialogHtml(printPromptFrom(createProject({ name: "Issue Job" })));
    expect(html).toContain('id="print-set-title">Issue Revision<');
    expect(html).toContain("<summary>Advanced</summary>");
    expect(html.indexOf("print-body")).toBeLessThan(html.indexOf("print-advanced"));
  });
});

describe("chrome styles", () => {
  it("takes its color and its geometry from tokens.css, never a raw value", () => {
    const css = readStyle("chrome");
    const hex = css.match(/#[0-9a-fA-F]{3,8}/g) ?? [];
    expect(hex, hex.join(" ")).toHaveLength(0);
    for (const token of [
      "var(--w-left-rail)",
      "var(--w-right-rail)",
      "var(--w-rail-strip)",
      "var(--w-dock)",
      "var(--h-dock)",
      "var(--dock-gap)",
      "var(--shadow-float)",
      "var(--h-phone-bottom-bar)",
    ]) {
      expect(css, token).toContain(token);
    }
  });

  it("fades popovers in 75ms with a 3px slide, and keeps hovers instant", () => {
    const css = readStyle("chrome");
    expect(css).toContain("animation: plot-pop-down var(--dur-fade) var(--ease)");
    expect(css).toMatch(/:where\(#app \.desk-stack\[data-app-frame\]\) button[^{]*\{[^}]*transition: none/);
  });

  it("caps a phone drawer so the top 40% of the viewport stays clear", () => {
    const css = readStyle("chrome");
    expect(css).toContain("max-height: calc(60vh - var(--h-phone-bottom-bar) - env(safe-area-inset-bottom, 0px))");
  });

  it("never floats version 1's HUD over the paper", () => {
    const css = readStyle("chrome");
    expect(css).not.toMatch(/\.desk-hud/);
    expect(css).not.toMatch(/\.sheet-tools/);
    expect(css).not.toMatch(/\.viewport-tools/);
  });
});
