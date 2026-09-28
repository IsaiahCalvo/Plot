import {
  MARQUEE_DRAG_PX,
  movedFarEnough,
  nudgeDelta,
  rotationDeg,
  softSnapAngleDeg,
} from "../document/drawing-geometry.ts";
import { snapStraight } from "../document/geom.ts";
import { isTextEntryTarget } from "../document/history.ts";
import { isLayerHidden, isLayerLocked } from "../document/layers.ts";
import { expandGroups, pickByMarquee, selectionItems, togglePick } from "../document/select.ts";
import { deviceBox, geomPoints, shapeBox, type Box, type Shape, type ShapeEnd } from "../document/shapes.ts";
import { alignGuides, guidesSvg, type GuideLine } from "./smart-guides.ts";
import { resizedBox } from "./handle-drag.ts";
import { grabForPress, interiorShapeUnderPointer, topShapeUnderPointer } from "./hit.ts";
import type { HandleId } from "./handles.ts";
import type { CalibrateDrawingScaleInput, PickItem, PlotDocument, ScalePoint, Sheet } from "../document/model.ts";
import type { ArcConstruction, CircleConstruction, StrokeStyle } from "../document/shapes.ts";
import { defaultStroke } from "../document/shapes.ts";
import { PX_PER_IN } from "./camera.ts";

/** How close, in screen px, an edge or centre has to come before a guide pulls it. */
const GUIDE_PULL_PX = 6;

let offsetTargetId: string | null = null;

/** Clears the Line waiting for an Offset side-click. */
export function resetOffsetPick(): void {
  offsetTargetId = null;
}

type ModifyHooks = {
  onFillet?: (firstId: string, secondId: string, radiusIn: number) => void;
  onChamfer?: (firstId: string, secondId: string, distanceIn: number) => void;
  onRotateAbout?: (shapeId: string, deg: number, centre: { xIn: number; yIn: number }) => void;
  onMoveShape?: (shapeId: string, dxIn: number, dyIn: number) => void;
  onCopyShape?: (shapeId: string, dxIn: number, dyIn: number) => void;
  onScaleShape?: (shapeId: string, ratio: number, origin: { xIn: number; yIn: number }) => void;
  onMirrorShape?: (shapeId: string, a: { xIn: number; yIn: number }, b: { xIn: number; yIn: number }) => void;
  onArrayShape?: (shapeId: string, dxIn: number, dyIn: number, count: number) => void;
};

let modifyHooks: ModifyHooks = {};
let modifyTool: DeskTool = "select";
let modifyFirst: string | null = null;
let modifySecond: string | null = null;
let modifyCenter: { xIn: number; yIn: number } | null = null;
let modifyShapeCenter: { xIn: number; yIn: number } | null = null;

/** Clears a Fillet, Chamfer, or Rotate that is waiting for the next click. */
export function resetModifyPick(): void {
  modifyFirst = null;
  modifySecond = null;
  modifyCenter = null;
  modifyShapeCenter = null;
}

export function modifyPending(): number {
  if (modifyTool === "fillet" || modifyTool === "chamfer") {
    return modifySecond ? 2 : modifyFirst ? 1 : 0;
  }
  return modifyCenter ? 2 : modifyFirst ? 1 : 0;
}

function shapeCentre(shape: Shape): { xIn: number; yIn: number } {
  if (shape.geom.kind === "circle" || shape.geom.kind === "arc") {
    return { xIn: shape.geom.cx, yIn: shape.geom.cy };
  }
  const points = geomPoints(shape.geom);
  const xs = points.map((point) => point.xIn);
  const ys = points.map((point) => point.yIn);
  return { xIn: (Math.min(...xs) + Math.max(...xs)) / 2, yIn: (Math.min(...ys) + Math.max(...ys)) / 2 };
}

function wrapDeg(deg: number): number {
  let turned = deg % 360;
  if (turned > 180) {
    turned -= 360;
  }
  if (turned < -180) {
    turned += 360;
  }
  return turned;
}

/** Page angle, positive up the page. The model turns the other way, so callers negate this. */
function swingDeg(
  center: { xIn: number; yIn: number },
  shapeCenter: { xIn: number; yIn: number },
  click: { xIn: number; yIn: number },
): number {
  const sx = shapeCenter.xIn - center.xIn;
  const sy = shapeCenter.yIn - center.yIn;
  const cx = click.xIn - center.xIn;
  const cy = click.yIn - center.yIn;
  if (Math.hypot(sx, sy) < 1e-6 || Math.hypot(cx, cy) < 1e-6) {
    return (Math.atan2(-cy, cx) * 180) / Math.PI;
  }
  const start = Math.atan2(-sy, sx);
  const end = Math.atan2(-cy, cx);
  return wrapDeg(((end - start) * 180) / Math.PI);
}

function showModifyStep(root: ParentNode, tool: DeskTool): void {
  const step = modifyPending();
  paintCommandPrompt(root, tool, step);
  const hint = root.querySelector(".desk-hint");
  if (hint) {
    hint.textContent = commandPrompt(tool, step);
  }
  if (step >= 2) {
    const field = root.querySelector<HTMLInputElement>("[data-command-number]");
    field?.focus();
  }
}

/** Enter or Done on the radius, distance, or angle field. A typed angle is up the page. */
export function commitModifyNumber(raw: string): boolean {
  if (modifyPending() < 2 || !modifyFirst) {
    return false;
  }
  const trimmed = raw.trim();
  const fallback = modifyTool === "rotate" ? 90 : modifyTool === "scale" ? 2 : 0.25;
  const value = trimmed === "" ? fallback : Number(trimmed);
  if (!Number.isFinite(value)) {
    return false;
  }
  const first = modifyFirst;
  const second = modifySecond;
  const center = modifyCenter;
  const tool = modifyTool;
  resetModifyPick();
  if (tool === "fillet" && second) {
    modifyHooks.onFillet?.(first, second, value);
    return true;
  }
  if (tool === "chamfer" && second) {
    modifyHooks.onChamfer?.(first, second, value);
    return true;
  }
  if (tool === "rotate" && center) {
    modifyHooks.onRotateAbout?.(first, -value, center);
    return true;
  }
  if (tool === "scale" && center) {
    modifyHooks.onScaleShape?.(first, value, center);
    return true;
  }
  return false;
}

function commandReadout(start: { xIn: number; yIn: number }, end: { xIn: number; yIn: number }): string {
  const dx = end.xIn - start.xIn;
  const dy = end.yIn - start.yIn;
  const length = Math.hypot(dx, dy);
  if (length < 0.01) {
    return "";
  }
  const degrees = Math.round((Math.atan2(-dy, dx) * 180) / Math.PI);
  return `${length.toFixed(2)} in  ${degrees}°`;
}
import { paintCommandPrompt } from "../shell/tool-bar.ts";
import { calibrate, calibrateHint, clearCalibrate, scaleOverlayHtml } from "./calibrate-ui.ts";
import {
  bindCalibrateForm,
  bindCalibrateStart,
  bindUnderlayPlacement,
  repaintCalibrateForm,
} from "./desk-underlay.ts";
import {
  addDrawPoint,
  appendStreamPoint,
  beginDragOut,
  cancelDragOut,
  commitDragOut,
  hasWaitingPoint,
  currentDragOut,
  commandPrompt,
  currentDrawSession,
  drawHint,
  drawsByDragOut,
  ensureDrawSession,
  finishDraw,
  isClickDrawTool,
  isDragOutTool,
  isDrawTool,
  isStreamTool,
  paintDrawOverlay,
  resolveDrawPoint,
  updateDragOut,
  type DrawCommit,
  type DeskTool,
} from "./draw-ui.ts";
import { markPrehighlight, paintPickOverlay, pickHint } from "./select-ui.ts";
import { viewportBoxInches, type DeskFocus } from "./title-block.ts";
import { viewportInchesFromClient } from "./desk.ts";
import { bindEditCommand } from "./edit-pointer.ts";

/**
 * Everything the pointer does on paper: place and nudge the Underlay, walk the
 * calibrate steps, draw a shape, pick and marquee, erase and trim, drop a
 * Device or a Marker, and the resize dialogs.
 *
 * This is a verbatim lift of `bindUnderlay` out of `src/sheet/desk.ts`, so W3
 * owns the editing gestures and W2 owns the camera. Behaviour is unchanged;
 * only the file it lives in moved.
 */

export function bindUnderlay(input: {
  root: HTMLElement;
  desk: HTMLElement;
  sheet: Sheet;
  focus: DeskFocus;
  zoom: () => number;
  onPlaceUnderlay?: (file: File) => void;
  onNudgeUnderlay?: (xIn: number, yIn: number) => void;
  onCalibrate?: (input: CalibrateDrawingScaleInput) => void;
  onCalibrateChange?: () => void;
  onFocus: (focus: DeskFocus) => void;
  onSelectDevice?: (deviceId: string | null) => void;
  pendingBlockId?: string | null;
  onDropDevice?: (blockId: string, xIn: number, yIn: number) => void;
  tool?: DeskTool;
  document?: PlotDocument;
  circleConstruction?: CircleConstruction;
  arcConstruction?: ArcConstruction;
  stroke?: StrokeStyle;
  onDraw?: (commit: DrawCommit) => void;
  onBendShape?: (shapeId: string, mid: { xIn: number; yIn: number } | null) => void;
  onSelectItems?: (items: readonly PickItem[]) => void;
  onSelectWindow?: (x0: number, y0: number, x1: number, y1: number) => void;
  onSelectCrossing?: (x0: number, y0: number, x1: number, y1: number) => void;
  onSelectLasso?: (points: readonly ScalePoint[]) => void;
  onEraseAt?: (xIn: number, yIn: number) => void;
  onPartialErase?: (path: readonly ScalePoint[]) => void;
  onTrimAt?: (xIn: number, yIn: number, zoom: number) => void;
  onOffset?: (shapeId: string, xIn: number, yIn: number) => void;
  onFillet?: (firstId: string, secondId: string, radiusIn: number) => void;
  onChamfer?: (firstId: string, secondId: string, distanceIn: number) => void;
  onRotateAbout?: (shapeId: string, deg: number, centre: { xIn: number; yIn: number }) => void;
  onMoveShape?: (shapeId: string, dxIn: number, dyIn: number) => void;
  onCopyShape?: (shapeId: string, dxIn: number, dyIn: number) => void;
  onScaleShape?: (shapeId: string, ratio: number, origin: { xIn: number; yIn: number }) => void;
  onMirrorShape?: (shapeId: string, a: { xIn: number; yIn: number }, b: { xIn: number; yIn: number }) => void;
  onArrayShape?: (shapeId: string, dxIn: number, dyIn: number, count: number) => void;
  onEditShapeText?: (shapeId: string, text: string) => void;
  onDropShape?: (xIn: number, yIn: number) => void;
  onResizeDevice?: (deviceId: string, widthIn: number, heightIn: number) => void;
  onResizeBlock?: (blockId: string, widthIn: number, heightIn: number) => void;
  onResizeRatio?: (ratio: number) => void;
  pendingMarkerNoteId?: string | null;
  pendingMarkerPuff?: boolean;
  onDropMarker?: (noteId: string, xIn: number, yIn: number, puff: boolean) => void;
  onSelectMarker?: (markerId: string | null) => void;
}): void {
  const viewport = input.desk.querySelector<HTMLElement>("[data-viewport]");
  const host = input.desk.querySelector<HTMLElement>("[data-underlay-host]");
  if (!viewport || !host) {
    return;
  }
  if (input.document) {
    // Registered first, so an armed edit command owns the press before the desk's pick and drag.
    bindEditCommand({
      root: input.root, desk: input.desk, viewport, sheet: input.sheet, document: input.document, zoom: input.zoom, tool: input.tool ?? "select",
      pointFromEvent: (event) => viewportInchesFromClient(viewport, input.zoom(), event.clientX, event.clientY),
    });
  }

  bindUnderlayPlacement({
    root: input.root,
    viewport,
    host,
    sheet: input.sheet,
    onPlaceUnderlay: input.onPlaceUnderlay,
  });

  let nudging = false;
  let startX = 0;
  let startY = 0;
  let originX = 0;
  let originY = 0;
  let liveX = 0;
  let liveY = 0;

  const placed = (): HTMLElement | null => host.querySelector("[data-underlay]");

  const pointFromEvent = (event: PointerEvent): ScalePoint =>
    viewportInchesFromClient(viewport, input.zoom(), event.clientX, event.clientY);

  const refreshCalibrate = (): void => {
    input.onCalibrateChange?.();
  };

  const paintOverlay = (): void => {
    const current = input.desk.querySelector("[data-calibrate-overlay]");
    if (current) {
      current.outerHTML = scaleOverlayHtml(input.sheet);
    }
  };

  const paintHint = (): void => {
    const hint = input.root.querySelector(".desk-hint");
    if (hint) {
      hint.textContent = calibrateHint(input.sheet);
    }
  };

  const calibrateForm = {
    root: input.root,
    sheet: input.sheet,
    onCalibrate: input.onCalibrate,
    onCalibrateChange: input.onCalibrateChange,
  };
  bindCalibrateForm(calibrateForm);
  bindCalibrateStart({ root: input.root, sheet: input.sheet, onFocus: input.onFocus });

  const overlay = input.desk.querySelector<SVGSVGElement>("[data-pick-overlay]");
  const drawOverlay = input.desk.querySelector<SVGSVGElement>("[data-draw-overlay]");
  let resizing: { deviceId: string; startW: number; startH: number; startX: number; startY: number; handle: string } | null =
    null;
  let bending: { shapeId: string } | null = null;
  let shiftHeld = false;
  let streaming = false;
  let eraseSwipe: ScalePoint[] | null = null;

  const devices = input.document?.devices ?? [];
  const tool = input.tool ?? "select";
  modifyHooks = {
    onFillet: input.onFillet,
    onChamfer: input.onChamfer,
    onRotateAbout: input.onRotateAbout,
    onMoveShape: input.onMoveShape,
    onCopyShape: input.onCopyShape,
    onScaleShape: input.onScaleShape,
    onMirrorShape: input.onMirrorShape,
    onArrayShape: input.onArrayShape,
  };
  modifyTool = tool;
  if (isDrawTool(tool)) {
    ensureDrawSession({
      sheetId: input.sheet.id,
      tool,
      circle: input.circleConstruction ?? "radius",
      arc: input.arcConstruction ?? "3point",
      stroke: input.stroke ?? defaultStroke(),
    });
  }

  const refreshDraw = (): void => {
    if (drawOverlay) {
      paintDrawOverlay(drawOverlay, input.sheet, isDrawTool(tool) ? currentDrawSession() : null, input.zoom());
    }
    const readout = input.root.querySelector<HTMLElement>("[data-command-readout]");
    if (readout) {
      const drag = currentDragOut();
      readout.textContent = drag ? commandReadout(drag.start, drag.current) : "";
    }
    const hint = input.root.querySelector(".desk-hint");
    const pending = currentDrawSession()?.points.length ?? 0;
    if (hint && isDrawTool(tool) && !calibrate.session) {
      hint.textContent = drawHint(tool, pending);
    }
    if (isDrawTool(tool)) {
      paintCommandPrompt(input.root, tool, pending);
    }
  };

  const commitDraw = (commit: DrawCommit | "pending" | "close-polygon" | null): void => {
    if (commit && commit !== "pending" && commit !== "close-polygon") {
      if (commit.type === "drawText" && !commit.text) {
        askShapeText("Text box", "", (text) => input.onDraw?.({ ...commit, text }));
        return;
      }
      if (commit.type === "drawCallout" && !commit.text) {
        askShapeText("Callout", "", (text) => input.onDraw?.({ ...commit, text }));
        return;
      }
      input.onDraw?.(commit);
      if (isDrawTool(tool)) {
        ensureDrawSession({
          sheetId: input.sheet.id,
          tool,
          circle: input.circleConstruction ?? "radius",
          arc: input.arcConstruction ?? "3point",
          stroke: input.stroke ?? defaultStroke(),
        });
      }
    }
    refreshDraw();
  };

  const askShapeText = (title: string, seed: string, onDone: (text: string) => void): void => {
    askShapeTextIn(input.root, title, seed, onDone);
  };

  input.desk.addEventListener("keydown", (event) => {
    if (event.key === "Shift") {
      shiftHeld = true;
    }
  });
  input.desk.addEventListener("keyup", (event) => {
    if (event.key === "Shift") {
      shiftHeld = false;
      if (isDrawTool(tool) && currentDrawSession()?.cursor) {
        resolveDrawPoint({
          cursor: currentDrawSession()!.cursor!,
          sheet: input.sheet,
          devices,
          zoom: input.zoom(),
          shift: false,
        });
        refreshDraw();
      }
    }
  });

  const hint = input.root.querySelector(".desk-hint");
  const setPickHint = (): void => {
    if (hint && !calibrate.session) {
      hint.textContent = pickHint(input.tool ?? "select", false);
    }
  };

  viewport.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    input.root.querySelector("[data-context-menu]")?.remove();
    const deviceHit = event.target instanceof Element ? event.target.closest("[data-device-id]") : null;
    const menu = document.createElement("div");
    menu.innerHTML = `<div class="context-menu" data-context-menu style="left:${event.clientX}px;top:${event.clientY}px">
      ${deviceHit instanceof HTMLElement && deviceHit.dataset.deviceId ? `<button type="button" data-context-action="block" data-device-id="${deviceHit.dataset.deviceId}">Resize this Block on this Sheet</button>` : ""}
      <button type="button" data-context-action="ratio">Resize everything on this Sheet by ratio</button>
    </div>`;
    const node = menu.firstElementChild;
    if (!(node instanceof HTMLElement)) {
      return;
    }
    document.body.append(node);
    node.querySelector<HTMLButtonElement>("[data-context-action='block']")?.addEventListener("click", () => {
      const deviceId = node.querySelector<HTMLElement>("[data-device-id]")?.dataset.deviceId;
      const device = input.sheet && deviceId ? null : null;
      void device;
      const found = deviceId;
      node.remove();
      if (found) {
        showResizeDialog("block", found);
      }
    });
    node.querySelector<HTMLButtonElement>("[data-context-action='ratio']")?.addEventListener("click", () => {
      node.remove();
      showResizeDialog("ratio");
    });
    const close = (next: Event): void => {
      if (next.target instanceof Node && node.contains(next.target)) {
        return;
      }
      node.remove();
      window.removeEventListener("pointerdown", close);
    };
    window.addEventListener("pointerdown", close);
  });

  const showResizeDialog = (kind: "block" | "ratio", deviceId?: string): void => {
    input.root.querySelector("[data-resize-dialog]")?.remove();
    const device = deviceId ? undefined : undefined;
    void device;
    const host = document.createElement("div");
    if (kind === "ratio") {
      host.innerHTML = `
        <div class="dialog-backdrop" data-resize-dialog>
          <div class="dialog" role="dialog" aria-modal="true">
            <h2>Resize this Sheet by ratio</h2>
            <p>Devices and Shapes scale. Title block, Notes, and Underlay stay put.</p>
            <label>Ratio <input data-resize-ratio value="2" inputmode="decimal" /></label>
            <div class="dialog-actions">
              <button type="button" data-resize-apply="ratio">Apply</button>
              <button type="button" class="secondary" data-resize-cancel>Cancel</button>
            </div>
          </div>
        </div>`;
    } else {
      host.innerHTML = `
        <div class="dialog-backdrop" data-resize-dialog>
          <div class="dialog" role="dialog" aria-modal="true">
            <h2>Resize this Block on this Sheet</h2>
            <p>Every drop of that Block on this Sheet changes size. New drops still use the Block default.</p>
            <div class="resize-fields">
              <label>Width (in) <input data-resize-width value="2" inputmode="decimal" /></label>
              <label>Height (in) <input data-resize-height value="2" inputmode="decimal" /></label>
            </div>
            <div class="dialog-actions">
              <button type="button" data-resize-apply="block">Apply</button>
              <button type="button" class="secondary" data-resize-cancel>Cancel</button>
            </div>
          </div>
        </div>`;
    }
    const dialog = host.firstElementChild;
    if (!(dialog instanceof HTMLElement)) {
      return;
    }
    document.body.append(dialog);
    dialog.querySelector("[data-resize-cancel]")?.addEventListener("click", () => dialog.remove());
    dialog.addEventListener("click", (click) => {
      if (click.target === dialog) {
        dialog.remove();
      }
    });
    dialog.querySelector("[data-resize-apply]")?.addEventListener("click", () => {
      if (kind === "ratio") {
        const field = dialog.querySelector<HTMLInputElement>("[data-resize-ratio]");
        input.onResizeRatio?.(Number(field?.value));
      } else if (deviceId) {
        const width = Number(dialog.querySelector<HTMLInputElement>("[data-resize-width]")?.value);
        const height = Number(dialog.querySelector<HTMLInputElement>("[data-resize-height]")?.value);
        input.onResizeBlock?.(deviceId, width, height);
      }
      dialog.remove();
    });
  };

  const applyDeviceResize = (event: PointerEvent): void => {
    if (!resizing) {
      return;
    }
    const zoom = input.zoom();
    const dx = (event.clientX - resizing.startX) / (PX_PER_IN * zoom);
    const dy = (event.clientY - resizing.startY) / (PX_PER_IN * zoom);
    const signX = resizing.handle.includes("e") ? 1 : resizing.handle.includes("w") ? -1 : 0;
    const signY = resizing.handle.includes("s") ? 1 : resizing.handle.includes("n") ? -1 : 0;
    const widthIn = Math.max(0.12, resizing.startW + dx * signX * 2);
    const heightIn = Math.max(0.12, resizing.startH + dy * signY * 2);
    const mark = input.desk.querySelector<HTMLElement>(`.device-mark[data-device-id="${CSS.escape(resizing.deviceId)}"]`);
    if (mark) {
      const cx = mark.offsetLeft + mark.offsetWidth / 2;
      const cy = mark.offsetTop + mark.offsetHeight / 2;
      mark.style.width = `${widthIn * PX_PER_IN}px`;
      mark.style.height = `${heightIn * PX_PER_IN}px`;
      mark.style.left = `${cx - (widthIn * PX_PER_IN) / 2}px`;
      mark.style.top = `${cy - (heightIn * PX_PER_IN) / 2}px`;
      mark.dataset.widthIn = String(widthIn);
      mark.dataset.heightIn = String(heightIn);
    }
    input.onResizeDevice?.(resizing.deviceId, widthIn, heightIn);
  };

  const endDeviceResize = (): void => {
    if (!resizing) {
      return;
    }
    resizing = null;
    window.removeEventListener("pointermove", applyDeviceResize);
    window.removeEventListener("pointerup", endDeviceResize);
    window.removeEventListener("pointercancel", endDeviceResize);
  };

  const beginDeviceResize = (event: PointerEvent): boolean => {
    const handle = event.target instanceof Element ? event.target.closest("[data-resize-handle]") : null;
    const deviceId = handle?.getAttribute("data-device-id");
    const corner = handle?.getAttribute("data-resize-handle");
    if (!handle || !deviceId || !corner || event.button !== 0) {
      return false;
    }
    const mark = input.desk.querySelector<HTMLElement>(`.device-mark[data-device-id="${CSS.escape(deviceId)}"]`);
    resizing = {
      deviceId,
      startW: Number(mark?.dataset.widthIn ?? "1"),
      startH: Number(mark?.dataset.heightIn ?? "1"),
      startX: event.clientX,
      startY: event.clientY,
      handle: corner,
    };
    window.addEventListener("pointermove", applyDeviceResize);
    window.addEventListener("pointerup", endDeviceResize);
    window.addEventListener("pointercancel", endDeviceResize);
    event.preventDefault();
    event.stopPropagation();
    return true;
  };
  viewport.addEventListener("pointerdown", beginDeviceResize, true);
  viewport.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) {
      return;
    }
    const liveCalibrate = calibrate.session?.sheetId === input.sheet.id ? calibrate.session : null;
    if (liveCalibrate && (liveCalibrate.step === "a" || liveCalibrate.step === "b")) {
      if (!input.sheet.viewport.underlay) {
        liveCalibrate.error = "Place an Underlay before you set Drawing Scale";
        refreshCalibrate();
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const point = pointFromEvent(event);
      if (liveCalibrate.step === "a") {
        liveCalibrate.a = point;
        liveCalibrate.step = "b";
        liveCalibrate.error = "";
      } else {
        liveCalibrate.b = point;
        liveCalibrate.step = "length";
        liveCalibrate.error = "";
      }
      refreshCalibrate();
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const bendHit = event.target instanceof Element ? event.target.closest("[data-bend-handle]") : null;
    if (
      bendHit instanceof Element &&
      bendHit.getAttribute("data-bend-handle") &&
      !calibrate.session &&
      (tool ?? "select") === "select"
    ) {
      bending = { shapeId: bendHit.getAttribute("data-bend-handle")! };
      viewport.setPointerCapture(event.pointerId);
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (isStreamTool(tool) && !calibrate.session && !input.pendingBlockId && !input.pendingMarkerNoteId) {
      const raw = pointFromEvent(event);
      const view = viewportBoxInches(input.sheet);
      if (raw.xIn < 0 || raw.yIn < 0 || raw.xIn > view.w || raw.yIn > view.h) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      ensureDrawSession({
        sheetId: input.sheet.id,
        tool,
        circle: input.circleConstruction ?? "radius",
        arc: input.arcConstruction ?? "3point",
        stroke: input.stroke ?? defaultStroke(),
      });
      streaming = true;
      addDrawPoint(raw);
      viewport.setPointerCapture(event.pointerId);
      event.preventDefault();
      event.stopPropagation();
      refreshDraw();
      return;
    }
    // Drag-out tools belong to `bindDrawGestures` now. Version 1's click-per-point
    // path stays only for the tools that genuinely need more than one press:
    // Polyline, Polygon, Arc, Callout and the three-point Circle.
    if (
      isClickDrawTool(tool) &&
      !drawsByDragOut(tool, input.circleConstruction ?? "radius") &&
      !calibrate.session &&
      !input.pendingBlockId &&
      !input.pendingMarkerNoteId
    ) {
      if (event.detail >= 2 && (tool === "polyline" || tool === "polygon" || tool === "wall")) {
        commitDraw(finishDraw());
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const raw = pointFromEvent(event);
      const view = viewportBoxInches(input.sheet);
      if (raw.xIn < 0 || raw.yIn < 0 || raw.xIn > view.w || raw.yIn > view.h) {
        event.preventDefault();
        event.stopPropagation();
        const hint = input.root.querySelector(".desk-hint");
        if (hint) {
          hint.textContent = "Draw in the Viewport";
        }
        return;
      }
      const resolved = resolveDrawPoint({
        cursor: raw,
        sheet: input.sheet,
        devices,
        zoom: input.zoom(),
        shift: shiftHeld || event.shiftKey,
      });
      commitDraw(addDrawPoint(resolved.point));
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (
      input.tool === "erase" &&
      !calibrate.session &&
      !input.pendingBlockId &&
      !input.pendingMarkerNoteId &&
      !(event.target instanceof Element && event.target.closest("[data-resize-handle]"))
    ) {
      const point = pointFromEvent(event);
      eraseSwipe = [point];
      viewport.setPointerCapture(event.pointerId);
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (
      input.tool === "trim" &&
      !calibrate.session &&
      !input.pendingBlockId &&
      !input.pendingMarkerNoteId
    ) {
      const point = pointFromEvent(event);
      event.preventDefault();
      event.stopPropagation();
      input.onTrimAt?.(point.xIn, point.yIn, input.zoom());
      return;
    }
    if (
      input.tool === "offset" &&
      !calibrate.session &&
      !input.pendingBlockId &&
      !input.pendingMarkerNoteId
    ) {
      const point = pointFromEvent(event);
      event.preventDefault();
      event.stopPropagation();
      const hint = input.root.querySelector(".desk-hint");
      if (!offsetTargetId) {
        const hit = topShapeUnderPointer({ shapes: input.sheet.shapes, point, zoom: input.zoom() });
        if (!hit || hit.geom.kind !== "line") {
          if (hint) {
            hint.textContent = "Offset · click a Line first";
          }
          return;
        }
        offsetTargetId = hit.id;
        if (hint) {
          hint.textContent = "Offset · click the side the copy sits on";
        }
        return;
      }
      const shapeId = offsetTargetId;
      offsetTargetId = null;
      input.onOffset?.(shapeId, point.xIn, point.yIn);
      return;
    }
    if (
      (input.tool === "fillet" ||
        input.tool === "chamfer" ||
        input.tool === "rotate" ||
        input.tool === "move" ||
        input.tool === "copy" ||
        input.tool === "scale" ||
        input.tool === "mirror" ||
        input.tool === "array") &&
      !calibrate.session &&
      !input.pendingBlockId &&
      !input.pendingMarkerNoteId
    ) {
      const point = pointFromEvent(event);
      event.preventDefault();
      event.stopPropagation();
      const hint = input.root.querySelector(".desk-hint");
      const hit = topShapeUnderPointer({ shapes: input.sheet.shapes, point, zoom: input.zoom() });
      if (input.tool === "move" || input.tool === "copy" || input.tool === "scale" || input.tool === "mirror" || input.tool === "rotate" || input.tool === "array") {
        if (!modifyFirst) {
          if (!hit || hit.geom.kind === "text" || hit.geom.kind === "callout") {
            if (hint) {
              hint.textContent = "Pick a shape";
            }
            return;
          }
          modifyFirst = hit.id;
          modifyShapeCenter = shapeCentre(hit);
          showModifyStep(input.root, input.tool);
          return;
        }
        if (!modifyCenter) {
          modifyCenter = point;
          showModifyStep(input.root, input.tool);
          return;
        }
        const shapeId = modifyFirst;
        const start = modifyCenter;
        const shapeCenter = modifyShapeCenter ?? start;
        resetModifyPick();
        if (input.tool === "rotate") {
          input.onRotateAbout?.(shapeId, -swingDeg(start, shapeCenter, point), start);
          return;
        }
        if (input.tool === "move") {
          input.onMoveShape?.(shapeId, point.xIn - start.xIn, point.yIn - start.yIn);
          return;
        }
        if (input.tool === "copy") {
          input.onCopyShape?.(shapeId, point.xIn - start.xIn, point.yIn - start.yIn);
          return;
        }
        if (input.tool === "mirror") {
          input.onMirrorShape?.(shapeId, start, point);
          return;
        }
        if (input.tool === "array") {
          const raw = input.root.querySelector<HTMLInputElement>("[data-command-number]")?.value ?? "";
          const count = raw.trim() === "" ? 3 : Math.round(Number(raw));
          input.onArrayShape?.(shapeId, point.xIn - start.xIn, point.yIn - start.yIn, count);
          return;
        }
        const base = Math.hypot(shapeCenter.xIn - start.xIn, shapeCenter.yIn - start.yIn);
        const next = Math.hypot(point.xIn - start.xIn, point.yIn - start.yIn);
        if (base < 1e-4) {
          return;
        }
        input.onScaleShape?.(shapeId, next / base, start);
        return;
      }
      if (!hit || hit.geom.kind !== "line") {
        if (hint) {
          hint.textContent = input.tool === "fillet" ? "Fillet · pick a line" : "Chamfer · pick a line";
        }
        return;
      }
      if (!modifyFirst) {
        modifyFirst = hit.id;
        showModifyStep(input.root, input.tool);
        return;
      }
      if (hit.id === modifyFirst) {
        if (hint) {
          hint.textContent = "Pick the other line";
        }
        return;
      }
      modifySecond = hit.id;
      showModifyStep(input.root, input.tool);
      return;
    }
    const textHit = event.target instanceof Element ? event.target.closest("[data-text-shape]") : null;
    if (textHit instanceof HTMLElement && textHit.dataset.textShape && event.detail >= 2 && (input.tool ?? "select") === "select") {
      const shape = input.sheet.shapes.find((item) => item.id === textHit.dataset.textShape);
      if (shape && (shape.geom.kind === "text" || shape.geom.kind === "callout")) {
        event.preventDefault();
        event.stopPropagation();
        askShapeText(shape.geom.kind === "callout" ? "Edit Callout" : "Edit text box", shape.geom.text, (text) => {
          input.onEditShapeText?.(shape.id, text);
        });
        return;
      }
    }
    if (input.pendingBlockId && input.onDropDevice && !calibrate.session) {
      const pendingHit = event.target instanceof Element ? event.target.closest("[data-device-id]") : null;
      const existing = pendingHit ?? deviceMarkAt(event.clientX, event.clientY);
      if (existing instanceof HTMLElement && existing.dataset.deviceId) {
        event.preventDefault();
        event.stopPropagation();
        input.onSelectItems?.([{ kind: "device", id: existing.dataset.deviceId }]);
        return;
      }
      const point = viewportInchesFromClient(
        viewport,
        input.zoom(),
        event.clientX,
        event.clientY,
        viewportBoxInches(input.sheet),
      );
      event.preventDefault();
      event.stopPropagation();
      input.onDropDevice(input.pendingBlockId, point.xIn, point.yIn);
      return;
    }
    if (input.pendingMarkerNoteId && input.onDropMarker && !calibrate.session) {
      const point = pointFromEvent(event);
      event.preventDefault();
      event.stopPropagation();
      input.onDropMarker(input.pendingMarkerNoteId, point.xIn, point.yIn, input.pendingMarkerPuff === true);
      return;
    }
    const markerHit = event.target instanceof Element ? event.target.closest("[data-marker-id]") : null;
    if (markerHit instanceof HTMLElement && markerHit.dataset.markerId) {
      event.preventDefault();
      event.stopPropagation();
      input.onSelectMarker?.(markerHit.dataset.markerId);
      return;
    }
    const textSelect = event.target instanceof Element ? event.target.closest("[data-text-shape]") : null;
    if (textSelect instanceof HTMLElement && textSelect.dataset.textShape && (input.tool ?? "select") === "select") {
      event.preventDefault();
      event.stopPropagation();
      input.onSelectItems?.([{ kind: "shape", id: textSelect.dataset.textShape }]);
      return;
    }
    const shapeHit = event.target instanceof Element ? event.target.closest("[data-shape-id]") : null;
    const shapeId = shapeHit instanceof Element ? shapeHit.getAttribute("data-shape-id") : null;
    if (shapeId && (input.tool ?? "select") === "select") {
      event.preventDefault();
      event.stopPropagation();
      input.onSelectItems?.([{ kind: "shape", id: shapeId }]);
      return;
    }
    const fromTarget = event.target instanceof Element ? event.target.closest("[data-device-id]") : null;
    const deviceHit = fromTarget ?? deviceMarkAt(event.clientX, event.clientY);
    if (deviceHit instanceof HTMLElement && deviceHit.dataset.deviceId) {
      event.preventDefault();
      event.stopPropagation();
      input.onSelectItems?.([{ kind: "device", id: deviceHit.dataset.deviceId }]);
      return;
    }
    if (input.desk.classList.contains("space-pan") || input.desk.classList.contains("is-panning")) {
      return;
    }
    // Picking by drag belongs to `bindShapeEditing`: one drag is one marquee,
    // with Shift and Alt, instead of version 1's corner-click-corner-click.
    if (input.focus !== "viewport") {
      return;
    }
    if (event.target instanceof Element && event.target.closest(".viewport-tools, .calibrate-form, .sheet-tools")) {
      return;
    }
    if (input.desk.classList.contains("space-pan") || input.desk.classList.contains("is-panning")) {
      return;
    }
    if (!(event.target instanceof Element) || !event.target.closest("[data-device-id], [data-marker-id], [data-underlay]")) {
      input.onSelectDevice?.(null);
      input.onSelectMarker?.(null);
    }
    const session = calibrate.session?.sheetId === input.sheet.id ? calibrate.session : null;
    if (session && (session.step === "a" || session.step === "b")) {
      if (!input.sheet.viewport.underlay) {
        session.error = "Place an Underlay before you set Drawing Scale";
        refreshCalibrate();
        return;
      }
      const point = pointFromEvent(event);
      if (session.step === "a") {
        session.a = point;
        session.step = "b";
        session.error = "";
      } else {
        session.b = point;
        session.step = "length";
        session.error = "";
      }
      event.preventDefault();
      event.stopPropagation();
      paintOverlay();
      paintHint();
      repaintCalibrateForm(calibrateForm);
      return;
    }
    if (!input.sheet.viewport.underlay) {
      return;
    }
    if (isLayerLocked(input.sheet.layerStates, input.sheet.viewport.underlay.layerId)) {
      return;
    }
    if (!(event.target instanceof Element) || !event.target.closest("[data-underlay]")) {
      return;
    }
    const graphic = placed();
    if (!graphic) {
      return;
    }
    nudging = true;
    startX = event.clientX;
    startY = event.clientY;
    originX = input.sheet.viewport.underlay.placement.xIn;
    originY = input.sheet.viewport.underlay.placement.yIn;
    liveX = originX;
    liveY = originY;
    graphic.classList.add("is-nudging");
    viewport.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopPropagation();
  });

  viewport.addEventListener("pointermove", (event) => {
    if (bending) {
      const liveBend = bending;
      const point = pointFromEvent(event);
      const handle = input.desk.querySelector<SVGCircleElement>(`[data-bend-handle="${CSS.escape(liveBend.shapeId)}"]`);
      if (handle) {
        handle.setAttribute("cx", String(point.xIn * PX_PER_IN));
        handle.setAttribute("cy", String(point.yIn * PX_PER_IN));
      }
      const shape = input.sheet.shapes.find((item) => item.id === liveBend.shapeId);
      const group = input.desk.querySelector(`[data-shape-id="${CSS.escape(liveBend.shapeId)}"]`);
      if (shape && group && (shape.geom.kind === "line" || shape.geom.kind === "arrow")) {
        const d = `M${shape.geom.a.xIn * PX_PER_IN} ${shape.geom.a.yIn * PX_PER_IN} L${point.xIn * PX_PER_IN} ${point.yIn * PX_PER_IN} L${shape.geom.b.xIn * PX_PER_IN} ${shape.geom.b.yIn * PX_PER_IN}`;
        group.querySelectorAll("path").forEach((path) => path.setAttribute("d", d));
      }
      return;
    }
    if (streaming && isStreamTool(tool) && !calibrate.session) {
      appendStreamPoint(pointFromEvent(event));
      refreshDraw();
      return;
    }
    if (eraseSwipe) {
      eraseSwipe = [...eraseSwipe, pointFromEvent(event)];
      return;
    }
    if (isClickDrawTool(tool) && !calibrate.session) {
      resolveDrawPoint({
        cursor: pointFromEvent(event),
        sheet: input.sheet,
        devices,
        zoom: input.zoom(),
        shift: shiftHeld || event.shiftKey,
      });
      refreshDraw();
      return;
    }
    if (resizing) {
      const zoom = input.zoom();
      const dx = (event.clientX - resizing.startX) / (PX_PER_IN * zoom);
      const dy = (event.clientY - resizing.startY) / (PX_PER_IN * zoom);
      const signX = resizing.handle.includes("e") ? 1 : resizing.handle.includes("w") ? -1 : 0;
      const signY = resizing.handle.includes("s") ? 1 : resizing.handle.includes("n") ? -1 : 0;
      const widthIn = Math.max(0.12, resizing.startW + dx * signX * 2);
      const heightIn = Math.max(0.12, resizing.startH + dy * signY * 2);
      const mark = input.desk.querySelector<HTMLElement>(`.device-mark[data-device-id="${CSS.escape(resizing.deviceId)}"]`);
      if (mark) {
        const cx = mark.offsetLeft + mark.offsetWidth / 2;
        const cy = mark.offsetTop + mark.offsetHeight / 2;
        mark.style.width = `${widthIn * PX_PER_IN}px`;
        mark.style.height = `${heightIn * PX_PER_IN}px`;
        mark.style.left = `${cx - (widthIn * PX_PER_IN) / 2}px`;
        mark.style.top = `${cy - (heightIn * PX_PER_IN) / 2}px`;
        mark.dataset.widthIn = String(widthIn);
        mark.dataset.heightIn = String(heightIn);
      }
      input.onResizeDevice?.(resizing.deviceId, widthIn, heightIn);
      return;
    }
    if (!nudging) {
      return;
    }
    const graphic = placed();
    if (!graphic) {
      return;
    }
    const zoom = input.zoom();
    liveX = originX + (event.clientX - startX) / (PX_PER_IN * zoom);
    liveY = originY + (event.clientY - startY) / (PX_PER_IN * zoom);
    graphic.style.left = `${liveX * PX_PER_IN}px`;
    graphic.style.top = `${liveY * PX_PER_IN}px`;
    input.onNudgeUnderlay?.(liveX, liveY);
  });

  const endNudge = (event?: PointerEvent): void => {
    if (streaming) {
      streaming = false;
      commitDraw(finishDraw());
      return;
    }
    if (eraseSwipe) {
      const path = eraseSwipe;
      eraseSwipe = null;
      if (path.length >= 2) {
        const travel = Math.hypot(path[path.length - 1]!.xIn - path[0]!.xIn, path[path.length - 1]!.yIn - path[0]!.yIn);
        if (travel > 0.08) {
          input.onPartialErase?.(path);
          return;
        }
      }
      const start = path[0];
      if (start) {
        input.onEraseAt?.(start.xIn, start.yIn);
      }
      return;
    }
    if (bending && event) {
      const point = pointFromEvent(event);
      input.onBendShape?.(bending.shapeId, point);
      bending = null;
      return;
    }
    if (resizing) {
      resizing = null;
      return;
    }
    if (!nudging) {
      return;
    }
    nudging = false;
    placed()?.classList.remove("is-nudging");
    input.onNudgeUnderlay?.(liveX, liveY);
  };
  viewport.addEventListener("pointerup", (event) => endNudge(event));
  viewport.addEventListener("pointercancel", (event) => endNudge(event));
}

/**
 * Drag-out drawing, bound the way spec 4.4 asks for it.
 *
 * `pointerdown` runs in the capture phase so this router decides the gesture
 * before version 1's click-click branch sees it, and `pointermove`,
 * `pointerup` and `pointercancel` live on `window`, filtered by `pointerId`.
 * That is the structural detail that matters: the drag survives leaving the
 * paper, leaving the rails and leaving the browser viewport, and a release over
 * browser chrome commits rather than stranding a preview (item 27).
 *
 * Every decision is delegated to the pure state machine in `draw-ui.ts`, so the
 * gates and the cancel paths are tested without a DOM.
 */
export function bindDrawGestures(input: {
  viewport: HTMLElement;
  /** Where the Text prompt is mounted. */
  root: HTMLElement;
  sheet: Sheet;
  zoom: () => number;
  tool: DeskTool;
  document?: PlotDocument;
  circleConstruction?: CircleConstruction;
  arcConstruction?: ArcConstruction;
  stroke?: StrokeStyle;
  overlay?: SVGSVGElement | null;
  onDraw?: (commit: DrawCommit) => void;
  onReleaseTool?: () => void;
}): () => void {
  const tool = input.tool;
  if (!isDrawTool(tool) || !isDragOutTool(tool)) {
    return () => {};
  }
  const devices = input.document?.devices ?? [];
  const view = viewportBoxInches(input.sheet);
  let active: number | null = null;

  const arm = (): void => {
    ensureDrawSession({
      sheetId: input.sheet.id,
      tool,
      circle: input.circleConstruction ?? "radius",
      arc: input.arcConstruction ?? "3point",
      stroke: input.stroke ?? defaultStroke(),
    });
  };

  const repaint = (): void => {
    if (input.overlay) {
      paintDrawOverlay(input.overlay, input.sheet, currentDrawSession(), input.zoom());
    }
    // The prompt and the Distance pill follow the waiting point between paints.
    paintCommandPrompt(input.root, tool, currentDrawSession()?.points.length ?? 0);
  };

  const pointFrom = (event: PointerEvent): ScalePoint =>
    viewportInchesFromClient(input.viewport, input.zoom(), event.clientX, event.clientY);

  /** Snap first, then the locked 15 degree Shift constraint. Both are Plot's. */
  const resolve = (event: PointerEvent): ScalePoint => {
    const raw = pointFrom(event);
    return resolveDrawPoint({ cursor: raw, sheet: input.sheet, devices, zoom: input.zoom(), shift: event.shiftKey }).point;
  };

  const onMove = (event: PointerEvent): void => {
    if (active === null || event.pointerId !== active) {
      return;
    }
    if (event.buttons === 0) {
      finish(event);
      return;
    }
    updateDragOut({ pointerId: active, point: resolve(event) });
    repaint();
  };

  const finish = (event: PointerEvent): void => {
    if (active === null || event.pointerId !== active) {
      return;
    }
    const pointerId = active;
    active = null;
    detach();
    const commit = commitDragOut({ pointerId, point: resolve(event), zoom: input.zoom() });
    if (commit && commit.type === "drawText" && !commit.text) {
      // A Text box drawn by drag still has to be told what it says.
      askShapeTextIn(input.root, "Text box", "", (text) => input.onDraw?.({ ...commit, text }));
    } else if (commit) {
      input.onDraw?.(commit);
    }
    // Sticky either way: a too-short gesture leaves the tool armed. Spec 4.4.6.
    arm();
    repaint();
  };

  const abandon = (): void => {
    active = null;
    detach();
    cancelDragOut();
    arm();
    repaint();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") {
      return;
    }
    // Spec 4.1 -- Esc cancels what is in flight first, and releases the tool on
    // the next press.
    if (active !== null || currentDragOut() || hasWaitingPoint()) {
      event.preventDefault();
      event.stopPropagation();
      abandon();
      return;
    }
    input.onReleaseTool?.();
  };

  const attach = (): void => {
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", abandon);
  };

  const detach = (): void => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", finish);
    window.removeEventListener("pointercancel", abandon);
  };

  const onDown = (event: PointerEvent): void => {
    if (event.button !== 0 || calibrate.session) {
      return;
    }
    const raw = pointFrom(event);
    if (raw.xIn < 0 || raw.yIn < 0 || raw.xIn > view.w || raw.yIn > view.h) {
      return;
    }
    arm();
    if (!beginDragOut({ pointerId: event.pointerId, point: resolve(event) })) {
      return;
    }
    active = event.pointerId;
    attach();
    event.preventDefault();
    event.stopPropagation();
    repaint();
  };

  /**
   * Before the first press Rayon already shows where a point would land: the
   * snap glyph under the crosshair. Hovering arms an empty draft so the overlay
   * can paint it; nothing is drawn until he presses.
   */
  const onHover = (event: PointerEvent): void => {
    if (active !== null || event.buttons !== 0 || calibrate.session || event.pointerType === "touch") {
      return;
    }
    arm();
    resolve(event);
    repaint();
  };

  input.viewport.addEventListener("pointerdown", onDown, true);
  input.viewport.addEventListener("pointermove", onHover);
  window.addEventListener("keydown", onKeyDown, true);
  return () => {
    detach();
    input.viewport.removeEventListener("pointerdown", onDown, true);
    input.viewport.removeEventListener("pointermove", onHover);
    window.removeEventListener("keydown", onKeyDown, true);
  };
}

/**
 * The Text and Callout prompt. Both draw paths need it -- the click-per-point one
 * in `bindUnderlay` and the drag-out one in `bindDrawGestures` -- so it lives out
 * here rather than inside either.
 */
function askShapeTextIn(root: HTMLElement, title: string, seed: string, onDone: (text: string) => void): void {
  root.querySelector("[data-shape-text-dialog]")?.remove();
  const dialog = document.createElement("div");
  dialog.innerHTML = `
    <div class="dialog-backdrop" data-shape-text-dialog>
      <div class="dialog" role="dialog" aria-modal="true">
        <h2>${title}</h2>
        <p>Free text in the Viewport. This is not a numbered Note.</p>
        <label>Text
          <textarea data-shape-text-field rows="4">${seed.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</textarea>
        </label>
        <div class="dialog-actions">
          <button type="button" data-shape-text-apply>Place</button>
          <button type="button" class="secondary" data-shape-text-cancel>Cancel</button>
        </div>
      </div>
    </div>`;
  const node = dialog.firstElementChild;
  if (!(node instanceof HTMLElement)) {
    return;
  }
  root.append(node);
  const field = node.querySelector<HTMLTextAreaElement>("[data-shape-text-field]");
  field?.focus();
  const close = (): void => node.remove();
  node.querySelector("[data-shape-text-apply]")?.addEventListener("click", () => {
    const text = field?.value ?? "";
    close();
    onDone(text);
  });
  node.querySelector("[data-shape-text-cancel]")?.addEventListener("click", () => close());
  node.addEventListener("click", (event) => {
    if (event.target === node) {
      close();
    }
  });
  field?.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  });
}

/** A live drag frame writes with `skip`; the release writes with `normal`. Spec 8. */
export type EditPolicy = "skip" | "normal";

type EditDrag =
  | {
      kind: "move";
      ids: string[];
      start: ScalePoint;
      moved: boolean;
      /** Where the press landed, and how much travel has been written so far. */
      origin: ScalePoint;
      applied: { dx: number; dy: number };
      /** The pick's box at the press, and everything else it can line up with. */
      box: Box | null;
      targets: Box[];
    }
  | { kind: "resize"; id: string; handle: HandleId; box: Box }
  | { kind: "rotate"; id: string; centre: ScalePoint; from: number }
  | { kind: "endpoint"; id: string; end: ShapeEnd }
  | { kind: "bend"; id: string }
  | { kind: "marquee"; start: ScalePoint; live: boolean; shiftKey: boolean; altKey: boolean };

/**
 * Selection and editing: move, resize, rotate, endpoint drag, bend, marquee and
 * keyboard nudge. Version 1 had none of these (AUDIT SH-2, SH-3, SH-14).
 *
 * One gesture is one undo step: every live frame reports `skip` and only the
 * release reports `normal`, which is spec 8's granularity rule and item 30.
 */
export function bindShapeEditing(input: {
  viewport: HTMLElement;
  overlay?: SVGSVGElement | null;
  sheet: Sheet;
  zoom: () => number;
  tool: DeskTool;
  document?: PlotDocument;
  /** True when the next press on the paper places a Block or a Marker he picked. */
  pendingPlacement?: boolean;
  onSelectItems?: (items: readonly PickItem[]) => void;
  onMoveShapes?: (ids: readonly string[], dxIn: number, dyIn: number, policy: EditPolicy) => void;
  onResizeShape?: (id: string, box: Box, policy: EditPolicy) => void;
  onRotateShape?: (id: string, deg: number, policy: EditPolicy) => void;
  onSetShapeEnd?: (id: string, end: ShapeEnd, point: ScalePoint, policy: EditPolicy) => void;
  onBendShape?: (id: string, mid: ScalePoint | null, policy: EditPolicy) => void;
  onDeleteShapes?: (ids: readonly string[]) => void;
  /**
   * Spec 5.4 gives `Esc` an in-flight marquee to cancel, and a drag deserves the
   * same. Live frames are written to the document rather than transformed on
   * screen, so putting a cancelled drag back means putting the document back:
   * `onEditStart` is where whoever owns it takes a copy, `onEditCancel` is where
   * that copy goes back, and `onEditEnd` says the pointer has let go, whichever
   * way the gesture ended.
   */
  onEditStart?: () => void;
  onEditCancel?: () => void;
  onEditEnd?: () => void;
}): () => void {
  if ((input.tool ?? "select") !== "select") {
    return () => {};
  }
  const devices = input.document?.devices ?? [];
  const groups = input.document?.groups ?? [];
  let drag: EditDrag | null = null;
  let pointerId: number | null = null;

  const selected = (): PickItem[] =>
    input.document ? selectionItems(input.document.selection) : [];

  const shapeIdsSelected = (): string[] =>
    selected()
      .filter((item) => item.kind === "shape")
      .map((item) => item.id)
      .filter((id) => {
        const shape = input.sheet.shapes.find((entry) => entry.id === id);
        return shape ? !isLayerLocked(input.sheet.layerStates, shape.layerId) : false;
      });

  const pointFrom = (event: PointerEvent): ScalePoint =>
    viewportInchesFromClient(input.viewport, input.zoom(), event.clientX, event.clientY);

  const snapped = (event: PointerEvent): ScalePoint =>
    resolveDrawPoint({ cursor: pointFrom(event), sheet: input.sheet, devices, zoom: input.zoom(), shift: event.shiftKey }).point;

  /**
   * The middle of a hollow Shape, picked in geometry rather than by the DOM: the
   * fat hit target is a stroke, so nothing is painted across a rectangle's inside
   * for a press to land on. `interiorShapeUnderPointer` holds the rule.
   */
  const interiorPick = (point: ScalePoint): string | null => {
    const visible = input.sheet.shapes.filter(
      (shape) => !isLayerHidden(input.sheet.layerStates, shape.layerId) && !isLayerLocked(input.sheet.layerStates, shape.layerId),
    );
    return interiorShapeUnderPointer({ shapes: visible, point, zoom: input.zoom() })?.id ?? null;
  };

  /**
   * Spec 87 puts snap on new points -- an endpoint, a bend, a resized corner --
   * so that they land on our work. A body move and a turn are not new points:
   * they read the travel of the pointer, and letting the cursor jump to a nearby
   * endpoint there sent the whole shape with it.
   */
  const pointFor = (kind: string, event: PointerEvent): ScalePoint =>
    kind === "marquee" || kind === "move" || kind === "rotate" ? pointFrom(event) : snapped(event);

  const shapeOf = (id: string) => input.sheet.shapes.find((shape) => shape.id === id) ?? null;

  /** Screen px per overlay user unit: the sheet camera times the plan camera. */
  const screenScale = (): number => {
    // The plan's box on screen over its box in layout: both cameras at once.
    const world = input.viewport.querySelector<HTMLElement>("[data-viewport-world]");
    const painted = world?.getBoundingClientRect().width ?? 0;
    return world && world.offsetWidth > 0 && painted > 0 ? painted / world.offsetWidth : input.zoom();
  };

  const paintMarquee = (start: ScalePoint, current: ScalePoint | null): void => {
    if (input.overlay) {
      paintPickOverlay(
        input.overlay,
        input.sheet,
        current ? { kind: "rect", x0: start.xIn, y0: start.yIn, x1: current.xIn, y1: current.yIn } : null,
        screenScale(),
      );
    }
    // Rayon pre-highlights what the window or crossing would pick, live.
    if (!current) {
      markPrehighlight(input.viewport, null);
      return;
    }
    const would = pickByMarquee({ sheet: input.sheet, devices, groups, x0: start.xIn, y0: start.yIn, x1: current.xIn, y1: current.yIn });
    markPrehighlight(input.viewport, would.items);
  };

  const paintGuides = (lines: readonly GuideLine[]): void => {
    if (!input.overlay) {
      return;
    }
    if (lines.length === 0) {
      input.overlay.replaceChildren();
      return;
    }
    const view = viewportBoxInches(input.sheet);
    input.overlay.setAttribute("viewBox", `0 0 ${view.w * PX_PER_IN} ${view.h * PX_PER_IN}`);
    input.overlay.innerHTML = guidesSvg(lines, screenScale());
  };

  /** Everything on this Sheet a moving pick can line up with, as boxes. */
  const guideTargets = (ids: readonly string[]): Box[] => {
    const moving = new Set(ids);
    const shapes = input.sheet.shapes
      .filter((shape) => !moving.has(shape.id) && !isLayerHidden(input.sheet.layerStates, shape.layerId))
      .map((shape) => shapeBox(shape));
    const placed = devices
      .map((device) => device.placement)
      .filter((placement) => placement.kind === "placed" && placement.sheetId === input.sheet.id)
      .map((placement) => deviceBox(placement as { xIn: number; yIn: number; widthIn: number; heightIn: number }));
    return [...shapes, ...placed];
  };

  const unionBox = (ids: readonly string[]): Box | null => {
    const boxes = ids.map((id) => shapeOf(id)).filter((shape): shape is Shape => shape !== null).map((shape) => shapeBox(shape));
    if (boxes.length === 0) {
      return null;
    }
    const x0 = Math.min(...boxes.map((box) => box.xIn));
    const y0 = Math.min(...boxes.map((box) => box.yIn));
    const x1 = Math.max(...boxes.map((box) => box.xIn + box.widthIn));
    const y1 = Math.max(...boxes.map((box) => box.yIn + box.heightIn));
    return { xIn: x0, yIn: y0, widthIn: x1 - x0, heightIn: y1 - y0 };
  };

  const onMove = (event: PointerEvent): void => {
    if (!drag || pointerId === null || event.pointerId !== pointerId) {
      return;
    }
    if (!input.viewport.isConnected) {
      // Something repainted the whole desk under this drag. This Viewport is off
      // the page now, so every screen-to-paper sum it can do is wrong. Drop the
      // gesture instead of writing nonsense into the document.
      abandon();
      return;
    }
    const point = pointFor(drag.kind, event);
    if (drag.kind === "marquee") {
      if (!drag.live && !movedFarEnough(input.zoom(), drag.start, point, MARQUEE_DRAG_PX)) {
        return;
      }
      drag.live = true;
      paintMarquee(drag.start, point);
      return;
    }
    if (drag.kind === "move") {
      if (!drag.moved && !movedFarEnough(input.zoom(), drag.start, point)) {
        return;
      }
      drag.moved = true;
      // Rayon's smart guides: the travel is pulled onto the nearest alignment
      // with the rest of the Sheet, and the magenta guides say which. Alt skips.
      let dx = point.xIn - drag.origin.xIn;
      let dy = point.yIn - drag.origin.yIn;
      let lines: readonly GuideLine[] = [];
      if (drag.box && !event.altKey) {
        const moving = { ...drag.box, xIn: drag.box.xIn + dx, yIn: drag.box.yIn + dy };
        const guide = alignGuides(moving, drag.targets, GUIDE_PULL_PX / (PX_PER_IN * screenScale()));
        dx += guide.dx;
        dy += guide.dy;
        lines = guide.lines;
      }
      paintGuides(lines);
      input.onMoveShapes?.(drag.ids, dx - drag.applied.dx, dy - drag.applied.dy, "skip");
      drag.applied = { dx, dy };
      drag.start = point;
      return;
    }
    if (drag.kind === "resize") {
      input.onResizeShape?.(drag.id, resizedBox({ handle: drag.handle, box: drag.box, pointer: point, shiftKey: event.shiftKey }), "skip");
      return;
    }
    if (drag.kind === "rotate") {
      input.onRotateShape?.(drag.id, turnOf(drag, point, event.shiftKey), "skip");
      drag.from = rotationDeg(drag.centre, point);
      return;
    }
    if (drag.kind === "endpoint") {
      input.onSetShapeEnd?.(drag.id, drag.end, point, "skip");
      return;
    }
    input.onBendShape?.(drag.id, point, "skip");
  };

  const turnOf = (state: { centre: ScalePoint; from: number }, point: ScalePoint, shiftKey: boolean): number => {
    const raw = rotationDeg(state.centre, point) - state.from;
    // Spec 5.5 -- Shift soft-snaps to 15 degrees within 3, and passes the raw
    // angle through outside that window.
    return shiftKey ? softSnapAngleDeg(raw) : raw;
  };

  const finish = (event: PointerEvent): void => {
    if (!drag || pointerId === null || event.pointerId !== pointerId) {
      return;
    }
    const state = drag;
    drag = null;
    pointerId = null;
    detach();
    input.onEditEnd?.();
    const point = pointFor(state.kind, event);
    if (state.kind === "marquee") {
      paintMarquee(state.start, null);
      if (!state.live) {
        // A press on bare paper clears the selection, but only if there was one.
        // Reporting an empty selection as a change repaints the desk on every
        // stray press, and a press that straddles a repaint fires no `click`.
        if (selected().length > 0) {
          input.onSelectItems?.([]);
        }
        return;
      }
      const picked = pickByMarquee({
        sheet: input.sheet,
        devices,
        groups,
        existing: selected(),
        modifiers: { shiftKey: state.shiftKey, altKey: state.altKey },
        x0: state.start.xIn,
        y0: state.start.yIn,
        x1: point.xIn,
        y1: point.yIn,
      });
      input.onSelectItems?.(picked.items);
      return;
    }
    if (state.kind === "move") {
      paintGuides([]);
      if (state.moved) {
        input.onMoveShapes?.(state.ids, 0, 0, "normal");
      }
      return;
    }
    if (state.kind === "resize") {
      input.onResizeShape?.(state.id, resizedBox({ handle: state.handle, box: state.box, pointer: point, shiftKey: event.shiftKey }), "normal");
      return;
    }
    if (state.kind === "rotate") {
      input.onRotateShape?.(state.id, 0, "normal");
      return;
    }
    if (state.kind === "endpoint") {
      input.onSetShapeEnd?.(state.id, state.end, point, "normal");
      return;
    }
    const shape = shapeOf(state.id);
    // Spec 5.5 -- a release within 10 screen px of the straight baseline clears
    // the bend, silently.
    const straight =
      shape && (shape.geom.kind === "line" || shape.geom.kind === "arrow")
        ? snapStraight(shape.geom.a, shape.geom.b, point, input.zoom())
        : null;
    input.onBendShape?.(state.id, straight === null ? point : null, "normal");
  };

  const abandon = (): void => {
    if (drag?.kind === "marquee") {
      paintMarquee(drag.start, null);
    } else if (drag) {
      paintGuides([]);
      input.onEditCancel?.();
    }
    const had = drag !== null;
    drag = null;
    pointerId = null;
    detach();
    if (had) {
      input.onEditEnd?.();
    }
  };

  const attach = (): void => {
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", abandon);
  };

  const detach = (): void => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", finish);
    window.removeEventListener("pointercancel", abandon);
  };

  const onDown = (event: PointerEvent): void => {
    if (event.button !== 0 || calibrate.session) {
      return;
    }
    // Select owns moving and the marquee. Erase, Trim, Offset, and the draw
    // tools own the same press, and this capture listener must not swallow it.
    if ((input.tool ?? "select") !== "select") {
      return;
    }
    if (input.pendingPlacement === true) {
      // He has a Block or a Marker on the end of the pointer, and this press is
      // where it goes -- even if it lands on a Shape. Selecting or dragging that
      // Shape instead swallows the press the placement needs.
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("[data-resize-handle]")) {
      return;
    }
    const handle = target?.closest("[data-handle]");
    const point = pointFrom(event);
    if (handle instanceof Element) {
      const id = handle.getAttribute("data-handle-shape");
      const which = handle.getAttribute("data-handle") as HandleId | null;
      const shape = id ? shapeOf(id) : null;
      // A press inside the body is a move even when the rotate handle is over it.
      // `grabForPress` owns that rule and says why.
      const grab = shape ? grabForPress({ handle: which, box: shapeBox(shape), point }) : "handle";
      if (id && which && shape && grab === "handle" && !isLayerLocked(input.sheet.layerStates, shape.layerId)) {
        drag = dragForHandle(which, id, shapeBox(shape), point);
        pointerId = event.pointerId;
        input.onEditStart?.();
        attach();
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    }
    const body = target?.closest("[data-shape-id]");
    // A Device, a Marker and the chrome keep their own presses. An Underlay does
    // not: it is the paper under the work, and picking the Shape he drew on top of
    // it beats nudging it.
    const owned = target?.closest("[data-device-id], [data-marker-id], .viewport-tools, .sheet-tools, .notes-frame") ?? null;
    const bodyId =
      (body instanceof Element ? body.getAttribute("data-shape-id") : null) ?? (owned ? null : interiorPick(point));
    if (bodyId) {
      const shape = shapeOf(bodyId);
      const already = selected().some((item) => item.kind === "shape" && item.id === bodyId);
      const next = event.shiftKey ? togglePick(selected(), { kind: "shape", id: bodyId }) : already ? selected() : [{ kind: "shape" as const, id: bodyId }];
      // The drag is armed before the selection is reported, because reporting it
      // repaints the desk, and whoever repaints has to know a pointer is already
      // holding this one. A full repaint under a live drag hands the rest of the
      // gesture a desk that is no longer on the page, and its arithmetic then
      // reads a viewport at 0,0 and a zoom from before the repaint.
      if (shape && !isLayerLocked(input.sheet.layerStates, shape.layerId)) {
        const ids = next.filter((item) => item.kind === "shape").map((item) => item.id);
        drag = {
          kind: "move",
          ids,
          start: point,
          moved: false,
          origin: point,
          applied: { dx: 0, dy: 0 },
          box: unionBox(ids),
          targets: guideTargets(ids),
        };
        pointerId = event.pointerId;
        input.onEditStart?.();
        attach();
      }
      if (!event.shiftKey && drag) {
        // Under a live drag only the Shape layers repaint, so the Device frame
        // from the last pick would ride along until release. Drop it now.
        input.viewport.querySelectorAll(".device-mark.is-selected").forEach((mark) => mark.classList.remove("is-selected"));
        input.viewport.querySelector("[data-resize-layer]")?.replaceChildren();
      }
      input.onSelectItems?.(expandGroups(groups.filter((group) => group.sheetId === input.sheet.id), next));
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (target?.closest("[data-device-id], [data-marker-id], [data-underlay], [data-viewport-empty], .viewport-tools, .sheet-tools, .notes-frame")) {
      return;
    }
    // The second click of a double-click is how he enters Viewport mode. A
    // marquee here would eat that gesture.
    if (event.detail >= 2) {
      return;
    }
    drag = { kind: "marquee", start: point, live: false, shiftKey: event.shiftKey, altKey: event.altKey };
    pointerId = event.pointerId;
    attach();
  };

  const dragForHandle = (which: HandleId, id: string, box: Box, press: ScalePoint): EditDrag => {
    if (which === "mtr") {
      // The turn zones sit off every corner, so the turn is measured from where
      // the press landed, not from a fixed arm above the top edge.
      const centre = { xIn: box.xIn + box.widthIn / 2, yIn: box.yIn + box.heightIn / 2 };
      return { kind: "rotate", id, centre, from: rotationDeg(centre, press) };
    }
    if (which === "p1" || which === "p2") {
      return { kind: "endpoint", id, end: which === "p1" ? "a" : "b" };
    }
    if (which === "bend") {
      return { kind: "bend", id };
    }
    return { kind: "resize", id, handle: which, box };
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (isTextEntryTarget(event.target)) {
      return;
    }
    if (event.key === "Escape" && drag) {
      event.preventDefault();
      abandon();
      return;
    }
    const ids = shapeIdsSelected();
    if (ids.length === 0) {
      return;
    }
    const delta = nudgeDelta(event.key, event);
    if (delta) {
      event.preventDefault();
      input.onMoveShapes?.(ids, delta.dxIn, delta.dyIn, "normal");
      return;
    }
    if (event.key === "Delete" || event.key === "Backspace") {
      const onlyShapes = selected().every((item) => item.kind === "shape");
      if (onlyShapes && input.onDeleteShapes) {
        // Spec 5.7 -- a Shapes-only delete needs no resequence dialog.
        event.preventDefault();
        input.onDeleteShapes(ids);
      }
    }
  };

  input.viewport.addEventListener("pointerdown", onDown, true);
  window.addEventListener("keydown", onKeyDown, true);
  return () => {
    detach();
    input.viewport.removeEventListener("pointerdown", onDown, true);
    window.removeEventListener("keydown", onKeyDown, true);
  };
}

function deviceMarkAt(clientX: number, clientY: number): HTMLElement | null {
  if (typeof document === "undefined" || typeof document.elementsFromPoint !== "function") {
    return null;
  }
  for (const node of document.elementsFromPoint(clientX, clientY)) {
    if (!(node instanceof Element)) {
      continue;
    }
    const hit = node.closest("[data-device-id]");
    if (hit instanceof HTMLElement && hit.dataset.deviceId) {
      return hit;
    }
  }
  return null;
}
