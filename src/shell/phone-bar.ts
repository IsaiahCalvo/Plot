import type { PlotDocument } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { chromeState, type PhoneStop } from "./chrome-state.ts";
import { icon, type IconName } from "./icons.ts";

/**
 * §2.9 — the phone. A 56px bottom bar with five thumb stops, and drawers that
 * rise from the bottom edge.
 *
 * Four of the five stops open chrome that is already in the frame: the Stencil
 * rail, the tool bar, the right rail and the File menu become bottom drawers
 * under 768px rather than second copies of themselves. Only the Sheets drawer is
 * phone-only markup, because the desktop puts Sheets in the title bar as tabs.
 *
 * §2.9 named the fifth stop `More`, which acceptance items 4 and 44 forbid by
 * name. It is `File` here: the same File menu the title bar opens, so every
 * control keeps exactly one address on both machines.
 */

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const STOPS: readonly { name: PhoneStop; label: string; glyph: IconName }[] = [
  { name: "sheets", label: "Sheets", glyph: "sheet" },
  { name: "stencil", label: "Stencil", glyph: "block" },
  { name: "tools", label: "Tools", glyph: "pen" },
  { name: "layers", label: "Layers", glyph: "layers" },
  { name: "file", label: "File", glyph: "file" },
];

/** §2.9's desk-only list. Present, disabled, and each one says where to go instead. */
export const DESK_ONLY: readonly string[] = [
  "Calibrate the Drawing Scale",
  "Trim",
  "Group and Ungroup",
  "Duplicate a Sheet",
  "Import .xlsx",
  "Title block editing",
];

export function renderDeskOnlyListHtml(): string {
  const rows = DESK_ONLY.map(
    (label) =>
      `<li><button type="button" class="btn-text" disabled title="${escapeAttr(`${label} is desk only. Do it on a laptop, where a pointer can be accurate.`)}">${label}</button></li>`,
  ).join("");
  return `<div class="desk-only"><h3 class="cat-head">Desk only</h3><ul class="desk-only-list">${rows}</ul></div>`;
}

export function renderPhoneBottomBarHtml(): string {
  const open = chromeState().phoneStop;
  const stops = STOPS.map(
    (stop) =>
      `<button type="button" data-phone-stop="${stop.name}" aria-expanded="${open === stop.name}" aria-label="${stop.label}">${icon(stop.glyph, 20)}<span>${stop.label}</span></button>`,
  ).join("");
  return `<nav class="phone-bottom" aria-label="Sections">${stops}</nav>`;
}

/**
 * The one drawer with markup of its own. Sheet rows here and tabs in the title
 * bar both carry `data-open-sheet`, which `main.ts` binds with
 * `querySelectorAll`, so two addresses for one Sheet is safe.
 */
export function renderPhoneSheetsDrawerHtml(input: { document: PlotDocument; sheet: Sheet | null }): string {
  const sections = input.document.sections.filter((section) => section.sheets.length > 0);
  const body = sections
    .map((section) => {
      const rows = section.sheets
        .map(
          (item) =>
            `<button type="button" class="phone-row" data-open-sheet="${escapeAttr(item.id)}" aria-current="${item.id === input.sheet?.id}"><span class="phone-row-text"><b>${escapeAttr(item.id)}</b><span>${escapeAttr(item.titleBlock.drawingTitle || item.name)}</span></span></button>`,
        )
        .join("");
      const addTitle = `Add a Sheet to Section ${section.letter}`;
      return `<h3 class="cat-head">Section ${escapeAttr(section.letter)} — ${escapeAttr(section.title)}</h3>${rows}<button type="button" class="btn-text" data-add-sheet="${escapeAttr(section.letter)}" title="${escapeAttr(addTitle)}">${icon("plus", 14)}Add Sheet</button>`;
    })
    .join("");
  const empty = `<p class="empty-line">This Project has no Sheets yet.</p>`;
  return `
    <aside class="phone-drawer" data-phone-drawer="sheets" aria-label="Sheets">
      <span class="phone-grab" aria-hidden="true"></span>
      <div class="phone-drawer-head">
        <h2>Sheets</h2>
        <button type="button" class="rail-collapse" data-phone-stop="sheets" aria-label="Close Sheets" title="Close — Esc">${icon("chev", 14)}</button>
      </div>
      <div class="phone-drawer-body">${sections.length > 0 ? body : empty}${openSheetRowsHtml(input.sheet)}</div>
    </aside>`;
}

/**
 * A phone has no sheet tabs, so it has no tab context menu either. Duplicate and
 * the building floor would be unreachable below 768 without these two rows.
 * Feature map 9 and 10.
 */
function openSheetRowsHtml(sheet: Sheet | null): string {
  if (!sheet) {
    return "";
  }
  return `
    <h3 class="cat-head">Sheet ${escapeAttr(sheet.id)}</h3>
    <button type="button" class="btn-text" data-forward="[data-duplicate-sheet]" title="Copy this Sheet, its Devices and its Notes">${icon("sheet", 14)}Duplicate…</button>
    <label class="menu-field">Floor in the building
      <input data-building-floor type="number" min="1" step="1" inputmode="numeric" value="${sheet.buildingFloor}" />
    </label>`;
}

/**
 * The File stop. The desktop File popover is a 240px menu with a text field in
 * it, which is the wrong shape for a thumb, so the phone gets rows at 44px and
 * they forward to the same bound controls. Issue and the zoom choices live here
 * too, because §2.9 says they must be on the phone and the phone has no tool bar.
 */
export function renderPhoneFileDrawerHtml(input: { document: PlotDocument }): string {
  const row = (label: string, glyph: IconName, forward: string, why: string): string =>
    `<button type="button" class="phone-row" data-forward="${escapeAttr(forward)}" title="${escapeAttr(why)}">${icon(glyph, 20)}<span class="phone-row-text"><b>${escapeAttr(label)}</b><span>${escapeAttr(why)}</span></span></button>`;
  const section = input.document.sections.find((item) => item.sheets.length > 0)?.letter ?? "B";
  return `
    <aside class="phone-drawer" data-phone-drawer="file" aria-label="File">
      <span class="phone-grab" aria-hidden="true"></span>
      <div class="phone-drawer-head">
        <h2>File</h2>
        <button type="button" class="rail-collapse" data-phone-stop="file" aria-label="Close File" title="Close — Esc">${icon("chev", 14)}</button>
      </div>
      <div class="phone-drawer-body">
        ${row("Issue a PDF", "print", "#print-set", "The whole set, ready to hand to an installer")}
        ${row("Save now", "save", "#save-plot", "Every action is written to the .plt as you work")}
        ${row("Add a Sheet", "plus", `[data-add-sheet="${escapeAttr(section)}"]`, `A new Sheet in Section ${section}`)}
        <div class="phone-rename" data-rename-slot></div>
        ${row("New Project", "file", "[data-empty-create]", "Start a new job folder")}
        ${row("Open another PLT", "folder", "[data-open-another]", "Any .plt in the jobs folder")}
        <h3 class="cat-head">Zoom</h3>
        <div class="phone-zoom">
          <button type="button" class="btn-chrome" data-zoom-choice="fit-sheet">Fit Sheet</button>
          <button type="button" class="btn-chrome" data-zoom-choice="actual">100%</button>
        </div>
        ${renderDeskOnlyListHtml()}
      </div>
    </aside>`;
}
