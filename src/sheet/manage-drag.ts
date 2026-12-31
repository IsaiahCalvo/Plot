import { isReadOnlyTab } from "../shell/read-only.ts";
import { isTextEntryTarget } from "../document/history.ts";
import { nudgeDelta } from "../document/drawing-geometry.ts";
import { burstAction, panelAction } from "../shell/selection-panel.ts";
import { editDesk } from "./edit-command.ts";
import { arrowToPlanAxis, paintedScale } from "./viewport-camera.ts";
import type { PlotAction } from "../document/model.ts";
import { renderDeviceGhostHtml } from "./stencil.ts";
import { duplicateMarker } from "./manage-ui.ts";
import { copyMarker } from "./edit-clipboard.ts";
import { reachOf, holdDelta, markerBox } from "../document/frame-hold.ts";

/**
 * Two drags the first build left out. A Marker drags like a Device (press,
 * move, let go: one undo step) and the arrows nudge it. An Unplaced Device
 * drags out of the Unplaced well onto the plan, the way a Block does.
 */

const DRAG_SLOP_PX = 4;

function send(action: PlotAction, done: string): void {
  panelAction.peek()?.(action, done);
}

function markerDown(event: PointerEvent, node: HTMLElement): void {
  const desk = editDesk();
  const markerId = node.dataset.markerId;
  if (!desk || !markerId || event.button !== 0 || desk.desk.dataset.tool !== "select") return;
  const start = { x: event.clientX, y: event.clientY, at: desk.pointFromEvent(event) };
  // The press picks the Marker and the desk repaints, so each frame finds the
  // Marker's node afresh rather than holding the one that was pressed.
  const live = (): HTMLElement | null => document.querySelector<HTMLElement>(`.marker-mark[data-marker-id="${CSS.escape(markerId)}"]`);
  let from: { left: number; top: number; scale: number } | null = null;
  // Review 8: the Marker stops at the frame's edge while he drags, as a
  // Device does and as the drop will (frame-hold.ts), not only on the drop.
  const marker = desk.sheet.markers.find((item) => item.id === markerId);
  const frame = reachOf(desk.sheet);
  const held = (next: PointerEvent): { dxIn: number; dyIn: number } => {
    const at = editDesk()?.pointFromEvent(next) ?? start.at;
    const free = { dxIn: at.xIn - start.at.xIn, dyIn: at.yIn - start.at.yIn };
    return marker ? holdDelta([markerBox(marker)], free.dxIn, free.dyIn, frame) : free;
  };
  const move = (next: PointerEvent): void => {
    if (!from && Math.hypot(next.clientX - start.x, next.clientY - start.y) < DRAG_SLOP_PX) return;
    const mark = live();
    if (!mark) return;
    if (!from) {
      const parent = mark.offsetParent as HTMLElement | null;
      from = { left: mark.offsetLeft, top: mark.offsetTop, scale: parent ? paintedScale(parent) || 1 : 1 };
    }
    mark.classList.add("is-dragging");
    const delta = held(next);
    const perIn = pxPerInch(start, from.scale);
    mark.style.left = `${from.left + delta.dxIn * perIn}px`;
    mark.style.top = `${from.top + delta.dyIn * perIn}px`;
  };
  const stop = (): void => {
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerup", up, true);
    window.removeEventListener("pointercancel", up, true);
    window.removeEventListener("keydown", escape, true);
    live()?.classList.remove("is-dragging");
  };
  // Escape puts the Keynote back where it was, as a Block's drag does (suite drag rule 7).
  const escape = (key: KeyboardEvent): void => {
    if (key.key !== "Escape" || !from) return;
    key.preventDefault();
    key.stopImmediatePropagation();
    stop();
    const mark = live();
    if (!mark) return;
    mark.style.left = `${from.left}px`;
    mark.style.top = `${from.top}px`;
  };
  const up = (last: PointerEvent): void => {
    stop();
    if (!from) return;
    const delta = held(last);
    const sheetId = editDesk()?.sheet.id;
    if (sheetId) send({ type: "moveMarker", sheetId, markerId, ...delta }, "Moved the Keynote");
  };
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerup", up, true);
  window.addEventListener("pointercancel", up, true);
  window.addEventListener("keydown", escape, true);
}

/** The mark's layout px per Viewport inch, whatever the Sheet and Viewport cameras are: 100 screen px measured in inches. */
function pxPerInch(at: { x: number; y: number }, screenScale: number): number {
  const desk = editDesk();
  if (!desk) return 96;
  const a = desk.pointFromEvent({ clientX: at.x, clientY: at.y } as PointerEvent);
  const b = desk.pointFromEvent({ clientX: at.x + 100, clientY: at.y } as PointerEvent);
  // Its length, not its x: in a turned view 100 px across is a slanted plan move.
  const inches = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
  return inches > 1e-9 ? 100 / inches / (screenScale || 1) : 96;
}

function unplacedDown(event: PointerEvent, button: HTMLElement): void {
  const deviceId = button.dataset.selectDevice;
  if (!deviceId || event.button !== 0) return;
  const start = { x: event.clientX, y: event.clientY };
  let ghost: HTMLElement | null = null;
  const move = (next: PointerEvent): void => {
    if (!ghost && Math.hypot(next.clientX - start.x, next.clientY - start.y) < DRAG_SLOP_PX) return;
    if (!ghost) {
      const doc = editDesk()?.document;
      const device = doc?.devices.find((item) => item.id === deviceId);
      const block = device ? doc?.stencil.blocks.find((item) => item.id === device.blockId) : undefined;
      const holder = document.createElement("div");
      holder.innerHTML = block && device && doc ? renderDeviceGhostHtml(block, device.name, doc) : `<div class="device-ghost" data-device-ghost><span class="device-label"></span></div>`;
      ghost = holder.firstElementChild as HTMLElement;
      document.body.append(ghost);
    }
    ghost.style.left = `${next.clientX}px`;
    ghost.style.top = `${next.clientY}px`;
    document.querySelector("[data-viewport]")?.classList.toggle("is-drop", overViewport(next));
  };
  const stop = (): void => {
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerup", up, true);
    window.removeEventListener("pointercancel", up, true);
    window.removeEventListener("keydown", escape, true);
    document.querySelector("[data-viewport]")?.classList.remove("is-drop");
    ghost?.remove();
  };
  // Escape drops nothing, as from a tile (suite drag rule 7): it shut the Blocks panel, and letting go placed the Block anyway.
  const escape = (key: KeyboardEvent): void => {
    if (key.key !== "Escape" || !ghost) return;
    key.preventDefault();
    key.stopImmediatePropagation();
    stop();
  };
  const up = (last: PointerEvent): void => {
    stop();
    if (!ghost) return;
    const desk = editDesk();
    if (!desk || last.type === "pointercancel") return;
    if (!overViewport(last)) {
      return;
    }
    const at = desk.pointFromEvent(last);
    send({ type: "placeUnplacedDevice", sheetId: desk.sheet.id, deviceId, xIn: at.xIn, yIn: at.yIn }, `Placed ${button.textContent?.trim() ?? "the Block"}`);
  };
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerup", up, true);
  window.addEventListener("pointercancel", up, true);
  window.addEventListener("keydown", escape, true);
}

/** Over the Viewport and not under the chrome that floats on it. */
function overViewport(event: PointerEvent): boolean {
  const viewport = document.querySelector("[data-viewport]");
  const top = document.elementsFromPoint(event.clientX, event.clientY).find((node) => !node.closest("[data-device-ghost]"));
  if (!viewport || !top || top.closest(".left-panel, .props-panel, .phone-drawer, .phone-bottom, .dock-slot, [data-title-block], [data-notes-frame]")) return false;
  return viewport.contains(top) || top === viewport;
}

function onPointerDown(event: PointerEvent): void {
  if (isReadOnlyTab()) return;
  const target = event.target instanceof Element ? event.target : null;
  const marker = target?.closest<HTMLElement>("[data-marker-id]");
  if (marker && !marker.closest("[data-region=right-rail], .left-panel")) {
    markerDown(event, marker);
    return;
  }
  const unplaced = target?.closest<HTMLElement>("[data-unplaced-well] [data-select-device]");
  if (unplaced) unplacedDown(event, unplaced);
}

/** The arrows nudge a picked Marker; Ctrl+D copies it. */
function onKeyDown(event: KeyboardEvent): void {
  const desk = editDesk();
  const selection = desk?.document.selection;
  if (!desk || selection?.kind !== "marker" || isTextEntryTarget(event.target) || event.altKey) return;
  const mod = event.ctrlKey || event.metaKey;
  if (mod && !event.shiftKey && event.key.toLowerCase() === "d") {
    event.preventDefault();
    event.stopImmediatePropagation();
    duplicateMarker(desk.sheet.id, selection.markerId);
    return;
  }
  // Ctrl+C and Ctrl+X on a Marker, as on a Shape: they used to do nothing.
  const letter = mod && !event.shiftKey ? event.key.toLowerCase() : "";
  const marker = letter === "c" || letter === "x" ? desk.sheet.markers.find((item) => item.id === selection.markerId) : undefined;
  if (marker) {
    event.preventDefault();
    event.stopImmediatePropagation();
    copyMarker(marker);
    if (letter === "x") send({ type: "deleteMarker", sheetId: desk.sheet.id, markerId: marker.id }, "Cut the Keynote");
    return;
  }
  const step = mod ? null : nudgeDelta(event.key, event);
  if (!step) return;
  const along = arrowToPlanAxis(step.dxIn, step.dyIn);
  const delta = { dxIn: along.dx, dyIn: along.dy };
  event.preventDefault();
  event.stopImmediatePropagation();
  // One Undo step for a burst of presses, as a Device nudge is.
  burstAction.peek()?.(`nudge:marker:${selection.markerId}`, { type: "moveMarker", sheetId: desk.sheet.id, markerId: selection.markerId, ...delta }, "Nudge", "Nudged the Keynote");
}

export function bindManageDrags(): void {
  window.addEventListener("pointerdown", onPointerDown, true);
  window.addEventListener("keydown", onKeyDown, true);
}
