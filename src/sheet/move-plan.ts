import { isTextEntryTarget } from "../document/history.ts";
import { isLayerLocked } from "../document/layers.ts";
import { createSlot } from "../shell/store.ts";
import { PX_PER_IN } from "./camera.ts";
import { editDesk } from "./edit-command.ts";
import { editHost } from "./edit-spec.ts";
import type { DeskFocus } from "./title-block.ts";

/**
 * Move plan (critique 4, finding 1). A drag on the plan is a window or
 * crossing pick in every mode; moving the architect's Underlay is its own act,
 * started from the Underlay section of the right panel or the right-click
 * menu. While it is on, a drag anywhere in the Viewport slides the plan and the
 * arrow keys nudge it (Shift for a bigger step). By default the Devices,
 * Shapes and Markers go with it, so nothing is ever stranded off its room;
 * "Devices and Shapes move with it" in the blue bar turns that off, for
 * lining a replaced plan up under work that is already right.
 */

/** main.ts fills this: put the desk in a mode and repaint. */
export const setDeskFocus = createSlot<(focus: DeskFocus) => void>("setDeskFocus");

type Active = { sheetId: string };
let active: Active | null = null;
/** Remembered for the session; the safe answer is the default. */
let together = true;

type Drag = { pointerId: number; x: number; y: number; dxIn: number; dyIn: number };
let drag: Drag | null = null;

const STEP_IN = 1 / 16;
const BIG_STEP_IN = 1 / 2;

export function isMovingPlan(sheetId?: string): boolean {
  return Boolean(active && (!sheetId || active.sheetId === sheetId));
}

export function movePlanTogether(): boolean {
  return together;
}

/** Can Move plan start on the open Sheet? A reason when it cannot. */
export function movePlanBlocked(): string | null {
  const d = editDesk();
  const underlay = d?.sheet.viewport.underlay;
  if (!d || !underlay) return "Place a floor plan first";
  if (isLayerLocked(d.sheet.layerStates, underlay.layerId)) return "The Underlay's Layer is locked on this Sheet";
  return null;
}

export function startMovePlan(): void {
  const d = editDesk();
  const blocked = movePlanBlocked();
  if (!d || blocked) {
    editHost.peek()?.say(blocked ?? "Open a Sheet first", "error");
    return;
  }
  active = { sheetId: d.sheet.id };
  document.body.classList.add("is-moving-plan");
  setDeskFocus.peek()?.("viewport");
  editHost.peek()?.say("Drag the plan, or use the arrow keys. Done when it lines up.");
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

function previewTargets(): HTMLElement[] {
  const w = world();
  if (!w) return [];
  if (!together) {
    const host = w.querySelector<HTMLElement>("[data-underlay-host]");
    return host ? [host] : [];
  }
  return [...w.children].filter((el): el is HTMLElement => el instanceof HTMLElement);
}

function preview(dxIn: number, dyIn: number): void {
  for (const el of previewTargets()) {
    el.style.translate = `${dxIn * PX_PER_IN}px ${dyIn * PX_PER_IN}px`;
  }
}

function clearPreview(): void {
  world()
    ?.querySelectorAll<HTMLElement>(":scope > *")
    .forEach((el) => {
      el.style.translate = "";
    });
}

/** Screen px per Viewport inch: the sheet camera times the plan camera. */
function screenPerIn(): number {
  const w = world();
  const frame = w?.getBoundingClientRect();
  const d = editDesk();
  const underlay = d?.sheet.viewport.underlay;
  if (!frame || !w || !underlay || w.offsetWidth <= 0) return PX_PER_IN;
  return PX_PER_IN * (frame.width / w.offsetWidth);
}

function commit(dxIn: number, dyIn: number): void {
  const d = editDesk();
  const underlay = d?.sheet.viewport.underlay;
  clearPreview();
  if (!d || !underlay || !active || (dxIn === 0 && dyIn === 0)) return;
  const xIn = underlay.placement.xIn + dxIn;
  const yIn = underlay.placement.yIn + dyIn;
  const word = together ? "Moved the plan with its Devices and Shapes" : "Moved the plan alone";
  editHost.peek()?.run({ type: "nudgeUnderlay", sheetId: d.sheet.id, xIn, yIn, withContents: together }, word);
}

function onDown(event: PointerEvent): void {
  if (!active) return;
  const target = event.target instanceof Element ? event.target : null;
  if (!target?.closest("[data-viewport]") || target.closest(".edit-crumbs, .viewport-tools, .sheet-tools, .calibrate-form")) return;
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
  let dx = event.clientX - drag.x;
  let dy = event.clientY - drag.y;
  // Shift holds the move to one axis, whenever it is pressed.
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
  commit(arrow[0] * step, arrow[1] * step);
}

function onClick(event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target : null;
  if (target?.closest("[data-move-plan-done]")) {
    event.preventDefault();
    endMovePlan();
  } else if (target?.closest("[data-move-plan]")) {
    event.preventDefault();
    startMovePlan();
  }
}

function onChange(event: Event): void {
  const field = event.target;
  if (field instanceof HTMLInputElement && field.dataset.movePlanTogether !== undefined) {
    together = field.checked;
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
    document.addEventListener("change", onChange);
  }
}

/** The blue bar while Move plan is on (src/sheet/edit-mode.ts). */
export function movePlanBarHtml(): string {
  return `<div class="edit-crumbs is-move-plan" data-edit-crumbs="viewport" role="status">
      <span class="edit-crumbs-name">Moving plan</span>
      <label class="edit-crumbs-check"><input type="checkbox" data-move-plan-together ${together ? "checked" : ""} /> Devices and Shapes move with it</label>
      <span class="grow"></span>
      <button type="button" class="edit-crumbs-done" data-move-plan-done>Done</button>
    </div>`;
}
