import { saveMicrosoftLabel } from "./onedrive-modal.ts";
import type { PlotDocument } from "../document/model.ts";
import { otherFileName } from "./open-file-name.ts";
import { drawingNumber, type Sheet } from "../document/sheet.ts";
import type { DeskTool } from "../sheet/draw-ui.ts";
import { chromeState, type PhoneStop } from "./chrome-state.ts";
import { icon, type IconName } from "./icons.ts";
import { TOOL_FACTS } from "./tool-labels.ts";
import { activeToolSet } from "../document/tool-settings.ts";
import { toolSettings } from "../sheet/tool-settings-client.ts";
import { installToolSetListeners } from "./tool-sets-bind.ts";

/**
 * The phone, 390 x 844. Rayon has no layout here, so this is Plot's own: the
 * Sheet fills the screen, a small chip at the top-left names the Sheet and the
 * save state, and a 56px bottom bar opens drawers that rise from the bottom.
 *
 * Sheets, Stencil and Layers are the same panes the desk's left panel shows;
 * Layers adds a Properties tab for what he tapped. Tools is a short list for
 * checking and marking up on site. Work that needs a real pointer is simply
 * not offered, rather than shown twice, once live and once disabled.
 */

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const STOPS: readonly { name: PhoneStop; label: string; glyph: IconName }[] = [
  { name: "sheets", label: "Pages", glyph: "sheet" },
  { name: "stencil", label: "Blocks", glyph: "block" },
  { name: "tools", label: "Tools", glyph: "pen" },
  { name: "layers", label: "Layers", glyph: "layers" },
  { name: "file", label: "File", glyph: "file" },
];

/** Work the phone does not offer. Kept as a list for the tests and the docs. */
export const DESK_ONLY: readonly string[] = [
  "Calibrate the Drawing Scale",
  // Walls are the plan itself: typed lengths, corner snaps and joins that a
  // thumb cannot place, and an Opening or Location only follows from Walls. On
  // site he reads them (tap one for its Properties) and marks up around them.
  "Draw Walls, Openings and Locations",
  "Trim",
  "Group and Ungroup",
  "Duplicate a Page",
  "Import .xlsx",
  "Title block editing",
];

export function renderPhoneBottomBarHtml(): string {
  const open = chromeState().phoneStop;
  const stops = STOPS.map((stop) => {
    const on = open === stop.name || (stop.name === "layers" && open === "props");
    return `<button type="button" data-phone-stop="${stop.name}" aria-expanded="${on}" aria-label="${stop.label}">${icon(stop.glyph, 20)}<span>${stop.label}</span></button>`;
  }).join("");
  // Find leads: on site the first question is "where is C-2-04" (workflow audit 9).
  const find = `<button type="button" data-open-find aria-label="Find">${icon("search", 20)}<span>Find</span></button>`;
  return `<nav class="phone-bottom" aria-label="Sections">${find}${stops}</nav>`;
}

/** Top-left on the phone: which Sheet this is. Tap for Sheets. Owner 2026-12-08: no save word here; the dot on your picture carries it. */
export function renderPhoneChipHtml(sheet: Sheet | null): string {
  const pageName = sheet ? drawingNumber(sheet.id) : "No Page";
  const label = sheet ? `${pageName} · Pages` : "Pages";
  return `<button type="button" class="phone-chip" data-phone-stop="sheets" aria-label="${escapeAttr(label)}">
    <b class="num">${escapeAttr(pageName)}</b>${icon("chev", 12)}
  </button>`;
}

/** The site kit: look, pick, mark up, and zoom. */
const PHONE_TOOLS: readonly DeskTool[] = ["select", "measure", "cloud", "text", "callout", "pen", "line", "erase"];

/**
 * Review 8: the dock's Elements group, so a room can be walled, opened, zoned
 * and split from the phone too (the desk's Zone divider shipped without it).
 */
const PHONE_ELEMENTS: readonly DeskTool[] = ["wall", "opening", "zone", "divider", "pathway"];

export function renderPhoneToolsHtml(armed: DeskTool): string {
  const tile = (tool: DeskTool): string => {
    const facts = TOOL_FACTS[tool];
    return `<button type="button" class="phone-tile" data-desk-tool="${tool}" aria-pressed="${armed === tool}">${icon(facts.icon, 20)}<span>${facts.label}</span></button>`;
  };
  // His Tool sets travel to the phone: the active set's saved tools, one tap each.
  installToolSetListeners();
  const set = activeToolSet(toolSettings());
  const saved = set.presets.length
    ? `<p class="phone-group">${escapeAttr(set.name)}</p>${set.presets
        .map((p) => `<button type="button" class="phone-tile" data-toolset-use="${escapeAttr(p.id)}">${icon(TOOL_FACTS[p.tool].icon, 20)}<span>${escapeAttr(p.label)}</span></button>`)
        .join("")}`
    : "";
  const tiles = `${PHONE_TOOLS.map(tile).join("")}${saved}<p class="phone-group">Elements</p>${PHONE_ELEMENTS.map(tile).join("")}<p class="phone-group">View</p>`;
  return `
    <aside class="phone-drawer phone-tools" data-phone-drawer="tools" aria-label="Tools">
      <span class="phone-grab" aria-hidden="true"></span>
      <div class="phone-tiles">
        ${tiles}
        <button type="button" class="phone-tile" data-history="undo">${icon("undo", 20)}<span>Undo</span></button>
        <button type="button" class="phone-tile" data-history="redo">${icon("redo", 20)}<span>Redo</span></button>
        <button type="button" class="phone-tile" data-zoom-choice="fit-sheet">${icon("search", 20)}<span>Fit Page</span></button>
      </div>
    </aside>`;
}

/**
 * The File stop. Rows at 44px that forward to the same bound controls as the
 * desk's Menu, plus Issue, which lives in the panel header on the desk.
 */
export function renderPhoneFileDrawerHtml(input: { document: PlotDocument; openFile?: string | null }): string {
  const file = otherFileName(input.document.project.name, input.openFile);
  const row = (label: string, glyph: IconName, forward: string, why: string): string =>
    `<button type="button" class="phone-row" data-forward="${escapeAttr(forward)}">${icon(glyph, 20)}<span class="phone-row-text"><b>${escapeAttr(label)}</b><span>${escapeAttr(why)}</span></span></button>`;
  const section = input.document.sections.find((item) => item.sheets.length > 0)?.letter ?? "B";
  return `
    <aside class="phone-drawer" data-phone-drawer="file" aria-label="File">
      <span class="phone-grab" aria-hidden="true"></span>
      <div class="phone-drawer-head">
        <h2>${escapeAttr(input.document.project.name)}${file ? ` <span class="project-file">${escapeAttr(file)}</span>` : ""}</h2>
        <button type="button" class="icon-btn" data-phone-stop="file" aria-label="Close File">${icon("x", 14)}</button>
      </div>
      <div class="phone-drawer-body">
        ${row("Home", "home", "[data-return-home]", "Back to your projects and documents")}
        ${row("Issue Revision", "issue", "#print-set", "The final PDF, each Page marked with its revision")}
        <button type="button" class="phone-row" data-phone-export-pdf>${icon("filePdf", 20)}<span>Export PDF…</span></button>
        <button type="button" class="phone-row" data-phone-schedule="camera">${icon("table", 20)}<span>Camera Schedule</span></button>
        <button type="button" class="phone-row" data-phone-schedule="patching">${icon("cable", 20)}<span>Patching Schedule</span></button>
        <button type="button" class="phone-row" data-open-export aria-haspopup="dialog">${icon("fileDown", 20)}<span class="phone-row-text"><b>Export</b></span></button>
        ${row("Save now", "save", "#save-plot", "Saves the job file now")}
        ${row("Add a Page", "plus", `[data-add-sheet="${escapeAttr(section)}"]`, `A new Page in Section ${section}`)}
        <button type="button" class="phone-row" data-microsoft-save aria-haspopup="dialog">${icon("oneDrive", 20)}<span class="phone-row-text"><b>${saveMicrosoftLabel}</b></span></button>
        ${row("Import job file (.kvjob)", "importIn", "[data-import-walk]", "Bring in pages and Blocks from Plot or Walkthru")}
        ${row("Import field changes", "fieldChanges", "[data-import-field-changes]", "Bring back edits from Survey")}
        ${row("Rename", "pencil", "[data-menu-rename]", "The job file takes the name too")}
        <button type="button" class="phone-row" data-show-pane="history">${icon("history", 20)}<span class="phone-row-text"><b>History</b><span>Every step, to go back or forward</span></span></button>
        <button type="button" class="phone-row" data-show-pane="markups">${icon("annotations", 20)}<span class="phone-row-text"><b>Annotations</b><span>Everything drawn on this Page</span></span></button>
        ${row("New / Import", "folderPlus", "[data-empty-create]", "Start a Document or Project, or bring in a file")}
        ${row("Open another Document", "folder", "[data-open-another]", "Any Document you saved")}
        <button type="button" class="phone-row" data-phone-settings aria-haspopup="dialog">${icon("settings", 20)}<span class="phone-row-text"><b>Settings</b><span>Appearance, drawing and your account</span></span></button>
        ${row("About Plot", "info", "[data-open-about]", "Credits and licenses")}
      </div>
    </aside>`;
}
