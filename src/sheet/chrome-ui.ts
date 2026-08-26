import type { OpenScheduleKind, PlotDocument, Section } from "../document/model.ts";
import { allSheets } from "../document/sheet.ts";

export type ChromeMenu = "file" | "sheets" | "layers" | "draw" | "notes" | "schedules" | "stencil";

export type ChromeOpen = {
  readonly file: boolean;
  readonly sheets: boolean;
  readonly layers: boolean;
  readonly draw: boolean;
  readonly notes: boolean;
  readonly schedules: boolean;
  readonly stencil: boolean;
};

export const CHROME_CLOSED: ChromeOpen = {
  file: false,
  sheets: false,
  layers: false,
  draw: false,
  notes: false,
  schedules: false,
  stencil: false,
};

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function namedSectionsOf(document: PlotDocument): Section[] {
  return document.sections.filter((section) => section.title.length > 0);
}

export function sheetNeighbors(document: PlotDocument, selectedSheetId: string | null): {
  prev: string | null;
  next: string | null;
} {
  const sheets = allSheets(document);
  const index = sheets.findIndex((sheet) => sheet.id === selectedSheetId);
  if (index < 0) {
    return { prev: null, next: null };
  }
  return {
    prev: sheets[index - 1]?.id ?? null,
    next: sheets[index + 1]?.id ?? null,
  };
}

export function toggleChrome(open: ChromeOpen, menu: ChromeMenu): ChromeOpen {
  const next = { ...CHROME_CLOSED, stencil: menu === "stencil" ? !open.stencil : open.stencil };
  if (menu === "stencil") {
    return next;
  }
  next[menu] = !open[menu];
  return next;
}

export function renderSheetPickerHtml(input: {
  document: PlotDocument;
  selectedSheetId: string | null;
  open: boolean;
  newSheetFloor: number;
  busy: boolean;
}): string {
  const sheets = allSheets(input.document);
  const current = sheets.find((sheet) => sheet.id === input.selectedSheetId);
  const label = current?.id ?? "Sheets";
  const { prev, next } = sheetNeighbors(input.document, input.selectedSheetId);
  const named = namedSectionsOf(input.document);
  const addDefault = named.find((section) => section.letter === "B") ?? named[0];
  const rows = sheets
    .map((sheet) => {
      const currentSheet = sheet.id === input.selectedSheetId ? "true" : "false";
      const title = sheet.titleBlock.drawingTitle || sheet.name;
      return `<li><button type="button" class="sheet-link" data-open-sheet="${escapeAttr(sheet.id)}" aria-current="${currentSheet}">${escapeAttr(sheet.id)} · ${escapeAttr(title)}</button></li>`;
    })
    .join("");
  const addButtons = named
    .map((section) => {
      return `<button type="button" class="secondary add-sheet" data-add-sheet="${section.letter}" ${input.busy ? "disabled" : ""}>Add ${section.letter}</button>`;
    })
    .join("");
  return `
    <div class="tool-menu" data-sheets-menu>
      <button type="button" class="secondary" data-sheet-prev ${prev ? "" : "disabled"} aria-label="Previous Sheet">‹</button>
      <button type="button" class="secondary" data-toggle-chrome="sheets" aria-expanded="${input.open ? "true" : "false"}">${escapeAttr(label)}</button>
      <button type="button" class="secondary" data-sheet-next ${next ? "" : "disabled"} aria-label="Next Sheet">›</button>
      ${
        addDefault
          ? `<button type="button" class="secondary add-sheet" data-add-sheet="${addDefault.letter}" ${input.busy ? "disabled" : ""}>Add Sheet</button>`
          : ""
      }
      <div class="popover sheet-popover" ${input.open ? "" : "hidden"}>
        <label class="floor-field">New Sheet building floor
          <input id="new-sheet-floor" type="number" min="1" step="1" inputmode="numeric" value="${input.newSheetFloor}" />
        </label>
        <ul class="sheet-list">${rows || `<li class="empty-note">No Sheets yet</li>`}</ul>
        <div class="sheet-add-row">${addButtons}</div>
      </div>
    </div>`;
}

export function renderScheduleMenuHtml(input: {
  scheduleView: OpenScheduleKind | null;
  open: boolean;
}): string {
  const label =
    input.scheduleView === "camera"
      ? "Cameras"
      : input.scheduleView === "door"
        ? "Doors"
        : input.scheduleView === "patching"
          ? "Patching"
          : "Schedules";
  return `
    <div class="tool-menu" data-schedules-menu>
      <button type="button" class="${input.scheduleView ? "" : "secondary"}" data-toggle-chrome="schedules" aria-expanded="${input.open ? "true" : "false"}" aria-pressed="${input.scheduleView ? "true" : "false"}">${label}</button>
      <div class="popover schedules-popover" ${input.open ? "" : "hidden"}>
        <button type="button" class="${input.scheduleView === "camera" ? "" : "secondary"}" data-open-schedule="camera" aria-pressed="${input.scheduleView === "camera" ? "true" : "false"}">Camera Schedule</button>
        <button type="button" class="${input.scheduleView === "door" ? "" : "secondary"}" data-open-schedule="door" aria-pressed="${input.scheduleView === "door" ? "true" : "false"}">Door Schedule</button>
        <button type="button" class="${input.scheduleView === "patching" ? "" : "secondary"}" data-open-schedule="patching" aria-pressed="${input.scheduleView === "patching" ? "true" : "false"}">Patching Schedule</button>
      </div>
    </div>`;
}

