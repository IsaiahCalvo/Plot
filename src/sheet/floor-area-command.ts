import { addAreaAction, boxFromCorners } from "../document/floor-area-edit.ts";
import { floorAreasOf } from "../document/floor-areas.ts";
import { allSheets, viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { currentDocument } from "../shell/contracts.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { viewportCamFor } from "./desk.ts";
import { paperInchesFromClient } from "./notes.ts";
import { viewportLocalToWorld } from "./viewport-camera.ts";
import { pickFloorArea } from "./floor-area-layer.ts";
import { editHost } from "./edit-spec.ts";
import { pickFloorAreaAndShow } from "./floor-area-bind.ts";
import { removeAreaAction } from "../document/floor-area-edit.ts";

/**
 * The way in to floor areas (KAL-719): "Draw a floor area" on the command line, or the button under Floors on this
 * Page in the right rail. He drags a box round one floor plan on the page; the area lands on the next floor no area
 * shows yet (floor-area-edit.ts newAreaFloor) and is picked, so its fields in the rail show to set the floor.
 * The same drag-a-box picker as Add a view (enlarged-plan-command.ts), in either mode.
 */

function openSheet(): { sheet: Sheet; paper: HTMLElement; viewport: HTMLElement } | null {
  const desk = document.querySelector<HTMLElement>("[data-desk]");
  const paper = desk?.querySelector<HTMLElement>("[data-paper]");
  const viewport = desk?.querySelector<HTMLElement>("[data-viewport]");
  const doc = currentDocument.peek()?.();
  const sheetId = desk?.dataset.sheetId;
  const sheet = doc ? allSheets(doc).find((item) => item.id === sheetId) : undefined;
  if (!paper || !viewport || !sheet || sheet.kind !== "plan" || viewport.hasAttribute("data-live-viewport")) return null;
  return { sheet, paper, viewport };
}

function planPoint(sheet: Sheet, paper: HTMLElement, clientX: number, clientY: number): { xIn: number; yIn: number } {
  const at = paperInchesFromClient(paper, sheet, clientX, clientY);
  const box = viewportBoxInches(sheet);
  return viewportLocalToWorld(viewportCamFor(sheet.id), { xIn: at.xIn - box.x, yIn: at.yIn - box.y });
}

let active: HTMLElement | null = null;
let offKey: (() => void) | null = null;

function stop(): void {
  active?.remove();
  active = null;
  offKey?.();
  offKey = null;
}

/** Whether the box picker is out: a walk test and the rail read it. */
export function drawingFloorArea(): boolean {
  return active !== null;
}

export function startFloorAreaBox(): void {
  stop();
  const open = openSheet();
  if (!open) return;
  const { sheet, paper, viewport } = open;
  const layer = document.createElement("div");
  layer.className = "floor-area-picker";
  layer.dataset.floorAreaPicker = "";
  layer.innerHTML = `<p class="floor-area-hint">Drag a box round one floor plan. Esc cancels.</p><div class="floor-area-band" hidden></div>`;
  // On the page, not in the desk, so a repaint does not drop the box he is dragging. It covers the Viewport.
  const rect = viewport.getBoundingClientRect();
  layer.style.cssText = `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px`;
  document.body.append(layer);
  active = layer;
  const band = layer.querySelector<HTMLElement>(".floor-area-band")!;
  let start: { x: number; y: number } | null = null;
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    stop();
  };
  window.addEventListener("keydown", onKey, true);
  offKey = () => window.removeEventListener("keydown", onKey, true);
  const local = (x: number, y: number) => {
    const box = layer.getBoundingClientRect();
    return { x: x - box.left, y: y - box.top };
  };
  layer.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    layer.setPointerCapture(event.pointerId);
    start = { x: event.clientX, y: event.clientY };
    const at = local(event.clientX, event.clientY);
    band.hidden = false;
    band.style.cssText = `left:${at.x}px;top:${at.y}px;width:0;height:0`;
  });
  layer.addEventListener("pointermove", (event) => {
    if (!start) return;
    const a = local(start.x, start.y);
    const b = local(event.clientX, event.clientY);
    band.style.cssText = `left:${Math.min(a.x, b.x)}px;top:${Math.min(a.y, b.y)}px;width:${Math.abs(b.x - a.x)}px;height:${Math.abs(b.y - a.y)}px`;
  });
  layer.addEventListener("pointerup", (event) => {
    if (!start) return;
    event.stopPropagation();
    const a = planPoint(sheet, paper, start.x, start.y);
    const b = planPoint(sheet, paper, event.clientX, event.clientY);
    start = null;
    stop();
    addArea(sheet, boxFromCorners(a, b));
  });
}

/** One undo step: the new area on the Sheet, picked. A box too small to mean a floor plan says so and adds nothing. */
function addArea(sheet: Sheet, box: { xIn: number; yIn: number; widthIn: number; heightIn: number }): void {
  const id = crypto.randomUUID();
  const action = addAreaAction(sheet, box, id);
  if (!action) {
    editHost.peek()?.say("Drag a larger box round the floor plan.", "error");
    return;
  }
  pickFloorArea(id);
  panelAction.peek()?.(action, "Floor area added. Set its floor in the right rail");
}

/** The rail's buttons: draw one, pick one by its row, take one off. */
function onClick(event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;
  if (target.closest("[data-floor-area-draw]:not(:disabled)")) {
    event.preventDefault();
    startFloorAreaBox();
    return;
  }
  const remove = target.closest<HTMLButtonElement>("[data-floor-area-remove]:not(:disabled)");
  const open = openSheet();
  if (remove && open) {
    event.preventDefault();
    pickFloorArea(null);
    const action = removeAreaAction(open.sheet, remove.dataset.floorAreaRemove ?? "");
    if (action) panelAction.peek()?.(action, "Floor area removed. Its Devices take the Page's floor");
    return;
  }
  const row = target.closest<HTMLElement>("[data-floor-area-row]");
  if (row && open && !target.closest("input, button, label") && floorAreasOf(open.sheet).some((area) => area.id === row.dataset.floorAreaRow)) {
    pickFloorAreaAndShow(row.dataset.floorAreaRow ?? null);
  }
}

export function installFloorAreaCommand(): void {
  registerCommand({
    id: "floor-area",
    label: "Draw a floor area",
    icon: "zone",
    words: "floor area several floors basement level building part of page box second floor plan",
    // After the command line has closed and the desk has painted.
    run: () => window.setTimeout(() => startFloorAreaBox(), 60),
    enabled: () => openSheet() !== null,
  });
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotFloorAreaClicks) return;
  marks.__plotFloorAreaClicks = true;
  window.addEventListener("click", onClick);
}
