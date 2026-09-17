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
import { shapeBox, type Box, type ShapeEnd } from "../document/shapes.ts";
import { resizedBox } from "./handle-drag.ts";
import type { HandleId } from "./handles.ts";
import type { CalibrateDrawingScaleInput, PickItem, PlotDocument, ScalePoint, Sheet, Underlay } from "../document/model.ts";
import type { ArcConstruction, CircleConstruction, StrokeStyle } from "../document/shapes.ts";
import { defaultStroke } from "../document/shapes.ts";
import { pageScaleOf, paperDistanceInches, parseWorldInches, resolveScalePages } from "../document/scale.ts";
import { PX_PER_IN } from "./camera.ts";
import {
  calibrate,
  calibrateHint,
  clearCalibrate,
  readApplyScope,
  scaleOverlayHtml,
  scalePreview,
  startCalibrate,
} from "./calibrate-ui.ts";
import { calibrateFormHtml } from "./calibrate-form.ts";
import {
  addDrawPoint,
  appendStreamPoint,
  beginDragOut,
  cancelDragOut,
  commitDragOut,
  currentDragOut,
  currentDrawSession,
  drawHint,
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
import { paintPickOverlay, pickHint } from "./select-ui.ts";
import { viewportBoxInches, type DeskFocus } from "./title-block.ts";
import { viewportInchesFromClient } from "./desk.ts";
import { imageUnderlaySrc, rasterPdfUnderlay } from "./underlay-raster.ts";
import { underlayPaintKey } from "./underlay-paint-key.ts";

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

  const underlay = input.sheet.viewport.underlay;
  if (!underlay || isLayerHidden(input.sheet.layerStates, underlay.layerId)) {
    host.replaceChildren();
  } else {
    void paintUnderlay(host, underlay);
  }

  const takeFile = (file: File | undefined): void => {
    if (file && input.onPlaceUnderlay) {
      input.onPlaceUnderlay(file);
    }
  };

  input.root.querySelector<HTMLInputElement>("[data-underlay-file]")?.addEventListener("change", (event) => {
    const field = event.currentTarget;
    if (!(field instanceof HTMLInputElement) || !field.files?.[0]) {
      return;
    }
    const picked = field.files[0];
    void picked.arrayBuffer().then((buffer) => {
      const copy = new File([buffer], picked.name, { type: picked.type, lastModified: picked.lastModified });
      takeFile(copy);
    });
  });

  viewport.addEventListener("dragover", (event) => {
    event.preventDefault();
    viewport.classList.add("is-drop");
  });
  viewport.addEventListener("dragleave", () => {
    viewport.classList.remove("is-drop");
  });
  viewport.addEventListener("drop", (event) => {
    event.preventDefault();
    viewport.classList.remove("is-drop");
    takeFile(event.dataTransfer?.files[0]);
  });

  let nudging = false;
  let startX = 0;
  let startY = 0;
  let originX = 0;
  let originY = 0;
  let liveX = 0;
  let liveY = 0;

  const placed = (): HTMLElement | null => host.querySelector("[data-underlay]");

  const pointFromEvent = (event: PointerEvent): ScalePoint => {
    const rect = viewport.getBoundingClientRect();
    const zoom = input.zoom();
    return {
      xIn: (event.clientX - rect.left) / (PX_PER_IN * zoom),
      yIn: (event.clientY - rect.top) / (PX_PER_IN * zoom),
    };
  };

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

  const bindCalibrateForm = (): void => {
    input.root.querySelector<HTMLInputElement>("[data-calibrate-length]")?.addEventListener("input", (event) => {
      const field = event.currentTarget;
      if (!(field instanceof HTMLInputElement) || !calibrate.session || calibrate.session.sheetId !== input.sheet.id) {
        return;
      }
      calibrate.session.length = field.value;
      calibrate.session.error = "";
      const preview = input.root.querySelector("[data-calibrate-preview]");
      if (preview) {
        preview.textContent = scalePreview(calibrate.session);
      }
      input.root.querySelector("[data-calibrate-error]")?.remove();
    });
    input.root.querySelectorAll<HTMLInputElement>("[data-calibrate-apply]").forEach((radio) => {
      radio.addEventListener("change", () => {
        if (!calibrate.session || calibrate.session.sheetId !== input.sheet.id) {
          return;
        }
        if (radio.value === "thisPage" || radio.value === "allPages" || radio.value === "range") {
          calibrate.session.applyKind = radio.value;
        }
      });
    });
    input.root.querySelector<HTMLInputElement>("[data-calibrate-from]")?.addEventListener("input", (event) => {
      if (calibrate.session && event.currentTarget instanceof HTMLInputElement) {
        calibrate.session.rangeFrom = event.currentTarget.value;
      }
    });
    input.root.querySelector<HTMLInputElement>("[data-calibrate-to]")?.addEventListener("input", (event) => {
      if (calibrate.session && event.currentTarget instanceof HTMLInputElement) {
        calibrate.session.rangeTo = event.currentTarget.value;
      }
    });
    input.root.querySelector<HTMLFormElement>("[data-calibrate-form]")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const session = calibrate.session;
      if (!session || session.sheetId !== input.sheet.id || !session.a || !session.b) {
        return;
      }
      try {
        parseWorldInches(session.length);
        if (paperDistanceInches(session.a, session.b) < 1e-4) {
          throw new Error("Those two points are the same place");
        }
        const apply = readApplyScope(session);
        const underlay = input.sheet.viewport.underlay;
        if (!underlay) {
          throw new Error("Place an Underlay before you set Drawing Scale");
        }
        resolveScalePages({
          apply,
          page: underlay.source.page,
          pageCount: underlay.source.pageCount,
          kind: underlay.source.kind,
        });
        const payload = { a: session.a, b: session.b, length: session.length, apply };
        clearCalibrate(input.sheet.id);
        input.onCalibrate?.(payload);
      } catch (error) {
        session.error = error instanceof Error ? error.message : "Drawing Scale could not be set";
        const form = input.root.querySelector("[data-calibrate-form]");
        if (form) {
          form.outerHTML = calibrateFormHtml(input.sheet, session);
          bindCalibrateForm();
        }
      }
    });
    input.root.querySelector<HTMLButtonElement>("[data-calibrate-cancel]")?.addEventListener("click", () => {
      clearCalibrate(input.sheet.id);
      refreshCalibrate();
    });
  };

  bindCalibrateForm();

  input.root.querySelector<HTMLButtonElement>("[data-calibrate-start]")?.addEventListener("click", () => {
    if (!input.sheet.viewport.underlay) {
      return;
    }
    startCalibrate(input.sheet.id);
    const count = input.sheet.viewport.underlay.source.pageCount;
    if (calibrate.session) {
      calibrate.session.rangeTo = String(count);
    }
    input.onFocus("viewport");
  });

  const overlay = input.desk.querySelector<SVGSVGElement>("[data-pick-overlay]");
  const drawOverlay = input.desk.querySelector<SVGSVGElement>("[data-draw-overlay]");
  let pickCorner: ScalePoint | null = null;
  let lassoing = false;
  let lassoPoints: ScalePoint[] = [];
  let pickOrigin: ScalePoint | null = null;
  let resizing: { deviceId: string; startW: number; startH: number; startX: number; startY: number; handle: string } | null =
    null;
  let bending: { shapeId: string } | null = null;
  let shiftHeld = false;
  let streaming = false;
  let eraseSwipe: ScalePoint[] | null = null;

  const devices = input.document?.devices ?? [];
  const tool = input.tool ?? "select";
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
    const hint = input.root.querySelector(".desk-hint");
    if (hint && isDrawTool(tool) && !calibrate.session) {
      hint.textContent = drawHint(tool, currentDrawSession()?.points.length ?? 0);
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
    input.root.querySelector("[data-shape-text-dialog]")?.remove();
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
    input.root.append(node);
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

  const refreshPick = (
    draft:
      | { kind: "rect"; x0: number; y0: number; x1: number; y1: number }
      | { kind: "lasso"; points: ScalePoint[] }
      | null,
  ): void => {
    if (overlay) {
      paintPickOverlay(overlay, input.sheet, draft);
    }
  };

  const hint = input.root.querySelector(".desk-hint");
  const setPickHint = (): void => {
    if (hint && !calibrate.session) {
      hint.textContent = pickHint(input.tool ?? "select", Boolean(pickCorner));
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

  viewport.addEventListener("pointerdown", (event) => {
    const handle = event.target instanceof Element ? event.target.closest("[data-resize-handle]") : null;
    if (handle instanceof HTMLElement && handle.dataset.deviceId && handle.dataset.resizeHandle && event.button === 0) {
      const mark = input.desk.querySelector<HTMLElement>(`[data-device-id="${CSS.escape(handle.dataset.deviceId)}"]`);
      const width = Number(mark?.dataset.widthIn ?? "1");
      const height = Number(mark?.dataset.heightIn ?? "1");
      resizing = {
        deviceId: handle.dataset.deviceId,
        startW: width,
        startH: height,
        startX: event.clientX,
        startY: event.clientY,
        handle: handle.dataset.resizeHandle,
      };
      viewport.setPointerCapture(event.pointerId);
      event.preventDefault();
      event.stopPropagation();
      return;
    }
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
      !isDrawTool(tool)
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
    if (isClickDrawTool(tool) && !calibrate.session && !input.pendingBlockId && !input.pendingMarkerNoteId) {
      if (event.detail >= 2 && (tool === "polyline" || tool === "polygon")) {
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
    if (!calibrate.session && (input.tool ?? "select") === "select") {
      const onUnderlay = event.target instanceof Element && event.target.closest("[data-underlay]");
      if (!(onUnderlay && input.focus === "viewport")) {
        const point = pointFromEvent(event);
        pickOrigin = point;
        lassoing = false;
        lassoPoints = [point];
        viewport.setPointerCapture(event.pointerId);
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    }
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
      const form = input.root.querySelector("[data-calibrate-form]");
      if (form && calibrate.session) {
        form.outerHTML = calibrateFormHtml(input.sheet, calibrate.session);
        bindCalibrateForm();
      }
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
      const mark = input.desk.querySelector<HTMLElement>(`[data-device-id="${CSS.escape(resizing.deviceId)}"]`);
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
    if (pickCorner && !pickOrigin) {
      const point = pointFromEvent(event);
      refreshPick({ kind: "rect", x0: pickCorner.xIn, y0: pickCorner.yIn, x1: point.xIn, y1: point.yIn });
      return;
    }
    if (pickOrigin) {
      const point = pointFromEvent(event);
      const travel = Math.hypot(point.xIn - pickOrigin.xIn, point.yIn - pickOrigin.yIn);
      if (travel > 0.08) {
        lassoing = true;
        pickCorner = null;
        lassoPoints = [...lassoPoints, point];
        refreshPick({ kind: "lasso", points: lassoPoints });
      } else if (pickCorner) {
        refreshPick({ kind: "rect", x0: pickCorner.xIn, y0: pickCorner.yIn, x1: point.xIn, y1: point.yIn });
      }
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
    if (pickOrigin && event) {
      const point = pointFromEvent(event);
      if (lassoing && lassoPoints.length >= 3) {
        input.onSelectLasso?.(lassoPoints);
      } else if (pickCorner) {
        if (point.xIn >= pickCorner.xIn) {
          input.onSelectWindow?.(pickCorner.xIn, pickCorner.yIn, point.xIn, point.yIn);
        } else {
          input.onSelectCrossing?.(pickCorner.xIn, pickCorner.yIn, point.xIn, point.yIn);
        }
        pickCorner = null;
      } else if (!lassoing) {
        pickCorner = pickOrigin;
        setPickHint();
      }
      pickOrigin = null;
      lassoing = false;
      lassoPoints = [];
      refreshPick(pickCorner ? { kind: "rect", x0: pickCorner.xIn, y0: pickCorner.yIn, x1: pickCorner.xIn, y1: pickCorner.yIn } : null);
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
  };

  const pointFrom = (event: PointerEvent): ScalePoint => {
    const rect = input.viewport.getBoundingClientRect();
    const scale = PX_PER_IN * input.zoom();
    return { xIn: (event.clientX - rect.left) / scale, yIn: (event.clientY - rect.top) / scale };
  };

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
    if (commit) {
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
    if (active !== null || currentDragOut()) {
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

  input.viewport.addEventListener("pointerdown", onDown, true);
  window.addEventListener("keydown", onKeyDown, true);
  return () => {
    detach();
    input.viewport.removeEventListener("pointerdown", onDown, true);
    window.removeEventListener("keydown", onKeyDown, true);
  };
}

/** A live drag frame writes with `skip`; the release writes with `normal`. Spec 8. */
export type EditPolicy = "skip" | "normal";

type EditDrag =
  | { kind: "move"; ids: string[]; start: ScalePoint; moved: boolean }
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
  onSelectItems?: (items: readonly PickItem[]) => void;
  onMoveShapes?: (ids: readonly string[], dxIn: number, dyIn: number, policy: EditPolicy) => void;
  onResizeShape?: (id: string, box: Box, policy: EditPolicy) => void;
  onRotateShape?: (id: string, deg: number, policy: EditPolicy) => void;
  onSetShapeEnd?: (id: string, end: ShapeEnd, point: ScalePoint, policy: EditPolicy) => void;
  onBendShape?: (id: string, mid: ScalePoint | null, policy: EditPolicy) => void;
  onDeleteShapes?: (ids: readonly string[]) => void;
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

  const pointFrom = (event: PointerEvent): ScalePoint => {
    const rect = input.viewport.getBoundingClientRect();
    const scale = PX_PER_IN * input.zoom();
    return { xIn: (event.clientX - rect.left) / scale, yIn: (event.clientY - rect.top) / scale };
  };

  const snapped = (event: PointerEvent): ScalePoint =>
    resolveDrawPoint({ cursor: pointFrom(event), sheet: input.sheet, devices, zoom: input.zoom(), shift: event.shiftKey }).point;

  const shapeOf = (id: string) => input.sheet.shapes.find((shape) => shape.id === id) ?? null;

  const paintMarquee = (start: ScalePoint, current: ScalePoint | null): void => {
    if (input.overlay) {
      paintPickOverlay(
        input.overlay,
        input.sheet,
        current ? { kind: "rect", x0: start.xIn, y0: start.yIn, x1: current.xIn, y1: current.yIn } : null,
      );
    }
  };

  const onMove = (event: PointerEvent): void => {
    if (!drag || pointerId === null || event.pointerId !== pointerId) {
      return;
    }
    const point = drag.kind === "marquee" ? pointFrom(event) : snapped(event);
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
      input.onMoveShapes?.(drag.ids, point.xIn - drag.start.xIn, point.yIn - drag.start.yIn, "skip");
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
    const point = state.kind === "marquee" ? pointFrom(event) : snapped(event);
    if (state.kind === "marquee") {
      paintMarquee(state.start, null);
      if (!state.live) {
        input.onSelectItems?.([]);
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
    }
    drag = null;
    pointerId = null;
    detach();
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
    const target = event.target instanceof Element ? event.target : null;
    const handle = target?.closest("[data-handle]");
    const point = pointFrom(event);
    if (handle instanceof Element) {
      const id = handle.getAttribute("data-handle-shape");
      const which = handle.getAttribute("data-handle") as HandleId | null;
      const shape = id ? shapeOf(id) : null;
      if (id && which && shape && !isLayerLocked(input.sheet.layerStates, shape.layerId)) {
        drag = dragForHandle(which, id, shapeBox(shape));
        pointerId = event.pointerId;
        attach();
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    }
    const body = target?.closest("[data-shape-id]");
    const bodyId = body instanceof Element ? body.getAttribute("data-shape-id") : null;
    if (bodyId) {
      const shape = shapeOf(bodyId);
      const already = selected().some((item) => item.kind === "shape" && item.id === bodyId);
      const next = event.shiftKey ? togglePick(selected(), { kind: "shape", id: bodyId }) : already ? selected() : [{ kind: "shape" as const, id: bodyId }];
      input.onSelectItems?.(expandGroups(groups.filter((group) => group.sheetId === input.sheet.id), next));
      if (shape && !isLayerLocked(input.sheet.layerStates, shape.layerId)) {
        drag = { kind: "move", ids: next.filter((item) => item.kind === "shape").map((item) => item.id), start: point, moved: false };
        pointerId = event.pointerId;
        attach();
      }
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (target?.closest("[data-device-id], [data-marker-id], [data-underlay], .viewport-tools, .sheet-tools, .notes-frame")) {
      return;
    }
    drag = { kind: "marquee", start: point, live: false, shiftKey: event.shiftKey, altKey: event.altKey };
    pointerId = event.pointerId;
    attach();
  };

  const dragForHandle = (which: HandleId, id: string, box: Box): EditDrag => {
    if (which === "mtr") {
      const centre = { xIn: box.xIn + box.widthIn / 2, yIn: box.yIn + box.heightIn / 2 };
      return { kind: "rotate", id, centre, from: rotationDeg(centre, { xIn: centre.xIn, yIn: box.yIn }) };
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

let stashedUnderlay: { key: string; el: HTMLElement } | null = null;

/** Call before wiping the desk HTML so the Underlay graphic survives the next paint. */

export function stashUnderlayGraphic(root: ParentNode = document): void {
  const graphic = root.querySelector<HTMLElement>("[data-underlay]");
  const key = graphic?.dataset.underlayKey;
  if (!graphic || !key) {
    stashedUnderlay = null;
    return;
  }
  graphic.remove();
  stashedUnderlay = { key, el: graphic };
}

function applyUnderlayPlacement(el: HTMLElement, underlay: Underlay): void {
  const left = underlay.placement.xIn * PX_PER_IN;
  const top = underlay.placement.yIn * PX_PER_IN;
  const width = underlay.placement.widthIn * PX_PER_IN;
  const height = underlay.placement.heightIn * PX_PER_IN;
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
  el.style.width = `${width}px`;
  el.style.height = `${height}px`;
  el.classList.toggle("is-calibrated", Boolean(pageScaleOf(underlay)));
}

async function paintUnderlay(host: HTMLElement, underlay: Underlay | null): Promise<void> {
  if (!underlay) {
    host.replaceChildren();
    stashedUnderlay = null;
    return;
  }
  const key = underlayPaintKey(underlay);
  const existing = host.querySelector<HTMLElement>("[data-underlay]");
  if (existing?.dataset.underlayKey === key) {
    applyUnderlayPlacement(existing, underlay);
    stashedUnderlay = null;
    return;
  }
  if (stashedUnderlay?.key === key) {
    const kept = stashedUnderlay.el;
    stashedUnderlay = null;
    applyUnderlayPlacement(kept, underlay);
    host.replaceChildren(kept);
    return;
  }
  stashedUnderlay = null;
  host.replaceChildren();
  const width = underlay.placement.widthIn * PX_PER_IN;
  const height = underlay.placement.heightIn * PX_PER_IN;
  if (underlay.source.kind === "image") {
    const image = document.createElement("img");
    image.className = "underlay-graphic";
    image.dataset.underlay = "image";
    image.dataset.underlayKey = key;
    image.alt = underlay.source.fileName;
    image.draggable = false;
    image.src = imageUnderlaySrc(underlay);
    applyUnderlayPlacement(image, underlay);
    host.append(image);
    return;
  }
  const canvas = document.createElement("canvas");
  canvas.className = "underlay-graphic";
  canvas.dataset.underlay = "pdf";
  canvas.dataset.underlayKey = key;
  applyUnderlayPlacement(canvas, underlay);
  host.append(canvas);
  try {
    await rasterPdfUnderlay({
      underlay,
      canvas,
      widthPx: Math.max(1, Math.round(width)),
      heightPx: Math.max(1, Math.round(height)),
    });
  } catch (error) {
    canvas.replaceWith(Object.assign(document.createElement("p"), {
      className: "underlay-error",
      textContent: error instanceof Error ? error.message : "That PDF could not be drawn",
    }));
  }
}
