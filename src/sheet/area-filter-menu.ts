import { areaFiltersKind, areaOfFloorArea, floorAreaLabel } from "../document/plan-area.ts";
import { findSheet } from "../document/sheet.ts";
import { floorAreasOf } from "../document/floor-areas.ts";
import { currentDocument } from "../shell/contracts.ts";
import { icon } from "../shell/icons.ts";
import { areaFilterOf, onAreaFilterChange, setAreaFilter } from "./area-filter-state.ts";
import type { Row } from "./context-menu-rows.ts";

/**
 * The schedule header's Filter by area button and its menu (plan-area.ts): draw a box, draw an outline,
 * click a room, shape or floor area, pick one of this Page's floor areas by name, or clear the area.
 */

/** The header button, for a table an area can filter. */
export function areaButtonHtml(kind: string): string {
  if (!areaFiltersKind(kind)) return "";
  const tip = "Filter by an area on the plan";
  return `<button type="button" class="p-btn is-icon sc-area-btn" data-schedule-area aria-pressed="false" aria-label="${tip}" title="${tip}">${icon("zone")}</button>`;
}

/** Show the button on while an area filters the table. */
export function syncButtons(root: ParentNode = window.document): void {
  const document = currentDocument.peek()?.();
  const on = Boolean(document && areaFilterOf(document));
  root.querySelectorAll<HTMLElement>("[data-schedule-area]").forEach((button) => {
    button.classList.toggle("is-on", on);
    button.setAttribute("aria-pressed", String(on));
  });
}

function rowsFor(): Row[] {
  const document = currentDocument.peek()?.();
  const sheetId = window.document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId;
  const sheet = document && sheetId ? findSheet(document, sheetId) : undefined;
  const has = Boolean(document && areaFilterOf(document));
  const rows: Row[] = [
    { kind: "item", id: "area-box", label: "Draw a box", icon: "square", run: () => void pickArea("box") },
    { kind: "item", id: "area-outline", label: "Draw an outline", icon: "polygon", run: () => void pickArea("outline") },
    { kind: "item", id: "area-click", label: "Click a room or shape", icon: "select", run: () => void pickArea("click") },
  ];
  const floors = sheet && document ? floorAreasOf(sheet) : [];
  if (floors.length > 0) rows.push({ kind: "rule" });
  for (const area of floors) {
    const picked = areaOfFloorArea(sheet!, area);
    rows.push({ kind: "item", id: `area-floor-${area.id}`, label: `Floor area: ${floorAreaLabel(area)}`, icon: "zone", off: !picked, run: () => picked && setAreaFilter(document!, picked) });
  }
  rows.push({ kind: "rule" }, { kind: "item", id: "area-clear", label: "Clear area", icon: "x", off: !has, run: () => document && setAreaFilter(document, null) });
  return rows;
}

/** Bind the header button in a freshly painted schedule card. */
export function bindAreaFilterButton(root: ParentNode): void {
  syncButtons(root);
  root.querySelectorAll<HTMLButtonElement>("[data-schedule-area]").forEach((button) => {
    if (button.dataset.areaBound) return;
    button.dataset.areaBound = "1";
    button.addEventListener("click", (event) => {
      const box = button.getBoundingClientRect();
      const byMouse = event.detail > 0;
      void import("./context-menu-bind.ts").then((menu) => menu.openMenuAt(box.left, box.bottom + 4, rowsFor(), byMouse));
    });
  });
}

/**
 * The picker, the menu and the grid pull in the desk (and pdf.js through it); the schedule views that show this button are also
 * drawn under Node in tests, so it loads only when you pick.
 */
function pickArea(mode: "box" | "outline" | "click"): void {
  void import("./area-filter-pick.ts").then((pick) => pick.startAreaPick(mode));
}

onAreaFilterChange(() => {
  const document = currentDocument.peek()?.();
  if (document) void import("./schedule-grid.ts").then((grid) => grid.refreshScheduleGrid(document));
  syncButtons();
});
