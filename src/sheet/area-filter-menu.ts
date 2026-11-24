import { areaFiltersKind, areaOfFloorArea, floorAreaLabel } from "../document/plan-area.ts";
import { findSheet } from "../document/sheet.ts";
import { floorAreasOf } from "../document/floor-areas.ts";
import { currentDocument } from "../shell/contracts.ts";
import { icon } from "../shell/icons.ts";
import { areaFilterOf, onAreaFilterChange, setAreaFilter } from "./area-filter-state.ts";
import { areaPicking, repaintAreaLayer, startAreaPick } from "./area-filter-pick.ts";
import { openMenuAt } from "./context-menu-bind.ts";
import type { Row } from "./context-menu-rows.ts";
import { refreshScheduleGrid } from "./schedule-grid.ts";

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
function syncButtons(root: ParentNode = window.document): void {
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
    { kind: "item", id: "area-box", label: "Draw a box", icon: "square", run: () => void startAreaPick("box") },
    { kind: "item", id: "area-outline", label: "Draw an outline", icon: "polygon", run: () => void startAreaPick("outline") },
    { kind: "item", id: "area-click", label: "Click a room or shape", icon: "select", run: () => void startAreaPick("click") },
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
      openMenuAt(box.left, box.bottom + 4, rowsFor(), event.detail > 0);
    });
  });
}

/** After every paint of the desk: the area's outline on its Sheet, and the picking state kept. */
export function bindAreaFilter(): void {
  if (areaPicking()) window.document.querySelector("[data-desk]")?.classList.add("is-area-picking");
  repaintAreaLayer();
  syncButtons();
}

onAreaFilterChange(() => {
  const document = currentDocument.peek()?.();
  if (document) refreshScheduleGrid(document);
  syncButtons();
});
