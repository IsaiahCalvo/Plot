import type { Point } from "../document/geom.ts";
import type { PlotDocument } from "../document/model.ts";
import { areaAt, boxOutline, type PlanArea } from "../document/plan-area.ts";
import { findSheet, viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { currentDocument, showStatus } from "../shell/contracts.ts";
import { areaFilterOf, onAreaFilterChange, setAreaFilter } from "./area-filter-state.ts";
import { paintAreaOverlay, type AreaDraft } from "./area-filter-overlay.ts";
import { annotateScreenScale } from "./dimension-ui.ts";
import { cameraFor, viewportInchesFromClient } from "./desk.ts";
import { PX_PER_IN } from "./camera.ts";
import { syncButtons } from "./area-filter-menu.ts";
import { pressesButton } from "../shell/own-keys.ts";

/**
 * Picking the area on the plan, for the schedule's area filter (plan-area.ts). Three ways, as Rayon and
 * AutoCAD offer them: drag (or click two corners for) a box, click the points of an outline (double-click,
 * Enter or a click on the first point closes it), or click a room, a closed Shape or a floor area. Esc
 * stops. Presses are taken in the capture phase on the window, before the desk's own, and only on the
 * open Sheet's Viewport, so the dock, the bars and a held Space still work.
 */

export type AreaPickMode = "box" | "outline" | "click";

type Pick = { mode: AreaPickMode; sheetId: string; points: Point[]; cursor: Point | null; downAt: Point | null };

let pick: Pick | null = null;

const PROMPT: Record<AreaPickMode, string> = {
  box: "Drag a box on the plan around the Blocks you want. Esc stops.",
  outline: "Click the corners of the area. Double-click or press Enter to close it. Esc stops.",
  click: "Click inside a room, a closed shape or a floor area. Esc stops.",
};

function desk(): HTMLElement | null {
  return window.document.querySelector<HTMLElement>("[data-desk]");
}

function viewport(): HTMLElement | null {
  return window.document.querySelector<HTMLElement>("[data-desk] [data-viewport]");
}

function openSheet(document: PlotDocument): Sheet | null {
  const id = desk()?.dataset.sheetId;
  const sheet = id ? findSheet(document, id) : undefined;
  return sheet && viewport() ? sheet : null;
}

function pointAt(event: MouseEvent): Point | null {
  const vp = viewport();
  return vp && pick ? viewportInchesFromClient(vp, cameraFor(pick.sheetId).zoom, event.clientX, event.clientY) : null;
}

function onViewport(event: Event): boolean {
  const vp = viewport();
  return vp !== null && event.target instanceof Node && vp.contains(event.target);
}

function panning(): boolean {
  const d = desk();
  return Boolean(d?.classList.contains("space-pan") || d?.classList.contains("is-panning"));
}

/** Paint the area layer: the filtering area on its own Sheet, and the draft while picking. */
export function repaintAreaLayer(): void {
  const document = currentDocument.peek()?.();
  const sheet = document ? openSheet(document) : null;
  const area = document ? areaFilterOf(document) : null;
  const shown = area && sheet && area.sheetId === sheet.id ? area.points : null;
  const draft: AreaDraft | null = pick && sheet?.id === pick.sheetId ? { points: pick.points, cursor: pick.cursor, box: pick.mode === "box" } : null;
  const vp = viewport();
  paintAreaOverlay(window.document, sheet, shown, draft, vp ? annotateScreenScale(vp) : 1);
}

function finish(area: PlanArea | null): void {
  const document = currentDocument.peek()?.();
  stopAreaPick();
  if (area && document) setAreaFilter(document, area);
}

function stopAreaPick(): void {
  pick = null;
  window.removeEventListener("pointerdown", onDown, true);
  window.removeEventListener("pointermove", onMove, true);
  window.removeEventListener("pointerup", onUp, true);
  window.removeEventListener("click", swallow, true);
  window.removeEventListener("dblclick", onDouble, true);
  window.removeEventListener("keydown", onKey, true);
  desk()?.classList.remove("is-area-picking", "is-area-pick-click");
  repaintAreaLayer();
}

function closeOutline(): void {
  if (!pick || pick.points.length < 3) return;
  finish({ sheetId: pick.sheetId, points: [...pick.points], label: "the outline you drew" });
}

function boxArea(a: Point, b: Point): PlanArea | null {
  const box = { xIn: Math.min(a.xIn, b.xIn), yIn: Math.min(a.yIn, b.yIn), widthIn: Math.abs(b.xIn - a.xIn), heightIn: Math.abs(b.yIn - a.yIn) };
  return pick && box.widthIn > 0.05 && box.heightIn > 0.05 ? { sheetId: pick.sheetId, points: boxOutline(box), label: "the box you drew" } : null;
}

function onDown(event: PointerEvent): void {
  if (!pick || event.button !== 0 || !onViewport(event) || panning()) return;
  event.stopImmediatePropagation();
  event.preventDefault();
  const point = pointAt(event);
  const document = currentDocument.peek()?.();
  const sheet = document ? findSheet(document, pick.sheetId) : undefined;
  if (!point || !sheet) return;
  if (pick.mode === "click") {
    const area = areaAt(sheet, point);
    if (area) finish(area);
    else showStatus.peek()?.("Nothing to pick there. Click inside a room, a closed shape or a floor area.", "error");
    return;
  }
  if (pick.mode === "box") {
    // A drag makes the box on release; two clicks make it on the second.
    if (pick.points.length === 1) return finish(boxArea(pick.points[0]!, point));
    pick.points = [point];
    pick.downAt = point;
  } else {
    const first = pick.points[0];
    const near = first && pick.points.length >= 3 && Math.hypot(first.xIn - point.xIn, first.yIn - point.yIn) * annotateScreenScale(viewport()!) * PX_PER_IN < 8;
    if (near) return closeOutline();
    pick.points = [...pick.points, point];
  }
  repaintAreaLayer();
}

function onMove(event: PointerEvent): void {
  if (!pick || panning()) return;
  pick.cursor = pointAt(event);
  repaintAreaLayer();
}

function onUp(event: PointerEvent): void {
  if (!pick || pick.mode !== "box" || !pick.downAt) return;
  const point = pointAt(event);
  const area = point ? boxArea(pick.downAt, point) : null;
  pick.downAt = null;
  if (area) finish(area);
}

function swallow(event: MouseEvent): void {
  if (pick && onViewport(event)) event.stopImmediatePropagation();
}

function onDouble(event: MouseEvent): void {
  if (!pick || !onViewport(event)) return;
  event.stopImmediatePropagation();
  event.preventDefault();
  if (pick.mode === "outline") closeOutline();
}

function onKey(event: KeyboardEvent): void {
  if (!pick) return;
  const key = event.key;
  if ((key !== "Escape" && key !== "Enter" && key !== "Backspace") || pressesButton(event)) return;
  event.stopImmediatePropagation();
  event.preventDefault();
  if (key === "Escape") return stopAreaPick();
  if (key === "Enter") return closeOutline();
  pick.points = pick.points.slice(0, -1);
  repaintAreaLayer();
}

/** Start picking an area on the open plan Sheet. False, with a message, when no plan is open. */
export function startAreaPick(mode: AreaPickMode): boolean {
  const document = currentDocument.peek()?.();
  const sheet = document ? openSheet(document) : null;
  if (!sheet || !viewportBoxInches(sheet)) {
    showStatus.peek()?.("Open a plan Page first, then pick the area on it.", "error");
    return false;
  }
  stopAreaPick();
  pick = { mode, sheetId: sheet.id, points: [], cursor: null, downAt: null };
  window.addEventListener("pointerdown", onDown, true);
  window.addEventListener("pointermove", onMove, true);
  window.addEventListener("pointerup", onUp, true);
  window.addEventListener("click", swallow, true);
  window.addEventListener("dblclick", onDouble, true);
  window.addEventListener("keydown", onKey, true);
  desk()?.classList.add("is-area-picking");
  desk()?.classList.toggle("is-area-pick-click", mode === "click");
  showStatus.peek()?.(PROMPT[mode], "ok");
  return true;
}

export function areaPicking(): boolean {
  return pick !== null;
}

onAreaFilterChange(repaintAreaLayer);

/** After every paint of the desk: the area's outline on its Sheet, and the picking state kept. */
export function bindAreaFilter(): void {
  if (areaPicking()) window.document.querySelector("[data-desk]")?.classList.add("is-area-picking");
  repaintAreaLayer();
  syncButtons();
}
