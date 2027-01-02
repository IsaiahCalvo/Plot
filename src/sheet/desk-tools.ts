import { isReadOnlyTab } from "../shell/read-only.ts";
import type { InkSample } from "../document/pen-type.ts";
import { parseWordMarks, wordsInk } from "../document/word-marks.ts";
import { isShapeLocked } from "../document/mark-facts.ts";
import { isPhone } from "./device-card.ts";
import { offCanvas } from "../document/sheet.ts";
import { picksOnPage } from "../document/diagram-page.ts";
import { clickTaken, midActive, overrideRefuses, spendSnapOverride, throughFrom, throughMid } from "./snap-override.ts";
import {
  MARQUEE_DRAG_PX,
  movedFarEnough,
  nudgeDelta,
  rotationDeg,
  CLICK_VS_DRAG_PX,
  flipMode,
  LASSO_GAP_PX,
  type MarqueeMode,
} from "../document/drawing-geometry.ts";
import { pickByPolygon } from "../document/select-fence.ts";
import { selectMode } from "./select-mode.ts";
import { hasTouchMoveArmed, isDeviceDragOwning, tagUnderPad } from "./device-drag.ts";
import { homeClones, isCopyEvent, watchCopyKey, type CopyWatch } from "./copy-drag.ts";
import { dragCopy } from "./edit-clipboard.ts";
import { markSlotDirty } from "../shell/paint-slots.ts";
import { snapStraight } from "../document/geom.ts";
import { isTextEntryTarget } from "../document/history.ts";
import { inCard, ownsKeys, walksList } from "../shell/own-keys.ts";
import { isDeviceLocked, isLayerHidden, isLayerLocked } from "../document/layers.ts";
import { cycleStackPick, devicesAt, itemOfKey, pickStack, shapesUnder } from "./stack-pick.ts";
import { deskSheet } from "./object-view.ts";
import { pickFrame } from "./frame-pick.ts";
import { clearPlaceGhost, paintPlaceGhost } from "./place-ghost.ts";
import { clickWithKeys, combinePicks, expandGroups, isMemberPick, pickByMarquee, selectedDeviceIds, selectionItems } from "../document/select.ts";
import { hasSolidMiddle } from "../document/shape-outline.ts";
import { watchFlip } from "./marquee-flip.ts";
import { gestureLook } from "./gesture-look.ts";
import { inMoveZone } from "./move-zone.ts";
import { boxContains, deviceBox, frameMiddle, frameToPaper, isClosedGeom, isTurnedRectangle, keepsTurn, paperToFrame, rotateShapeAbout, shapeBox, shapeFrame, shownBox, textBoxOf, type Box, type Shape, type ShapeEnd, type ShapeFrame } from "../document/shapes.ts";
import { createHoldWatch } from "../vendor/survey-feel/utils/holdToShape.js";
import { beginGroupTurn, endGroupTurn, setGroupTurn } from "./group-turn.ts";
import { kitTurnOf } from "./handle-svg.ts";

/** A slide turned `deg` (model degrees: clockwise on the page). */
function turnBy(x: number, y: number, deg: number): { x: number; y: number } {
  if (!deg) return { x, y };
  const a = (deg * Math.PI) / 180;
  return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) };
}

/** The Shape stood upright in its own frame (shapeFrame), for sizes read off its sides. */
function uprightOf(shape: Shape, frame: ShapeFrame): Shape {
  return rotateShapeAbout(shape, -frame.deg, frameMiddle(frame));
}
import { reachOf, holdDelta, placedDeviceBox, shapePaintBox } from "../document/frame-hold.ts";
import { noteDragHeld } from "../document/frame-keep.ts";
import { alignGuides, edgeLines, edgePull, guidesSvg, type GuideLine } from "./smart-guides.ts";
import { cornerOf } from "./handle-drag.ts";
import { KIT_MIN_IN, pinFrom, pinPoint, resizeAbout, resizeAnchorFor, snapTurn, type Pin } from "./handle-kit.ts";
import { bindTurnPill } from "./turn-pill.ts";
import { draftPaint } from "./draft-paint.ts";
import { endTurnHolds, holdPinAt, pinFor, pinKey, setPin, shapePin } from "./pin-state.ts";
import { bindPinShow, holdPin } from "./pin-show.ts";
import { PIN_MOVED_EVENT } from "./pin-pos.ts";
import { devicePinAt, pinSnapSvg, pinTargetFor, snapPinTo, type PinTarget } from "./pin-drag.ts";
import type { DevicePin } from "../document/device.ts";
import { grabForPress, interiorShapeUnderPointer, shapeUnderPointer } from "./hit.ts";
import { CORNER_IDS, gripIndex, handleAxesOf, type HandleId } from "./handles.ts";
import { groupStretch, leastGroupStretch } from "./group-stretch.ts";
import { pressCount } from "./press-count.ts";
import { focusPanel } from "./page-go.ts";
import { focusedOpening } from "./wall-focus.ts";
import { boxPad, grabOffset, gripCursor, unpadBox } from "./grip-drag.ts";
import { settleResizedBox, settlesSquare, squareLineOf, squareLineSvg, squarePress, type SquareLine } from "./square-snap.ts";
import type { SquareGate } from "../vendor/survey-feel/squareSnap.js";
import { startGripModes } from "./edit-command.ts";
import { holdBoxMode, isBoxMode, pickVertex, pickedVertex, toggleBoxMode } from "./grip-state.ts";
import { startsOnBox, vertexAnchor, vertexSpec, type VertexOp } from "../document/vertex-edit.ts";
import type { CalibrateDrawingScaleInput, PickItem, PlotDocument, ScalePoint, Sheet } from "../document/model.ts";
import type { ArcConstruction, CircleConstruction, StrokeStyle } from "../document/shapes.ts";
import { defaultStroke } from "../document/shapes.ts";
import { PX_PER_IN } from "./camera.ts";
import { arrowToPlanAxis, liveViewportTurn, paintedScale, planDeltaToScreen, screenDeltaToPlan } from "./viewport-camera.ts";
import { orthoNow } from "./tracking-ui.ts";
import { boxPillsSvg, pillSvg, segmentPillsSvg } from "./canvas-feedback.ts";
import { pageScaleOf } from "../document/scale.ts";

/** An angle folded into -180..180. */
function normalDeg(deg: number): number {
  const turn = ((deg % 360) + 540) % 360 - 180;
  return Object.is(turn, -0) ? 0 : turn;
}

/** How close, in screen px, an edge or center has to come before a guide pulls it. */
const GUIDE_PULL_PX = 6;

/** Shapes and rows on a page Plot draws that pick themselves on a click (riser-trace.ts, show-on.ts), so sheet mode leaves the press to them. */
const OWN_PRESS_HITS =
  ".riser-sheet [data-riser-group], .riser-sheet [data-riser-backbone], .riser-sheet [data-riser-closet], .riser-sheet [data-riser-label], .riser-sheet [data-open-closet], [data-wall-box], [data-open-device], [data-open-row], .detail-sheet [data-open-typical]";

/** A drawn page's own shape or row under the press. Rows lie under the plan's layers, so look by point, as the click does; his own Shapes and Notes on top still win. */
function pageOwnsPress(event: PointerEvent): boolean {
  if (event.target instanceof Element && event.target.closest(OWN_PRESS_HITS)) return true;
  if (typeof document.elementsFromPoint !== "function") return false;
  for (const node of document.elementsFromPoint(event.clientX, event.clientY)) {
    if (node.closest("[data-shape-id], [data-text-shape], [data-notes-frame], [data-marker-id]")) return false;
    if (node.closest(OWN_PRESS_HITS)) return true;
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
import { calibrate, calibrateHint, scaleOverlayHtml } from "./calibrate-ui.ts";
import {
  bindCalibrateForm,
  bindCalibrateStart,
  bindUnderlayPlacement,
  repaintCalibrateForm,
} from "./desk-underlay.ts";
import { erasedWhole } from "../document/draw.ts";
import { chromeState, eraseRadiusIn } from "../shell/chrome-state.ts";
import { leavesPicked } from "./draft-look.ts";
import { clearErase, eraseCursor, lightErased, paintEraseTrail } from "./erase-look.ts";
import {
  resetDrawSession,
  addDrawPoint,
  appendStreamPoint,
  holdPenStroke,
  beginDragOut,
  cancelDragOut,
  commitDragOut,
  hasWaitingPoint,
  currentDragOut,
  currentDrawSession,
  drawHint,
  drawsByDragOut,
  setTypedCallout,
  ensureDrawSession,
  finishDraw,
  isMatchMode,
  isClickDrawTool,
  isDragOutTool,
  isDrawTool,
  isSnapping,
  isStreamTool,
  streamsNow,
  paintDrawOverlay,
  resolveDrawPoint,
  updateDragOut,
  type DrawCommit,
  type DeskTool,
  FINISH_TICK_PX,
  finishSpots,
  isDrafting,
} from "./draw-ui.ts";
import { deviceFrameBox, markPrehighlight, paintedDeviceBox, paintLassoOverlay, paintPickOverlay, renderResizeDialogHtml, selectionBox } from "./select-ui.ts";
import { viewportBoxInches, type DeskFocus } from "./title-block.ts";
import { viewportInchesFromClient } from "./desk.ts";
import { bindTrimHover } from "./trim-hover.ts";
import { bindEditCommand } from "./edit-pointer.ts";
import { editShapeTextInPlace, isEditingText, onTextEditChange, openTextEditor } from "./text-edit.ts";
import { DEFAULT_TEXT_SIZE_PT, firstTextSizePt } from "../document/text-size.ts";
import { newTextRow, paintForTool } from "../document/tool-settings.ts";
import { toolSettings } from "./tool-settings-client.ts";
import { textTypeStart } from "./text-type-start.ts";
import { bindViewConeDrag } from "./view-cone-drag.ts";
import { bindPathwayEditing, routePress } from "./pathway-drag.ts";
import type { PathwayPatch } from "../document/pathway-actions.ts";
import { unlessTwoFingers } from "./two-fingers.ts";
import { createDoubleTapTracker, DOUBLE_TAP_MAX_DELAY_MS, DOUBLE_TAP_MOUSE_SLOP_PX, DOUBLE_TAP_TOUCH_SLOP_PX, type DoubleTapTracker } from "./double-tap.ts";

/** The last press that placed a point, to read a double-click that finishes a Polyline. */
let lastDrawPress: { x: number; y: number; t: number; touch: boolean } | null = null;

/**
 * Everything the pointer does on paper: place and nudge the Underlay, walk the
 * calibrate steps, draw a shape, pick and marquee, erase and trim, drop a
 * Device or a Marker, and the resize dialogs.
 *
 * This is a verbatim lift of `bindUnderlay` out of `src/sheet/desk.ts`, so W3
 * owns the editing gestures and W2 owns the camera. Behavior is unchanged;
 * only the file it lives in moved.
 */

/**
 * The Resize dialogs (one Block on this Sheet, or everything by ratio). The
 * canvas right-click menu is their one way in; the desk that is bound now
 * owns the dialog's Apply.
 */
let openResize: ((kind: "block" | "ratio", deviceId?: string) => void) | null = null;

export function openResizeDialog(kind: "block" | "ratio", deviceId?: string): void {
  openResize?.(kind, deviceId);
}

export function bindUnderlay(input: {
  root: HTMLElement;
  desk: HTMLElement;
  signal?: AbortSignal;
  sheet: Sheet;
  focus: DeskFocus;
  zoom: () => number;
  onPlaceUnderlay?: (file: File, dropped?: import("./desk-underlay.ts").DropSpot) => void;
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
  onResizeDevice?: (deviceId: string, widthIn: number, heightIn: number, center?: { xIn: number; yIn: number }) => void;
  /** Esc in a Device corner drag or a camera or radio turn: the job goes back as it was at the press. */
  onCancelDeviceDrag?: () => void;
  /** The view cone handle turned a camera (view-cone-drag.ts). */
  onTurnCamera?: (deviceId: string, headingDeg: number, what?: "camera" | "beam") => void;
  /** A Pathway grip moved a point (pathway-drag.ts). */
  onEditPathway?: (pathwayId: string, patch: PathwayPatch) => void;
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
      root: input.root, desk: input.desk, viewport, zoom: input.zoom, tool: input.tool ?? "select",
      get sheet() { return input.sheet; },
      get document() { return input.document!; },
      pointFromEvent: (event) => viewportInchesFromClient(viewport, input.zoom(), event.clientX, event.clientY),
    });
  }

  // D#13: Trim lights the piece a click would throw away.
  if (input.tool === "trim" && input.document) {
    bindTrimHover({
      desk: input.desk,
      viewport,
      sheet: () => input.sheet,
      devices: () => input.document?.devices ?? [],
      zoom: input.zoom,
      pointFromEvent: (event) => viewportInchesFromClient(viewport, input.zoom(), event.clientX, event.clientY),
    });
  } else {
    input.desk.querySelector("[data-trim-cut]")?.remove();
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

  /** A Pen's point with when, how hard and with what it was drawn (pen-type.ts). */
  const inkPointFromEvent = (event: PointerEvent): InkSample => ({ ...pointFromEvent(event), t: event.timeStamp, p: event.pressure, k: event.pointerType, tiltX: event.tiltX, tiltY: event.tiltY });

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

  const drawOverlay = input.desk.querySelector<SVGSVGElement>("[data-draw-overlay]");
  let resizing: {
    deviceId: string;
    startW: number;
    startH: number;
    startX: number;
    startY: number;
    handle: string;
    scale: number;
    turnDeg: number;
    /** The Device's center in plan inches, and its mark's spot in px, when the drag began. */
    cx: number;
    cy: number;
    left: number;
    top: number;
  } | null = null;
  let bending: { shapeId: string } | null = null;
  let shiftHeld = false;
  let streaming = false;
  // Hold to shape (ink-shape.ts): once the Pen rests, its stroke turns into the clean shape it looks like.
  const penHold = createHoldWatch(() => {
    if (!streaming || toolSettings().holdToShapeOff || !holdPenStroke(input.zoom())) return false;
    refreshDraw();
    return true;
  });
  let eraseSwipe: ScalePoint[] | null = null;
  let erasePress: { x: number; y: number } | null = null;
  eraseCursor(input.desk, input.tool === "erase");
  /** Survey's band along the drag, and the marks it will take whole lit up. */
  const paintErase = (): void => {
    if (!eraseSwipe || !drawOverlay) return;
    paintEraseTrail(drawOverlay, eraseSwipe, eraseRadiusIn(), worldScale());
    lightErased(input.desk, erasedWhole(input.sheet, eraseSwipe, chromeState().eraseWhole, eraseRadiusIn()));
  };

  // Read at event time: a patch paint moves the document on without a rebind.
  const liveDevices = () => input.document?.devices ?? [];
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
    const readout = input.root.querySelector<HTMLElement>("[data-command-readout]");
    if (readout) {
      const drag = isEditingText() || tool === "callout" ? null : currentDragOut();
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

  draftPaint.now = refreshDraw;

  const commitDraw = (commit: DrawCommit | "pending" | "close-polygon" | null): void => {
    if (commit && commit !== "pending" && commit !== "close-polygon") {
      if ((commit.type === "drawText" || commit.type === "drawCallout") && !commit.text) {
        askShapeTextIn(commit, input.sheet, (text) => input.onDraw?.({ ...commit, text }));
        refreshDraw();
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

  // One click, then type (critique 4, finding 10): text-type-start.ts opens the editor.
  textTypeStart.open = (commit, first) => {
    if (commit.type !== "drawText" && commit.type !== "drawCallout") return;
    askShapeTextIn(commit, input.sheet, (text) => input.onDraw?.({ ...commit, text }));
    const field = document.querySelector<HTMLTextAreaElement>("[data-text-editor] textarea");
    if (field) {
      field.value = first;
      field.setSelectionRange(first.length, first.length);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
    refreshDraw();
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
          devices: liveDevices(),
          zoom: input.zoom(),
          shift: false,
        });
        refreshDraw();
      }
    }
  });

  const showResizeDialog = (kind: "block" | "ratio", deviceId?: string): void => {
    input.root.querySelector("[data-resize-dialog]")?.remove();
    const host = document.createElement("div");
    // It opens on the size the Block is now, so Apply alone changes nothing.
    const at = liveDevices().find((device) => device.id === deviceId)?.placement;
    host.innerHTML = renderResizeDialogHtml({ kind, ...(at?.kind === "placed" ? { widthIn: at.widthIn, heightIn: at.heightIn } : {}) });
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
    // The same keys as every other dialog: Escape closes it, Enter in a field applies it.
    dialog.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        dialog.remove();
      }
      if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        event.stopPropagation();
        dialog.querySelector<HTMLButtonElement>("[data-resize-apply]")?.click();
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

  openResize = showResizeDialog;

  /**
   * Survey's corner resize (useSVGInteraction, Drawboard's grippers): the far
   * corner holds still and the symbol grows toward the pointer, keeping its
   * proportions as a stamp does. Shift stretches it freely; Alt (Survey) or
   * Ctrl (Visio) grows it about its middle. The frame, its grips and the tag follow on every frame
   * (desk.ts repaintPickFrame), so the release changes nothing.
   */
  const applyDeviceResize = (event: PointerEvent): void => {
    if (!resizing) {
      return;
    }
    const r = resizing;
    gestureLook(true);
    // Along the plan's axes: a turned view's handle pulls the way it looks.
    const plan = screenDeltaToPlan(event.clientX - r.startX, event.clientY - r.startY);
    // Survey: on a turned Device the corner pulls along the symbol's own sides.
    const moved = turnBy(plan.dx, plan.dy, -r.turnDeg);
    const dx = moved.x / (PX_PER_IN * r.scale);
    const dy = moved.y / (PX_PER_IN * r.scale);
    const signX = r.handle.includes("e") ? 1 : r.handle.includes("w") ? -1 : 0;
    const signY = r.handle.includes("s") ? 1 : r.handle.includes("n") ? -1 : 0;
    const centered = event.altKey || event.ctrlKey || event.metaKey;
    const reach = centered ? 2 : 1;
    let widthIn = r.startW + dx * signX * reach;
    let heightIn = r.startH + dy * signY * reach;
    if (!event.shiftKey) {
      // The bigger of the two moves sets one scale for both sides (Drawboard's Shift rule).
      const kx = widthIn / r.startW;
      const ky = heightIn / r.startH;
      // Never past the far corner and never under 0.12 in, the size the document allows.
      const k = Math.max(Math.abs(kx - 1) >= Math.abs(ky - 1) ? kx : ky, 0.12 / r.startW, 0.12 / r.startH);
      widthIn = r.startW * k;
      heightIn = r.startH * k;
    }
    widthIn = Math.max(0.12, widthIn);
    heightIn = Math.max(0.12, heightIn);
    // The center moves half the growth toward the pulled corner, along the symbol's sides.
    const grow = centered ? { x: 0, y: 0 } : turnBy((signX * (widthIn - r.startW)) / 2, (signY * (heightIn - r.startH)) / 2, r.turnDeg);
    const center = { xIn: r.cx + grow.x, yIn: r.cy + grow.y };
    const mark = input.desk.querySelector<HTMLElement>(`.device-mark[data-device-id="${CSS.escape(r.deviceId)}"]`);
    markSlotDirty("devices", "resize");
    if (mark) {
      // The mark sits on its center; draw.css sizes it off --w and --h.
      mark.style.setProperty("--w", `${widthIn * PX_PER_IN}px`);
      mark.style.setProperty("--h", `${heightIn * PX_PER_IN}px`);
      mark.style.left = `${r.left + grow.x * PX_PER_IN}px`;
      mark.style.top = `${r.top + grow.y * PX_PER_IN}px`;
      mark.dataset.widthIn = String(widthIn);
      mark.dataset.heightIn = String(heightIn);
    }
    input.onResizeDevice?.(r.deviceId, widthIn, heightIn, center);
    paintDeviceSize({ center, widthIn, heightIn, turnDeg: r.turnDeg, scale: r.scale });
  };

  /**
   * Survey's live readout for a stamp: one chip under the symbol with its size in paper inches,
   * the same words a placed schedule's chip uses (kit-html.ts showKitSize). `null` takes it off.
   */
  const paintDeviceSize = (size: { center: { xIn: number; yIn: number }; widthIn: number; heightIn: number; turnDeg: number; scale: number } | null): void => {
    const overlay = input.desk.querySelector<SVGSVGElement>("[data-pick-overlay]");
    if (!overlay) return;
    if (!size) {
      overlay.querySelector("[data-device-size]")?.remove();
      return;
    }
    const view = viewportBoxInches(input.sheet);
    overlay.setAttribute("viewBox", `0 0 ${view.w * PX_PER_IN} ${view.h * PX_PER_IN}`);
    // The turned symbol's lowest point, then clear of the frame and its corner handles.
    const rad = (size.turnDeg * Math.PI) / 180;
    const reach = (Math.abs(Math.sin(rad)) * size.widthIn + Math.abs(Math.cos(rad)) * size.heightIn) / 2;
    const at = { x: size.center.xIn * PX_PER_IN, y: (size.center.yIn + reach) * PX_PER_IN + 30 / size.scale };
    overlay.innerHTML = `<g data-device-size>${pillSvg(at, `${size.widthIn.toFixed(2)}" × ${size.heightIn.toFixed(2)}"`, 0, size.scale)}</g>`;
  };

  const endDeviceResize = (): void => {
    if (!resizing) {
      return;
    }
    resizing = null;
    gestureLook(false);
    paintDeviceSize(null);
    window.removeEventListener("pointermove", applyDeviceResize);
    window.removeEventListener("pointerup", endDeviceResize);
    window.removeEventListener("pointercancel", endDeviceResize);
    window.removeEventListener("keydown", cancelDeviceResize, true);
  };

  /** Esc in the corner drag: the symbol goes back to its size and spot, and the pick stays (Visio, Figma). */
  const cancelDeviceResize = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || !resizing) return;
    const r = resizing;
    event.preventDefault();
    event.stopImmediatePropagation();
    const mark = input.desk.querySelector<HTMLElement>(`.device-mark[data-device-id="${CSS.escape(r.deviceId)}"]`);
    markSlotDirty("devices", "resize");
    if (mark) {
      mark.style.setProperty("--w", `${r.startW * PX_PER_IN}px`);
      mark.style.setProperty("--h", `${r.startH * PX_PER_IN}px`);
      mark.style.left = `${r.left}px`;
      mark.style.top = `${r.top}px`;
      mark.dataset.widthIn = String(r.startW);
      mark.dataset.heightIn = String(r.startH);
    }
    endDeviceResize();
    input.onCancelDeviceDrag?.();
  };

  /** Screen px per plan layout px, read off the painted plan: the sheet camera times the plan camera. */
  const worldScale = (): number => {
    const world = viewport?.querySelector<HTMLElement>("[data-viewport-world]");
    const painted = world && world.offsetWidth > 0 ? paintedScale(world) : 0;
    return painted > 0 ? painted : input.zoom();
  };

  const beginDeviceResize = (event: PointerEvent): boolean => {
    const handle = event.target instanceof Element ? event.target.closest("[data-resize-handle]") : null;
    const deviceId = handle?.getAttribute("data-device-id");
    const corner = handle?.getAttribute("data-resize-handle");
    if (!handle || !deviceId || !corner || event.button !== 0 || tagUnderPad(event)) {
      return false;
    }
    const mark = input.desk.querySelector<HTMLElement>(`.device-mark[data-device-id="${CSS.escape(deviceId)}"]`);
    const placed = liveDevices().find((device) => device.id === deviceId)?.placement;
    if (!mark || !placed || placed.kind !== "placed") return false;
    resizing = {
      deviceId,
      startW: Number(mark.dataset.widthIn ?? placed.widthIn),
      startH: Number(mark.dataset.heightIn ?? placed.heightIn),
      startX: event.clientX,
      startY: event.clientY,
      cx: placed.xIn,
      cy: placed.yIn,
      left: parseFloat(mark.style.left) || 0,
      top: parseFloat(mark.style.top) || 0,
      handle: corner,
      // Both cameras: inside an added view the plan is drawn bigger than the sheet zoom alone
      // (round 13: a corner pulled 8 px grew a Device by 0.375 in at the view's 1/4" scale).
      scale: worldScale(),
      turnDeg: kitTurnOf(handle),
    };
    window.addEventListener("pointermove", applyDeviceResize);
    window.addEventListener("pointerup", endDeviceResize);
    window.addEventListener("pointercancel", endDeviceResize);
    window.addEventListener("keydown", cancelDeviceResize, true);
    event.preventDefault();
    event.stopPropagation();
    return true;
  };
  // On a Page Plot lays out itself (a schedule, a wall layout, a riser) a press picks
  // the Page's own rows and boxes, or the Viewport. A mark drawn over it picks on one
  // click, as on a plan and as in Survey (KAL-1001). One gate, first in line.
  viewport.addEventListener(
    "pointerdown",
    (event) => {
      if (input.focus !== "sheet" || event.button !== 0 || (input.tool ?? "select") !== "select") return;
      if (input.pendingBlockId || input.pendingMarkerNoteId || calibrate.session) return;
      // A plan or a diagram he draws: its Devices and marks pick, drag and box-select from here (diagram-page.ts).
      if (picksOnPage(input.sheet)) return;
      if (event.target instanceof Element && event.target.closest("[data-shape-id], [data-text-shape], [data-handle], [data-handle-shape]")) return;
      if (input.desk.classList.contains("space-pan") || input.desk.classList.contains("is-panning")) return;
      if (event.target instanceof Element && event.target.closest(".viewport-tools, .calibrate-form, .sheet-tools")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      // A page Plot draws is Visio's or Excel's, not paper space: its own shapes and rows pick
      // themselves on the click (riser-trace.ts, show-on.ts). Picking the frame first flashed it blue.
      if (pageOwnsPress(event)) return;
      pickFrameNotDevice();
    },
    true,
  );
  viewport.addEventListener("pointerdown", beginDeviceResize, true);
  bindViewConeDrag({ viewport, desk: input.desk, onTurn: (deviceId, headingDeg, what) => input.onTurnCamera?.(deviceId, headingDeg, what), onCancel: () => input.onCancelDeviceDrag?.() });
  bindPathwayEditing({
    viewport,
    get sheet() { return input.sheet; },
    get document() { return input.document; },
    tool: input.tool ?? "select",
    zoom: input.zoom,
    pointFrom: (event) => viewportInchesFromClient(viewport, input.zoom(), event.clientX, event.clientY),
    onSelectItems: input.onSelectItems,
    onEdit: (pathwayId, patch) => input.onEditPathway?.(pathwayId, patch),
    press: () =>
      routePress({
        pendingBlockId: input.pendingBlockId,
        pendingMarkerNoteId: input.pendingMarkerNoteId,
        calibrating: Boolean(calibrate.session),
        focus: picksOnPage(input.sheet) && input.focus === "sheet" ? "viewport" : input.focus,
      }),
  });
  /** Shift adds, Alt takes away; null when neither key is down (Survey's rule, document/select.ts). */
  const keyedPick = (event: PointerEvent, item: PickItem): PickItem[] | null =>
    input.document
      ? clickWithKeys({
          existing: selectionItems(input.document.selection),
          item,
          groups: (input.document.groups ?? []).filter((group) => group.sheetId === input.sheet.id),
          keys: event,
        })
      : null;
  /** A press on a Page Plot lays out picks the Viewport frame and drops any other pick (frame-pick.ts). */
  const pickFrameNotDevice = (): void => {
    if (input.document && input.document.selection.kind !== "none") input.onSelectItems?.([]);
    pickFrame(input.sheet.id);
  };
  /** Whether a press here picks Devices and marks: inside the Viewport, or right on a plan's Page. */
  const devicesPick = (): boolean => input.focus === "viewport" || (input.focus === "sheet" && picksOnPage(input.sheet));
  /** A press here sets a point there and then: a finger's waits until it is alone, or two fingers that zoom left a point behind. */
  const setsPoint = (event: PointerEvent): boolean => {
    if (event.pointerType !== "touch" || event.button !== 0 || (event.target instanceof Element && event.target.closest("[data-text-editor]"))) return false;
    if (calibrate.session) return calibrate.session.sheetId === input.sheet.id && (calibrate.session.step === "a" || calibrate.session.step === "b");
    return isClickDrawTool(tool) && !streamsNow(tool) && !drawsByDragOut(tool, input.circleConstruction ?? "radius") && !input.pendingBlockId && !input.pendingMarkerNoteId;
  };
  viewport.addEventListener("pointerdown", (event) => {
    if (!setsPoint(event)) {
      pressed(event);
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    unlessTwoFingers(event, () => {
      if (viewport.isConnected) pressed(event);
    });
  });
  const pressed = (event: PointerEvent): void => {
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
      event.preventDefault();
      event.stopPropagation();
      refreshCalibrate();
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
    if (streamsNow(tool) && !calibrate.session && !input.pendingBlockId && !input.pendingMarkerNoteId) {
      const raw = inkPointFromEvent(event);
      const view = viewportBoxInches(input.sheet);
      if (offCanvas(input.sheet, raw.xIn, raw.yIn)) {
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
    // Polyline, Polygon, Arc and the three-point Circle.
    if (event.target instanceof Element && event.target.closest("[data-text-editor]")) return;
    if (
      isClickDrawTool(tool) &&
      !drawsByDragOut(tool, input.circleConstruction ?? "radius") &&
      !calibrate.session &&
      !input.pendingBlockId &&
      !input.pendingMarkerNoteId
    ) {
      // draw.io, Visio and Bluebeam finish a Polyline on a double-click. A
      // pointer event's `detail` is always 0 in Chrome, so the pair is read
      // from the two presses (Survey's double-tap rule). The second press adds
      // no duplicate vertex.
      const press = { x: event.clientX, y: event.clientY, t: event.timeStamp, touch: event.pointerType === "touch" };
      const prior = lastDrawPress;
      lastDrawPress = press;
      if (
        prior &&
        (tool === "polyline" || tool === "polygon" || tool === "wall" || tool === "pathway") && !isMatchMode() &&
        press.t - prior.t <= DOUBLE_TAP_MAX_DELAY_MS &&
        Math.hypot(press.x - prior.x, press.y - prior.y) <= (press.touch ? DOUBLE_TAP_TOUCH_SLOP_PX : DOUBLE_TAP_MOUSE_SLOP_PX)
      ) {
        lastDrawPress = null;
        event.preventDefault();
        event.stopPropagation();
        if ((currentDrawSession()?.points.length ?? 0) >= 2) {
          commitDraw(finishDraw());
        }
        return;
      }
      const raw = pointFromEvent(event);
      const onTick = (point: ScalePoint, px: number): boolean =>
        finishSpots(currentDrawSession()).some((spot) => Math.hypot(spot.xIn - point.xIn, spot.yIn - point.yIn) * PX_PER_IN * worldScale() <= px);
      if (onTick(raw, FINISH_TICK_PX)) {
        lastDrawPress = null;
        event.preventDefault();
        event.stopPropagation();
        commitDraw(finishDraw());
        return;
      }
      const view = viewportBoxInches(input.sheet);
      if (offCanvas(input.sheet, raw.xIn, raw.yIn)) {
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
        devices: liveDevices(),
        zoom: input.zoom(),
        shift: shiftHeld || event.shiftKey,
        press: squarePress(event),
      });
      event.preventDefault();
      event.stopPropagation();
      // A single snap (END, MID...) that found nothing of its kind leaves the point unplaced.
      if (overrideRefuses(resolved.snap)) return;
      // TT's point, FROM's base and M2P's first point are clicks that place nothing yet.
      const via = throughFrom(resolved.point);
      const at = via ? throughMid(via) : null;
      spendSnapOverride();
      if (!at) {
        refreshDraw();
        return;
      }
      // The snap brought the press onto the tick's own point.
      commitDraw(onTick(at, 1) ? finishDraw() : addDrawPoint(at));
      return;
    }
    if (
      input.tool === "erase" &&
      !calibrate.session &&
      !input.pendingBlockId &&
      !input.pendingMarkerNoteId &&
      !(event.target instanceof Element && event.target.closest("[data-resize-handle], [data-cone-handle]"))
    ) {
      const point = pointFromEvent(event);
      eraseSwipe = [point];
      erasePress = { x: event.clientX, y: event.clientY };
      paintErase();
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
    // A finger is not a mouse: on touch, a tap picks the nearest Device within
    // 22 px (a 44 px target), however small the Device is drawn.
    // It picks on release, so a finger that lands near a Device can still pan.
    // A finger on a Marker's own glyph means the Marker: it opens its note
    // (workflow audit 9), even with a Device close by.
    const onMarker = event.target instanceof Element && event.target.closest("[data-marker-id]") !== null;
    const phoneStamp = Boolean(input.pendingBlockId && isPhone() && !calibrate.session);
    const touchPick = !input.pendingBlockId && (input.tool ?? "select") === "select" && isTouchPress(event);
    const tapped = !input.pendingMarkerNoteId && !onMarker && !hasTouchMoveArmed() && (phoneStamp || touchPick)
      ? nearestDeviceMark(event.clientX, event.clientY, phoneStamp ? 12 : 22)
      : null;
    const id = tapped?.dataset.deviceId;
    const drop = (press: PointerEvent): void => {
      if (!input.pendingBlockId) return;
      const point = viewportInchesFromClient(viewport, input.zoom(), press.clientX, press.clientY, viewportBoxInches(input.sheet));
      input.onDropDevice?.(input.pendingBlockId, point.xIn, point.yIn);
    };
    if (id || (phoneStamp && isTouchPress(event))) {
      const start = { x: event.clientX, y: event.clientY, at: performance.now(), pointerId: event.pointerId };
      const gesture = new AbortController();
      const options = { capture: true, signal: input.signal ? AbortSignal.any([input.signal, gesture.signal]) : gesture.signal };
      // A second finger makes it a pinch. A drag or a cancelled touch places nothing.
      window.addEventListener("pointerdown", (other) => {
        if (other.pointerId !== start.pointerId) gesture.abort();
      }, options);
      window.addEventListener("pointercancel", (cancel) => {
        if (cancel.pointerId === start.pointerId) gesture.abort();
      }, options);
      window.addEventListener("pointerup", (up) => {
        if (up.pointerId !== start.pointerId) return;
        gesture.abort();
        if (!viewport.isConnected || Math.hypot(up.clientX - start.x, up.clientY - start.y) >= 10 || performance.now() - start.at >= 600) return;
        if (!id) drop(up);
        else if (!phoneStamp && !devicesPick()) pickFrameNotDevice();
        else input.onSelectItems?.([{ kind: "device", id }]);
      }, options);
      return;
    }
    if (input.pendingBlockId && input.onDropDevice && !calibrate.session) {
      event.preventDefault();
      event.stopPropagation();
      drop(event);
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
      const words = { kind: "shape" as const, id: textSelect.dataset.textShape };
      input.onSelectItems?.(keyedPick(event, words) ?? [words]);
      return;
    }
    const shapeHit = event.target instanceof Element ? event.target.closest("[data-shape-id]") : null;
    const shapeId = shapeHit instanceof Element ? shapeHit.getAttribute("data-shape-id") : null;
    // A Device under a Shape drawn over it (a table, a room) is still the one a
    // click picks: the Devices are the work, the Shapes are drawn around them.
    if (shapeId && (input.tool ?? "select") === "select" && devicesAt(event.clientX, event.clientY).length === 0) {
      event.preventDefault();
      event.stopPropagation();
      const item = { kind: "shape" as const, id: shapeId };
      input.onSelectItems?.(keyedPick(event, item) ?? [item]);
      return;
    }
    const fromTarget = event.target instanceof Element ? event.target.closest("[data-device-id]") : null;
    const deviceHit = fromTarget ?? deviceMarkAt(event.clientX, event.clientY);
    if (deviceHit instanceof HTMLElement && deviceHit.dataset.deviceId) {
      event.preventDefault();
      event.stopPropagation();
      // In Title block mode, and on a Page Plot lays out, a Device is not the thing to pick.
      if (!devicesPick()) {
        pickFrameNotDevice();
        return;
      }
      // Survey's keys: Shift and a click adds the Device, Alt and a click takes it
      // out, and neither starts a drag (device-drag.ts).
      const keyed = keyedPick(event, { kind: "device", id: deviceHit.dataset.deviceId });
      if (keyed) {
        input.onSelectItems?.(keyed);
        return;
      }
      // A picked Device anywhere in the stack under the press keeps the pick, so
      // one reached by cycling can be dragged. A click that does not travel
      // then cycles (feel audit 10).
      // The Shapes under the Device join the stack after it, so a click reaches them too.
      const stack = pickStack(devicesAt(event.clientX, event.clientY), shapesUnder(cyclableShapes(input.sheet), pointFromEvent(event), (worldScale() * PX_PER_IN) / 96));
      const picked = input.document ? selectionItems(input.document.selection).map((item) => `${item.kind}:${item.id}`) : [];
      const held = stack.find((key) => picked.includes(key)) ?? null;
      const key = held ?? `device:${deviceHit.dataset.deviceId}`;
      if (!held) {
        input.onSelectItems?.([itemOfKey(key)]);
      }
      const press = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
      const onUp = (up: PointerEvent): void => {
        if (up.pointerId !== press.pointerId) return;
        window.removeEventListener("pointerup", onUp, true);
        if (Math.hypot(up.clientX - press.x, up.clientY - press.y) > 3) return;
        // Survey: a click on one of several picked things keeps them all.
        const next = held && picked.length > 1 ? null : cycleStackPick({ x: press.x, y: press.y, current: key, stack });
        if (next) input.onSelectItems?.([itemOfKey(next)]);
      };
      window.addEventListener("pointerup", onUp, true);
      return;
    }
    if (input.desk.classList.contains("space-pan") || input.desk.classList.contains("is-panning")) {
      return;
    }
    // Picking by drag belongs to `bindShapeEditing`: one drag is one marquee,
    // with Shift and Alt, instead of version 1's corner-click-corner-click.
    if (!devicesPick()) {
      return;
    }
    if (event.target instanceof Element && event.target.closest(".viewport-tools, .calibrate-form, .sheet-tools")) {
      return;
    }
    if (input.desk.classList.contains("space-pan") || input.desk.classList.contains("is-panning")) {
      return;
    }
    // A finger here may be the start of a pan, and a pan keeps the pick (Survey, Figma):
    // its still tap clears on release, with the marquee's tap rule below.
    if (!isTouchPress(event) && (!(event.target instanceof Element) || !event.target.closest("[data-device-id], [data-marker-id], [data-underlay]"))) {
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
    // A drag on the plan is a window or crossing pick (bindShapeEditing), in
    // Viewport mode as everywhere else (critique 4, finding 1). Moving the
    // Underlay is its own act, Move plan (src/sheet/move-plan.ts), and it
    // carries the Devices and Shapes with it.
  };

  viewport.addEventListener("pointerleave", () => clearPlaceGhost(viewport));
  viewport.addEventListener("pointermove", (event) => {
    if (input.pendingBlockId && event.pointerType !== "touch") {
      const at = viewportInchesFromClient(viewport, input.zoom(), event.clientX, event.clientY, viewportBoxInches(input.sheet));
      paintPlaceGhost({ viewport, document: input.document, sheet: input.sheet, blockId: input.pendingBlockId, xIn: at.xIn, yIn: at.yIn });
    } else {
      clearPlaceGhost(viewport);
    }
    if (bending) {
      const liveBend = bending;
      const point = pointFromEvent(event);
      const handle = input.desk.querySelector<SVGCircleElement>(`[data-bend-handle="${CSS.escape(liveBend.shapeId)}"]`);
      if (handle) {
        handle.setAttribute("cx", String(point.xIn * PX_PER_IN));
        handle.setAttribute("cy", String(point.yIn * PX_PER_IN));
      }
      markSlotDirty("shapes", "resize");
      const shape = input.sheet.shapes.find((item) => item.id === liveBend.shapeId);
      const group = input.desk.querySelector(`[data-shape-id="${CSS.escape(liveBend.shapeId)}"]`);
      if (shape && group && (shape.geom.kind === "line" || shape.geom.kind === "arrow")) {
        const d = `M${shape.geom.a.xIn * PX_PER_IN} ${shape.geom.a.yIn * PX_PER_IN} L${point.xIn * PX_PER_IN} ${point.yIn * PX_PER_IN} L${shape.geom.b.xIn * PX_PER_IN} ${shape.geom.b.yIn * PX_PER_IN}`;
        group.querySelectorAll("path").forEach((path) => path.setAttribute("d", d));
      }
      return;
    }
    if (streaming && streamsNow(tool) && !calibrate.session) {
      appendStreamPoint(inkPointFromEvent(event));
      refreshDraw();
      penHold.move(event.clientX, event.clientY);
      return;
    }
    if (eraseSwipe) {
      eraseSwipe = [...eraseSwipe, pointFromEvent(event)];
      paintErase();
      return;
    }
    if (isClickDrawTool(tool) && !calibrate.session) {
      resolveDrawPoint({
        cursor: pointFromEvent(event),
        sheet: input.sheet,
        devices: liveDevices(),
        zoom: input.zoom(),
        shift: shiftHeld || event.shiftKey,
        press: squarePress(event),
      });
      refreshDraw();
      return;
    }
    if (resizing) {
      // applyDeviceResize, on the window, runs this drag.
      return;
    }
    if (!nudging) {
      return;
    }
    const graphic = placed();
    if (!graphic) {
      return;
    }
    // Both cameras, so the Underlay follows the cursor in a zoomed or added view too.
    const zoom = worldScale();
    const moved = screenDeltaToPlan(event.clientX - startX, event.clientY - startY);
    liveX = originX + moved.dx / (PX_PER_IN * zoom);
    liveY = originY + moved.dy / (PX_PER_IN * zoom);
    graphic.style.left = `${liveX * PX_PER_IN}px`;
    graphic.style.top = `${liveY * PX_PER_IN}px`;
    // The customer's marks ride on the plan (desk-pdf-marks.ts).
    const marks = input.desk.querySelector<HTMLElement>("img[data-pdf-marks]");
    if (marks) Object.assign(marks.style, { left: graphic.style.left, top: graphic.style.top });
    input.onNudgeUnderlay?.(liveX, liveY);
  });

  const endNudge = (event?: PointerEvent): void => {
    if (streaming) {
      streaming = false;
      penHold.stop();
      // A second finger makes it a zoom: the ink the first one left goes.
      if (event?.type === "pointercancel" && event.pointerType === "touch") {
        resetDrawSession();
        refreshDraw();
        return;
      }
      commitDraw(finishDraw());
      return;
    }
    if (eraseSwipe) {
      const path = eraseSwipe;
      const from = erasePress;
      eraseSwipe = null;
      clearErase(input.desk, drawOverlay);
      // A cancelled press (a second finger, a lost pointer) takes nothing.
      if (event?.type === "pointercancel") return;
      const still = !event || !from || Math.hypot(event.clientX - from.x, event.clientY - from.y) <= CLICK_VS_DRAG_PX;
      if (still) input.onEraseAt?.(path[0]!.xIn, path[0]!.yIn);
      else input.onPartialErase?.(path);
      return;
    }
    if (bending && event) {
      const point = pointFromEvent(event);
      input.onBendShape?.(bending.shapeId, point);
      bending = null;
      return;
    }
    if (resizing) {
      // The whole end, not the flag alone: that left the window's move, release and Esc listeners on after every corner drag.
      endDeviceResize();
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
  textTaps.sheetOf = () => input.sheet;
  textTaps.tool = tool;
  installTextTaps();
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
  /** True when a tool was released, so this Esc is spent and the mode stays (round 7 review). */
  onReleaseTool?: () => boolean | void;
  /** Let go of the mark the tool drew last. */
  onDropPick?: () => void;
}): () => void {
  const tool = input.tool;
  if (!isDrawTool(tool) || !isDragOutTool(tool)) {
    return () => {};
  }
  let active: number | null = null;
  /** Where the first press of a span landed on screen; null when the press was the second point. */
  let pressed: { x: number; y: number } | null = null;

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
  const resolveHit = (event: PointerEvent) =>
    resolveDrawPoint({ cursor: pointFrom(event), sheet: input.sheet, devices: input.document?.devices ?? [], zoom: input.zoom(), shift: event.shiftKey, press: squarePress(event) });
  const resolve = (event: PointerEvent): ScalePoint => resolveHit(event).point;

  const onMove = (event: PointerEvent): void => {
    if (active === null || event.pointerId !== active) {
      return;
    }
    if (event.buttons === 0) {
      // Chrome sends a move of its own, with no button, when the page is painted under a still
      // pointer (Shift does that). It has not moved, so it is not the button coming up.
      if (pressed && event.clientX === pressed.x && event.clientY === pressed.y) return;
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
    // A press that slips a pixel or two (a touch pad tap) is a click, not a drag. Snap could pull
    // the two ends of so small a slip well apart and leave a speck of a Rectangle, so the screen
    // travel decides, and a click sets the first point as it does for a Line.
    const slip = pressed && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) <= CLICK_VS_DRAG_PX;
    const start = slip ? currentDragOut()?.start : undefined;
    pressed = null;
    const commit = commitDragOut({ pointerId, point: start ?? resolve(event), zoom: input.zoom() });
    // A single snap (END, MID...) armed for the second click was used by this release.
    spendSnapOverride();
    if (commit && (commit.type === "drawText" || commit.type === "drawCallout") && !commit.text) {
      // A Text box drawn by drag still has to be told what it says.
      askShapeTextIn(commit, input.sheet, (text) => input.onDraw?.({ ...commit, text }));
      // The box or leader he let go of is no longer being measured.
      document.querySelector("[data-command-readout]")?.replaceChildren();
      const stop = onTextEditChange(() => {
        if (isEditingText()) return;
        stop();
        repaint();
      });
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
    // The last mark's handles stepped aside for this draft; the pick goes with it, as in Survey.
    input.onDropPick?.();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    // Esc in the command line or a text editor belongs to that field, not the draw.
    if (event.key !== "Escape" || isTextEntryTarget(event.target) || ownsKeys(event.target)) {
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
    // One Esc, one step back: releasing the tool keeps the Viewport and its zoom.
    if (input.onReleaseTool?.() === true) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  // A second finger turns the gesture into a pinch: whatever this one started
  // is put back, and no pick or move is written (feel audit 15).
  const onOther = (event: PointerEvent): void => {
    if (active !== null && event.pointerId !== active) {
      abandon();
    }
  };

  const attach = (): void => {
    window.addEventListener("pointerdown", onOther, true);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", abandon);
  };

  const detach = (): void => {
    window.removeEventListener("pointerdown", onOther, true);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", finish);
    window.removeEventListener("pointercancel", abandon);
  };

  const onDown = (event: PointerEvent): void => {
    if (event.button !== 0 || calibrate.session) {
      return;
    }
    // A press in the box being typed in, or on its cross and tick, is not a new mark.
    if (event.target instanceof Element && event.target.closest("[data-text-editor]")) return;
    const raw = pointFrom(event);
    const view = viewportBoxInches(input.sheet);
    if (offCanvas(input.sheet, raw.xIn, raw.yIn)) {
      return;
    }
    arm();
    const hit = resolveHit(event);
    // A single snap (END, MID...) that found nothing of its kind leaves the point unplaced.
    if (overrideRefuses(hit.snap)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (clickTaken()) {
      // TT's point, or FROM's base point (then the offset is typed in the Distance field).
      event.preventDefault();
      event.stopPropagation();
      throughFrom(hit.point);
      spendSnapOverride();
      repaint();
      return;
    }
    // A click with FROM's base already down cancels FROM, as an absolute point does in AutoCAD.
    throughFrom(hit.point);
    if (midActive()) {
      // M2P (Mid Between 2 Points): two clicks make this one point, placed as a click, never a drag.
      event.preventDefault();
      event.stopPropagation();
      const at = throughMid(hit.point);
      spendSnapOverride();
      if (at && beginDragOut({ pointerId: event.pointerId, point: at })) {
        const commit = commitDragOut({ pointerId: event.pointerId, point: at, zoom: input.zoom() });
        if (commit) input.onDraw?.(commit);
      }
      repaint();
      return;
    }
    const waiting = hasWaitingPoint();
    if (!beginDragOut({ pointerId: event.pointerId, point: hit.point })) {
      return;
    }
    // This press set the first point; with a point already waiting, the release sets the second.
    if (!waiting) spendSnapOverride();
    pressed = waiting ? null : { x: event.clientX, y: event.clientY };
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
 * A new Text box or Callout is typed in place, over the box he just drew
 * (Survey's TextEditOverlay, draw.io, Rayon). Both draw paths use it -- the
 * click-per-point one in `bindUnderlay` and the drag-out one in
 * `bindDrawGestures`. Nothing is placed until he leaves the editor with text.
 */
function askShapeTextIn(commit: DrawCommit, sheet: Sheet, onDone: (text: string) => void): void {
  if (commit.type !== "drawText" && commit.type !== "drawCallout") {
    return;
  }
  const paint = paintForTool(toolSettings(), commit.type === "drawCallout" ? "callout" : "text");
  const kind = commit.type === "drawCallout" ? "callout" : "text";
  const box = {
    ...parseWordMarks(paint),
    color: wordsInk({ geom: { ...parseWordMarks(paint), kind }, stroke: commit.stroke }),
    xIn: Math.min(commit.a.xIn, commit.b.xIn),
    yIn: Math.min(commit.a.yIn, commit.b.yIn),
    widthIn: Math.abs(commit.b.xIn - commit.a.xIn),
    heightIn: Math.abs(commit.b.yIn - commit.a.yIn),
    // Typed at the size the box will print at (text-size.ts, UI audit 21).
    sizePt: paint.sizePt ?? firstTextSizePt(sheet),
    regular: paint.bold !== true,
    side: paint.align ?? ("left" as const),
    // A new Text box closes up to its words, so only a Callout has room to move them.
    ...(kind === "callout" ? { row: newTextRow(kind, paint) } : {}),
  };
  openTextEditor({ box, seed: "", label: commit.type === "drawCallout" ? "Callout text" : "Text box text", onCommit: onDone });
  // After the box is up: opening it shuts the last one, which forgets the last one's line.
  setTypedCallout(commit.type === "drawCallout" ? { tip: commit.tip, origin: { xIn: box.xIn, yIn: box.yIn } } : null);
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
      /** A lone Callout held by its words: its arrow stays where it points. A copy takes the whole mark. */
      holdTips: boolean;
      /** The pick's box at the press, and everything else it can line up with. */
      box: Box | null;
      targets: Box[];
      /** What each picked Shape paints at the press, to hold the move inside the frame. */
      paints: Box[];
      held: boolean;
    }
  /** A pick of Shapes and Devices together, or Devices dragged by the bare plan between them (Survey's group move). */
  | { kind: "pickMove"; items: PickItem[]; origin: ScalePoint; start: ScalePoint; moved: boolean; dx: number; dy: number; box: Box | null; targets: Box[]; paints: Box[]; held: boolean }
  | { kind: "resize"; words: boolean; id: string; handle: HandleId; box: Box; grab: ScalePoint; pad: { x: number; y: number }; press: ScalePoint; moved: boolean; pin: Pin; frame: ShapeFrame; targets?: Box[]; lines?: GuideLine[]; gate?: SquareGate | null; square?: SquareLine | null }
  | { kind: "rotate"; id: string; center: ScalePoint; from: number; /** The Shape's own turn at the press. */ start: number; press: ScalePoint; moved: boolean; applied: number; key: string; framed: boolean }
  /** Visio's pin, dragged to a new spot on its box (selection-handles ruling 2). */
  | { kind: "pin"; key: string; box: Box; press: ScalePoint; moved: boolean; from: ScalePoint; pin: Pin; target: PinTarget; point: ScalePoint; frame?: ShapeFrame; shapeId?: string }
  | { kind: "endpoint"; id: string; end: ShapeEnd; grab: ScalePoint; anchor: ScalePoint; press: ScalePoint; moved: boolean }
  | {
      /** A vertex grip, or a ghost grip that has just added one (draw.io). */
      kind: "vertex";
      id: string;
      index: number;
      grab: ScalePoint;
      anchor: ScalePoint | null;
      press: ScalePoint;
      moved: boolean;
      inserted: boolean;
      /** A Line's ghost adds its vertex only once the drag starts, so a click writes nothing. */
      pending: { after: number; point: ScalePoint; curve?: true } | null;
    }
  | { kind: "bend"; id: string; press: ScalePoint; moved: boolean }
  /** A Polyline side's middle grip bending that side into an arc through the pointer (polyline-arcs.ts). */
  | { kind: "arcSide"; id: string; after: number; press: ScalePoint; moved: boolean }
  /** The box around a multi-selection: a corner scales the pick, a turn zone turns it. */
  | { kind: "groupScale"; anchor: ScalePoint; far: ScalePoint; middle: ScalePoint; corner: ScalePoint; press: ScalePoint; moved: boolean; last: number; lastY: number; flipX: boolean; flipY: boolean; handle: HandleId; least: { x: number; y: number } }
  | { kind: "groupRotate"; center: ScalePoint; from: number; /** A lone Device's turn at the press; 0 for a pick of several. */ start: number; press: ScalePoint; moved: boolean; last: number; key: string }
  /** `flip`: Space swapped Window and Crossing. `onMark`: the press picked a mark, so a plain click keeps that pick. */
  | { kind: "marquee"; /** Lasso Select: the line drawn so far. */ trail?: ScalePoint[]; start: ScalePoint; last: ScalePoint; live: boolean; flip: boolean; onMark: boolean; shiftKey: boolean; altKey: boolean; tap?: { x: number; y: number } };

/**
 * Selection and editing: move, resize, rotate, endpoint drag, bend, marquee and
 * keyboard nudge. Version 1 had none of these (AUDIT SH-2, SH-3, SH-14).
 *
 * One gesture is one undo step: every live frame reports `skip` and only the
 * release reports `normal`, which is spec 8's granularity rule and item 30.
 */
export type PickTransform =
  | { readonly verb: "move"; readonly dxIn: number; readonly dyIn: number }
  | { readonly verb: "scale"; readonly ratio: number; readonly origin: ScalePoint; readonly ratioY?: number; readonly flipX?: boolean; readonly flipY?: boolean }
  | { readonly verb: "rotate"; readonly deg: number; readonly center: ScalePoint; readonly turnDevices?: boolean };

/** Presses a handle gave back to the drawing tool. */
const passedOn = new WeakSet<Event>();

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
  /** `holdTips`: a Callout dragged by its words, so its arrow stays where it points. */
  onMoveShapes?: (ids: readonly string[], dxIn: number, dyIn: number, policy: EditPolicy, holdTips?: boolean) => void;
  /** `words`: the box is a Callout's words' box, not the box round its arrow too. */
  onResizeShape?: (id: string, box: Box, policy: EditPolicy, words?: boolean) => void;
  /** Turn one Shape by `deg` more, about `center` (the pin) or its own middle. */
  onRotateShape?: (id: string, deg: number, policy: EditPolicy, center?: ScalePoint) => void;
  onSetShapeEnd?: (id: string, end: ShapeEnd, point: ScalePoint, policy: EditPolicy) => void;
  onBendShape?: (id: string, mid: ScalePoint | null, policy: EditPolicy) => void;
  onEditVertex?: (id: string, op: VertexOp, policy: EditPolicy) => void;
  /** Move, scale or turn the whole pick, from where it was when the drag began. */
  onTransformPick?: (edit: PickTransform, policy: EditPolicy) => void;
  /** Save a lone Device's pin (Visio's LocPin), or null to put it back to its Block's. */
  onSetDevicePin?: (deviceId: string, pin: DevicePin | null) => void;
  onSetShapePin?: (shapeId: string, pin: Pin | null) => void;
  onDeleteShapes?: (ids: readonly string[]) => void;
  /** An arrow key with a pick: move every picked Shape and Device by this much. */
  onNudge?: (dxIn: number, dyIn: number) => void;
  /**
   * Spec 5.4 gives `Esc` an in-flight marquee to cancel, and a drag deserves the
   * same. Live frames are written to the document rather than transformed on
   * screen, so putting a canceled drag back means putting the document back:
   * `onEditStart` is where whoever owns it takes a copy, `onEditCancel` is where
   * that copy goes back, and `onEditEnd` says the pointer has let go, whichever
   * way the gesture ended.
   */
  onEditStart?: () => void;
  onEditCancel?: () => void;
  onEditEnd?: () => void;
}): () => void {
  // With a drawing tool on, the mark it just drew keeps live handles (Survey): a press on a handle
  // resizes it, and a press anywhere else draws the next one.
  const armed = isDrawTool(input.tool) && leavesPicked(input.tool);
  if (input.tool !== "select" && !armed) {
    return () => {};
  }
  // Read at event time: a patch paint moves the document on without a rebind.
  const liveDevices = () => input.document?.devices ?? [];
  const liveGroups = () => input.document?.groups ?? [];
  let drag: EditDrag | null = null;
  let pointerId: number | null = null;

  // Only a pick that lives on this Sheet. A row picked on a schedule, a wall layout or a panel
  // page picks its Devices on their plan, and an arrow key there nudged them on that plan,
  // out of sight (broken-feel audit, 2026-11-10). Now the arrow pans, as with nothing picked.
  const selected = (): PickItem[] => {
    const selection = input.document?.selection;
    if (!selection || (selection.kind !== "none" && selection.sheetId !== input.sheet.id)) return [];
    return selectionItems(selection);
  };

  const shapeIdsSelected = (): string[] =>
    selected()
      .filter((item) => item.kind === "shape")
      .map((item) => item.id)
      .filter((id) => {
        const shape = input.sheet.shapes.find((entry) => entry.id === id);
        return shape ? !isShapeHeld(input.sheet, shape) : false;
      });

  const pointFrom = (event: PointerEvent): ScalePoint =>
    viewportInchesFromClient(input.viewport, input.zoom(), event.clientX, event.clientY);

  const snapped = (event: PointerEvent): ScalePoint =>
    resolveDrawPoint({ cursor: pointFrom(event), sheet: input.sheet, devices: liveDevices(), zoom: feelZoom(), shift: event.shiftKey }).point;

  /**
   * The middle of a filled Shape, picked in geometry rather than by the DOM: the
   * fat hit target is a stroke, so nothing is painted across its inside for a
   * press to land on. A Shape with no Fill is picked by its line alone, as in
   * Survey (SVGAnnotationLayer `hasFill ? 'all' : 'stroke'`).
   */
  const interiorPick = (point: ScalePoint): string | null => {
    const visible = input.sheet.shapes.filter(
      (shape) => hasSolidMiddle(shape) && !isLayerHidden(input.sheet.layerStates, shape.layerId) && !isLayerLocked(input.sheet.layerStates, shape.layerId),
    );
    return interiorShapeUnderPointer({ shapes: visible, point, zoom: feelZoom() })?.id ?? null;
  };

  /**
   * Spec 87 puts snap on new points -- an endpoint, a bend, a resized corner --
   * so that they land on our work. A body move and a turn are not new points:
   * they read the travel of the pointer, and letting the cursor jump to a nearby
   * endpoint there sent the whole shape with it.
   */
  const pointFor = (kind: string, event: PointerEvent): ScalePoint =>
    // A pick box's corner is not a new point either: Survey's group resize reads the pointer as it is
    // (useSVGInteraction "group-resize"). With the drawing's 16 px snap the corner leapt 12 px and then
    // stood still for 20 (drag trace, 2026-11-09). A lone box's handle has its own 6 px edge snap (resizeTarget).
    kind === "marquee" || kind === "move" || kind === "pickMove" || kind === "rotate" || kind === "groupRotate" || kind === "groupScale" || kind === "resize" ? pointFrom(event) : snapped(event);

  const shapeOf = (id: string) => input.sheet.shapes.find((shape) => shape.id === id) ?? null;

  /** A click on overlapping Shapes that does not travel: a second click on the spot picks the next one down. */
  const cycleOnRelease = (event: PointerEvent, current: string, stack: readonly string[]): void => {
    const press = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    const onUp = (up: PointerEvent): void => {
      if (up.pointerId !== press.pointerId) return;
      window.removeEventListener("pointerup", onUp, true);
      if (Math.hypot(up.clientX - press.x, up.clientY - press.y) > 3) return;
      const next = cycleStackPick({ x: press.x, y: press.y, current, stack });
      if (next) input.onSelectItems?.([itemOfKey(next)]);
    };
    window.addEventListener("pointerup", onUp, true);
  };

  /** A grip's point for this frame: offset held, self left out of snap, Shift at 15 degrees. */
  const gripPoint = (state: { id: string; grab: ScalePoint; anchor: ScalePoint | null }, event: PointerEvent): ScalePoint =>
    gripCursor({
      raw: pointFrom(event),
      grab: state.grab,
      shapeId: state.id,
      anchor: state.anchor,
      shiftKey: event.shiftKey,
      sheet: input.sheet,
      devices: liveDevices(),
      zoom: screenScale(),
    });

  /** A box resize in hand, as both kinds of frame read it. */
  type BoxResize = {
    id: string;
    words: boolean;
    handle: HandleId;
    box: Box;
    grab: ScalePoint;
    pad: { x: number; y: number };
    frame: ShapeFrame;
    gate?: SquareGate | null;
    square?: SquareLine | null;
    corner?: "tl" | "tr" | "bl" | "br" | null;
  };

  /** The box a resize frame asks for: the padded box resized, the pad taken back off. */
  const resizeTarget = (state: BoxResize & { targets?: Box[]; lines?: GuideLine[] }, event: PointerEvent): Box => {
    state.lines = [];
    state.square = null;
    if (state.frame.deg) return turnedResizeTarget(state, event);
    const raw = pointFrom(event);
    let pointer = { xIn: raw.xIn + state.grab.xIn, yIn: raw.yIn + state.grab.yIn };
    // A circle or an arc cannot stretch, so its box always scales both ways
    // alike; otherwise the fitted circle slid off the corner it was anchored on.
    const kind = shapeOf(state.id)?.geom.kind;
    const round = kind === "circle" || kind === "arc";
    const centered = event.ctrlKey || event.metaKey || event.altKey;
    const constrained = event.shiftKey || round || keepsShape(kind, state.handle);
    // The far side holds still, as in Visio, draw.io and Survey; Ctrl or Cmd (Visio) or Alt (Survey) holds the middle.
    const anchor = resizeAnchorFor({ handle: state.handle, box: state.box, centered });
    // Survey (snapGuides.js `snapResizePoint`): the dragged edge pulls onto
    // other marks' edges within 6 screen px, each axis on its own, and a guide
    // says which. This was the drawing's object snap (16 px), which threw an
    // edge 14 px ahead of the hand and then held it for 14 more (drag trace,
    // 2026-11-09). A locked ratio or a resize from the middle moves more than
    // the grabbed edge, so those go free, and so does Alt.
    let at: { atX: number | null; atY: number | null } = { atX: null, atY: null };
    if (isSnapping() && !constrained && !centered) {
      state.targets ??= guideTargets([state.id]);
      const pull = edgePull(pointer, handleAxesOf(state.handle), state.targets, GUIDE_PULL_PX / (PX_PER_IN * screenScale()));
      pointer = { xIn: pointer.xIn + pull.dx, yIn: pointer.yIn + pull.dy };
      at = pull;
    }
    const padded = resizeAbout({ handle: state.handle, box: state.box, pointer, anchor, constrained });
    if (at.atX !== null || at.atY !== null) state.lines = edgeLines(padded, at.atX, at.atY, state.targets ?? []);
    return settled(state, event, unpadBox(padded, state.pad), anchor, at.atX !== null, at.atY !== null);
  };

  /**
   * Survey's square snap on a resize (square-snap.ts, KAL-1061). Shift and Alt
   * go free of it, as does a resize from the middle; the line it draws lands on
   * `state.square`.
   */
  const settled = (state: BoxResize, event: PointerEvent, next: Box, anchor: ScalePoint, heldX: boolean, heldY: boolean): Box => {
    if (state.words || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || !isSnapping() || !settlesSquare(shapeOf(state.id))) return next;
    const result = settleResizedBox({
      handle: state.handle,
      start: unpadBox(state.box, state.pad),
      next,
      anchor,
      gate: state.gate ?? null,
      zoom: screenScale(),
      coarse: squarePress(event).coarse,
      heldX,
      heldY,
    });
    state.gate = result.gate;
    // The line of a turned Shape is laid down once its box is back on the paper.
    if (result.corner) state.square = squareLineOf(result.box, 0, result.corner);
    state.corner = result.corner;
    return result.box;
  };

  /** A picture's corner keeps its proportions without Shift, as Survey's `keepsProportions`; its sides may still stretch it. */
  const keepsShape = (kind: string | undefined, handle: HandleId): boolean => kind === "image" && CORNER_IDS.includes(handle);

  /**
   * Survey's resize of a turned Shape (useSVGInteraction, "rotation-aware
   * resize"): the pointer is turned back into the Shape's upright frame, the
   * box grows there with the far side held, and the new box's middle is laid
   * back onto the paper, so the far side stays put on the page. Like Survey, a
   * turned Shape's edges do not snap to other marks.
   */
  const turnedResizeTarget = (state: BoxResize, event: PointerEvent): Box => {
    const raw = paperToFrame(state.frame, pointFrom(event));
    const pointer = { xIn: raw.xIn + state.grab.xIn, yIn: raw.yIn + state.grab.yIn };
    const kind = shapeOf(state.id)?.geom.kind;
    const round = kind === "circle" || kind === "arc";
    const anchor = resizeAnchorFor({ handle: state.handle, box: state.box, centered: event.ctrlKey || event.metaKey || event.altKey });
    const asked = unpadBox(resizeAbout({ handle: state.handle, box: state.box, pointer, anchor, constrained: event.shiftKey || round || keepsShape(kind, state.handle) }), state.pad);
    const upright = settled(state, event, asked, anchor, false, false);
    const middle = frameToPaper(state.frame, { xIn: upright.xIn + upright.widthIn / 2, yIn: upright.yIn + upright.heightIn / 2 });
    const laid = { ...upright, xIn: middle.xIn - upright.widthIn / 2, yIn: middle.yIn - upright.heightIn / 2 };
    if (state.corner) state.square = squareLineOf(laid, state.frame.deg, state.corner);
    return laid;
  };

  /** Paint the picked grip without a repaint: the next repaint reads grip-state. */
  const markPicked = (id: string, index: number | null): void => {
    input.viewport.querySelectorAll(".handle-vertex.is-picked").forEach((node) => node.classList.remove("is-picked"));
    if (index !== null) {
      input.viewport
        .querySelector(`.handle-vertex[data-handle="v${index}"][data-handle-shape="${CSS.escape(id)}"]`)
        ?.classList.add("is-picked");
    }
  };

  /** Draw.io: Alt-click, a double-click or Delete on a grip takes that vertex away. */
  const removeVertex = (id: string, index: number): void => {
    const shape = shapeOf(id);
    const spec = shape ? vertexSpec(shape.geom) : null;
    pickVertex(null);
    if (!spec || spec.points.length <= spec.min) {
      return;
    }
    input.onEditVertex?.(id, { op: "remove", index }, "normal");
  };

  /** A press on a vertex or ghost grip. True when it took the press. */
  const pressGrip = (event: PointerEvent, id: string, which: string, point: ScalePoint): boolean => {
    const shape = shapeOf(id);
    const spec = shape ? vertexSpec(shape.geom) : null;
    if (!shape || !spec || isShapeHeld(input.sheet, shape)) {
      return false;
    }
    const vertex = gripIndex(which, "v");
    const ghost = gripIndex(which, "m");
    if (vertex !== null && spec.points[vertex]) {
      if (event.altKey || pressCount(event) >= 2) {
        removeVertex(id, vertex);
        return true;
      }
      pickVertex({ shapeId: id, index: vertex });
      markPicked(id, vertex);
      drag = {
        kind: "vertex",
        id,
        index: vertex,
        grab: grabOffset(spec.points[vertex]!, point),
        anchor: vertexAnchor(spec, vertex),
        press: point,
        moved: false,
        inserted: false,
        pending: null,
      };
    } else if (ghost !== null && spec.canInsert && spec.points[ghost]) {
      const a = spec.points[ghost]!;
      const b = spec.points[(ghost + 1) % spec.points.length]!;
      const mid = { xIn: (a.xIn + b.xIn) / 2, yIn: (a.yIn + b.yIn) / 2 };
      // A Polyline side: an arc's grip reshapes the arc; Ctrl (Cmd on a Mac) on a straight side's grip bends it.
      if (shape.geom.kind === "polyline" && ((spec.bulges?.[ghost] ?? 0) !== 0 || event.ctrlKey || event.metaKey)) {
        drag = { kind: "arcSide", id, after: ghost, press: point, moved: false };
        pointerId = event.pointerId;
        input.onEditStart?.();
        attach();
        return true;
      }
      if (shape.geom.kind === "line" || shape.geom.kind === "arrow") {
        // Survey's middle dot: a drag bends the line into a curve through it; Alt makes a corner.
        // It bends once the drag starts, so a click on a Line's middle changes nothing and writes no undo step.
        drag = { kind: "vertex", id, index: ghost + 1, grab: grabOffset(mid, point), anchor: a, press: point, moved: false, inserted: false, pending: { after: ghost, point: mid, ...(shape.geom.mid || event.altKey ? {} : { curve: true as const }) } };
        pointerId = event.pointerId;
        input.onEditStart?.();
        attach();
        return true;
      }
      input.onEditStart?.();
      input.onEditVertex?.(id, { op: "insert", after: ghost, point: mid }, "skip");
      pickVertex({ shapeId: id, index: ghost + 1 });
      drag = { kind: "vertex", id, index: ghost + 1, grab: grabOffset(mid, point), anchor: a, press: point, moved: false, inserted: true, pending: null };
      pointerId = event.pointerId;
      attach();
      return true;
    } else {
      return false;
    }
    pointerId = event.pointerId;
    input.onEditStart?.();
    attach();
    return true;
  };

  /** Screen px per overlay user unit: the sheet camera times the plan camera. */
  const screenScale = (): number => {
    // The plan's box on screen over its box in layout: both cameras at once.
    const world = input.viewport.querySelector<HTMLElement>("[data-viewport-world]");
    const painted = world && world.offsetWidth > 0 ? paintedScale(world) : 0;
    return painted > 0 ? painted : input.zoom();
  };

  /**
   * The zoom the hand feels: screen px per inch of the plan over 96. `input.zoom()` is the Sheet's
   * camera alone, so with the plan zoomed inside its frame a 3 px drag gate was 9 px at 320% and
   * 1 px at 35%, and the grab reach grew and shrank the same way (zoom ends, 2026-11-10).
   */
  const feelZoom = (): number => (screenScale() * PX_PER_IN) / 96;

  const paintMarquee = (start: ScalePoint, current: ScalePoint | null, flip = false, unseen = false): void => {
    if (input.overlay) {
      paintPickOverlay(
        input.overlay,
        input.sheet,
        current && !unseen ? { x0: start.xIn, y0: start.yIn, x1: current.xIn, y1: current.yIn, flip } : null,
        screenScale(),
        liveViewportTurn(),
      );
    }
    // Rayon pre-highlights what the window or crossing would pick, live.
    if (!current) {
      markPrehighlight(input.viewport, null);
      return;
    }
    const would = pickByMarquee({ sheet: input.sheet, devices: liveDevices(), groups: liveGroups(), x0: start.xIn, y0: start.yIn, x1: current.xIn, y1: current.yIn, turnDeg: liveViewportTurn(), flip });
    markPrehighlight(input.viewport, would.items);
  };

  /** Survey's lasso: drawn off to the right first it is a Window, to the left a Crossing; Space swaps them. */
  const lassoMode = (trail: readonly ScalePoint[], flip: boolean): MarqueeMode => {
    const turn = (liveViewportTurn() * Math.PI) / 180;
    const across = (p: ScalePoint): number => (p.xIn - trail[0]!.xIn) * Math.cos(turn) - (p.yIn - trail[0]!.yIn) * Math.sin(turn);
    const first = trail.find((p) => Math.abs(across(p)) * feelZoom() * 96 >= 5);
    return flipMode(first && across(first) < 0 ? "crossing" : "window", flip);
  };

  const inLasso = (trail: readonly ScalePoint[], flip: boolean): PickItem[] =>
    pickByPolygon({ sheet: input.sheet, devices: liveDevices(), groups: liveGroups(), points: trail, mode: lassoMode(trail, flip) });

  const paintLasso = (trail: readonly ScalePoint[], flip: boolean): void => {
    if (input.overlay) paintLassoOverlay(input.overlay, input.sheet, trail, lassoMode(trail, flip), screenScale());
    markPrehighlight(input.viewport, inLasso(trail, flip));
  };

  const paintGuides = (lines: readonly GuideLine[], pills = "", zoom?: number): void => {
    if (!input.overlay) {
      return;
    }
    if (lines.length === 0 && !pills) {
      input.overlay.replaceChildren();
      return;
    }
    const view = viewportBoxInches(input.sheet);
    input.overlay.setAttribute("viewBox", `0 0 ${view.w * PX_PER_IN} ${view.h * PX_PER_IN}`);
    input.overlay.innerHTML = guidesSvg(lines, lines.length === 0 ? 1 : (zoom ?? screenScale())) + pills;
  };

  /** Paper inches per world inch, for the move pill's feet and inches. */
  const sheetScale = (): number | null => {
    const underlay = input.sheet.viewport.underlay;
    return underlay ? (pageScaleOf(underlay)?.paperInPerWorldIn ?? null) : null;
  };

  /** Everything on this Sheet a moving pick can line up with, as boxes. */
  const guideTargets = (ids: readonly string[]): Box[] => {
    const moving = new Set(ids);
    // Survey lines a drag up only with marks he can see (useSVGInteraction
    // `collectSnapTargets`: "boxesTouch(box, visible)"), so nothing off screen pulls it.
    const frame = input.viewport.getBoundingClientRect();
    const seen = [
      [Math.max(frame.left, 0), Math.max(frame.top, 0)],
      [Math.min(frame.right, window.innerWidth), Math.max(frame.top, 0)],
      [Math.min(frame.right, window.innerWidth), Math.min(frame.bottom, window.innerHeight)],
      [Math.max(frame.left, 0), Math.min(frame.bottom, window.innerHeight)],
    ].map(([x, y]) => viewportInchesFromClient(input.viewport, input.zoom(), x!, y!));
    const x0 = Math.min(...seen.map((point) => point.xIn));
    const x1 = Math.max(...seen.map((point) => point.xIn));
    const y0 = Math.min(...seen.map((point) => point.yIn));
    const y1 = Math.max(...seen.map((point) => point.yIn));
    const inSight = (box: Box): boolean =>
      !(x1 > x0 && y1 > y0) || (box.xIn <= x1 && box.xIn + box.widthIn >= x0 && box.yIn <= y1 && box.yIn + box.heightIn >= y0);
    const shapes = input.sheet.shapes
      .filter((shape) => !moving.has(shape.id) && !isLayerHidden(input.sheet.layerStates, shape.layerId))
      .map((shape) => shownBox(shape));
    const placed = liveDevices()
      .map((device) => device.placement)
      .filter((placement) => placement.kind === "placed" && placement.sheetId === input.sheet.id)
      .map((placement) => deviceBox(placement as { xIn: number; yIn: number; widthIn: number; heightIn: number }));
    return [...shapes, ...placed].filter(inSight);
  };

  /** The box the multi-selection handles are drawn on: Shapes, and Devices as painted. */
  const groupScaleEdit = (state: { last: number; lastY: number; anchor: ScalePoint; flipX: boolean; flipY: boolean }): PickTransform => ({
    verb: "scale",
    ratio: state.last,
    origin: state.anchor,
    ...(Math.abs(state.lastY - state.last) > 1e-9 ? { ratioY: state.lastY } : {}),
    ...(state.flipX ? { flipX: true } : {}),
    ...(state.flipY ? { flipY: true } : {}),
  });

  const pickBox = (): Box | null => {
    const doc = input.document;
    if (selected().length > 1) return selectionBox({ devices: liveDevices(), sheet: input.sheet, zoom: screenScale(), items: selected() });
    const boxes: Box[] = [];
    for (const item of selected()) {
      const shape = item.kind === "shape" ? shapeOf(item.id) : null;
      if (shape) boxes.push(shownBox(shape));
      const device = item.kind === "device" ? doc?.devices.find((entry) => entry.id === item.id) : null;
      if (device?.placement.kind === "placed") {
        const painted = paintedDeviceBox(device.placement, screenScale());
        // A lone Device's handles sit on its frame (select-ui.ts), so its pin does too.
        boxes.push(deviceFrameBox(painted, screenScale(), coarsePointer()));
      }
    }
    if (boxes.length === 0) return null;
    const x0 = Math.min(...boxes.map((box) => box.xIn));
    const y0 = Math.min(...boxes.map((box) => box.yIn));
    const x1 = Math.max(...boxes.map((box) => box.xIn + box.widthIn));
    const y1 = Math.max(...boxes.map((box) => box.yIn + box.heightIn));
    return { xIn: x0, yIn: y0, widthIn: x1 - x0, heightIn: y1 - y0 };
  };

  const unionBox = (ids: readonly string[]): Box | null => {
    const boxes = ids.map((id) => shapeOf(id)).filter((shape): shape is Shape => shape !== null).map((shape) => shownBox(shape));
    if (boxes.length === 0) {
      return null;
    }
    const x0 = Math.min(...boxes.map((box) => box.xIn));
    const y0 = Math.min(...boxes.map((box) => box.yIn));
    const x1 = Math.max(...boxes.map((box) => box.xIn + box.widthIn));
    const y1 = Math.max(...boxes.map((box) => box.yIn + box.heightIn));
    return { xIn: x0, yIn: y0, widthIn: x1 - x0, heightIn: y1 - y0 };
  };

  /** How far a move drag has gone: Ortho, the smart guides and the Viewport's edge all have their say. */
  const travelOf = (state: { origin: ScalePoint; box: Box | null; targets: Box[]; paints: Box[] }, point: ScalePoint, event: PointerEvent): { dx: number; dy: number; lines: readonly GuideLine[]; held: boolean } => {
    // Rayon's smart guides: the travel is pulled onto the nearest alignment
    // with the rest of the Sheet, and the magenta guides say which. Alt skips.
    let dx = point.xIn - state.origin.xIn;
    let dy = point.yIn - state.origin.yIn;
    // AutoCAD's Ortho (F8; Shift, pressed at any time in the drag, flips it):
    // the move holds level or plumb on screen, whichever it has traveled furthest along (audit 16).
    const locked = orthoNow(event.shiftKey);
    if (locked) {
      const seen = planDeltaToScreen(dx, dy);
      const square = Math.abs(seen.dx) >= Math.abs(seen.dy) ? screenDeltaToPlan(seen.dx, 0) : screenDeltaToPlan(0, seen.dy);
      dx = square.dx;
      dy = square.dy;
    }
    let lines: readonly GuideLine[] = [];
    if (state.box && !event.altKey && !locked) {
      const moving = { ...state.box, xIn: state.box.xIn + dx, yIn: state.box.yIn + dy };
      const guide = alignGuides(moving, state.targets, GUIDE_PULL_PX / (PX_PER_IN * screenScale()));
      dx += guide.dx;
      dy += guide.dy;
      lines = guide.lines;
    }
    // The pick stops at the Viewport's edge, whole (frame-hold.ts).
    const hold = holdDelta(state.paints, dx, dy, reachOf(input.sheet));
    return { dx: hold.dxIn, dy: hold.dyIn, lines, held: hold.held };
  };

  const onMove = (event: PointerEvent): void => {
    dragTo(event);
    if (drag && drag.kind !== "marquee" && drag.kind !== "pin" && drag.moved) gestureLook(true);
  };

  const dragTo = (event: PointerEvent): void => {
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
      if (drag.tap) {
        return;
      }
      if (!drag.live && !movedFarEnough(feelZoom(), drag.start, point, MARQUEE_DRAG_PX)) {
        return;
      }
      drag.live = true;
      drag.last = point;
      if (drag.trail) {
        const at = drag.trail.at(-1)!;
        if (movedFarEnough(feelZoom(), at, point, LASSO_GAP_PX)) drag.trail.push(point);
        paintLasso(drag.trail, drag.flip);
        return;
      }
      // A detail page draws its own box for the same drag (detail-column-pick.ts): one box shows, and marks go by its colour.
      const pageBox = document.querySelector(".wall-area-pick");
      if (pageBox) drag.flip = pageBox.classList.contains("is-crossing") !== point.xIn < drag.start.xIn;
      paintMarquee(drag.start, point, drag.flip, pageBox !== null);
      return;
    }
    if (drag.kind === "groupScale" || drag.kind === "groupRotate") {
      if (!drag.moved && !movedFarEnough(feelZoom(), drag.press, point)) {
        return;
      }
      drag.moved = true;
      // Read once, before this frame's write: asked again after it, the scale made the browser lay the whole
      // plan out a second time in the frame (4 to 5 ms of each on a plan of 96 Devices, 2026-11-10).
      const zoom = screenScale();
      const at = { x: point.xIn * PX_PER_IN + 22 / zoom, y: point.yIn * PX_PER_IN - 22 / zoom };
      if (drag.kind === "groupScale") {
        // Survey's pick box (useSVGInteraction group resize): a corner stretches both ways freely, Shift keeps
        // the proportions and follows the bigger move; a side grip stretches one way only.
        // The grip moves by the pointer's travel, so a press a pixel off the corner doesn't nudge the other way.
        const grab = { xIn: drag.corner.xIn + point.xIn - drag.press.xIn, yIn: drag.corner.yIn + point.yIn - drag.press.yIn };
        // Survey reads Alt on every frame: held, the pick grows from its middle; let go, the far side holds again.
        const centered = event.ctrlKey || event.metaKey || event.altKey;
        drag.anchor = centered && Math.hypot(drag.middle.xIn - drag.corner.xIn, drag.middle.yIn - drag.corner.yIn) > 1e-6 ? drag.middle : drag.far;
        const { sx, sy, flipX, flipY } = groupStretch(drag.handle, drag.anchor, drag.corner, grab, event.shiftKey, drag.least);
        drag.last = sx;
        drag.lastY = sy;
        drag.flipX = flipX;
        drag.flipY = flipY;
        input.onTransformPick?.(groupScaleEdit(drag), "skip");
        const words = Math.abs(sy - sx) > 1e-9 ? `${Math.round(sx * 100)}% × ${Math.round(sy * 100)}%` : `${Math.round(sx * 100)}%`;
        paintGuides([], pillSvg(at, words, 0, zoom), zoom);
      } else {
        // A Device keeps whole degrees (device.ts normalRotation), so the swing round the pin does too.
        const t = turnOf(drag, point, event);
        drag.last = selected().some((item) => item.kind === "device") ? Math.round(t) : t;
        setGroupTurn(drag.last);
        input.onTransformPick?.({ verb: "rotate", deg: drag.last, center: drag.center, turnDevices: true }, "skip");
        paintGuides([], pillSvg(at, `${Math.round(drag.last)}°`, 0, zoom), zoom);
      }
      return;
    }
    if (drag.kind === "move") {
      if (!drag.moved && !movedFarEnough(feelZoom(), drag.start, point)) {
        return;
      }
      // Before the first write moves them: the picture left home is of the Shapes where they were.
      if (!drag.moved) {
        startCopyWatch(drag.ids.map((id) => ({ kind: "shape", id })), event);
        if (isCopyEvent(event)) drag.holdTips = false;
      }
      copying?.keys.see(event);
      drag.moved = true;
      const { dx, dy, lines, held } = travelOf(drag, point, event);
      drag.held = held;
      paintGuides(lines, segmentPillsSvg(drag.origin, { xIn: drag.origin.xIn + dx, yIn: drag.origin.yIn + dy }, screenScale(), sheetScale()));
      input.onMoveShapes?.(drag.ids, dx - drag.applied.dx, dy - drag.applied.dy, "skip", drag.holdTips);
      drag.applied = { dx, dy };
      drag.start = point;
      return;
    }
    if (drag.kind === "pickMove") {
      if (!drag.moved && !movedFarEnough(feelZoom(), drag.start, point)) {
        return;
      }
      if (!drag.moved) startCopyWatch(drag.items, event);
      copying?.keys.see(event);
      drag.moved = true;
      const { dx, dy, lines, held } = travelOf(drag, point, event);
      drag.held = held;
      drag.dx = dx;
      drag.dy = dy;
      const zoom = screenScale();
      input.onTransformPick?.({ verb: "move", dxIn: dx, dyIn: dy }, "skip");
      paintGuides(lines, segmentPillsSvg(drag.origin, { xIn: drag.origin.xIn + dx, yIn: drag.origin.yIn + dy }, zoom, sheetScale()), zoom);
      return;
    }
    if (drag.kind === "pin") {
      if (!drag.moved && !movedFarEnough(feelZoom(), drag.press, point)) {
        return;
      }
      drag.moved = true;
      // Visio and Inkscape: the pin snaps to every member's own points (a circle's
      // center, corners, side middles) and the box round the pick, and says which.
      // Alt lets it go anywhere.
      // The raw pointer, not the drawing snap: the pin has its own points to snap to.
      const snap = snapPinTo(drag.target, pointFrom(event), screenScale(), event.altKey);
      drag.pin = pinFrom(drag.box, drag.frame ? paperToFrame(drag.frame, snap.point) : snap.point);
      drag.point = snap.point;
      paintPinAt(drag.from, snap.point);
      paintGuides([], pinSnapSvg(snap.hit, screenScale()));
      return;
    }
    if (drag.kind === "resize") {
      if (!drag.moved && !movedFarEnough(feelZoom(), drag.press, pointFrom(event))) {
        return;
      }
      drag.moved = true;
      const next = resizeTarget(drag, event);
      input.onResizeShape?.(drag.id, next, "skip", drag.words);
      // Survey's live readout: the new width and height beside the box.
      const line = squareLineSvg(drag.square, screenScale());
      if (drag.frame.deg) paintGuides([], line);
      else paintGuides(drag.lines ?? [], line + boxPillsSvg({ xIn: next.xIn, yIn: next.yIn }, { xIn: next.xIn + next.widthIn, yIn: next.yIn + next.heightIn }, screenScale(), sheetScale()));
      return;
    }
    if (drag.kind === "arcSide") {
      if (!drag.moved && !movedFarEnough(feelZoom(), drag.press, pointFrom(event))) {
        return;
      }
      drag.moved = true;
      input.onEditVertex?.(drag.id, { op: "bend", after: drag.after, point }, "skip");
      return;
    }
    if (drag.kind === "vertex") {
      if (!drag.moved && !movedFarEnough(feelZoom(), drag.press, pointFrom(event))) {
        return;
      }
      drag.moved = true;
      if (drag.pending) {
        input.onEditVertex?.(drag.id, { op: "insert", ...drag.pending }, "skip");
        drag.pending = null;
        drag.inserted = true;
      }
      input.onEditVertex?.(drag.id, { op: "move", index: drag.index, point: gripPoint(drag, event) }, "skip");
      return;
    }
    if (drag.kind === "rotate") {
      if (!drag.moved && !movedFarEnough(feelZoom(), drag.press, point)) {
        return;
      }
      drag.moved = true;
      // The whole turn from the press, snapped as a whole: Shift holds it to
      // 15 degree steps (spec 5.5), and the pill says the angle (feel audit 16).
      const total = turnOf(drag, point, event);
      // Read before the write, as the pick box's frames do: one layout a frame, not two.
      const zoom = screenScale();
      input.onRotateShape?.(drag.id, total - drag.applied, "skip", drag.center);
      drag.applied = total;
      paintGuides([], pillSvg({ x: point.xIn * PX_PER_IN + 22 / zoom, y: point.yIn * PX_PER_IN - 22 / zoom }, `${Math.round(normalDeg(total))}°`, 0, zoom), zoom);
      return;
    }
    if (drag.kind === "endpoint") {
      if (!drag.moved && !movedFarEnough(feelZoom(), drag.press, pointFrom(event))) {
        return;
      }
      drag.moved = true;
      input.onSetShapeEnd?.(drag.id, drag.end, gripPoint(drag, event), "skip");
      return;
    }
    if (!drag.moved && !movedFarEnough(feelZoom(), drag.press, pointFrom(event))) {
      return;
    }
    drag.moved = true;
    input.onBendShape?.(drag.id, point, "skip");
  };

  const turnOf = (state: { center: ScalePoint; from: number; start?: number }, point: ScalePoint, event: { shiftKey: boolean; altKey: boolean }): number => {
    const raw = normalDeg(rotationDeg(state.center, point) - state.from);
    // Survey's rule: whole degrees, settling on a right angle within 4; Shift steps 15; Alt or snapping off is free.
    return snapTurn(raw, state.start ?? 0, { shift: event.shiftKey, free: event.altKey || !isSnapping() });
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
      if (state.tap && Math.hypot(event.clientX - state.tap.x, event.clientY - state.tap.y) > 10) {
        return;
      }
      if (!state.live) {
        // A press on bare paper clears the selection, but only if there was one.
        // Reporting an empty selection as a change repaints the desk on every
        // stray press, and a press that straddles a repaint fires no `click`.
        // Shift, Ctrl or Cmd keeps it: that press adds a riser group or a schedule row to the pick (slice 16).
        if (!state.onMark && selected().length > 0 && !(event.shiftKey || event.altKey || event.ctrlKey || event.metaKey)) {
          input.onSelectItems?.([]);
        }
        return;
      }
      if (state.trail) {
        input.onSelectItems?.(combinePicks({ existing: selected(), hits: inLasso([...state.trail, point], state.flip), modifiers: { shiftKey: state.shiftKey, altKey: state.altKey } }));
        return;
      }
      const picked = pickByMarquee({
        sheet: input.sheet,
        devices: liveDevices(),
        groups: liveGroups(),
        existing: selected(),
        modifiers: { shiftKey: state.shiftKey, altKey: state.altKey },
        x0: state.start.xIn,
        y0: state.start.yIn,
        x1: point.xIn,
        y1: point.yIn,
        turnDeg: liveViewportTurn(),
        flip: state.flip,
      });
      input.onSelectItems?.(picked.items);
      return;
    }
    if (state.kind === "move") {
      paintGuides([]);
      // The keys at the release decide copy or move (draw.io reads them on mouse up).
      copying?.keys.see(event);
      const copy = Boolean(copying?.keys.copy());
      endCopyWatch();
      if (state.moved) {
        if (state.held) noteDragHeld();
        if (copy && (state.applied.dx || state.applied.dy)) {
          // The page goes back to exactly how it stood at the press (the live frames
          // wrote over it), then the copy is the one undo step. A copy Plot refuses
          // drops as the move it showed instead, and says why.
          input.onEditCancel?.();
          if (!dragCopy(state.ids.map((id) => ({ kind: "shape" as const, id })), state.applied.dx, state.applied.dy)) {
            input.onMoveShapes?.(state.ids, state.applied.dx, state.applied.dy, "normal", state.holdTips);
          }
          return;
        }
        input.onMoveShapes?.(state.ids, 0, 0, "normal", state.holdTips);
      }
      return;
    }
    if (state.kind === "pickMove") {
      paintGuides([]);
      copying?.keys.see(event);
      const copy = Boolean(copying?.keys.copy());
      endCopyWatch();
      if (!state.moved) return;
      if (state.held) noteDragHeld();
      if (!state.dx && !state.dy) {
        input.onEditCancel?.();
        return;
      }
      if (copy) {
        input.onEditCancel?.();
        if (dragCopy(state.items, state.dx, state.dy)) return;
        input.onEditStart?.();
        input.onEditEnd?.();
      }
      input.onTransformPick?.({ verb: "move", dxIn: state.dx, dyIn: state.dy }, "normal");
      return;
    }
    if (state.kind === "pin") {
      input.viewport.querySelectorAll(".kit-pin.is-dragging").forEach((node) => node.classList.remove("is-dragging"));
      paintGuides([]);
      if (state.moved) {
        // A Device or a lone Shape keeps its pin in the job, in one undo step; a pick keeps it on the desk.
        if (state.target.device) input.onSetDevicePin?.(state.target.device.id, devicePinAt(state.target, state.point));
        else if (state.shapeId) input.onSetShapePin?.(state.shapeId, state.pin);
        else setPin(state.key, state.pin);
        // Repaint the handles round the same pick, with the pin in its new spot.
        input.onSelectItems?.(selected());
      }
      return;
    }
    if (state.kind === "resize") {
      paintGuides([]);
      if (state.moved) {
        input.onResizeShape?.(state.id, resizeTarget(state, event), "normal", state.words);
      }
      return;
    }
    if (state.kind === "arcSide") {
      if (state.moved) input.onEditVertex?.(state.id, { op: "bend", after: state.after, point }, "normal");
      return;
    }
    if (state.kind === "vertex") {
      // One edit, one undo step: the release writes the last frame as `normal`.
      // A ghost clicked without a drag still adds its vertex, as in draw.io.
      const line = shapeOf(state.id)?.geom;
      const to = gripPoint(state, event);
      // Survey: let go near the straight line between its ends, a curve goes straight again.
      const flat = state.moved && state.index === 1 && (line?.kind === "line" || line?.kind === "arrow") && line.curved === true && snapStraight(line.a, line.b, to, feelZoom()) === null;
      if (flat) {
        input.onEditVertex?.(state.id, { op: "remove", index: 1 }, "normal");
      } else if (state.moved) {
        input.onEditVertex?.(state.id, { op: "move", index: state.index, point: to }, "normal");
      } else if (state.pending) {
        // A click on a Line's ghost: nothing to write.
      } else if (state.inserted) {
        input.onEditVertex?.(state.id, { op: "move", index: state.index, point: { xIn: state.press.xIn + state.grab.xIn, yIn: state.press.yIn + state.grab.yIn } }, "normal");
      }
      return;
    }
    if (state.kind === "groupScale" || state.kind === "groupRotate") {
      paintGuides([]);
      if (state.moved && (state.kind === "groupScale" ? Math.abs(state.last - 1) > 1e-9 || Math.abs(state.lastY - 1) > 1e-9 || state.flipX || state.flipY : Math.abs(state.last) > 1e-9)) {
        // The turn leaves the pin on its spot on the paper; the box round the pick changes.
        if (state.kind === "groupRotate") holdPinAt(state.key, state.center);
        input.onTransformPick?.(
          state.kind === "groupScale"
            ? groupScaleEdit(state)
            : { verb: "rotate", deg: state.last, center: state.center, turnDevices: true },
          "normal",
        );
      } else if (state.moved) {
        input.onEditCancel?.();
      }
      return;
    }
    if (state.kind === "rotate") {
      paintGuides([]);
      if (state.moved) {
        if (!state.framed) holdPinAt(state.key, state.center);
        input.onRotateShape?.(state.id, 0, "normal", state.center);
      }
      return;
    }
    if (state.kind === "endpoint") {
      if (state.moved) {
        input.onSetShapeEnd?.(state.id, state.end, gripPoint(state, event), "normal");
      }
      return;
    }
    if (!state.moved) {
      return;
    }
    const shape = shapeOf(state.id);
    // Spec 5.5 -- a release within 10 screen px of the straight baseline clears
    // the bend, silently.
    const straight =
      shape && (shape.geom.kind === "line" || shape.geom.kind === "arrow")
        ? snapStraight(shape.geom.a, shape.geom.b, point, feelZoom())
        : null;
    input.onBendShape?.(state.id, straight === null ? point : null, "normal");
  };

  /**
   * Ctrl+drag (Cmd on a Mac) copies (copy-drag.ts): the Shapes left at home
   * as a still picture while the ones under the pointer are the copies. The
   * keys can flip it either way until the release, which decides.
   */
  let copying: { keys: CopyWatch; home: ReturnType<typeof homeClones> } | null = null;
  const startCopyWatch = (items: readonly PickItem[], event: PointerEvent): void => {
    endCopyWatch();
    const nodes = items.flatMap(({ kind, id }) => [...input.viewport.querySelectorAll(kind === "device" ? `[data-device-layer] .device-mark[data-device-id="${CSS.escape(id)}"]` : `[data-shape-layer] [data-shape-id="${CSS.escape(id)}"]:not(.handle-layer), [data-wipeout-layer] [data-shape-id="${CSS.escape(id)}"], [data-highlight-layer] [data-highlight-ink="${CSS.escape(id)}"], [data-text-layer] [data-text-shape="${CSS.escape(id)}"]`)]);
    const home = homeClones(nodes);
    const keys = watchCopyKey(isCopyEvent(event), (copy) => home.show(copy));
    home.show(keys.copy());
    copying = { keys, home };
  };
  const endCopyWatch = (): void => {
    copying?.home.drop();
    copying?.keys.stop();
    copying = null;
  };

  /** The grip a Stretch-type drag holds, where it was: a corner, an end or a vertex. Null for the rest. */
  const gripBase = (state: NonNullable<typeof drag>): ScalePoint | null => {
    if (state.kind === "vertex") return state.inserted || state.pending ? null : { xIn: state.press.xIn + state.grab.xIn, yIn: state.press.yIn + state.grab.yIn };
    if (state.kind === "endpoint") return { xIn: state.press.xIn + state.grab.xIn, yIn: state.press.yIn + state.grab.yIn };
    if (state.kind === "resize" && !state.frame.deg && ["tl", "tr", "br", "bl"].includes(state.handle)) {
      // The handles sit on the padded box; the corner itself is the pad in from there.
      const corner = { xIn: state.press.xIn + state.grab.xIn, yIn: state.press.yIn + state.grab.yIn };
      const sx = state.handle === "tl" || state.handle === "bl" ? 1 : -1, sy = state.handle === "tl" || state.handle === "tr" ? 1 : -1;
      return { xIn: corner.xIn + sx * state.pad.x, yIn: corner.yIn + sy * state.pad.y };
    }
    return null;
  };

  const abandon = (): void => {
    endCopyWatch();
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

  // A second finger turns the gesture into a pinch: whatever this one started
  // is put back, and no pick or move is written (feel audit 15).
  const onOther = (event: PointerEvent): void => {
    if (drag && pointerId !== null && event.pointerId !== pointerId) {
      abandon();
    }
  };

  const attach = (): void => {
    // Visio: the pin stays in sight while it is dragged and while the pick turns about it,
    // and it holds its spot on the paper while the box round the pick changes.
    if (drag?.kind === "pin" || drag?.kind === "rotate" || drag?.kind === "groupRotate") holdPin(true);
    // A turned frame keeps its pin as a share of its own box, so only an upright box needs the hold.
    if ((drag?.kind === "rotate" && !drag.framed) || drag?.kind === "groupRotate") holdPinAt(drag.key, drag.center, true);
    if (drag?.kind === "marquee" && !drag.tap) {
      unflip = watchFlip(() => {
        if (drag?.kind !== "marquee") return;
        drag.flip = !drag.flip;
        if (drag.live && drag.trail) paintLasso(drag.trail, drag.flip);
        else if (drag.live) paintMarquee(drag.start, drag.last, drag.flip);
      });
    }
    window.addEventListener("pointerdown", onOther, true);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", abandon);
  };

  let unflip: (() => void) | null = null;
  const detach = (): void => {
    unflip?.();
    unflip = null;
    gestureLook(false);
    endGroupTurn();
    holdPin(false);
    endTurnHolds();
    window.removeEventListener("pointerdown", onOther, true);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", finish);
    window.removeEventListener("pointercancel", abandon);
  };

  /** Survey: dragging a Callout by its words moves the words alone; by its arrow, the whole mark. */
  const byWords = (shape: Shape | null, point: ScalePoint): boolean => shape?.geom.kind === "callout" && boxContains(textBoxOf(shape.geom), point.xIn, point.yIn);

  const shapeMove = (ids: string[], point: ScalePoint): EditDrag => ({
    kind: "move",
    ids,
    start: point,
    moved: false,
    origin: point,
    applied: { dx: 0, dy: 0 },
    holdTips: ids.length === 1 && byWords(shapeOf(ids[0]!), point),
    box: unionBox(ids),
    targets: guideTargets(ids),
    paints: ids.map((id) => shapeOf(id)).filter((shape): shape is Shape => shape !== null).map(shapePaintBox),
    held: false,
  });

  const hold = (event: PointerEvent, next: EditDrag): void => {
    drag = next;
    pointerId = event.pointerId;
    input.onEditStart?.();
    attach();
    event.preventDefault();
    event.stopPropagation();
  };
  const startShapeMove = (event: PointerEvent, point: ScalePoint, ids: string[]): void => hold(event, shapeMove(ids, point));
  const startPickMove = (event: PointerEvent, point: ScalePoint): void => {
    const items = selected();
    const paints = items.flatMap((item): Box[] => {
      const shape = item.kind === "shape" ? shapeOf(item.id) : null;
      if (shape) return [shapePaintBox(shape)];
      const device = item.kind === "device" ? liveDevices().find((entry) => entry.id === item.id) : undefined;
      const box = device ? placedDeviceBox(device) : null;
      return box ? [box] : [];
    });
    hold(event, { kind: "pickMove", items, origin: point, start: point, moved: false, dx: 0, dy: 0, box: pickBox(), targets: guideTargets(items.map((item) => item.id)), paints, held: false });
  };

  /** True inside the pick's own box, a little past it: Survey's move zone. A lone Shape's box turns with it. */
  const inPickZone = (point: ScalePoint): boolean => {
    const items = selected().filter((item) => item.kind === "shape" || item.kind === "device");
    if (items.length === 0 || items.length !== selected().filter((item) => item.kind !== "pathway").length) return false;
    const stuck = items.some((item) => {
      const shape = item.kind === "shape" ? shapeOf(item.id) : null;
      if (shape) return isShapeHeld(input.sheet, shape);
      const device = item.kind === "device" ? liveDevices().find((entry) => entry.id === item.id) : undefined;
      return !device || (isReadOnlyTab() || isDeviceLocked(input.sheet.layerStates, device));
    });
    if (stuck) return false;
    const lone = items.length === 1 && items[0]!.kind === "shape" ? shapeOf(items[0]!.id) : null;
    if (lone) {
      const frame = shapeFrame(lone);
      return inMoveZone(frame.box, paperToFrame(frame, point), feelZoom());
    }
    const box = pickBox();
    return box !== null && inMoveZone(box, point, feelZoom());
  };

  // Survey's cursor rule: the move cursor wherever a press would move the pick, its hollow middle too.
  const desk = input.viewport.closest<HTMLElement>(".desk");
  input.viewport.addEventListener("pointermove", (event) => {
    if (event.buttons !== 0) return;
    const onGrip = event.target instanceof Element && event.target.closest(".handle, .handle-grab, .viewport-tools") !== null;
    const over = event.pointerType !== "touch" && !event.shiftKey && !event.altKey && (input.tool ?? "select") === "select" && !onGrip && selected().length > 0 && inPickZone(pointFrom(event));
    if (desk && desk.hasAttribute("data-over-pick") !== over) desk.toggleAttribute("data-over-pick", over);
  }, { passive: true });

  /** A click on a handle that does not travel is a point for the tool, so a Line can start at the last one's end. */
  const passStillClick = (press: PointerEvent): void => {
    const onUp = (up: PointerEvent): void => {
      if (up.pointerId !== press.pointerId) return;
      window.removeEventListener("pointerup", onUp, true);
      if (!drag) return;
      if (Math.hypot(up.clientX - press.clientX, up.clientY - press.clientY) > CLICK_VS_DRAG_PX) return;
      abandon();
      const init: PointerEventInit = { bubbles: true, cancelable: true, composed: true, pointerId: press.pointerId, pointerType: press.pointerType, isPrimary: true, clientX: press.clientX, clientY: press.clientY, shiftKey: press.shiftKey, altKey: press.altKey, ctrlKey: press.ctrlKey, metaKey: press.metaKey, button: 0 };
      const again = new PointerEvent("pointerdown", { ...init, buttons: 1 });
      passedOn.add(again);
      input.viewport.dispatchEvent(again);
      window.dispatchEvent(new PointerEvent("pointerup", { ...init, buttons: 0 }));
    };
    window.addEventListener("pointerup", onUp, true);
  };

  const onDown = (event: PointerEvent): void => {
    if (event.button !== 0 || calibrate.session) {
      return;
    }
    // Select owns moving and the marquee. A drawing tool owns every press but one on a handle.
    if (armed) {
      if (passedOn.has(event) || isDrafting()) return;
      const grip = event.target instanceof Element ? event.target.closest("[data-handle]") : null;
      if (!grip || selected().length === 0) return;
      passStillClick(event);
    }
    if (input.pendingPlacement === true) {
      // He has a Block or a Marker on the end of the pointer, and this press is
      // where it goes -- even if it lands on a Shape. Selecting or dragging that
      // Shape instead swallows the press the placement needs.
      return;
    }
    if (isDeviceDragOwning(event.pointerId)) {
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("[data-resize-handle], [data-cone-handle], [data-range-handle]")) {
      return;
    }
    const point = pointFrom(event);
    const groupHandle = target?.closest("[data-handle-group]");
    // Shift-click on a Device under a pick's handle adds or drops that Device
    // (bughunt 21 follow-up); a plain press-drag still grabs the handle.
    if (groupHandle && event.shiftKey && devicesAt(event.clientX, event.clientY).length > 0) {
      return;
    }
    if (groupHandle) {
      const box = pickBox();
      const which = groupHandle.getAttribute("data-handle");
      if (box && which) {
        // Visio's pin: the turn goes about it. A resize holds the far side (Ctrl: the middle).
        // A lone Device's pin is saved on it (device-pin.ts); a pick's lives on the desk.
        const target = pinTargetFor({ items: selected(), sheet: input.sheet, document: input.document, box });
        const key = target.key;
        const center = target.center;
        const pin = pinFrom(box, center);
        if (which === "pin") {
          drag = { kind: "pin", key, box, press: point, moved: false, from: center, pin, target, point: center };
        } else if (which === "mtr") {
          const lone = selected().length === 1 && selected()[0]!.kind === "device" ? input.document?.devices.find((device) => device.id === selected()[0]!.id) : undefined;
          drag = { kind: "groupRotate", center, from: rotationDeg(center, point), start: lone?.rotationDeg ?? 0, press: point, moved: false, last: 0, key };
          // Survey: a pick of several things turns its box with it; a lone Device's frame turns on its own.
          if (selected().length > 1) beginGroupTurn(key, box, center);
        } else {
          const corner = cornerOf(which as HandleId, box);
          const far = resizeAnchorFor({ handle: which, box });
          const middle = resizeAnchorFor({ handle: which, box, centered: true });
          drag = { kind: "groupScale", anchor: far, far, middle, corner, press: point, moved: false, last: 1, lastY: 1, flipX: false, flipY: false, handle: which as HandleId, least: leastGroupStretch(selected().flatMap((item) => { const shape = item.kind === "shape" ? shapeOf(item.id) : null; return shape ? [shownBox(shape)] : []; }), KIT_MIN_IN) };
        }
        pointerId = event.pointerId;
        if (drag.kind !== "pin") input.onEditStart?.();
        attach();
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    }
    const handle = target?.closest("[data-handle]");
    /** A Line's midpoint ghost pressed without Alt: the press is on the Line's body. */
    let ghostBody: string | null = null;
    if (handle instanceof Element) {
      const id = handle.getAttribute("data-handle-shape");
      const which = handle.getAttribute("data-handle") as HandleId | null;
      if (id && which && (gripIndex(which, "v") !== null || gripIndex(which, "m") !== null) && pressGrip(event, id, which, point)) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (id && which && gripIndex(which, "m") !== null) {
        ghostBody = id;
      }
      const shape = id && !ghostBody ? shapeOf(id) : null;
      if (shape && which === "pin" && !isShapeHeld(input.sheet, shape)) {
        const key = pinKey([{ kind: "shape", id: shape.id }]);
        // The pin lives in the Shape's own turned frame, as Visio's LocPin does.
        const frame = shapeFrame(shape);
        const box = frame.box;
        const pin = shapePin(shape);
        const target = pinTargetFor({ items: [{ kind: "shape", id: shape.id }], sheet: input.sheet, document: input.document, box, frame });
        drag = { kind: "pin", key, box, press: point, moved: false, from: target.center, pin, target, point: target.center, frame, shapeId: shape.id };
        pointerId = event.pointerId;
        attach();
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      // A press inside the body is a move even when the rotate handle is over it.
      // `grabForPress` owns that rule and says why.
      // A turned Shape is asked in its own turned box, where its rotate handle stands clear of it.
      const pressFrame = shape ? shapeFrame(shape) : null;
      const grab = shape && pressFrame ? grabForPress({ handle: which, box: pressFrame.box, point: paperToFrame(pressFrame, point) }) : "handle";
      if (id && which && shape && grab === "handle" && !isShapeHeld(input.sheet, shape)) {
        drag = dragForHandle(which, shape, point);
        pointerId = event.pointerId;
        input.onEditStart?.();
        attach();
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    }
    if (armed) return;
    const body = devicesAt(event.clientX, event.clientY).length > 0 ? null : target?.closest("[data-shape-id]");
    // A Device, a Marker and the chrome keep their own presses. An Underlay does
    // not: it is the paper under the work, and picking the Shape he drew on top of
    // it beats nudging it.
    const owned = target?.closest("[data-device-id], [data-marker-id], .viewport-tools, .sheet-tools, .notes-frame") ?? (devicesAt(event.clientX, event.clientY).length > 0 ? input.viewport : null);
    // A Text box's words sit in the HTML text layer above the Shape layer, so a
    // press on them names the Shape by `data-text-shape`. Without this the press
    // fell through to a marquee whose release cleared the pick it had just made.
    const textBody = devicesAt(event.clientX, event.clientY).length > 0 ? null : target?.closest("[data-text-shape]");
    const textId = textBody ? textBody.getAttribute("data-text-shape") : null;
    const domId = body instanceof Element ? body.getAttribute("data-shape-id") : null;
    // A press inside a closed Shape, off its stroke, picks a hatch region on top of it:
    // the region (hatch-fill.ts) has no hit target of its own, so the rectangle under it
    // would take the press otherwise.
    const domShape = domId ? shapeOf(domId) : null;
    const under = domShape && isClosedGeom(domShape.geom) && !shapeUnderPointer(domShape, point, feelZoom()) ? interiorPick(point) : null;
    const underGeom = under ? shapeOf(under)?.geom : undefined;
    const inside = underGeom?.kind === "polyline" && underGeom.region === "hatch" ? under : null;
    const pressedId = ghostBody ?? inside ?? domId ?? textId ?? (owned ? null : interiorPick(point));
    // Overlapping Shapes cycle as stacked Devices do (stack-pick.ts): a picked one anywhere
    // under the press keeps the pick, so one reached by cycling can be dragged.
    const keys = event.shiftKey || event.altKey;
    // Survey: a pick of Shapes and Devices moves as one, whichever of them the press lands on.
    const byHand = event.pointerType !== "touch" && !keys;
    const onPicked = (): boolean => {
      const under = devicesAt(event.clientX, event.clientY);
      if (under.length > 0) return selected().some((item) => item.kind === "device" && under.includes(item.id));
      return pressedId !== null && selected().some((item) => item.kind === "shape" && item.id === pressedId);
    };
    const hasKind = (kind: PickItem["kind"]): boolean => selected().some((item) => item.kind === kind);
    if (byHand && hasKind("shape") && hasKind("device") && !target?.closest(".device-label, [data-marker-id], .viewport-tools, .sheet-tools, .notes-frame") && onPicked()) {
      startPickMove(event, point);
      return;
    }
    const stack = pressedId && !ghostBody && !event.shiftKey ? pickStack([], shapesUnder(cyclableShapes(input.sheet), point, feelZoom())) : [];
    const pickedKeys = selected().map((item) => `${item.kind}:${item.id}`);
    const heldKey = stack.find((key) => pickedKeys.includes(key));
    const bodyId = heldKey ? itemOfKey(heldKey).id : pressedId;
    if (bodyId) {
      const shape = shapeOf(bodyId);
      const already = selected().some((item) => item.kind === "shape" && item.id === bodyId);
      pickVertex(null);
      // Survey: Shift and a click adds, Alt and a click takes away, and neither starts a drag.
      const keyed = clickWithKeys({ existing: selected(), item: { kind: "shape", id: bodyId }, groups: liveGroups().filter((group) => group.sheetId === input.sheet.id), keys: event });
      if (keyed) {
        input.onSelectItems?.(keyed);
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      // Survey: a double-click on a picked polyline, polygon, Zone, Cloud or
      // Callout swaps its vertex grips for the box that scales and turns it,
      // and a second double-click swaps back. One set at a time, so they never
      // fight for a press.
      const kind = shape?.geom.kind;
      // AutoCAD: a double-click on a dimension opens its properties. Plot's dimension has no
      // typed text of its own (it reads the measure), so the keys go to its card's first field.
      if (pressCount(event) === 2 && already && kind === "dimension") {
        event.preventDefault();
        event.stopPropagation();
        focusPanel('[data-dim-style="textPt"]');
        return;
      }
      // Exactly the second press, as the browser's dblclick fires: a third press must not swap back.
      if (pressCount(event) === 2 && already && shape && vertexSpec(shape.geom) && kind !== "line" && kind !== "arrow" && kind !== "wall" && kind !== "divider" && kind !== "matchline" && kind !== "dimension") {
        toggleBoxMode(bodyId, startsOnBox(shape));
        input.onSelectItems?.(selected());
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const next = already ? selected() : [{ kind: "shape" as const, id: bodyId }];
      // The drag is armed before the selection is reported, because reporting it
      // repaints the desk, and whoever repaints has to know a pointer is already
      // holding this one. A full repaint under a live drag hands the rest of the
      // gesture a desk that is no longer on the page, and its arithmetic then
      // reads a viewport at 0,0 and a zoom from before the repaint.
      // Survey (selectModes.js resolveToolPress): a press on a mark that was not picked picks it, and a
      // drag from there is a box select. Only a picked mark moves. Ctrl or Cmd and a drag still copies it.
      const boxFromMark = !already && event.pointerType !== "touch" && !isCopyEvent(event);
      if (boxFromMark) {
        drag = { kind: "marquee", start: point, last: point, live: false, flip: false, onMark: true, shiftKey: false, altKey: false };
        pointerId = event.pointerId;
        input.onEditStart?.();
        attach();
      } else if (shape && !isShapeHeld(input.sheet, shape)) {
        const ids = next.filter((item) => item.kind === "shape").map((item) => item.id);
        drag = shapeMove(ids, point);
        pointerId = event.pointerId;
        input.onEditStart?.();
        attach();
      }
      if (drag) {
        // Under a live drag only the Shape layers repaint, so the Device frame
        // from the last pick would ride along until release. Drop it now.
        markSlotDirty("devices", "resize");
        input.viewport.querySelectorAll(".device-mark.is-selected").forEach((mark) => mark.classList.remove("is-selected"));
        input.viewport.querySelector("[data-resize-layer]")?.replaceChildren();
      }
      // A press on a Shape picked inside its group keeps that pick, so the drag moves it alone.
      const sheetGroups = liveGroups().filter((group) => group.sheetId === input.sheet.id);
      if (!(already && isMemberPick(sheetGroups, selected()))) input.onSelectItems?.(expandGroups(sheetGroups, next));
      if (stack.length > 0) cycleOnRelease(event, `shape:${bodyId}`, stack);
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (target?.closest("[data-device-id], [data-marker-id], [data-viewport-empty], .viewport-tools, .sheet-tools, .notes-frame") || devicesAt(event.clientX, event.clientY).length > 0) {
      return;
    }
    // The Underlay is the paper under the work: a click on it clears the pick
    // and a drag on it is a window or crossing pick, in Viewport mode too
    // (critique 4, finding 1). Only Move plan moves it.
    // The second click of a double-click is how he enters Viewport mode. A
    // marquee here would eat that gesture.
    if (pressCount(event) >= 2 || hasTouchMoveArmed()) {
      return;
    }
    // Survey's move zone (KAL-989): with a pick, a press inside its box moves it, the bare middle of a
    // hollow Shape and the plan between several picked things alike. A mark under the press was asked first.
    if (byHand && inPickZone(point)) {
      const ids = selected().every((item) => item.kind !== "device") ? shapeIdsSelected() : [];
      if (ids.length > 0) startShapeMove(event, point, ids);
      else startPickMove(event, point);
      return;
    }
    pickVertex(null);
    // A finger on bare paper pans (Survey); the marquee is the mouse's. A tap
    // that does not travel still clears the pick, as a click does.
    const tap = event.pointerType === "touch" ? { x: event.clientX, y: event.clientY } : undefined;
    drag = { kind: "marquee", ...(selectMode() === "lasso" && !tap ? { trail: [point] } : {}), start: point, last: point, live: false, flip: false, onMark: false, shiftKey: event.shiftKey, altKey: event.altKey, tap };
    pointerId = event.pointerId;
    attach();
  };

  /** Slide the painted pin to where the drag has it, without a repaint. */
  const paintPinAt = (from: ScalePoint, at: ScalePoint): void => {
    const dx = (at.xIn - from.xIn) * PX_PER_IN;
    const dy = (at.yIn - from.yIn) * PX_PER_IN;
    input.viewport.querySelectorAll<SVGGElement>(".kit-pin-at").forEach((node) => {
      // Inside a turned kit the slide is written in the kit's upright frame.
      const local = turnBy(dx, dy, -kitTurnOf(node));
      node.setAttribute("transform", `translate(${local.x} ${local.y})`);
      node.querySelector(".kit-pin")?.classList.add("is-dragging");
    });
  };

  const dragForHandle = (which: HandleId, shape: Shape, press: ScalePoint): EditDrag => {
    const id = shape.id;
    // Survey: the handles sit on the Shape's own turned box (shapeFrame).
    const frame = shapeFrame(shape);
    const box = frame.box;
    const key = pinKey([{ kind: "shape", id }]);
    const pin = shapePin(shape);
    if (which === "mtr") {
      // Visio: the turn goes about the pin, which is the middle until he moves it.
      // It is measured from where the press landed, so the grab never jumps.
      const center = frameToPaper(frame, pinPoint(box, pin));
      if (vertexSpec(shape.geom) || shape.geom.kind === "rectangle") holdBoxMode(id);
      // A kind that keeps its turn keeps its box turned, so its pin stays a share of that box.
      const framed = keepsTurn(shape.geom) || shape.geom.kind === "symbol";
      return { kind: "rotate", id, center, from: rotationDeg(center, press), start: frame.deg, press, moved: false, applied: 0, key, framed };
    }
    if ((which === "p1" || which === "p2") && "a" in shape.geom && "b" in shape.geom) {
      const geom = shape.geom as { a: ScalePoint; b: ScalePoint };
      const end = which === "p1" ? geom.a : geom.b;
      const other = which === "p1" ? geom.b : geom.a;
      return { kind: "endpoint", id, end: which === "p1" ? "a" : "b", grab: grabOffset(end, press), anchor: other, press, moved: false };
    }
    if (which === "bend") {
      return { kind: "bend", id, press, moved: false };
    }
    if (shape.geom.kind === "callout" && !isBoxMode(id, startsOnBox(shape))) {
      const words = textBoxOf(shape.geom);
      return { kind: "resize", words: true, id, handle: which, box: words, grab: grabOffset(cornerOf(which, words), press), pad: { x: 0, y: 0 }, press, moved: false, pin, frame: { box: words, deg: 0 } };
    }
    const corner = cornerOf(which, box);
    // The grab is measured in the upright frame, so a turned Shape's corner never jumps to the pointer.
    return { kind: "resize", words: false, id, handle: which, box, grab: grabOffset(corner, paperToFrame(frame, press)), pad: frame.deg ? boxPad(uprightOf(shape, frame)) : boxPad(shape), press, moved: false, pin, frame };
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    // Up or Down on a row of a left panel list walks the list. It also nudged the pick on the plan, a
    // step he never saw made, which wiped the steps he could still redo (keys-only walk, fault 56).
    if (isTextEntryTarget(event.target) || ownsKeys(event.target) || walksList(event) || inCard(event)) {
      return;
    }
    if (event.key === "Escape" && drag) {
      event.preventDefault();
      // This Esc is spent on the drag: the thing goes back and stays picked, as in Visio and
      // Figma. It used to go on to the desk's own Esc, which let go of the pick as well.
      event.stopImmediatePropagation();
      abandon();
      return;
    }
    // AutoCAD's grip modes: Space on a grip in Stretch goes on to Move, then Rotate, Scale and
    // Mirror, about that grip (Autodesk, "To Edit Objects Using Grips"). The stretch so far is
    // put back and the edit command carries on from the grip (edit-command.ts startGripModes).
    const grip = event.key === " " && !event.repeat && drag ? gripBase(drag) : null;
    if (grip && drag && "id" in drag) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const id = drag.id;
      const items = selected().some((item) => item.kind === "shape" && item.id === id) ? selected() : [{ kind: "shape" as const, id }];
      abandon();
      startGripModes(grip, items);
      return;
    }
    // Rayon, draw.io, Visio: with a pick, the arrows nudge it (Shift for a
    // bigger step), Shapes and Devices alike. With nothing picked they pan.
    const step = nudgeDelta(event.key, event);
    // In a turned view an arrow moves along the plan axis nearest it on screen.
    const along = step ? arrowToPlanAxis(step.dxIn, step.dyIn) : null;
    const delta = along ? { dxIn: along.dx, dyIn: along.dy } : null;
    if (delta && !event.altKey && selected().some((item) => item.kind === "shape" || item.kind === "device" || item.kind === "pathway")) {
      event.preventDefault();
      event.stopPropagation();
      if (input.onNudge) {
        input.onNudge(delta.dxIn, delta.dyIn);
      } else if (shapeIdsSelected().length > 0) {
        input.onMoveShapes?.(shapeIdsSelected(), delta.dxIn, delta.dyIn, "normal");
      }
      return;
    }
    const ids = shapeIdsSelected();
    if (ids.length === 0) {
      return;
    }
    const picked = pickedVertex();
    if ((event.key === "Delete" || event.key === "Backspace") && picked && ids.length === 1 && ids[0] === picked.shapeId) {
      event.preventDefault();
      event.stopPropagation();
      removeVertex(picked.shapeId, picked.index);
      return;
    }
    if (event.key === "Delete" || event.key === "Backspace") {
      // A picked door or window is deleted on its own (wall-gestures.ts), not with its Wall.
      if (focusedOpening() && ids.length === 1 && ids[0] === focusedOpening()!.wallId) {
        return;
      }
      const onlyShapes = selected().every((item) => item.kind === "shape");
      if (onlyShapes && input.onDeleteShapes) {
        // Spec 5.7 -- a Shapes-only delete needs no resequence dialog.
        event.preventDefault();
        input.onDeleteShapes(ids);
      }
    }
  };

  // Above the Viewport while a drawing tool is on, so a handle is asked before the tool takes the press.
  const pressHost = armed ? (input.viewport.parentElement ?? input.viewport) : input.viewport;
  pressHost.addEventListener("pointerdown", onDown, true);
  window.addEventListener("keydown", onKeyDown, true);
  const unbindPinShow = bindPinShow(input.viewport);
  // Survey's degree box at the turn handle (turn-pill.ts): one Shape or one Device has one angle to type.
  const unbindTurnPill = bindTurnPill({
    viewport: input.viewport,
    targetOf: (handle) => {
      const items = selected();
      if (items.length !== 1) return null;
      const shapeId = handle.getAttribute("data-handle-shape");
      if (shapeId && items[0]!.kind === "shape" && items[0]!.id === shapeId) {
        const shape = shapeOf(shapeId);
        if (!shape || isShapeHeld(input.sheet, shape)) return null;
        const frame = shapeFrame(shape);
        return {
          deg: frame.deg,
          commit: (deg) => {
            const now = shapeOf(shapeId);
            if (!now) return;
            const at = shapeFrame(now);
            const center = frameToPaper(at, pinPoint(at.box, shapePin(now)));
            if (!(keepsTurn(now.geom) || now.geom.kind === "symbol")) holdPinAt(pinKey([{ kind: "shape", id: shapeId }]), center);
            input.onRotateShape?.(shapeId, deg - at.deg, "normal", center);
          },
        };
      }
      if (handle.hasAttribute("data-handle-group") && items[0]!.kind === "device") {
        const device = input.document?.devices.find((entry) => entry.id === items[0]!.id);
        const box = pickBox();
        if (!device || !box) return null;
        return {
          deg: device.rotationDeg ?? 0,
          commit: (deg) => {
            const live = input.document?.devices.find((entry) => entry.id === device.id);
            const liveBox = pickBox();
            if (!live || !liveBox) return;
            const target = pinTargetFor({ items: selected(), sheet: input.sheet, document: input.document, box: liveBox });
            holdPinAt(target.key, target.center);
            input.onTransformPick?.({ verb: "rotate", deg: deg - (live.rotationDeg ?? 0), center: target.center, turnDevices: true }, "normal");
          },
        };
      }
      return null;
    },
  });
  // Visio's Pin Pos, picked in the panel (pin-pos.ts): paint the pin in its new spot.
  const onPinMoved = (): void => input.onSelectItems?.(selected());
  window.addEventListener(PIN_MOVED_EVENT, onPinMoved);
  return () => {
    detach();
    unbindPinShow();
    unbindTurnPill();
    window.removeEventListener(PIN_MOVED_EVENT, onPinMoved);
    pressHost.removeEventListener("pointerdown", onDown, true);
    window.removeEventListener("keydown", onKeyDown, true);
  };
}

/**
 * Double-click or double-tap on a Text box or Callout opens it for typing.
 * Two pointerups on the same spot, as Survey's doubleTapEditEntry pairs them,
 * because the desk's pointerdown `preventDefault()` means no `dblclick` ever
 * fires. The listeners sit on `window` once, so a repaint between the two taps
 * (the first one selects) cannot drop the pair.
 */
const textTaps: { sheetOf: () => Sheet | null; tool: DeskTool; tracker: DoubleTapTracker; down: { x: number; y: number; id: number } | null; installed: boolean } = {
  sheetOf: () => null,
  tool: "select",
  tracker: createDoubleTapTracker(),
  down: null,
  installed: false,
};

function textShapeAt(clientX: number, clientY: number): string | null {
  const sheet = textTaps.sheetOf();
  if (!sheet || typeof document.elementsFromPoint !== "function") return null;
  for (const node of document.elementsFromPoint(clientX, clientY)) {
    if (node.closest("[data-text-editor]")) return null;
    const hit = node.closest<HTMLElement>("[data-text-shape], [data-shape-id]");
    if (!hit || !node.closest("[data-viewport]")) continue;
    const id = hit.dataset.textShape ?? hit.getAttribute("data-shape-id");
    const shape = sheet.shapes.find((item) => item.id === id);
    if (shape && (shape.geom.kind === "text" || shape.geom.kind === "callout")) return shape.id;
    return null;
  }
  return null;
}

function installTextTaps(): void {
  if (textTaps.installed || typeof window === "undefined") return;
  textTaps.installed = true;
  window.addEventListener("pointerdown", (event) => {
    textTaps.down = event.isPrimary ? { x: event.clientX, y: event.clientY, id: event.pointerId } : null;
    if (!event.isPrimary) textTaps.tracker.reset();
  }, true);
  window.addEventListener("pointerup", (event) => {
    const down = textTaps.down;
    textTaps.down = null;
    if (!down || down.id !== event.pointerId || event.button !== 0) return;
    const slop = event.pointerType === "touch" ? 12 : 4;
    const still = Math.hypot(event.clientX - down.x, event.clientY - down.y) <= slop;
    const key = still && textTaps.tool === "select" && !isEditingText() ? textShapeAt(event.clientX, event.clientY) : null;
    const pair = textTaps.tracker.register({ key, x: event.clientX, y: event.clientY, t: event.timeStamp, pointerType: event.pointerType });
    if (pair.isDoubleTap && pair.key) {
      const id = pair.key;
      // After the first tap's selection has painted.
      window.setTimeout(() => editShapeTextInPlace(id), 0);
    }
  }, true);
}

function coarsePointer(): boolean {
  return typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
}

function isTouchPress(event: MouseEvent): boolean {
  const type = (event as PointerEvent).pointerType;
  if (type) {
    return type === "touch" || type === "pen";
  }
  return typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
}

/** The Device whose center is nearest the press, within `radius` screen px. */
function nearestDeviceMark(clientX: number, clientY: number, radius: number): HTMLElement | null {
  if (typeof document === "undefined") {
    return null;
  }
  let best: HTMLElement | null = null;
  let bestDistance = Infinity;
  for (const mark of document.querySelectorAll<HTMLElement>(".device-layer .device-mark[data-device-id]")) {
    const box = mark.getBoundingClientRect();
    // Distance to the glyph's box, so a big Device is hit anywhere on it.
    const dx = Math.max(box.left - clientX, 0, clientX - box.right);
    const dy = Math.max(box.top - clientY, 0, clientY - box.bottom);
    const d = Math.hypot(dx, dy) + Math.hypot(clientX - (box.left + box.right) / 2, clientY - (box.top + box.bottom) / 2) * 1e-3;
    if (Math.hypot(dx, dy) <= radius && d < bestDistance) {
      best = mark;
      bestDistance = d;
    }
  }
  return best;
}

/** Nothing may move it: it is locked, or this tab only reads the job. A press still picks it. */
function isShapeHeld(sheet: Sheet, shape: Shape): boolean {
  return isReadOnlyTab() || isShapeLocked(sheet, shape);
}

/** The Shapes a click may cycle to: shown, on a Layer that is neither hidden nor locked, and not hidden by Show only these. */
function cyclableShapes(sheet: Sheet): Shape[] {
  return deskSheet(sheet).shapes.filter((shape) => !shape.wipeout && !isLayerHidden(sheet.layerStates, shape.layerId) && !isLayerLocked(sheet.layerStates, shape.layerId));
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
