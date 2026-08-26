import type { OpenScheduleKind, PlotDocument, Section } from "../document/model.ts";
import { allSheets } from "../document/sheet.ts";

export type ChromeMenu = "file" | "sheets" | "layers" | "draw" | "notes" | "schedules" | "stencil" | "more";

export type ChromeOpen = {
  readonly file: boolean;
  readonly sheets: boolean;
  readonly layers: boolean;
  readonly draw: boolean;
  readonly notes: boolean;
  readonly schedules: boolean;
  readonly stencil: boolean;
  readonly more: boolean;
};

export const CHROME_CLOSED: ChromeOpen = {
  file: false,
  sheets: false,
  layers: false,
  draw: false,
  notes: false,
  schedules: false,
  stencil: false,
  more: false,
};

export const TOOL_OVERFLOW_MAX_WIDTH = 720;
const POPOVER_MARGIN = 12;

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

export function renderMoreMenuHtml(input: { open: boolean; extraHtml: string; pressed?: boolean }): string {
  return `
    <div class="tool-menu more-menu" data-more-menu>
      <button type="button" class="${input.pressed ? "" : "secondary"}" data-toggle-chrome="more" aria-expanded="${input.open ? "true" : "false"}" aria-pressed="${input.pressed ? "true" : "false"}">More</button>
      <div class="popover more-popover" data-more-popover ${input.open ? "" : "hidden"}>
        ${input.extraHtml}
      </div>
    </div>`;
}

export function isChromeMenu(value: string | undefined): value is ChromeMenu {
  return (
    value === "file" ||
    value === "sheets" ||
    value === "layers" ||
    value === "draw" ||
    value === "notes" ||
    value === "schedules" ||
    value === "stencil" ||
    value === "more"
  );
}

function overflows(row: HTMLElement): boolean {
  return row.scrollWidth > row.clientWidth + 1;
}

function moveChildren(from: HTMLElement, to: HTMLElement): void {
  while (from.firstChild) {
    to.append(from.firstChild);
  }
}

export function fitSheetTools(
  root: ParentNode = document,
  viewportWidth = typeof window === "undefined" ? 1440 : window.innerWidth,
): boolean {
  const row = root.querySelector(".sheet-tools");
  const extras = root.querySelector("[data-tool-overflow]");
  const more = root.querySelector("[data-more-menu]");
  const popover = root.querySelector("[data-more-popover]");
  if (
    !(row instanceof HTMLElement) ||
    !(extras instanceof HTMLElement) ||
    !(more instanceof HTMLElement) ||
    !(popover instanceof HTMLElement)
  ) {
    return false;
  }
  const addSheet = row.querySelector<HTMLElement>(":scope > .tool-menu[data-sheets-menu] > .add-sheet");
  const prev = row.querySelector<HTMLElement>("[data-sheet-prev]");
  const next = row.querySelector<HTMLElement>("[data-sheet-next]");
  if (addSheet) {
    addSheet.hidden = false;
  }
  if (prev) {
    prev.hidden = false;
  }
  if (next) {
    next.hidden = false;
  }

  const parkInMore = (): void => {
    moveChildren(extras, popover);
    more.hidden = false;
  };
  const parkInline = (): void => {
    moveChildren(popover, extras);
    more.hidden = true;
  };

  const phone = viewportWidth <= TOOL_OVERFLOW_MAX_WIDTH;
  if (phone) {
    parkInMore();
    if (addSheet) {
      addSheet.hidden = true;
    }
    if (prev) {
      prev.hidden = true;
    }
    if (next) {
      next.hidden = true;
    }
    return true;
  }

  parkInline();
  if (overflows(row)) {
    parkInMore();
  }
  if (addSheet && overflows(row)) {
    addSheet.hidden = true;
  }
  if (overflows(row)) {
    if (prev) {
      prev.hidden = true;
    }
    if (next) {
      next.hidden = true;
    }
  }
  return !more.hidden;
}

export function pinSheetToolsEdge(root: ParentNode = document): void {
  if (typeof document === "undefined") {
    return;
  }
  const tools = root.querySelector(".sheet-tools");
  const stage = root.querySelector(".stage");
  const bottom = tools instanceof HTMLElement ? Math.round(tools.getBoundingClientRect().bottom) : 108;
  const stageTop = stage instanceof HTMLElement ? Math.round(stage.getBoundingClientRect().top) : 52;
  document.documentElement.style.setProperty("--sheet-tools-bottom", `${bottom}px`);
  document.documentElement.style.setProperty("--stage-top", `${stageTop}px`);
}

export function clampPopovers(root: ParentNode = document): void {
  if (typeof window === "undefined") {
    return;
  }
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  root.querySelectorAll<HTMLElement>(".popover:not([hidden])").forEach((popover) => {
    const menu = popover.closest(".tool-menu");
    const toggle = menu?.querySelector<HTMLElement>("[data-toggle-chrome], [data-add-notes]");
    const anchor = toggle?.getBoundingClientRect();
    popover.style.position = "fixed";
    popover.style.right = "auto";
    popover.style.maxHeight = `${Math.max(8 * 16, vh - POPOVER_MARGIN * 2)}px`;
    popover.style.left = "0px";
    popover.style.top = "0px";
    const box = popover.getBoundingClientRect();
    const width = box.width;
    const height = Math.min(box.height, vh - POPOVER_MARGIN * 2);
    const preferRight = popover.classList.contains("file-popover");
    const tools = document.querySelector(".sheet-tools");
    const toolsBottom = tools instanceof HTMLElement ? tools.getBoundingClientRect().bottom : 0;
    let left = preferRight && anchor ? anchor.right - width : anchor?.left ?? POPOVER_MARGIN;
    let top = anchor ? Math.max(anchor.bottom + 4, toolsBottom + 4) : POPOVER_MARGIN;
    if (left + width > vw - POPOVER_MARGIN) {
      left = vw - POPOVER_MARGIN - width;
    }
    if (left < POPOVER_MARGIN) {
      left = POPOVER_MARGIN;
    }
    if (top + height > vh - POPOVER_MARGIN && anchor) {
      const above = anchor.top - 4 - height;
      top = above >= POPOVER_MARGIN ? above : POPOVER_MARGIN;
    }
    if (top + height > vh - POPOVER_MARGIN) {
      popover.style.maxHeight = `${Math.max(8 * 16, vh - POPOVER_MARGIN - top)}px`;
    }
    popover.style.left = `${Math.round(left)}px`;
    popover.style.top = `${Math.round(top)}px`;
  });
}

export function layoutSheetChrome(root: ParentNode = document, viewportWidth?: number): void {
  fitSheetTools(root, viewportWidth);
  pinSheetToolsEdge(root);
  clampPopovers(root);
}

