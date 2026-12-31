import { isReadOnlyTab } from "../shell/read-only.ts";
import { isTextEntryTarget } from "../document/history.ts";
import { nudgeDelta } from "../document/drawing-geometry.ts";
import { floorAreasOf, type FloorArea } from "../document/floor-areas.ts";
import { editAreaAction, FLOOR_AREA_MIN_IN, removeAreaAction, type AreaBox } from "../document/floor-area-edit.ts";
import type { PlotAction } from "../document/model.ts";
import { allSheets, viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { currentDocument, repaintApp } from "../shell/contracts.ts";
import { burstAction, panelAction } from "../shell/selection-panel.ts";
import { PX_PER_IN } from "./camera.ts";
import { viewportCamFor } from "./desk.ts";
import { DRAG_START_PX, resizeAbout, resizeAnchorFor } from "./handle-kit.ts";
import { showKitSize } from "./kit-html.ts";
import { paperInchesFromClient } from "./notes.ts";
import { viewportLocalToWorld } from "./viewport-camera.ts";
import { pickedFloorArea, pickFloorArea } from "./floor-area-layer.ts";

/**
 * Floor areas' presses on the desk (KAL-719). In Viewport mode a press on an area's tag or edge picks it; a drag
 * moves it, a drag on a grabber resizes it (Shift keeps its shape, Ctrl or Cmd holds its middle, as every box kit
 * does), the arrows nudge it, Delete takes it off and Esc lets it go. Nothing moves for the first 4 px, so a click
 * writes nothing; Esc in a drag puts it back. Each release is one undo step. The listeners sit on the window in the
 * capture phase, ahead of the desk's own, and act only on an area's own parts.
 */

type Live = { id: string; handle: string | null; downX: number; downY: number; from: { xIn: number; yIn: number }; box: AreaBox; now: AreaBox; moved: boolean; fixed: boolean };

let live: Live | null = null;

function send(action: PlotAction | null, done: string): void {
  if (action) panelAction.peek()?.(action, done);
}

function openSheet(): Sheet | null {
  const id = document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId;
  const doc = currentDocument.peek()?.();
  const sheet = id && doc ? allSheets(doc).find((item) => item.id === id) : undefined;
  return sheet && sheet.kind === "plan" ? sheet : null;
}

/** A point on the screen to the floor plan's own inches, through the desk's Viewport camera. */
function planPoint(sheet: Sheet, clientX: number, clientY: number): { xIn: number; yIn: number } | null {
  const paper = document.querySelector<HTMLElement>("[data-desk] [data-paper]");
  if (!paper) return null;
  const at = paperInchesFromClient(paper, sheet, clientX, clientY);
  const box = viewportBoxInches(sheet);
  return viewportLocalToWorld(viewportCamFor(sheet.id), { xIn: at.xIn - box.x, yIn: at.yIn - box.y });
}

function frameOf(id: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-floor-area="${CSS.escape(id)}"]`);
}

function place(frame: HTMLElement, box: AreaBox): void {
  frame.style.left = `${box.xIn * PX_PER_IN}px`;
  frame.style.top = `${box.yIn * PX_PER_IN}px`;
  frame.style.width = `${box.widthIn * PX_PER_IN}px`;
  frame.style.height = `${box.heightIn * PX_PER_IN}px`;
}

/** Let the picked area go without a whole repaint, so a press that starts something else is not cut short. */
function letGo(): void {
  const id = pickedFloorArea();
  if (!id) return;
  pickFloorArea(null);
  const frame = frameOf(id);
  frame?.classList.remove("is-picked");
  frame?.querySelectorAll(".floor-area-handle").forEach((handle) => handle.remove());
  frame?.querySelector(".floor-area-tag")?.setAttribute("aria-pressed", "false");
  document.querySelectorAll("[data-floor-area-row].is-picked").forEach((row) => row.classList.remove("is-picked"));
}

/** Pick an area and paint, so its grabbers and its fields in the right rail show. */
export function pickFloorAreaAndShow(id: string | null): void {
  pickFloorArea(id);
  repaintApp.peek()?.();
}

/** The box after a resize drag: the kit's rule, then never smaller than the least an area may be. */
function resized(live: Live, at: { xIn: number; yIn: number }, event: PointerEvent): AreaBox {
  const handle = live.handle ?? "br";
  const anchor = resizeAnchorFor({ handle, box: live.box, centered: event.ctrlKey || event.metaKey });
  const raw = resizeAbout({ handle, box: live.box, pointer: at, anchor, constrained: event.shiftKey });
  const x0 = Math.min(raw.xIn, raw.xIn + raw.widthIn);
  const y0 = Math.min(raw.yIn, raw.yIn + raw.heightIn);
  return { xIn: x0, yIn: y0, widthIn: Math.max(FLOOR_AREA_MIN_IN, Math.abs(raw.widthIn)), heightIn: Math.max(FLOOR_AREA_MIN_IN, Math.abs(raw.heightIn)) };
}

function onMove(event: PointerEvent): void {
  if (!live || live.fixed) return;
  if (!live.moved && Math.hypot(event.clientX - live.downX, event.clientY - live.downY) < DRAG_START_PX) return;
  const sheet = openSheet();
  const at = sheet ? planPoint(sheet, event.clientX, event.clientY) : null;
  const frame = frameOf(live.id);
  if (!at || !frame) return;
  live.moved = true;
  const dx = at.xIn - live.from.xIn;
  const dy = at.yIn - live.from.yIn;
  live.now = live.handle ? resized(live, at, event) : { ...live.box, xIn: live.box.xIn + dx, yIn: live.box.yIn + dy };
  place(frame, live.now);
  frame.classList.toggle("is-lifted", !live.handle);
  if (live.handle) showKitSize(frame, live.now);
}

function stop(): void {
  document.querySelectorAll(".floor-area .is-pressed").forEach((node) => node.classList.remove("is-pressed"));
  window.removeEventListener("pointermove", onMove, true);
  window.removeEventListener("pointerup", onUp, true);
  window.removeEventListener("pointercancel", onCancel, true);
  live = null;
}

function onUp(): void {
  const was = live;
  stop();
  if (!was) return;
  const frame = frameOf(was.id);
  frame?.classList.remove("is-lifted");
  if (frame) showKitSize(frame, null);
  const sheet = openSheet();
  if (!sheet) return;
  if (!was.moved) {
    if (pickedFloorArea() !== was.id) pickFloorAreaAndShow(was.id);
    return;
  }
  pickFloorArea(was.id);
  const action = editAreaAction(sheet, was.id, was.now);
  if (action) send(action, was.handle ? "Floor area resized" : "Floor area moved");
  else repaintApp.peek()?.();
}

function onCancel(): void {
  const was = live;
  stop();
  const frame = was ? frameOf(was.id) : null;
  if (!was || !frame) return;
  frame.classList.remove("is-lifted");
  showKitSize(frame, null);
  place(frame, was.box);
}

function areaOf(sheet: Sheet, id: string): FloorArea | undefined {
  return floorAreasOf(sheet).find((area) => area.id === id);
}

function onPointerDown(event: PointerEvent): void {
  const target = event.target instanceof Element ? event.target : null;
  if (event.button !== 0 || !target) return;
  const part = target.closest<HTMLElement>("[data-floor-area-resize], [data-floor-area-pick]");
  // Only in Viewport mode on the main plan: Sheet mode picks the frame, and a live added view draws its own plan.
  const inLive = part?.closest(".viewport-hit.is-live:not([data-live-viewport])");
  if (!part || !inLive) {
    // A press anywhere else lets a picked area go, except in its own fields in the right rail.
    if (pickedFloorArea() && !target.closest("[data-floor-areas]")) letGo();
    return;
  }
  const sheet = openSheet();
  const id = part.dataset.floorAreaId ?? part.dataset.floorAreaPick ?? "";
  const area = sheet ? areaOf(sheet, id) : undefined;
  if (!sheet || !area) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  // The pick lands on release, as a click does, so the press keeps its own look until then. The press is
  // prevented (the desk must not see it), so the browser sets no :active: the part wears is-pressed instead.
  part.classList.add("is-pressed");
  const from = planPoint(sheet, event.clientX, event.clientY);
  if (!from) return;
  const box = { xIn: area.xIn, yIn: area.yIn, widthIn: area.widthIn, heightIn: area.heightIn };
  live = { id, handle: part.dataset.floorAreaResize ?? null, downX: event.clientX, downY: event.clientY, from, box, now: box, moved: false, fixed: Boolean(area.viewId) || isReadOnlyTab() };
  window.addEventListener("pointermove", onMove, true);
  window.addEventListener("pointerup", onUp, true);
  window.addEventListener("pointercancel", onCancel, true);
}

function onKeyDown(event: KeyboardEvent): void {
  if (live && event.key === "Escape") {
    event.preventDefault();
    event.stopImmediatePropagation();
    onCancel();
    return;
  }
  const id = pickedFloorArea();
  // A box picker that is out (a new area, a new view) owns Esc.
  if (!id || live || isTextEntryTarget(event.target) || event.altKey || document.querySelector(".floor-area-picker, .enlarged-plan-picker")) return;
  const sheet = openSheet();
  const area = sheet ? areaOf(sheet, id) : undefined;
  if (!sheet || !area || !frameOf(id)) return;
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopImmediatePropagation();
    pickFloorAreaAndShow(null);
    return;
  }
  if (event.key === "Delete" || event.key === "Backspace") {
    event.preventDefault();
    event.stopImmediatePropagation();
    pickFloorArea(null);
    send(removeAreaAction(sheet, id), "Floor area removed. Its Devices take the Page's floor");
    return;
  }
  const step = !area.viewId && !event.ctrlKey && !event.metaKey ? nudgeDelta(event.key, event) : null;
  if (!step) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const action = editAreaAction(sheet, id, { xIn: area.xIn + step.dxIn, yIn: area.yIn + step.dyIn });
  // One undo step for a burst of presses, as a Device nudge is.
  if (action) burstAction.peek()?.(`nudge:floor-area:${id}`, action, "Nudge", "Floor area moved");
}

export function installFloorAreaDesk(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotFloorAreas) return;
  marks.__plotFloorAreas = true;
  window.addEventListener("pointerdown", onPointerDown, true);
  window.addEventListener("keydown", onKeyDown, true);
}
