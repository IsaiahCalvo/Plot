import { isTextEntryTarget } from "../document/history.ts";
import { isLayerLocked } from "../document/layers.ts";
import { planCanMove } from "../document/move-plan.ts";
import { createSlot } from "../shell/store.ts";
import { PX_PER_IN } from "./camera.ts";
import { arrowToPlanAxis, paintedScale, screenDeltaToPlan } from "./viewport-camera.ts";
import { editDesk } from "./edit-command.ts";
import { editHost } from "./edit-spec.ts";
import type { DeskFocus } from "./title-block.ts";
import { icon } from "../shell/icons.ts";
import { modeStripHtml } from "./edit-mode.ts";

/**
 * Move plan (critique 4, finding 1; owner's demo comment). A drag on the plan
 * is a window or crossing pick in every mode; moving the plan is its own act,
 * started from the Underlay section of the right panel or the right-click
 * menu. While it is on, a drag anywhere in the Viewport slides the plan and
 * the arrow keys nudge it (Shift for a bigger step), one undo step a move.
 *
 * The plan is everything in the Viewport: the PDF, the Devices, Shapes and
 * Markers put on it. Every unlocked Layer moves together; a locked Layer
 * stays. Lock plan (the Underlay's Layer, the same lock the Layers panel
 * shows) keeps the PDF still while the work slides over it, and locking the
 * work lines a replaced plan up under it. There is no second switch.
 */

/** main.ts fills this: put the desk in a mode and repaint. */
export const setDeskFocus = createSlot<(focus: DeskFocus) => void>("setDeskFocus");

type Active = { sheetId: string };
let active: Active | null = null;

type Drag = { pointerId: number; x: number; y: number; dxIn: number; dyIn: number };
let drag: Drag | null = null;

const STEP_IN = 1 / 16;
const BIG_STEP_IN = 1 / 2;

export function isMovingPlan(sheetId?: string): boolean {
  return Boolean(active && (!sheetId || active.sheetId === sheetId));
}

/** True when the open Sheet's Underlay Layer is locked: the PDF holds still. */
export function isPlanLocked(): boolean {
  const d = editDesk();
  const underlay = d?.sheet.viewport.underlay;
  return Boolean(d && underlay && isLayerLocked(d.sheet.layerStates, underlay.layerId));
}

/** Can Move plan start on the open Sheet? A reason when it cannot. */
export function movePlanBlocked(): string | null {
  const d = editDesk();
  const underlay = d?.sheet.viewport.underlay;
  if (!d || !underlay) return "Place a floor plan first";
  if (!planCanMove(d.sheet, d.document.devices)) return "Every Layer in this Viewport is locked";
  return null;
}

/** Lock or unlock the plan: the Underlay's Layer on this Sheet, one undo step. */
export function togglePlanLock(): void {
  const d = editDesk();
  const underlay = d?.sheet.viewport.underlay;
  if (!d || !underlay) {
    editHost.peek()?.say("Place a floor plan first", "error");
    return;
  }
  const locked = !isLayerLocked(d.sheet.layerStates, underlay.layerId);
  editHost.peek()?.run(
    { type: "setSheetLayerLocked", sheetId: d.sheet.id, layerId: underlay.layerId, locked },
    locked ? "Plan locked. Move plan now moves only your work." : "Plan unlocked",
  );
  // The bar is painted before the desk takes the new Sheet; say the new lock once it has.
  requestAnimationFrame(() => {
    const bar = document.querySelector(".mode-strip.is-move-plan");
    if (bar && active) bar.outerHTML = movePlanBarHtml();
  });
}

export function startMovePlan(): void {
  const d = editDesk();
  const blocked = movePlanBlocked();
  if (!d || blocked) {
    editHost.peek()?.say(blocked ?? "Open a Page first", "error");
    return;
  }
  active = { sheetId: d.sheet.id };
  document.body.classList.add("is-moving-plan");
  setDeskFocus.peek()?.("viewport");
  // The strip says how (UI audit 11, Left 4): a toast under it said the same thing twice.
}

/** Leave Move plan. The desk calls this when Viewport mode ends too. */
export function endMovePlan(repaint = true): void {
  if (!active) return;
  active = null;
  clearPreview();
  drag = null;
  document.body.classList.remove("is-moving-plan");
  if (repaint) setDeskFocus.peek()?.("viewport");
}

function world(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-viewport-world]");
}

/**
 * What slides while he drags: every layer of the world when nothing in it is
 * locked, else the unlocked marks one by one. The write on release is exact
 * either way; this is only the preview.
 */
function previewTargets(): HTMLElement[] {
  const w = world();
  const d = editDesk();
  if (!w || !d) return [];
  const locked = (layerId: string): boolean => isLayerLocked(d.sheet.layerStates, layerId);
  const underlay = d.sheet.viewport.underlay;
  const planLocked = Boolean(underlay && locked(underlay.layerId));
  const devices = d.document.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === d.sheet.id);
  const workLocked =
    devices.some((device) => locked(device.layerId)) || d.sheet.shapes.some((shape) => locked(shape.layerId)) || d.sheet.markers.some((marker) => locked(marker.layerId));
  const host = w.querySelector<HTMLElement>(":scope > [data-underlay-host]");
  if (!workLocked) {
    return [...w.children].filter((el): el is HTMLElement => el instanceof HTMLElement && !(planLocked && (el === host || el.matches("[data-pdf-marks-host]"))));
  }
  const free = new Set<string>([
    ...devices.filter((device) => !locked(device.layerId)).map((device) => device.id),
    ...d.sheet.shapes.filter((shape) => !locked(shape.layerId)).map((shape) => shape.id),
    ...d.sheet.markers.filter((marker) => !locked(marker.layerId)).map((marker) => marker.id),
  ]);
  const marks = [...w.querySelectorAll<HTMLElement>("[data-device-id], [data-shape-id], [data-text-shape], [data-marker-id]")].filter((el) => {
    const id = el.dataset.deviceId ?? el.dataset.shapeId ?? el.dataset.textShape ?? el.dataset.markerId ?? "";
    return free.has(id);
  });
  // The customer's marks on the plan's PDF go where the plan goes (desk-pdf-marks.ts).
  const customer = w.querySelector<HTMLElement>(":scope > [data-pdf-marks-host]");
  return [...(host && !planLocked ? [host, ...(customer ? [customer] : [])] : []), ...marks];
}

let moved: HTMLElement[] = [];

function preview(dxIn: number, dyIn: number): void {
  if (moved.length === 0) moved = previewTargets();
  for (const el of moved) {
    el.style.translate = `${dxIn * PX_PER_IN}px ${dyIn * PX_PER_IN}px`;
  }
}

function clearPreview(): void {
  for (const el of moved) el.style.translate = "";
  moved = [];
}

/** Screen px per Viewport inch: the sheet camera times the plan camera. */
function screenPerIn(): number {
  const w = world();
  const frame = w?.getBoundingClientRect();
  if (!frame || !w || w.offsetWidth <= 0) return PX_PER_IN;
  return PX_PER_IN * (paintedScale(w) || frame.width / w.offsetWidth);
}

function commit(dxIn: number, dyIn: number): void {
  const d = editDesk();
  clearPreview();
  if (!d || !active || (dxIn === 0 && dyIn === 0)) return;
  const underlay = d.sheet.viewport.underlay;
  const planLocked = Boolean(underlay && isLayerLocked(d.sheet.layerStates, underlay.layerId));
  const word = planLocked ? "Moved your work; the plan is locked" : "Moved the plan and everything on it";
  editHost.peek()?.run({ type: "movePlan", sheetId: d.sheet.id, dxIn, dyIn }, word);
}

function onDown(event: PointerEvent): void {
  if (!active) return;
  const target = event.target instanceof Element ? event.target : null;
  if (!target?.closest("[data-viewport]") || target.closest(".mode-strip, .viewport-tools, .sheet-tools, .calibrate-form")) return;
  if (drag) {
    // A second finger: this is a pinch, not a move. Put the plan back.
    clearPreview();
    drag = null;
    return;
  }
  if (event.button !== 0) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, dxIn: 0, dyIn: 0 };
}

function onMove(event: PointerEvent): void {
  if (!drag || event.pointerId !== drag.pointerId) return;
  event.preventDefault();
  // Along the plan's own axes: a turned view's plan follows the cursor.
  let { dx, dy } = screenDeltaToPlan(event.clientX - drag.x, event.clientY - drag.y);
  // Shift holds the move to one plan axis, whenever it is pressed.
  if (event.shiftKey) {
    if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
    else dx = 0;
  }
  const k = screenPerIn();
  drag.dxIn = dx / k;
  drag.dyIn = dy / k;
  preview(drag.dxIn, drag.dyIn);
}

function onUp(event: PointerEvent): void {
  if (!drag || event.pointerId !== drag.pointerId) return;
  const done = drag;
  drag = null;
  if (Math.hypot(done.dxIn, done.dyIn) * screenPerIn() < 2) {
    clearPreview();
    return;
  }
  commit(done.dxIn, done.dyIn);
}

function onCancel(): void {
  drag = null;
  clearPreview();
}

const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

function onKey(event: KeyboardEvent): void {
  if (!active || isTextEntryTarget(event.target)) return;
  if (event.key === "Escape" || event.key === "Enter") {
    // Enter on the bar's own Lock plan button presses it, as Enter does.
    if (event.key === "Enter" && event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    endMovePlan();
    return;
  }
  const arrow = ARROWS[event.key];
  if (!arrow || event.ctrlKey || event.metaKey || event.altKey) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const step = event.shiftKey ? BIG_STEP_IN : STEP_IN;
  const along = arrowToPlanAxis(arrow[0] * step, arrow[1] * step);
  commit(along.dx, along.dy);
}

function onClick(event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target : null;
  if (target?.closest("[data-move-plan-done]")) {
    event.preventDefault();
    endMovePlan();
  } else if (target?.closest("[data-plan-lock]:not(:disabled)")) {
    event.preventDefault();
    togglePlanLock();
  } else if (target?.closest("[data-move-plan]:not(:disabled)")) {
    event.preventDefault();
    startMovePlan();
  }
}

if (typeof window !== "undefined") {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (!marks.__plotMovePlan) {
    marks.__plotMovePlan = true;
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", onUp, true);
    window.addEventListener("pointercancel", onCancel, true);
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("click", onClick);
  }
}

/**
 * The mode strip while Move plan is on (src/sheet/edit-mode.ts): the lock
 * rule is its line, and Lock plan sits just before Done.
 */
export function movePlanBarHtml(): string {
  const locked = isPlanLocked();
  const line = locked ? "Drag or use the arrow keys to move your work. The plan stays put." : "Drag or use the arrow keys to move the plan and your unlocked work.";
  const lock = locked ? "Unlock plan" : "Lock plan";
  const tools = `<button type="button" class="mode-tool" data-plan-lock aria-label="${lock}" aria-pressed="${locked}" data-tip="${lock}">${icon(locked ? "lock" : "unlock", 14)}<span>${lock}</span></button>`;
  return modeStripHtml({ focus: "viewport", word: "Move plan", line, doneAttr: "data-move-plan-done", kind: "is-move-plan", tools });
}
