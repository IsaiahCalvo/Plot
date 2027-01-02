import { isReadOnlyTab } from "../shell/read-only.ts";
import { samePress } from "./press-count.ts";
import { drawnAt, fanShifts } from "../document/device-fan.ts";
import { createWheelPage, wheelPage } from "./wheel-page.ts";
import { sheetThatWay, stepSheet } from "../shell/sheet-strip.ts";
import { projectPlanView } from "../document/model.ts";
import type { TagDropPreview } from "./device-drag.ts";
import { bindSafariPinch } from "./safari-pinch.ts";
import { onTwoFingers } from "./two-fingers.ts";
import { panEnds, panRests, panStarts } from "./pan-hold.ts";
import { registerDeskPan, spacePanHeld, type PanSession } from "./space-pan.ts";
import { createPanGlide, createPanVelocityTracker, panEventTime } from "./pan-momentum.ts";
import { parseFloor } from "../document/floor-label.ts";
import { selection as pickedNow } from "../shell/contracts.ts";
import { endMovePlan } from "./move-plan.ts";
import { noteProjectSheets } from "./match-line-svg.ts";
import { isFloorPlanSheet, planFurniture } from "../document/plan-furniture.ts";
import { allSheets, findSheet } from "../document/sheet.ts";
import { planLegend } from "../document/plan-legend.ts";
import { planBoxes } from "../document/plan-boxes.ts";
import { frontItemSvg } from "./front-sheet-view.ts";
import { generatedColumnSvg } from "../document/typical-drawing-svg.ts";
import { clearTouchMove, isDeviceDragOwning, isTouchMoveArmed } from "./device-drag.ts";
import { isTextEntryTarget } from "../document/history.ts";
import { holdLate } from "../shell/hold-late.ts";
import { matchesShortcut } from "../shell/keymap.ts";
import { noteFit } from "../shell/fit-now.ts";
import { planExtentsView, planInkShare, shownShare, type PlanItem } from "./plan-extents.ts";
import { isDeviceLocked, isLayerHidden, isLayerLocked, LAYER_PLAN_LEGEND, LAYER_SCHEDULE_TABLE, LAYER_TAGS } from "../document/layers.ts";
import type { CalibrateDrawingScaleInput, PickItem, PlotDocument, PlotSelection, ScalePoint, Sheet, ViewportView } from "../document/model.ts";
import type { ArcConstruction, Box, CircleConstruction, ShapeEnd, StrokeStyle } from "../document/shapes.ts";
import { defaultStroke } from "../document/shapes.ts";
import { reachOf, holdDelta, placedDeviceBox } from "../document/frame-hold.ts";
import type { VertexOp } from "../document/vertex-edit.ts";
import {
  MAX_ZOOM,
  MIN_ZOOM,
  PX_PER_IN,
  centerScroll,
  clampZoom,
  contentPointUnderPointer,
  fitWidthZoom,
  fitZoom,
  overscrollMargin,
  revealScroll,
  scrollToKeepContentPoint,
  stepZoom,
} from "./camera.ts";
import { keepTurnSide } from "./turn-side.ts";
import { bindScrollbars, type ScrollbarHandle } from "./scrollbars.ts";
import { WHEEL_SETTLE_MS, createMouseWheelLock, createWheelRegimeLock, scrollsByShift, wheelIntent, wheelZoomFactor, type WheelIntent } from "./wheel.ts";
import { liveCardCamera } from "./title-block-expand-gestures.ts";
import { ZOOM_GLIDE_MS, createZoomGlide, prefersReducedMotion, retargetZoomGlide, rubberZoom, stepZoomGlide, unrubberZoom, type GlideMode, type ZoomGlide } from "./zoom-glide.ts";
import { easeOutCubic } from "../vendor/survey-feel/zoomGlide.js";
import { dropSwipe } from "./wheel-tail.ts";
import { kitFactor, padFactor } from "./handle-kit.ts";
import { cullKitBoxes } from "./kit-html.ts";
import type { DevicePin } from "../document/device.ts";
import { CHROME_SURFACES, isPhoneWindow } from "../shell/layout.ts";
import { markSlotDirty, onSlotPaint, onSlotPatched, slot } from "../shell/paint-slots.ts";
import { deskFade, deskFades, fadeAttr, fadeCss, setDeskLayerFades, viewFades, withDeskFades } from "../document/layer-fade.ts";
import {
  camera as cameraStore,
  cameraApi,
  showScrollbars,
  statusFacts,
  type CameraApi,
  type ZoomChoice,
} from "../shell/contracts.ts";
import { pageScaleOf } from "../document/scale.ts";
import { enterFromAngle, parseTypedLength, parseTypedPoint } from "./canvas-feedback.ts";
import { editHost } from "./edit-spec.ts";
import { endTracking, takeFromBase, trackingActive, trackingDistance, typedPointFilter } from "./snap-override.ts";
import { replayPointer } from "./tracking-ui.ts";

/** The bound desk's Enter at a TRACKING prompt: a typed distance adds a point, nothing typed ends tracking. */
let trackingEnterHook: (() => void) | null = null;

/** Enter at a TRACKING prompt from anywhere (the window's Enter): true when tracking took it. */
export function enterTracking(): boolean {
  if (!trackingActive() || !trackingEnterHook) return false;
  trackingEnterHook();
  return true;
}
import { bindDeviceDrag } from "./device-drag.ts";
import { previewDeviceDrag, repaintPathways } from "./pathway-layer.ts";
import { calibrate, calibratePaper, clearCalibrate, isCalibrating, scaleOverlayHtml } from "./calibrate-ui.ts";
import { calibrateFormHtml } from "./calibrate-form.ts";
import { bindDrawGestures, bindShapeEditing, bindUnderlay, type EditPolicy, type PickTransform } from "./desk-tools.ts";
import { bindWallGestures } from "./wall-gestures.ts";
import { bindHatchGestures } from "./hatch-gestures.ts";
import { bindPlaceMarks } from "./place-marks.ts";
import { paintCommandPrompt } from "../shell/command-bar.ts";
import { clampViewportInches } from "./drop-hit.ts";
import {
  IDENTITY_VIEWPORT_CAM,
  clampViewportZoom,
  setViewportZoomBase,
  viewportZoomBase,
  clientToViewportWorldInches,
  noteLiveViewportCam,
  viewportCamCentered,
  panViewport,
  viewportWorldTransform,
  turnVector,
  unionClientBounds,
  VP_MAX_ZOOM,
  VP_MIN_ZOOM,
  zoomViewportAbout,
  type ViewportCam,
} from "./viewport-camera.ts";
import { renderEmptyDeskActionsHtml, renderViewportEmptyHtml, type ChromeOpen } from "./chrome-ui.ts";
import { bindLayersPanel } from "./layers-panel.ts";
import {
  cancelDraw,
  isMatchMode,
  streamsNow,
  commitTypedSpan,
  setTypedPreview,
  placeFromDistance,
  placeTypedPoint,
  currentDrawSession,
  drawHint,
  finishDraw,
  takeTraceArming,
  setMatchMode,
  isDrawTool,
  resetDrawSession,
  finishStandingRun,
  paintDrawOverlay,
  renderDrawOverlayHtml,
  renderTextLayerHtml,
  type DrawCommit,
  type DeskTool,
  isPlaceTool,
} from "./draw-ui.ts";
import { bindNotesFrame, notesHint, renderMarkerLayerHtml, renderNotesFrameHtml } from "./notes.ts";
import { noteText, printsOtherwise } from "../document/note-refs.ts";
import { notesFrameAsPrinted } from "../document/notes-fit.ts";
import { bindSheetTable, renderSheetTableHtml } from "./sheet-table-view.ts";
import { bindSheetViews, paintSheetViewCrops, renderSheetViewsHtml } from "./sheet-view-ui.ts";
import { calloutsSvgHtml, keyPictureHtml, passivePlanHtml, renderEnlargedPlansHtml, shapeClipCss, stillDeviceLayerHtml } from "./enlarged-plan-ui.ts";
import { deskScaleLabel, liveCamFor, liveExtraViewport, liveViewScaleLabel, liveViewportId, noteLiveCam, setLiveViewport } from "./live-viewport.ts";
import { viewportAt, viewportCamOf, type PlotViewport } from "../document/viewports.ts";
import { sheetSeenBy } from "../document/print-enlarged.ts";
import { paperInchesFromClient } from "./notes.ts";
import { bindEnlargedPlans } from "./enlarged-plan-bind.ts";
import { paintEnlargedPlans } from "./enlarged-plan-paint.ts";
import { pickHint, renderPickOverlayHtml, renderResizeHandlesHtml, renderShapeHandlesHtml, renderShapeLayerHtml } from "./select-ui.ts";
import { highlightLayerMarkup, renderHighlightLayerHtml, renderWipeoutLayerHtml, shapeLayerDrawnAs, shapeLayerMarkup } from "./draw-ui.ts";
import { paintLayer } from "./layer-patch.ts";
import { renderDeviceLayerHtml } from "./stencil.ts";
import { renderViewConeLayerHtml, resizeConeHandle } from "./view-cone-layer.ts";
import { renderPlanChangesChipHtml, renderPlanChangesLayerHtml } from "./plan-changes.ts";
import { renderFindMarkHtml, renderPaperFindMarkHtml } from "./find-mark.ts";
import { renderPartSpotLayerHtml } from "./desk-part-spots.ts";
import { renderRangeLayerHtml, repaintRanges } from "./range-layer.ts";
import { renderPathwayLayerHtml } from "./pathway-layer.ts";
import { renderFloorAreaLayerHtml } from "./floor-area-layer.ts";
import type { PathwayPatch } from "../document/pathway-actions.ts";
import { isPatchingSheet as isPatchingOnly } from "../document/patching.ts";
import { isDiagramPage, picksOnPage } from "../document/diagram-page.ts";
import { isDetailSheet } from "../document/detail-sheets.ts";
import { isFrontSheet } from "../document/front-sheets.ts";
import { COVER_PICTURE_FIELD } from "../document/front-layout-cover.ts";
import { PAGE_HIT_SELECTOR, focusPanel, goOfHit, runPageGo } from "./page-go.ts";
import { openPrintedCell } from "./schedule-inline.ts";
import { wasOpened } from "./page-opened.ts";
import type { PageGo } from "../document/page-sources.ts";
import { isRiserSheet } from "../document/riser/riser-sheets.ts";
import { isSystemDiagramSheet } from "../document/system-page/diagram-sheets.ts";
import { isPhotoSheet } from "../document/photo-page/photo-sheets.ts";
import { isSetScheduleSheet } from "../document/set-schedules/sheets.ts";
import { isCustomTableSheet } from "../document/tables/custom.ts";
import { madeSheetSvg } from "./page-state-view.ts";

/**
 * Sheets whose Viewport Plot fills itself (the Patching Schedule's table, the
 * Typicals' detail columns): no plan, no Viewport mode, no Devices dropped.
 */
function isPatchingSheet(sheet: Sheet): boolean {
  // Generated pages: the Viewport holds Plot's table or drawing, not a plan to work.
  return isPatchingOnly(sheet) || isDetailSheet(sheet) || isFrontSheet(sheet) || isRiserSheet(sheet) || isSystemDiagramSheet(sheet) || isPhotoSheet(sheet) || isSetScheduleSheet(sheet) || isCustomTableSheet(sheet) || Boolean(sheet.handLayout);
}

/**
 * The item a double-click on a generated page opens: the topmost hit the
 * page's view drew under the pointer, inside this desk's Viewport. Hand
 * Shapes and Notes on top still win, so his own Text box opens for typing.
 */
function generatedHitAt(desk: HTMLElement, x: number, y: number): PageGo | null {
  if (typeof document.elementsFromPoint !== "function") return null;
  for (const node of document.elementsFromPoint(x, y)) {
    if (!desk.contains(node)) continue;
    if (node.closest("[data-shape-id], [data-text-shape], [data-notes-frame], [data-marker-id]")) return null;
    const hit = node.closest(PAGE_HIT_SELECTOR);
    if (hit) return goOfHit(hit);
  }
  return null;
}
import { paperSvg, titleBlockEditFields, titleStripHtml, viewportBoxInches, type DeskFocus } from "./title-block.ts";
import { notesNeedBacking } from "../document/print-notes.ts";
import { underlayPrints } from "../document/trace.ts";
import { STRIP_HEIGHT_IN, STRIP_INSET_Y_IN, STRIP_RIGHT_IN, STRIP_WIDTH_IN } from "./title-block-layout.ts";
import { titleBlockCameraPolicy } from "./title-block-camera.ts";
import { disarmFields } from "./title-block-fields.ts";
import { viewportEdgeHtml } from "./edit-mode.ts";
import { clearFramePick } from "./frame-pick.ts";
import { devicesAt } from "./stack-pick.ts";
import { underlayDisplayOf, underlayLevelsOf } from "../document/underlay-display.ts";
import { toneFilterStagesHtml } from "./underlay-tone.ts";
import { layoutDeviceTags } from "./device-tags.ts";
import { layoutViewTags, viewDevicesHtml } from "./view-tags.ts";
import { holdUnderlayDetail, refreshUnderlayDetail } from "./underlay-detail.ts";
import { paperTagsFor } from "../document/print-devices.ts";
import { planTextNow, planTextPending } from "../document/plan-text-read.ts";
import { reattachTextEditor } from "./text-edit.ts";
import { editDeviceTag, tagAt } from "./tag-edit.ts";
import { createDoubleTapTracker, DOUBLE_TAP_TOUCH_SLOP_PX } from "./double-tap.ts";
export { underlayPaintKey } from "./underlay-paint-key.ts";
export { stashUnderlayGraphic } from "./desk-underlay.ts";
import { bindUnderlayFiles, syncUnderlayDisplay, underlayHostClip } from "./desk-underlay.ts";
import { pdfMarksLayerHtml } from "./desk-pdf-marks.ts";
import { shownUnderlay } from "../document/plan-marks.ts";
import { focusDeskForKeys } from "../shell/tab-start.ts";
import { objectIsolateChipHtml } from "./object-isolate-ui.ts";
import { deskDocument, deskSheet, objectViewOn } from "./object-view.ts";
import { pageLookStyle } from "./page-look.ts";
import { pressesButton } from "../shell/own-keys.ts";

export type DeskCamera = {
  zoom: number;
  scrollLeft: number;
  scrollTop: number;
  fitted?: boolean;
};

const cameras = new Map<string, DeskCamera>();
const viewportCams = new Map<string, ViewportCam>();
/** The main view's camera, kept while an added view is live. */
const mainCams = new Map<string, ViewportCam>();
/**
 * The main view's working zoom and pan, set aside while he is on the paper.
 * In Sheet mode the plan shows its printed framing, so the paper on screen is
 * the paper that prints; the working view comes back when he goes into the
 * Viewport again (first-job walk, 2026-11-09: a zoom left the Sheet showing one
 * corner of the building while the PDF printed all of it).
 */
const workCams = new Map<string, ViewportCam>();

/**
 * AutoCAD's ZOOM Previous ("Zooms to display the previous view. You can
 * restore up to 10 previous views", Autodesk ZOOM help): the views he settled
 * on, per Sheet, kept apart for the paper and for work inside the Viewport,
 * as each AutoCAD viewport keeps its own. A view counts once it has rested
 * for a moment, so one wheel spin is one view, not forty.
 */
type ViewMark = { readonly vp?: ViewportCam; readonly sheet?: { zoom: number; scrollLeft: number; scrollTop: number }; readonly fitted?: boolean };
const VIEW_KEEP = 10;
const VIEW_REST_MS = 450;
const viewBack = new Map<string, ViewMark[]>();
const viewNow = new Map<string, ViewMark>();
let viewRest: { key: string; mark: ViewMark; timer: number } | null = null;
let viewRestoring = false;
const sameView = (a: ViewMark, b: ViewMark): boolean =>
  a.vp && b.vp ? a.vp.zoom === b.vp.zoom && a.vp.xIn === b.vp.xIn && a.vp.yIn === b.vp.yIn && (a.vp.rotationDeg ?? 0) === (b.vp.rotationDeg ?? 0)
    : a.sheet && b.sheet ? Math.abs(a.sheet.zoom - b.sheet.zoom) < 1e-9 && Math.abs(a.sheet.scrollLeft - b.sheet.scrollLeft) < 1 && Math.abs(a.sheet.scrollTop - b.sheet.scrollTop) < 1
      : false;
function settleView(): void {
  if (!viewRest) return;
  const { key, mark, timer } = viewRest;
  window.clearTimeout(timer);
  viewRest = null;
  const was = viewNow.get(key);
  viewNow.set(key, mark);
  if (!was || sameView(was, mark) || viewRestoring) return;
  // A fit the page made again as it settled (a strip or panel took its room) is not a view he left: Zoom previous
  // on a page just opened moved the paper 16 px and called that the previous view (round four, fault 82).
  if (was.fitted && mark.fitted) return;
  const back = [...(viewBack.get(key) ?? []), was].slice(-VIEW_KEEP);
  viewBack.set(key, back);
}
function noteView(key: string, mark: ViewMark): void {
  if (viewRest && viewRest.key !== key) settleView();
  if (!viewNow.has(key) && !viewRest) {
    // The first view of this Sheet is where Previous ends.
    viewNow.set(key, mark);
    return;
  }
  if (viewRest) window.clearTimeout(viewRest.timer);
  viewRest = { key, mark, timer: window.setTimeout(settleView, VIEW_REST_MS) };
}
/** Per Sheet: the paper point in the middle of the view, and the view it was measured in. */
const viewCenters = new Map<string, { xIn: number; yIn: number; size: string; zoom: number; rect?: DeskRect; paperLeft?: number; paperTop?: number }>();
/**
 * Whether each Sheet's camera was set on a phone. A zoom he chose on a 1440
 * desk means nothing on a phone: a camera from the other one fits again, as
 * Fit sheet does after a panel opens (BUGHUNT-1, finding 14). A computer's
 * window made narrower keeps his zoom, or Keep this zoom (Ctrl+M) would let go
 * as the window passed 1200 px (KAL-1016).
 */
const cameraLayouts = new Map<string, "phone" | "desk">();
/** The blue Editing bar over the dock: 36 px tall and 10 px above the dock (edit-mode.css). */
const EDIT_BAR_PX = 46;

function layoutNow(): "phone" | "desk" {
  return isPhoneWindow() ? "phone" : "desk";
}

function layoutMoved(sheetId: string): boolean {
  const was = cameraLayouts.get(sheetId);
  return was !== undefined && was !== layoutNow();
}

/**
 * The whole set view (docs/ui/whole-set/DESIGN.md) pins the desk's paper onto
 * the current page of its board: same zoom, same top left on screen. While a
 * pin is set, a refit or a fresh desk puts the paper there instead of fitting
 * or recentring, and Fit sheet asks the board to fit the page.
 */
export type DeskPin = {
  /** The paper's top left in client px, and the zoom; null to leave the camera alone. */
  place(): { zoom: number; left: number; top: number } | null;
  /** Fit page, width or height while pinned: the board fits the page. */
  fit(axis?: "width" | "height"): void;
  /** The zoom button, its menu and the keys while pinned: the board zooms. False leaves it to the desk. */
  zoom(to: { step: 1 | -1 } | { zoom: number }): boolean;
};
let deskPin: DeskPin | null = null;

/**
 * A split divider is being dragged: the desk changes size on every frame. A
 * real Fit sheet on each one laid the whole Sheet out again (61 slow frames of
 * 60 on a school job). While held, a fitted paper is moved and scaled to where
 * the fit would put it, with a transform alone; the release fits it for real.
 */
let fitsHeld = false;
let endHeldFit: (() => void) | null = null;
/**
 * The desk's width where a held glide starts and where it ends, when the one moving the edge knows both (the
 * Properties panel, bind-chrome.ts `glidePropsColumn`). The paper's size then follows the glide from one fit to
 * the other. Fitting each frame to the desk alone, a fit held by the height grew the page 22px in one frame
 * as the panel shut, and shrank it in the last frames as it opened, while its place glided (tester, 2026-12-08).
 */
type HeldSpan = { readonly from: number; readonly to: number };
let heldSpan: HeldSpan | null = null;
export function holdDeskFits(on: boolean, span?: HeldSpan): void {
  fitsHeld = on;
  heldSpan = on ? (span ?? heldSpan) : null;
  if (on) return;
  const end = endHeldFit;
  endHeldFit = null;
  end?.();
}
if (typeof window !== "undefined") {
  window.addEventListener("plot:hold-desk-fits", (event) => {
    const detail = (event as CustomEvent<boolean | HeldSpan>).detail;
    holdDeskFits(Boolean(detail), typeof detail === "object" && detail ? detail : undefined);
  });
}

export function setDeskPin(pin: DeskPin | null): void {
  deskPin = pin;
}
/** Touch double-tap into a mode. Kept across paints: the first tap may select and repaint. */
const modeTaps = createDoubleTapTracker();
let tapDown: { id: number; x: number; y: number } | null = null;

/**
 * How much of the desk an open rail or drawer is standing on. W1's chrome
 * measures it and fires `plot:desk-inset`; the camera fits to what is left. §2.8.
 */
/** Outlives the Page: a turn paints a new desk, and the swipe that made it is still running. */
const wheelPaging = createWheelPage();
/** The view a wheel that turned the Page carries to the next one, as Survey's one zoom does. */
let pageTurn: { readonly from: string; readonly end: "top" | "bottom"; readonly camera: DeskCamera } | null = null;
let deskInset = { left: 0, right: 0, bottom: 0, down: 0 };
/**
 * `down` moves the fitted paper that many pixels down inside the same room, with no change of size: the
 * strip that drops from the Sheet tabs in Viewport and Title block mode stood on the paper's top edge
 * (first-use walk on the test site, 2026-11-10), while twice that room lay spare between the paper and the dock.
 */

/** W3's gesture routers put their move and release handlers on `window`. */
let gestureTeardowns: (() => void)[] = [];

function releaseGestures(): void {
  for (const off of gestureTeardowns) {
    off();
  }
  gestureTeardowns = [];
}
let lastBoundFocus: {
  sheetId: string;
  focus: DeskFocus;
  notesFit?: boolean;
  pendingMarker?: boolean;
} | null = null;

export function cameraFor(sheetId: string): DeskCamera {
  return cameras.get(sheetId) ?? { zoom: 1, scrollLeft: 0, scrollTop: 0 };
}

export function rememberCamera(sheetId: string, camera: DeskCamera): void {
  cameras.set(sheetId, camera);
}

/** The view he chose on a Sheet, to open it on next time: null at Fit, and on a phone, whose zoom means nothing here. */
export function sheetViewToKeep(sheetId: string): { zoom: number; xIn: number; yIn: number } | null {
  const camera = cameras.get(sheetId);
  const at = viewCenters.get(sheetId);
  if (!camera || camera.fitted || !at?.rect || at.paperLeft === undefined || at.paperTop === undefined || cameraLayouts.get(sheetId) !== "desk") return null;
  // The middle of the desk itself. The bars standing over it are measured after the first desk of a start: the middle
  // of the part left free crept 6 px on each reload.
  const inches = (px: number): number => Math.round((px / (at.zoom * PX_PER_IN)) * 1e4) / 1e4;
  return { zoom: at.zoom, xIn: inches((at.rect.left + at.rect.right) / 2 - at.paperLeft), yIn: inches(at.rect.top + at.rect.height / 2 - at.paperTop) };
}

/** A job opened on the Sheet he left: its first desk stands where he was, with no Fit first and no jump. */
export function seedSheetView(sheetId: string, view: { zoom: number; xIn: number; yIn: number }): void {
  if (cameras.has(sheetId) || layoutNow() === "phone") return;
  const zoom = clampZoom(view.zoom);
  cameras.set(sheetId, { zoom, scrollLeft: 0, scrollTop: 0, fitted: false });
  // No size marks it as kept: the first desk of this window puts that point in its own middle (recenter).
  viewCenters.set(sheetId, { xIn: view.xIn, yIn: view.yIn, size: "", zoom });
  cameraLayouts.set(sheetId, "desk");
}

/** The last desk's inner size, for the next desk's first guess at Fit sheet (bindDesk presize). */
let lastDeskSize: { readonly width: number; readonly height: number } | null = null;

/**
 * Fit sheet's zoom on the desk: the whole page across, and down with the blue
 * Editing bar's height free above and below it (BUGHUNT-1, finding 13).
 */
function sheetFitZoom(contentWidth: number, contentHeight: number, viewWidth: number, viewHeight: number, padding: number): number {
  const fit = (w: number, h: number, by: number): number => fitZoom({ contentWidth: contentWidth * WHOLE_SHEET, contentHeight, viewWidth: w, viewHeight: h, padding: by });
  return Math.min(fit(viewWidth, Infinity, 2 * FIT_SIDE_PX), fit(Infinity, viewHeight, Math.max(padding, 2 * EDIT_BAR_PX)));
}

/** The room a fit leaves at each side of the page: Survey's (PdfjsViewerContainer.jsx `PAD`). */
export const FIT_SIDE_PX = 20;
/**
 * The 17 in sheet round the 16.5 in drawing canvas (desk.css `.paper-slot::before`). A fit of the canvas alone
 * left the sheet 8 px from a panel (KAL-1020).
 */
export const WHOLE_SHEET = 17 / 16.5;

/** The most one late frame moves a fit's glide on. */
const FIT_FRAME_MS = 48;

/** The gap between the top of a phone's desk and the paper a fit places there. */
const PHONE_PAPER_TOP = 12;

/** Where each Sheet's desk and paper sat on screen when Fit sheet last fitted it. */
/** `fit` is the desk the fit itself was made in; `rect` moves on with each hold. */
const fitHolds = new Map<string, { readonly rect: DeskRect; readonly paperLeft: number; readonly paperTop: number; readonly zoom: number; readonly fit: DeskRect; readonly rise?: number }>();
type DeskRect = { readonly left: number; readonly right: number; readonly top: number; readonly height: number; readonly windowHeight: number; readonly split: string };

/**
 * A left panel (the Stencil, Typicals, Sheets, Layers) opened or closed beside
 * the desk: only the desk's left edge moved. The paper then holds still on
 * screen at the same zoom, as it already does under 1280 where the panel
 * stands over it (critique 4, finding 12), and as AutoCAD keeps VIEWSIZE when a
 * docked palette narrows the drawing area. Refitting shrank the Sheet each time
 * a pane opened (full job walk, 2026-10-21).
 */
function onlyLeftEdge(was: DeskRect, now: DeskRect): boolean {
  return was.split === now.split && was.height === now.height && Math.abs(was.top - now.top) < 1 && Math.abs(was.right - now.right) < 1;
}

/**
 * A table or schedule docked at the bottom opened or closed: only the desk's
 * bottom edge moved. The paper holds still the same way. Refitting shrank the
 * plan from 31% to 13% the moment a table opened, then left it there when the
 * table closed (2026-10-21).
 */
function onlyBottomEdge(was: DeskRect, now: DeskRect): boolean {
  // A window made shorter is not a dock: that still fits again (AUDIT SC-8).
  // Phone top-chrome growth moves the desk's top edge, so that refits too.
  // Nor is a split: its pane is a desk of its own, and the paper fits it (the lower half stood under the next pane).
  return was.split === now.split && was.windowHeight === now.windowHeight && Math.abs(was.top - now.top) < 1 && Math.abs(was.left - now.left) < 1 && Math.abs(was.right - now.right) < 1;
}

/** The gap a fitted paper keeps from the desk's edges, as Fit sheet leaves it. */
const PAPER_GAP = 24;

/**
 * How far a paper held at Fit slides up when a table opens under it. Its zoom
 * holds, but it stood half behind the table with empty desk above it (KAL-1076).
 * It takes that empty room, and never more than it needs to show its foot.
 */
export function paperRise(paper: { readonly top: number; readonly height: number }, room: { readonly top: number; readonly bottom: number }): number {
  const hidden = paper.top + paper.height + PAPER_GAP - room.bottom;
  const free = paper.top - room.top - PAPER_GAP;
  return Math.max(0, Math.min(hidden, free));
}

/**
 * Forget every Sheet's view when another job opens. They are kept by Sheet id,
 * and every job has a B1: a new job's floor plan showed the last job's
 * Viewport zoom (full job walk, 2026-10-21).
 */
export function forgetDeskViews(): void {
  fitHolds.clear();
  cameras.clear();
  viewportCams.clear();
  mainCams.clear();
  workCams.clear();
  viewCenters.clear();
  cameraLayouts.clear();
  // A half-done calibrate too: its card stood on the next job's Page of the same id.
  clearCalibrate();
}

/**
 * Each Sheet's main Viewport view, to keep in the job. While an added view
 * borrows the one camera, the main view's own look is the one kept. A turned
 * camera belongs to an added view and is never the main view's.
 */
export function mainViewportViews(): Record<string, ViewportView> {
  const out: Record<string, ViewportView> = {};
  for (const id of new Set([...viewportCams.keys(), ...workCams.keys()])) {
    const cam = workCams.get(id) ?? (extraLiveOn === id ? mainCams.get(id) : viewportCams.get(id));
    if (!cam || (cam.rotationDeg ?? 0) !== 0) continue;
    if (cam.zoom === 1 && cam.xIn === 0 && cam.yIn === 0) continue;
    out[id] = { zoom: cam.zoom, xIn: cam.xIn, yIn: cam.yIn };
  }
  return out;
}

/** A job opened: its main Viewports show the views it was saved with. */
export function seedViewportViews(views: Readonly<Record<string, ViewportView>> | undefined): void {
  for (const [id, view] of Object.entries(views ?? {})) workCams.set(id, { zoom: view.zoom, xIn: view.xIn, yIn: view.yIn });
}

/**
 * AutoCAD's viewport: on a floor plan, the view he zooms and pans to inside the
 * main Viewport is what prints once he leaves it (Isaiah, 2026-11-13: "it should
 * maintain that, just like it does in AutoCAD"). Riser, schedule and other pages
 * Plot lays out keep a look-around view that never changes what prints.
 */
export function viewCommits(sheet: Pick<Sheet, "id" | "kind">): boolean {
  return isFloorPlanSheet(sheet);
}

/** Display Locked (AutoCAD): a zoom or pan inside the Viewport moves the Sheet instead, so nothing printed changes. */
export function viewLockedOn(sheet: Pick<Sheet, "id" | "kind" | "viewLocked">): boolean {
  // Only the main view: inside an added one a zoom moves that view's plan, whatever the main one is set to.
  return viewCommits(sheet) && sheet.viewLocked === true && liveViewportId() === null;
}

let planViewLeft: ((sheetId: string, cam: ViewportCam) => void) | null = null;
/** Called once he leaves a floor plan's Viewport with its view changed: the job takes that view as what prints. */
export function onPlanViewLeft(run: ((sheetId: string, cam: ViewportCam) => void) | null): void {
  planViewLeft = run;
}

/** Where a fit still under way inside a Viewport is going: a paint or a leave in the middle of it takes that view. */
let planLanding: { readonly sheetId: string; readonly cam: ViewportCam } | null = null;
function landPlan(sheetId: string): void {
  if (planLanding?.sheetId !== sheetId) return;
  if (planLanding.cam === IDENTITY_VIEWPORT_CAM) viewportCams.delete(sheetId);
  else viewportCams.set(sheetId, planLanding.cam);
}

function commitPlanView(sheetId: string, cam: ViewportCam): void {
  if ((cam.rotationDeg ?? 0) !== 0) return;
  if (Math.abs(cam.zoom - 1) < 1e-9 && Math.abs(cam.xIn) < 1e-9 && Math.abs(cam.yIn) < 1e-9) return;
  const run = planViewLeft;
  // After the paint that left the Viewport, in the same task, so no frame shows the old framing.
  if (run) queueMicrotask(() => run(sheetId, cam));
}

let viewMoved: (() => void) | null = null;
/** The Sheet whose added view has the one camera now, if any. */
let extraLiveOn: string | null = null;

/** Called after a Viewport's view moves (a zoom or pan inside it), to keep the view in the job. */
export function onViewportViewMoved(run: (() => void) | null): void {
  viewMoved = run;
}

export function viewportCamFor(sheetId: string): ViewportCam {
  return viewportCams.get(sheetId) ?? IDENTITY_VIEWPORT_CAM;
}

export function rememberViewportCam(sheetId: string, cam: ViewportCam): void {
  viewportCams.set(sheetId, cam);
  noteLiveViewportCam(cam);
}

/**
 * How many screen pixels one paper pixel inside the Viewport paints as: the
 * sheet camera times the plan camera. Handles, pills and hairline floors are
 * screen sizes, so they are built against this, not the sheet zoom alone.
 */
function setDeskVar(el: HTMLElement, name: string, value: string): void {
  if (el.style.getPropertyValue(name) !== value) {
    el.style.setProperty(name, value);
  }
}

/** How long a wheel or pinch zoom rests before the screen-size layers are rebuilt. */
const ZOOM_SETTLE_MS = 140;
/** How long the camera rests before a zoomed-in PDF plan is drawn sharp again. */
const SHARPEN_MS = 180;
/** Lines that are tools of the desk, not ink: one screen pixel (or two) thick through `--screen-px` (desk.css). */
const SCREEN_LINES = ".pick-rect, .guide-line, .square-line, .find-mark, .plan-change, .wall-draft, .hatch-ghost path, .link-drag, .area-shape, .area-rubber, .area-dot, .opening-frame, .opening-ghost path, .rs-pick, .rs-drop, .rs-guide, .wall-guide, .view-cone, .range-shape, .zone-divider, .is-traced, .edit-band, .edit-ghost, .track-guide";

export function layerZoomFor(sheetId: string): number {
  return cameraFor(sheetId).zoom * viewportCamFor(sheetId).zoom;
}

/**
 * The Underlay tone. DESIGN.md: Underlay Gray #7B8290 at 55%, so the plan sits
 * behind Isaiah's Devices the way an xref fade does in CAD. A color matrix maps
 * each pixel's darkness onto that gray over white; white stays white.
 */
function underlayToneDefsHtml(sheet: Sheet): string {
  // The plan's levels stretch runs before the fade (underlay-display.ts); desk-underlay.ts keeps it current.
  const display = underlayDisplayOf(sheet.viewport.underlay);
  const levels = underlayLevelsOf(display);
  return `<svg class="underlay-tone-defs" width="0" height="0" aria-hidden="true" focusable="false"><filter id="underlay-tone" color-interpolation-filters="sRGB">${toneFilterStagesHtml(levels, display.tone)}</filter></svg>`;
}

/**
 * The Sheet's Shape, Pathway and Text layers as a still picture for the added
 * views (docs/ui/viewports/DESIGN.md): the same markup the live plan draws,
 * nothing picked, every hook off.
 */
function viewPlanHtml(document: PlotDocument, sheet: Sheet): string {
  const still = { ...document, selection: { kind: "none" } } as PlotDocument;
  const none = still.selection;
  return passivePlanHtml(
    renderWipeoutLayerHtml({ sheet, selection: none, pxPerIn: PX_PER_IN }) +
      renderShapeLayerHtml({ sheet, selection: none, devices: document.devices, pxPerIn: PX_PER_IN }) +
      renderHighlightLayerHtml({ sheet, pxPerIn: PX_PER_IN }) +
      renderPathwayLayerHtml({ document: still, sheet, pxPerIn: PX_PER_IN }) +
      renderTextLayerHtml({ sheet, selection: none, pxPerIn: PX_PER_IN }),
  );
}

/** The job with one Sheet swapped for another copy of it (a view's own layer states). */
function documentWithSheet(document: PlotDocument, sheet: Sheet): PlotDocument {
  return {
    ...document,
    sections: document.sections.map((section) =>
      section.sheets.some((item) => item.id === sheet.id) ? { ...section, sheets: section.sheets.map((item) => (item.id === sheet.id ? sheet : item)) } : section,
    ),
  };
}

/** The blue edge round the added view he works in. */
function liveViewEdgeHtml(vp: PlotViewport): string {
  const w = vp.frame.widthIn * PX_PER_IN;
  const h = vp.frame.heightIn * PX_PER_IN;
  // A shaped view's edge is its own outline (view-shape.ts).
  const edge =
    vp.clip.kind === "polygon"
      ? `<polygon points="${vp.clip.points.map((p) => `${(p.xIn - vp.frame.xIn) * PX_PER_IN},${(p.yIn - vp.frame.yIn) * PX_PER_IN}`).join(" ")}" />`
      : `<rect x="0" y="0" width="${w}" height="${h}" rx="11.5" />`;
  return `<svg class="viewport-edge viewport-edge-view is-live" aria-hidden="true" style="left:${vp.frame.xIn * PX_PER_IN}px;top:${vp.frame.yIn * PX_PER_IN}px" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${edge}</svg>`;
}

export type DeskRenderInput = {
  document: PlotDocument;
  sheet: Sheet | null;
  focus: DeskFocus;
  liveViewId?: string | null;
  selectedDeviceId?: string | null;
  pendingMarkerNoteId?: string | null;
  pendingMarkerPuff?: boolean;
  fitNotes?: boolean;
  statusHint?: string;
  tool?: DeskTool;
  circleConstruction?: CircleConstruction;
  arcConstruction?: ArcConstruction;
  stroke?: StrokeStyle;
  chrome?: ChromeOpen;
  newSheetFloor?: number;
  busy?: boolean;
  fileHtml?: string;
  toast?: string;
};

function viewportEmptyHtml(input: DeskRenderInput): string {
  // A Sheet he already draws on (a system diagram, a hand sketch) keeps its middle clear.
  if (!input.sheet || input.sheet.viewport.underlay || isPatchingSheet(input.sheet) || input.sheet.shapes.length > 0) {
    return "";
  }
  // A Sheet he has already drawn on is not empty: the card would cover his
  // walls and Devices and eat their clicks. Place Floor Plan stays in the menu.
  const sheetId = input.sheet.id;
  const drawnOn = input.sheet.shapes.length > 0 || Boolean(input.sheet.pathways?.length) || Boolean(input.document?.devices.some((device) => device.placement.kind === "placed" && device.placement.sheetId === sheetId));
  return drawnOn ? "" : renderViewportEmptyHtml();
}

/** A note's words on screen. General note 1 reads the closet of every Device on the plan, so they wait with a quick edit's pages. */
function deskNoteText(document: PlotDocument, text: string, sheet: Sheet): string {
  return printsOtherwise(text) ? holdLate(`note ${text}`, document, [sheet.id], (job) => noteText(job, text, allSheets(job).find((item) => item.id === sheet.id) ?? sheet)) : text;
}

/**
 * The desk region and nothing else: graphite, the paper on it, and the layers
 * painted on the paper. The frame around it belongs to W1 and is assembled in
 * `src/shell/frame.ts`, so restyling the chrome never touches this file.
 */
export function renderDeskRegionHtml(input: DeskRenderInput): string {
  if (!input.sheet) {
    return `
      <div class="desk-frame">
        <div class="desk" data-desk="empty" tabindex="0">
          <div class="desk-pad">
            ${renderEmptyDeskActionsHtml("project")}
          </div>
        </div>
      </div>`;
  }

  // Show only these ends on another Page (object-isolate-ui.ts).
  objectViewOn(input.sheet.id);
  // The Viewport frame's pick (frame-pick.ts) lives only in Sheet mode with nothing else picked.
  if (input.focus !== "sheet" || (input.tool ?? "select") !== "select" || (input.document?.selection.kind ?? "none") !== "none") clearFramePick();
  if (planLanding) {
    landPlan(planLanding.sheetId);
    // Another Sheet opens: that view is landed for good, and is taken as what prints just below.
    if (planLanding.sheetId !== input.sheet.id) planLanding = null;
  }
  // A floor plan left in its Viewport by a jump to another Sheet still takes the view he left as what prints.
  for (const [id, cam] of [...viewportCams]) {
    if (id === input.sheet.id || id === extraLiveOn) continue;
    const other = input.document ? findSheet(input.document, id) : undefined;
    if (!other || !viewCommits(other)) continue;
    viewportCams.delete(id);
    commitPlanView(id, cam);
  }
  if (input.focus !== "viewport") {
    // Calibrate works in the Viewport: Done, or a click off it, ends a half-done one.
    clearCalibrate();
    // The main view keeps the zoom and pan he set inside it when he leaves, as
    // an AutoCAD viewport does (Isaiah, 2026-10-20: "that is one of the main
    // reasons for the viewport"). The printed scale stays the one he set; only
    // calibrate, the scale picker and Move plan change what prints. An added
    // view goes back to its own framing, and the main view's look comes back.
    if (liveCamFor() !== null) {
      const main = mainCams.get(input.sheet.id);
      if (main) viewportCams.set(input.sheet.id, main);
      else viewportCams.delete(input.sheet.id);
    }
    // A floor plan's view is what prints (AutoCAD): the view he left becomes the printed one.
    // Any other page's working view waits for the next time in; its paper shows what prints.
    const working = viewportCams.get(input.sheet.id);
    if (working) {
      if (viewCommits(input.sheet)) commitPlanView(input.sheet.id, working);
      else if (working.zoom !== 1 || working.xIn !== 0 || working.yIn !== 0) workCams.set(input.sheet.id, working);
      viewportCams.delete(input.sheet.id);
    }
    endMovePlan(false);
    setLiveViewport(null);
    noteLiveCam(null);
    extraLiveOn = null;
  }
  // Viewport mode in an added view (docs/ui/viewports/DESIGN.md): the one live
  // plan moves onto that view's frame and its camera shows what the view shows.
  const liveVp = input.focus === "viewport" ? liveExtraViewport(input.sheet) : null;
  // A turned view stays turned while he works in it: the camera carries the turn,
  // and a turn changed under it puts the view back to its printed framing.
  if (liveVp && (liveCamFor() !== liveVp.id || (viewportCamFor(input.sheet.id).rotationDeg ?? 0) !== liveVp.rotationDeg)) {
    // Keep the main view's look while an added view borrows the one camera.
    if (liveCamFor() === null) {
      const main = viewportCams.get(input.sheet.id);
      if (main) mainCams.set(input.sheet.id, main);
      else mainCams.delete(input.sheet.id);
    }
    viewportCams.set(input.sheet.id, viewportCamOf(liveVp));
    noteLiveCam(liveVp.id);
    extraLiveOn = input.sheet.id;
  }
  // Back in the main view: the working zoom and pan he left are there again.
  if (input.focus === "viewport" && !liveVp) {
    const working = workCams.get(input.sheet.id);
    // A floor plan opens at what prints: a working view kept by an older Plot is dropped.
    if (working && !viewCommits(input.sheet)) viewportCams.set(input.sheet.id, working);
    workCams.delete(input.sheet.id);
  }
  noteLiveViewportCam(viewportCamFor(input.sheet.id));
  setViewportZoomBase(liveVp?.k ?? 1);
  const paper = input.sheet.template.paper;
  const paperW = paper.widthIn * PX_PER_IN;
  const paperH = paper.heightIn * PX_PER_IN;
  const tool = input.tool ?? "select";
  // A match line's label names its target only while that Sheet is in the Project.
  noteProjectSheets(input.document);
  return `
    <div class="desk-frame">
    <div class="desk" data-desk="sheet" data-sheet-id="${escapeAttr(input.sheet.id)}"${picksOnPage(input.sheet) ? ' data-picks="page"' : ""} data-focus="${input.focus}" data-tool="${tool}" tabindex="0">
      <div class="desk-space">
        <div class="paper-slot" translate="no" style="width:${paperW}px;height:${paperH}px${pageLookStyle(input.document, input.sheet)}">
          ${renderPaperHtml(input, input.sheet, { liveVp })}
        </div>
      </div>
    </div>
    <!-- §7.2 — the rails live outside the scroller so they hold still while the
         content moves under them. bindScrollbars fills this. -->
    <div class="scroll-rails" data-scroll-rails="true" aria-hidden="true"></div>
    ${underlayToneDefsHtml(input.sheet)}
    ${calibrateCardHtml(input.sheet)}
    ${slot("plan-changes-chip", renderPlanChangesChipHtml(input.sheet))}
    ${slot("object-iso-chip", input.document ? objectIsolateChipHtml(input.sheet, input.document) : "")}
    </div>`;
}

/**
 * The paper and everything on it, with no side effects on the desk: the desk
 * paints it into its paper slot, and a split view pane (split-pane.ts) paints
 * the same markup at its own camera (docs/ui/split-view/DESIGN.md). `opts.cam`
 * and `opts.zoom` override the plan camera and the zoom the screen-size layers
 * are drawn for; the desk leaves them out.
 */
export function renderPaperHtml(input: DeskRenderInput, sheet: Sheet, opts: { liveVp?: ReturnType<typeof liveExtraViewport>; cam?: ViewportCam; zoom?: number } = {}): string {
  // Every painter below reads the Layers' opacity from here (layer-fade.ts).
  setDeskLayerFades(input.document.layers);
  const liveVp = opts.liveVp ?? null;
  const cam = opts.cam ?? viewportCamFor(sheet.id);
  const zoom = opts.zoom ?? layerZoomFor(sheet.id);
  const paper = sheet.template.paper;
  const paperW = paper.widthIn * PX_PER_IN;
  const paperH = paper.heightIn * PX_PER_IN;
  const editing = input.focus === "titleBlock";
  const view = viewportBoxInches(sheet);
  const hitBox = liveVp ? { x: liveVp.frame.xIn, y: liveVp.frame.yIn, w: liveVp.frame.widthIn, h: liveVp.frame.heightIn } : view;
  // The plan's layers once more as a still picture for the added views, built
  // before the live layers so their pick state is the live plan's.
  const planPicture = (sheet.enlargedPlans?.length ?? 0) > 0 ? viewPlanHtml(input.document, sheet) : "";
  // While an added view is live the main view is a still picture: its Devices drawn
  // as the plan draws them, full tag bubbles, built before the live layer (its cache).
  const mainDevices = liveVp
    ? stillDeviceLayerHtml(renderDeviceLayerHtml({ document: input.document, sheetId: sheet.id, selectedDeviceId: input.selectedDeviceId ?? null, pxPerIn: PX_PER_IN, zoom }))
    : undefined;
  // The layers a view hides (AutoCAD's VP Freeze) stay hidden while he works in it.
  const viewSeen = liveVp ? sheetSeenBy(sheet, liveVp) : sheet;
  // Show only these and Hide these (object-isolate-ui.ts) leave things out of the desk alone.
  const seen = deskSheet(viewSeen);
  const layerDoc = deskDocument(seen === sheet ? input.document : documentWithSheet(input.document, seen), sheet.id);
  const underlayOff = viewSeen !== sheet && Boolean(sheet.viewport.underlay) && isLayerHidden(viewSeen.layerStates, sheet.viewport.underlay!.layerId);
  const pendingMarker = Boolean(input.pendingMarkerNoteId);
  return `
          <div class="paper" data-paper="true" style="width:${paperW}px;height:${paperH}px">
            ${paperSvg({ sheet: sheet, document: input.document, focus: input.focus })}
            ${sheet.inSet === false ? `<div class="paper-draft" data-paper-draft role="note">Draft, not in the set</div>` : ""}
            <div class="viewport-hit ${input.focus === "viewport" ? "is-live" : ""} ${isCalibrating(sheet.id) ? "is-calibrating" : ""} ${isPatchingSheet(sheet) ? "is-patching" : ""} ${isRiserSheet(sheet) ? "is-riser" : ""}${underlayOff ? " is-underlay-off" : ""}" data-viewport="true"${liveVp ? ` data-live-viewport="${escapeAttr(liveVp.id)}"` : ""} style="left:${hitBox.x * PX_PER_IN}px;top:${hitBox.y * PX_PER_IN}px;width:${hitBox.w * PX_PER_IN}px;height:${hitBox.h * PX_PER_IN}px${liveVp ? `;--vp-k:${liveVp.k}` : ""}${liveVp?.clip.kind === "polygon" ? `;clip-path:${shapeClipCss(liveVp)}` : ""}">
              ${viewportEmptyHtml(input)}
              <div class="viewport-world" data-viewport-world${cam.rotationDeg ? " data-turned" : ""} style="transform:${viewportWorldTransform(cam)};--plan-zoom:${cam.zoom};--paper-mark-scale:${viewCommits(sheet) || liveVp ? 1 / cam.zoom : 1}${cam.rotationDeg ? `;--vp-turn:${cam.rotationDeg}deg` : ""}${liveVp ? `;right:auto;bottom:auto;width:${view.w * PX_PER_IN}px;height:${view.h * PX_PER_IN}px` : ""}">
              ${slot("made", madeSheetSvg(input.document, sheet))}
              <div class="underlay-host" data-underlay-host="true"${sheet.viewport.underlay?.source.kind === "image" ? ` data-underlay-picture="${escapeAttr(`${sheet.viewport.underlay.source.mimeType}:${sheet.viewport.underlay.source.bytesBase64.length}`)}"` : ""}${underlayHostStyle(sheet)}></div>
              ${slot("pdf-marks", pdfMarksLayerHtml(sheet, seen.layerStates))}
              ${slot("wipeouts", renderWipeoutLayerHtml({ sheet: seen, selection: input.document.selection, pxPerIn: PX_PER_IN, zoom }))}
              ${slot("cones", renderViewConeLayerHtml({
                document: layerDoc,
                sheet: seen,
                pxPerIn: PX_PER_IN,
                zoom,
              }))}
              ${slot("coverage", renderRangeLayerHtml({
                document: layerDoc,
                sheet: seen,
                pxPerIn: PX_PER_IN,
                zoom,
              }))}
              ${slot("plan-changes", renderPlanChangesLayerHtml({ sheet: seen, pxPerIn: PX_PER_IN }))}
              ${slot("find-mark", renderFindMarkHtml({ sheet: seen, pxPerIn: PX_PER_IN }))}
              ${slot("part-spots", renderPartSpotLayerHtml({ document: layerDoc, sheet: seen, pxPerIn: PX_PER_IN }))}
              ${slot("pathways", renderPathwayLayerHtml({
                document: layerDoc,
                sheet: seen,
                pxPerIn: PX_PER_IN,
                zoom,
              }))}
              ${slot("devices", renderDeviceLayerHtml({
                document: layerDoc,
                sheetId: seen.id,
                selectedDeviceId: input.selectedDeviceId ?? null,
                pxPerIn: PX_PER_IN,
                zoom,
              }))}
              ${slot("shapes", renderShapeLayerHtml({
                sheet: seen,
                selection: input.document.selection,
                devices: layerDoc.devices,
                pxPerIn: PX_PER_IN,
                zoom,
              }))}
              ${slot("highlights", renderHighlightLayerHtml({ sheet: seen, pxPerIn: PX_PER_IN }))}
              ${slot("text", renderTextLayerHtml({
                sheet: seen,
                selection: input.document.selection,
                pxPerIn: PX_PER_IN,
              }))}
              ${slot("markers", renderMarkerLayerHtml({
                sheet: seen,
                selection: input.document.selection,
                pxPerIn: PX_PER_IN,
              }))}
              ${slot("floor-areas", renderFloorAreaLayerHtml({ sheet: seen, pxPerIn: PX_PER_IN }))}
              ${slot("shape-handles", renderShapeHandlesHtml({
                sheet: seen,
                selection: input.document.selection,
                pxPerIn: PX_PER_IN,
                zoom,
              }))}
              ${slot("resize", renderResizeHandlesHtml({
                document: layerDoc,
                sheet: seen,
                pxPerIn: PX_PER_IN,
                zoom,
              }))}
              ${liveVp ? "" : calloutsSvgHtml(sheet, PX_PER_IN)}
              ${renderPickOverlayHtml()}
              ${renderDrawOverlayHtml()}
              ${scaleOverlayHtml(sheet)}
              </div>
            </div>
            ${viewportEdgeHtml(view, liveVp ? undefined : input.focus)}
            ${liveVp ? liveViewEdgeHtml(liveVp) : ""}
            ${planFurnitureHtml(input.document, sheet)}
            ${planLegendHtml(input.document, sheet)}
            ${planBoxesHtml(input.document, sheet)}
            <div class="notes-slot">${slot(
              "notes",
              sheet.notes
                ? renderNotesFrameHtml({
                    // As tall as the words it prints (notes-fit.ts), as the PDF draws it.
                    frame: notesFrameAsPrinted(sheet, (text) => deskNoteText(input.document, text, sheet)) ?? sheet.notes,
                    markers: sheet.markers,
                    selection: input.document.selection,
                    pxPerIn: PX_PER_IN,
                    pendingMarker,
                    hidden: isLayerHidden(sheet.layerStates, sheet.notes.layerId),
                    words: (text) => deskNoteText(input.document, text, sheet),
                    backing: notesNeedBacking(sheet, viewportBoxInches(sheet), underlayPrints(sheet)),
                    view: viewportBoxInches(sheet),
                  })
                : "",
            )}</div>
            ${
              sheet.sheetTable && !isSetScheduleSheet(sheet) && !isLayerHidden(sheet.layerStates, LAYER_SCHEDULE_TABLE)
                ? renderSheetTableHtml({
                    document: input.document,
                    table: sheet.sheetTable,
                    pxPerIn: PX_PER_IN,
                  })
                : ""
            }
            ${renderSheetViewsHtml({ sheet: sheet, pxPerIn: PX_PER_IN, liveViewId: input.liveViewId })}
            ${renderEnlargedPlansHtml({ host: input.document, sheet: sheet, pxPerIn: PX_PER_IN, liveId: liveVp?.id ?? null, planHtml: planPicture, viewPlanHtml: (vp) => (planPicture && Object.keys(vp.layerOpacity).length ? withDeskFades(viewFades(deskFades(), vp.layerOpacity), () => viewPlanHtml(input.document, sheet)) : planPicture), mainDevicesHtml: mainDevices, viewDevicesHtml: (vp) => viewDevicesHtml(input.document, sheet, vp, PX_PER_IN) })}
            <div class="title-strip ${input.focus === "titleBlock" ? "is-editing" : ""}" data-title-block="true">
              ${titleStripHtml({ sheet: sheet, document: input.document })}
              ${editing ? `<div class="title-edit">${titleBlockEditFields({ sheet: sheet, document: input.document })}</div>` : ""}
            </div>
            ${slot("find-mark-paper", renderPaperFindMarkHtml({ sheet, pxPerIn: PX_PER_IN }))}
          </div>
`;
}

/**
 * The Drawing Scale form, floating over the desk while a calibrate session is
 * open. Version 1 rendered it from the bottom strip that W1 deleted, so it lives
 * with the desk now and `bindCalibrateForm` finds it here.
 */
/** The plan's crop, and its Layer's opacity over the plan's own (desk-underlay.ts sets that one on the picture). */
function underlayHostStyle(sheet: Sheet): string {
  const underlay = sheet.viewport.underlay;
  if (!underlay) return "";
  const style = `${underlay.clip ? `clip-path:${underlayHostClip(underlay)}` : ""}${fadeCss(deskFade(underlay.layerId))}`.replace(/^;/, "");
  return style ? ` style="${style}"` : "";
}

function calibrateCardHtml(sheet: Sheet): string {
  const session = calibrate.session?.sheetId === sheet.id ? calibrate.session : null;
  return session ? `<div class="calibrate-card">${calibrateFormHtml(sheet, session)}</div>` : "";
}

/**
 * The sentence W1's status strip replaces (§2.7). It reads the live draw and
 * pick sessions, so it stays next to them until the strip exists.
 */
export function deskHintFor(input: DeskRenderInput): string {
  if (!input.sheet) {
    return "";
  }
  const tool = input.tool ?? "select";
  const pendingMarker = Boolean(input.pendingMarkerNoteId);
  const notesLine = notesHint({ hasNotes: Boolean(input.sheet.notes), pendingMarker, focus: input.focus });
  const drawLine = isDrawTool(tool) ? drawHint(tool, currentDrawSession()?.points.length ?? 0) : "";
  return drawLine || (pendingMarker ? notesLine : "") || (tool === "select" ? "" : pickHint(tool, false));
}

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function clickHitsViewport(desk: HTMLElement, clientX: number, clientY: number): boolean {
  // A tap's press can repaint the desk before its lift arrives, and the lift
  // then lands on the old, detached desk whose Viewport has no box: the first
  // tap of every double-tap missed (critique 4, feel audit 15). Ask the live one.
  const live = desk.isConnected ? desk : document.querySelector<HTMLElement>("[data-desk]");
  const viewport = live?.querySelector<HTMLElement>("[data-viewport]");
  if (!viewport) {
    return false;
  }
  const box = viewport.getBoundingClientRect();
  return clientX >= box.left && clientX <= box.right && clientY >= box.top && clientY <= box.bottom;
}

export function viewportInchesFromClient(
  viewport: HTMLElement,
  zoom: number,
  clientX: number,
  clientY: number,
  box?: { w: number; h: number },
): ScalePoint {
  const desk = viewport.closest<HTMLElement>("[data-desk]");
  const sheetId = desk?.dataset.sheetId;
  const point = clientToViewportWorldInches({
    frame: viewport.getBoundingClientRect(),
    sheetZoom: zoom,
    cam: sheetId ? viewportCamFor(sheetId) : IDENTITY_VIEWPORT_CAM,
    clientX,
    clientY,
  });
  return box ? clampViewportInches(point, box) : point;
}

onSlotPaint("shapes", (layer, html) => {
  const markup = shapeLayerDrawnAs(html);
  if (!markup || !layer.matches("[data-shape-layer]")) return false;
  paintLayer(layer, markup);
  return true;
});

/**
 * Repaint only the Shape layers of the open Sheet, in place.
 *
 * A live drag writes the document on every frame, and a full repaint of `#app`
 * would throw away the DOM the gesture is standing on. Swapping these two nodes
 * shows the drag without touching anything a pointer is holding. §8.
 */
export function repaintShapeLayers(sheet: Sheet, selection: PlotSelection, root: ParentNode = document): void {
  const zoom = layerZoomFor(sheet.id);
  markSlotDirty("shapes", "highlights", "shape-handles", "text", "wipeouts");
  const shapes = root.querySelector("[data-shape-layer]");
  if (shapes) {
    paintLayer(shapes, shapeLayerMarkup({ sheet, selection, pxPerIn: PX_PER_IN, zoom }));
  }
  const highlights = root.querySelector("[data-highlight-layer]");
  if (highlights) paintLayer(highlights, highlightLayerMarkup({ sheet, pxPerIn: PX_PER_IN }));
  repaintShapeHandles(sheet, selection, root, zoom);
  // A Wipeout's layer sits right over the plan, apart from the others (draw-ui.ts).
  const wipeouts = root.querySelector("[data-wipeout-layer]");
  const nextWipeouts = renderWipeoutLayerHtml({ sheet, selection, pxPerIn: PX_PER_IN, zoom });
  if (wipeouts) wipeouts.outerHTML = nextWipeouts || "<!-- -->";
  const text = root.querySelector("[data-text-layer]");
  if (text) {
    text.outerHTML = renderTextLayerHtml({ sheet, selection, pxPerIn: PX_PER_IN });
  }
  // Text being typed rides over to the new layer instead of being thrown away.
  reattachTextEditor();
}

function repaintShapeHandles(sheet: Sheet, selection: PlotSelection, root: ParentNode, zoom: number): void {
  const handles = root.querySelector("[data-shape-handles]");
  if (!handles) return;
  markSlotDirty("shape-handles");
  handles.outerHTML = renderShapeHandlesHtml({ sheet, selection, pxPerIn: PX_PER_IN, zoom });
}

type DeskLive = { sheet: Sheet; document: PlotDocument | undefined };
/** The page's fonts landed once: a new desk need not wait on `document.fonts.ready` again. */
let fontsLanded = false;
let currentLive: DeskLive | null = null;
/** The bound desk's own Sheet/Viewport switch; null until a desk is bound. */
let modeSwitch: ((focus: DeskFocus) => boolean) | null = null;
let pickFrameRepaint: ((sheet: Sheet, document: PlotDocument, only?: ReadonlySet<string>) => void) | null = null;

/**
 * A frame of a drag changed a picked Device (its size, its spot): its frame,
 * handles and tag follow in the same frame, as Survey's grabbers ride the box
 * they resize, instead of waiting for the release.
 */
export function repaintPickFrame(sheet: Sheet, document: PlotDocument, only?: ReadonlySet<string>): void {
  pickFrameRepaint?.(sheet, document, only);
}

/**
 * Sheet mode to Viewport mode and back, on the desk that is on screen, with no
 * repaint: the mode is a data attribute, two classes and which camera the
 * gestures move (BUGHUNT-1, finding 11). False when this desk cannot switch in
 * place (Title block mode, a placement, a plan zoomed inside the frame), and
 * the caller paints in full as before.
 */
export function switchDeskMode(focus: DeskFocus): boolean {
  return modeSwitch?.(focus) ?? false;
}

/**
 * A patch paint changed the document without binding the desk again. The bound
 * gestures read the Sheet and the document through this, so the next press
 * hits what is on screen now.
 */
export function updateDeskLive(sheet: Sheet, document: PlotDocument): boolean {
  if (!currentLive || currentLive.sheet.id !== sheet.id) {
    return false;
  }
  currentLive.sheet = sheet;
  currentLive.document = document;
  // The Underlay is not a paint slot, so a slot-only paint (a Display change,
  // its undo) would leave the old tone on screen. Bring it up to date here.
  syncUnderlayDisplay(sheet);
  return true;
}

/**
 * The bars that ride on a pick. One comes up beside the pointer right after a
 * pick, so the pointer is often on it, and a zoom or a scroll there did nothing.
 */
const ON_THE_MARK = "[data-selection-bar], [data-word-bar], .text-edit-bar, .turn-pill";

/** The same wheel, given to the page under the bar. A made event scrolls nothing by itself, so a plain scroll is done here. */
function throughToDesk(event: WheelEvent, desk: HTMLElement): void {
  const { wheelDeltaX, wheelDeltaY } = event as WheelEvent & { wheelDeltaX?: number; wheelDeltaY?: number };
  const same = new WheelEvent("wheel", {
    bubbles: true, cancelable: true, clientX: event.clientX, clientY: event.clientY,
    ctrlKey: event.ctrlKey, metaKey: event.metaKey, shiftKey: event.shiftKey, altKey: event.altKey,
    deltaX: event.deltaX, deltaY: event.deltaY, deltaMode: event.deltaMode, buttons: event.buttons, wheelDeltaX, wheelDeltaY,
  } as WheelEventInit);
  if (!desk.dispatchEvent(same)) return;
  const intent = wheelIntent(event, desk.clientHeight);
  if (intent.kind === "pan") desk.scrollBy({ left: intent.dxPx, top: intent.dyPx, behavior: "instant" });
}

/**
 * A pinch or Ctrl + wheel never zooms the whole page, as in Survey
 * (PDFViewer.jsx `onDocumentWheel`). The app is the page: Chrome's page zoom
 * blew up every panel, and over a window's dimmed backdrop a pinch did that
 * instead of zooming the sheet. Over the backdrop the desk zooms as if the
 * pinch were on it; anywhere else with no zoom of its own (a panel, the rail,
 * a toolbar) the pinch does nothing.
 */
let deskWheel: { desk: HTMLElement; run: (event: WheelEvent) => void } | null = null;
let pageZoomGuarded = false;
function guardPageZoom(): void {
  if (pageZoomGuarded || typeof document === "undefined") return;
  pageZoomGuarded = true;
  document.addEventListener(
    "wheel",
    (event) => {
      if (event.defaultPrevented) return;
      const target = event.target as Element | null;
      if (target?.closest?.(ON_THE_MARK) && deskWheel?.desk.isConnected) {
        event.preventDefault();
        throughToDesk(event, deskWheel.desk);
        return;
      }
      if (!(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      if (target?.matches?.(".rw-backdrop") && deskWheel?.desk.isConnected) deskWheel.run(event);
    },
    { passive: false },
  );
}

let disposeDesk: (() => void) | undefined;

export function releaseDesk(): void {
  releaseGestures();
  disposeDesk?.();
  disposeDesk = undefined;
  currentLive = null;
}

export function bindDesk(input: {
  root: HTMLElement;
  sheet: Sheet | null;
  focus: DeskFocus;
  onFocus: (focus: DeskFocus) => void;
  onField: (field: string, value: string) => void;
  onRevision: (row: number, column: string, value: string) => void;
  onForRecord: (value: boolean) => void;
  onPlaceUnderlay?: (file: File, dropped?: import("./desk-underlay.ts").DropSpot) => void;
  onNudgeUnderlay?: (xIn: number, yIn: number) => void;
  onCalibrate?: (input: CalibrateDrawingScaleInput) => void;
  onBuildingFloor?: (buildingFloor: number) => void;
  onSelectDevice?: (deviceId: string | null) => void;
  onDeleteSelected?: () => void;
  pendingBlockId?: string | null;
  onDropDevice?: (blockId: string, xIn: number, yIn: number) => void;
  tool?: DeskTool;
  onTool?: (tool: DeskTool) => void;
  document?: PlotDocument;
  circleConstruction?: CircleConstruction;
  arcConstruction?: ArcConstruction;
  stroke?: StrokeStyle;
  onCircleConstruction?: (value: CircleConstruction) => void;
  onArcConstruction?: (value: ArcConstruction) => void;
  onStroke?: (stroke: StrokeStyle) => void;
  onDraw?: (commit: DrawCommit) => void;
  onBendShape?: (shapeId: string, mid: { xIn: number; yIn: number } | null, policy?: EditPolicy) => void;
  onSelectItems?: (items: readonly PickItem[]) => void;
  onMoveShapes?: (ids: readonly string[], dxIn: number, dyIn: number, policy: EditPolicy, holdTips?: boolean) => void;
  onResizeShape?: (id: string, box: Box, policy: EditPolicy, words?: boolean) => void;
  onRotateShape?: (id: string, deg: number, policy: EditPolicy, center?: { xIn: number; yIn: number }) => void;
  onSetShapeEnd?: (id: string, end: ShapeEnd, point: ScalePoint, policy: EditPolicy) => void;
  onEditVertex?: (id: string, op: VertexOp, policy: EditPolicy) => void;
  onDeleteShapes?: (ids: readonly string[]) => void;
  onNudge?: (dxIn: number, dyIn: number) => void;
  onTransformPick?: (edit: PickTransform, policy: EditPolicy) => void;
  /** Save a lone Device's pin (Visio's LocPin), or null to put it back to its Block's. */
  onSetDevicePin?: (deviceId: string, pin: DevicePin | null) => void;
  onSetShapePin?: (shapeId: string, pin: { fx: number; fy: number } | null) => void;
  onEditStart?: () => void;
  onEditCancel?: () => void;
  onEditEnd?: () => void;
  onReleaseTool?: (end?: boolean) => boolean | void;
  /** Let go of the mark the drawing tool made last; true when there was one. */
  onDropPick?: () => boolean;
  onSelectWindow?: (x0: number, y0: number, x1: number, y1: number) => void;
  onSelectCrossing?: (x0: number, y0: number, x1: number, y1: number) => void;
  onSelectLasso?: (points: readonly ScalePoint[]) => void;
  onEraseAt?: (xIn: number, yIn: number) => void;
  onPartialErase?: (path: readonly { xIn: number; yIn: number }[]) => void;
  onTrimAt?: (xIn: number, yIn: number, zoom: number) => void;
  onEditShapeText?: (shapeId: string, text: string) => void;
  onDropShape?: (xIn: number, yIn: number) => void;
  onGroup?: () => void;
  onUngroup?: () => void;
  onMoveDevices?: (deviceIds: readonly string[], dxIn: number, dyIn: number) => void;
  /** A Device's tag dragged by this much, paper inches (device-drag.ts). */
  onMoveTag?: (deviceId: string, dxIn: number, dyIn: number) => void;
  /** Where a tag dragged by this much would land, and its leader there (print-devices.ts tagDropFor). */
  onTagDrop?: TagDropPreview;
  onResizeDevice?: (deviceId: string, widthIn: number, heightIn: number, center?: { xIn: number; yIn: number }) => void;
  onCancelDeviceDrag?: () => void;
  /** The view cone handle turned a camera (view-cone-drag.ts). */
  onTurnCamera?: (deviceId: string, headingDeg: number, what?: "camera" | "beam") => void;
  /** A Pathway grip moved a point (pathway-drag.ts). */
  onEditPathway?: (pathwayId: string, patch: PathwayPatch) => void;
  onResizeBlock?: (blockId: string, widthIn: number, heightIn: number) => void;
  onResizeRatio?: (ratio: number) => void;
  onLayerHide?: (layerId: string, hidden: boolean) => void;
  onLayerLock?: (layerId: string, locked: boolean) => void;
  onLayerRename?: (layerId: string, name: string) => void;
  pendingMarkerNoteId?: string | null;
  pendingMarkerPuff?: boolean;
  onSelectNote?: (noteId: string | null) => void;
  onEditNote?: (noteId: string, patch: { number?: number; text?: string }) => void;
  onMoveNotes?: (xIn: number, yIn: number) => void;
  onResizeNotes?: (box: { xIn: number; yIn: number; widthIn: number; heightIn: number }) => void;
  onAddNotes?: () => void;
  onMoveSheetTable?: (xIn: number, yIn: number, size?: { widthIn: number; heightIn: number }) => void;
  onMoveSheetView?: (viewId: string, xIn: number, yIn: number, size?: { widthIn: number; heightIn: number }) => void;
  liveViewId?: string | null;
  onEnterSheetView?: (viewId: string) => void;
  onZoomSheetView?: (viewId: string, zoom: number) => void;
  onAddNoteItem?: () => void;
  onDeleteNote?: () => void;
  onPlaceMarker?: () => void;
  onPendingPuff?: (puff: boolean) => void;
  onRetargetMarker?: (noteId: string) => void;
  onDeleteMarker?: () => void;
  onDropMarker?: (noteId: string, xIn: number, yIn: number, puff: boolean) => void;
  onSelectMarker?: (markerId: string | null) => void;
  fitNotes?: boolean;
}): void {
  releaseDesk();
  const desk = input.root.querySelector<HTMLElement>("[data-desk]");
  if (!desk || !input.sheet) {
    return;
  }
  const sheet = input.sheet;
  // What the bound gestures read at event time. A patch paint (main.ts) swaps
  // the Shape and Device layers without binding again, and moves these along.
  const live: DeskLive = { sheet: input.sheet, document: input.document };
  currentLive = live;
  const paperSlot = desk.querySelector<HTMLElement>(".paper-slot");
  const paper = desk.querySelector<HTMLElement>("[data-paper]");
  // The chrome may have published the inset before this desk's first bind (a reload): the event went by
  // unheard, the first fit took the whole desk, and the tool bar stood on the paper's bottom edge
  // (walk at 1280x800, 2026-11-10). The frame keeps the last reading, so a new desk starts from it.
  const published = (input.root.closest<HTMLElement>("[data-app-frame]") ?? input.root).dataset.deskInset?.split(",").map(Number);
  if (published && published.length >= 3 && published.every(Number.isFinite)) {
    deskInset = { left: published[0]!, right: published[1]!, bottom: published[2]!, down: published[4] ?? 0 };
  }
  if (!paperSlot || !paper) {
    return;
  }

  let camera = cameraFor(sheet.id);
  // Viewport mode freezes the sheet camera: the graphite stops scrolling
  // natively under a finger, and every pan moves the plan instead.
  desk.classList.toggle("is-plan-camera", input.focus === "viewport");
  let vpCam = viewportCamFor(sheet.id);
  /**
   * Whether a zoom or pan moves the plan inside the frame. Viewport mode does,
   * unless the floor plan's view is locked (AutoCAD's Display Locked): then the
   * Sheet moves instead and what prints never changes.
   */
  const planMoves = (): boolean => input.focus === "viewport" && !viewLockedOn(sheet);
  /** The added view under a client point, or null for the main view (viewports.ts). */
  const viewUnder = (clientX: number, clientY: number): string | null => {
    if (!paper) return null;
    const hit = viewportAt(sheet, paperInchesFromClient(paper, sheet, clientX, clientY));
    return hit && hit.kind !== "main" ? hit.id : null;
  };
  const railMount = input.root.querySelector<HTMLElement>("[data-scroll-rails]");
  const deskSpace = desk.querySelector<HTMLElement>(".desk-space");
  const viewportEl = desk.querySelector<HTMLElement>("[data-viewport]");
  const worldEl = desk.querySelector<HTMLElement>("[data-viewport-world]");
  // A paint in the middle of a fit's glide keeps the plan's element where the glide had it: it stands on the fit now.
  if (worldEl && planLanding?.sheetId === sheet.id) {
    worldEl.style.transform = viewportWorldTransform(vpCam);
    worldEl.style.setProperty("--plan-zoom", String(vpCam.zoom));
    planLanding = null;
  }
  let transitionTimer = 0;
  const stopViewportTransition = (): void => {
    window.clearTimeout(transitionTimer);
    if (worldEl) worldEl.style.transition = "";
  };
  /** The plan's next move inside its frame glides. */
  const easePlan = (): void => {
    if (!worldEl) return;
    worldEl.style.transition = "transform var(--motion-panel) var(--ease-out)";
    window.clearTimeout(transitionTimer);
    transitionTimer = window.setTimeout(stopViewportTransition, 260);
  };
  const paintLivePaperTags = (): void => {
    if (!worldEl || !live.document || !viewCommits(live.sheet) || liveExtraViewport(live.sheet)) return;
    const cam = vpCam;
    const projected = projectPlanView(live.document, live.sheet, cam);
    const shifts = fanShifts(projected.devices, sheet.id);
    const marks = new Map([...worldEl.querySelectorAll<HTMLElement>(".device-mark")].map((mark) => [mark.dataset.deviceId, mark]));
    for (const device of projected.devices) {
      const mark = marks.get(device.id);
      if (!mark) continue;
      const { placement } = drawnAt(device, shifts);
      if (placement.kind !== "placed") continue;
      const x = (placement.xIn - cam.xIn) / cam.zoom * PX_PER_IN - parseFloat(mark.style.left);
      const y = (placement.yIn - cam.yIn) / cam.zoom * PX_PER_IN - parseFloat(mark.style.top);
      mark.style.setProperty("--paper-anchor", `${x}px ${y}px`);
    }
    const text = planTextNow(live.sheet)?.map((box) => ({
      ...box,
      x0: box.x0 * cam.zoom + cam.xIn, x1: box.x1 * cam.zoom + cam.xIn,
      y0: box.y0 * cam.zoom + cam.yIn, y1: box.y1 * cam.zoom + cam.yIn,
    }));
    layoutDeviceTags(worldEl, paperTagsFor({ ...live.document, devices: projected.devices }, projected.sheet, text), planTextPending(live.sheet), undefined, true);
  };
  let bars: ScrollbarHandle | null = null;
  /** True once this desk has been measured and the camera put on it. */
  let started = false;

  /** True while a new desk puts its first camera on: a fit then is Plot's, not his, so no bar blinks up. */
  let quietBars = false;
  const flash = (): void => {
    if (!quietBars) bars?.show();
  };

  /**
   * Handles, pills, hairline floors and Device tags are screen sizes, built for
   * one zoom. After the camera moves they are rebuilt for the new zoom, once per
   * frame, so a handle is 8 px at Fit sheet and at 800%.
   */
  let zoomLayersFrame = 0;
  let paintedZoom = layerZoomFor(sheet.id);
  const refreshZoomLayers = (): void => {
    if (zoomLayersFrame || typeof requestAnimationFrame !== "function") {
      return;
    }
    zoomLayersFrame = requestAnimationFrame(runZoomLayers);
  };
  const runZoomLayers = (): void => {
    zoomLayersFrame = 0;
    if (!desk.isConnected) {
      return;
    }
    const zoom = layerZoomFor(sheet.id);
    const doc = live.document;
    if (Math.abs(zoom - paintedZoom) > 1e-6 && doc) {
      paintedZoom = zoom;
      repaintShapeLayers(live.sheet, doc.selection, desk);
      paintResizeLayer(doc, zoom);
      // The handles that live in their own layers: a camera's and a radio's turn handle, a route's points.
      const at = { document: deskDocument(doc, sheet.id), sheet: deskSheet(live.sheet), pxPerIn: PX_PER_IN, zoom };
      resizeConeHandle(at);
      if (desk.querySelector("[data-range-handle], [data-range-miss]")) repaintRanges(at);
      if (desk.querySelector("[data-pathway-grip]")) repaintPathways(at);
      desk.dispatchEvent(new Event("plot-handles-drawn"));
    }
    if (live.document) {
      if (input.focus === "viewport" && viewCommits(live.sheet) && !liveExtraViewport(live.sheet)) paintLivePaperTags();
      else layoutDeviceTags(desk, paperTagsFor(live.document, live.sheet, planTextNow(live.sheet)), planTextPending(live.sheet));
      layoutViewTags(desk, live.document, live.sheet);
    }
    syncHandleZoom();
  };
  pickFrameRepaint = (now, doc, only) => {
    if (!desk.isConnected || now.id !== sheet.id) return;
    updateDeskLive(now, doc);
    paintResizeLayer(doc, layerZoomFor(sheet.id));
    layoutDeviceTags(desk, paperTagsFor(doc, now, planTextNow(now)), planTextPending(now), only);
    layoutViewTags(desk, doc, now);
    syncHandleZoom();
  };
  /** The resize layer (a lone Device's frame and grips, or the pick's box), painted again in place. */
  const paintResizeLayer = (doc: PlotDocument, zoom: number): void => {
    {
      const html = renderResizeHandlesHtml({ document: doc, sheet: live.sheet, pxPerIn: PX_PER_IN, zoom });
      const resize = desk.querySelector("[data-resize-layer]");
      markSlotDirty("resize");
      if (resize) {
        resize.outerHTML = html;
      } else if (html) {
        // Inside the resize slot, so a patch paint replaces it rather than adding a second.
        let anchor = desk.querySelector("[data-pick-overlay]")?.previousSibling ?? null;
        while (anchor && !(anchor.nodeType === Node.COMMENT_NODE && (anchor as Comment).data === "resize]")) {
          anchor = anchor.previousSibling;
        }
        (anchor ?? desk.querySelector("[data-pick-overlay]"))?.parentNode?.insertBefore(
          document.createRange().createContextualFragment(html),
          anchor ?? desk.querySelector("[data-pick-overlay]"),
        );
      }
    }
  };

  /**
   * Survey's live handle zoom (liveHandleZoom.js): the handles are drawn for
   * one zoom and only drawn again once the gesture rests, so between, they
   * grew with the paper on a zoom in and snapped back after. Each grabber is
   * scaled about its own middle by `--handle-zoom-k` instead, which keeps it
   * one size on screen through the whole gesture. Only the layers that hold
   * handles carry it, so the hundreds of Devices are not restyled.
   */
  const handleRatio = (zoom: number): number => kitFactor(zoom) / Math.max(zoom, MIN_ZOOM);
  // Only the hosts a gesture wrote to are touched again: a style write on a
  // still Notes box rewrote its style attribute for nothing.
  const zoomedHosts = new Set<Element>();
  const writeHandleZoom = (el: Element, k: number): void => {
    const style = (el as HTMLElement | SVGElement).style;
    const value = Math.abs(k - 1) < 0.002 ? "" : String(Math.round(k * 10000) / 10000);
    if (style.getPropertyValue("--handle-zoom-k") === value) return;
    if (value) {
      style.setProperty("--handle-zoom-k", value);
      zoomedHosts.add(el);
    } else {
      style.removeProperty("--handle-zoom-k");
      zoomedHosts.delete(el);
    }
  };
  /**
   * The picked mark's own frame is drawn again at each step of the gesture. It stands a few screen pixels off
   * the mark and its rotate handle a set length below it, which no scale of the grabbers keeps: a zoom in blew
   * the frame up to three times the mark and threw the rotate handle off the page until the wheel rested (KAL-1016).
   */
  const kitDrawnFor = new WeakMap<Element, number>();
  const drawKitAt = (zoom: number): void => {
    const doc = live.document;
    if (!doc) return;
    const drawn = (at: string, paint: () => void): void => {
      const layer = desk.querySelector(at);
      if (!layer?.querySelector(".kit-wash, .kit-dot, .kit-pill, .kit-rotate")) return;
      if (Math.abs((kitDrawnFor.get(layer) ?? paintedZoom) / zoom - 1) > 0.002) paint();
      const now = desk.querySelector(at);
      if (now) kitDrawnFor.set(now, zoom);
    };
    drawn("[data-resize-layer]", () => paintResizeLayer(doc, zoom));
    drawn("[data-shape-handles]", () => repaintShapeHandles(live.sheet, doc.selection, desk, zoom));
    keepTurnSide(desk);
  };
  /**
   * The desk's own lines keep one thickness, and a snap mark its size, in every frame of the zoom (draw.css). They
   * are looked up once a zoom, and again when one of them was drawn anew: a search of a page with 1,500 marks takes
   * 11 ms, too long for each frame.
   */
  let thin: { readonly hosts: Set<SVGSVGElement>; readonly marks: SVGElement[] } | null = null;
  const keepLines = (moving: boolean, live: number): void => {
    if (!moving) {
      for (const host of thin?.hosts ?? []) host.style.removeProperty("--screen-px");
      thin = null;
      return;
    }
    if (!thin || ![...thin.hosts, ...thin.marks].every((node) => node.isConnected)) {
      const hosts = new Set(thin?.hosts);
      for (const line of desk.querySelectorAll<SVGElement>(SCREEN_LINES)) if (line.ownerSVGElement) hosts.add(line.ownerSVGElement);
      thin = { hosts, marks: [...desk.querySelectorAll<SVGElement>("[data-drawn-at]")] };
    }
    for (const host of thin.hosts) host.style.setProperty("--screen-px", `${1 / (host.closest(".viewport-world") ? live : camera.zoom)}px`);
    for (const mark of thin.marks) mark.style.scale = String(Number(mark.dataset.drawnAt) / live);
  };
  /** `moving`: a gesture is moving the camera now. Otherwise only hosts it left scaled are put back. */
  const syncHandleZoom = (moving = false): void => {
    if (!desk.isConnected || (!moving && zoomedHosts.size === 0 && !thin)) return;
    const live = layerZoomFor(sheet.id);
    if (moving) drawKitAt(live);
    const svgK = (host: Element): number => handleRatio(live) / handleRatio(kitDrawnFor.get(host) ?? paintedZoom);
    const shownDesk = Number(desk.style.getPropertyValue("--desk-zoom")) || camera.zoom;
    const htmlK = handleRatio(camera.zoom) / handleRatio(shownDesk);
    const hosts = new Set<Element>();
    for (const handle of desk.querySelectorAll(".handle, .handle-grab, .kit-pin, .kit-html")) {
      const host = handle.classList.contains("kit-html") ? handle.parentElement : handle.closest("svg:not(.kit-rotate-icon)");
      if (host && !hosts.has(host) && (moving || zoomedHosts.has(host))) {
        hosts.add(host);
        writeHandleZoom(host, handle.classList.contains("kit-html") ? htmlK : svgK(host));
      }
    }
    keepLines(moving, live);
    for (const left of [...zoomedHosts]) {
      if (!left.isConnected) zoomedHosts.delete(left);
      else if (!hosts.has(left)) writeHandleZoom(left, 1);
    }
  };

  /**
   * A wheel or pinch zoom is a gesture: each notch only rescales the paper (or
   * the plan) with a transform, and the screen-size layers (glyph floors, tags,
   * handles, hairlines) are rebuilt once, when the gesture has rested. Writing
   * `--desk-zoom` restyled every Device on every notch: 100 to 200 ms a notch on
   * a 500-Device Sheet (critique 5, finding 3), now a few ms.
   */
  let gesture = false;
  let settleTimer = 0;
  let pendingZoom: { desk?: number; plan?: number } = {};
  // A desk swapped in on a Sheet switch carries the last desk's zoom (main.ts
  // sheetPaint), so its first commit still runs for the layers it rebuilds.
  let zoomCommitted = false;
  const commitZoomVars = (): void => {
    zoomCommitted = true;
    window.clearTimeout(settleTimer);
    settleTimer = 0;
    const next = pendingZoom;
    pendingZoom = {};
    if (!desk.isConnected) return;
    if (next.desk !== undefined) {
      setDeskVar(desk, "--desk-zoom", String(next.desk));
      // Survey's zoom rule for handles drawn in HTML (handles.css): see handle-kit.ts.
      setDeskVar(desk, "--kit-f", String(kitFactor(next.desk)));
      setDeskVar(desk, "--kit-pad", String(padFactor(next.desk)));
    }
    if (next.plan !== undefined && worldEl) setDeskVar(worldEl, "--plan-zoom", String(next.plan));
    // The HTML handles now read the new zoom; the SVG ones are drawn again next frame.
    syncHandleZoom();
    refreshZoomLayers();
    desk.dispatchEvent(new Event("plot-zoomed"));
    sharpenSoon();
  };
  /** Once the camera rests, the PDF plan on screen is drawn again at the zoom it needs (underlay-detail.ts). */
  let sharpenTimer = 0;
  const sharpenSoon = (): void => {
    // Every camera move comes through here: a sharp draw still under way stops, and the rest starts it again.
    holdUnderlayDetail();
    window.clearTimeout(sharpenTimer);
    sharpenTimer = window.setTimeout(() => {
      if (desk.isConnected) refreshUnderlayDetail(desk, shownUnderlay(live.sheet));
    }, SHARPEN_MS);
  };
  // A plan just drawn sharpens as a resting zoom does, so the first look at fit zoom keeps its thin lines.
  desk.addEventListener("plot-underlay-drawn", sharpenSoon);
  const zoomVars = (next: { desk?: number; plan?: number }): void => {
    const same =
      (next.desk === undefined || desk.style.getPropertyValue("--desk-zoom") === String(next.desk)) &&
      (next.plan === undefined || worldEl?.style.getPropertyValue("--plan-zoom") === String(next.plan));
    if (same && zoomCommitted && pendingZoom.desk === undefined && pendingZoom.plan === undefined) {
      // Nothing changes size on screen (a pan, a re-applied camera).
      return;
    }
    pendingZoom = { ...pendingZoom, ...next };
    if (!gesture) {
      commitZoomVars();
      return;
    }
    syncHandleZoom(true);
    window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(commitZoomVars, ZOOM_SETTLE_MS);
  };
  /** Run a wheel or pinch step as part of a gesture. */
  const asGesture = (step: () => void): void => {
    gesture = true;
    try {
      step();
    } finally {
      gesture = false;
    }
  };

  const applyViewportWorld = (): void => {
    const moved = viewportCamFor(sheet.id) !== vpCam;
    rememberViewportCam(sheet.id, vpCam);
    if (moved) viewMoved?.();
    if (worldEl) {
      worldEl.style.transform = viewportWorldTransform(vpCam);
      worldEl.style.setProperty("--paper-mark-scale", String(viewCommits(live.sheet) || liveExtraViewport(live.sheet) ? 1 / vpCam.zoom : 1));
    }
    if (input.focus === "viewport") refreshZoomLayers();
    zoomVars({ plan: vpCam.zoom });
    sharpenSoon();
  };

  /** The middle of the part of the desk he can see, in desk pixels. */
  const visibleCenter = () => ({
    x: deskInset.left + (desk.clientWidth - deskInset.left - deskInset.right) / 2,
    y: (desk.clientHeight - deskInset.bottom) / 2 + deskInset.down,
  });
  const visibleSize = () => `${desk.clientWidth - deskInset.left - deskInset.right}x${desk.clientHeight - deskInset.bottom}`;
  /** Remember which paper point sits in the middle of the view, for `recenter`. */
  const noteCenter = (): void => {
    // Held (a panel's glide), the spot he was looking at is the one from before it: read part way, off a desk
    // already narrower than the paper was placed for, a zoomed-in page swung back and forth (2026-12-27).
    if (!started || !desk.isConnected || input.focus === "viewport" || desk.clientWidth <= 0 || fitsHeld) {
      return;
    }
    const d = desk.getBoundingClientRect();
    const p = paperSlot.getBoundingClientRect();
    const c = visibleCenter();
    const per = camera.zoom * PX_PER_IN;
    viewCenters.set(sheet.id, { xIn: (d.left + c.x - p.left) / per, yIn: (d.top + c.y - p.top) / per, size: visibleSize(), zoom: camera.zoom, rect: rectNow(), paperLeft: p.left, paperTop: p.top });
  };
  /**
   * The desk changed size under the paper (a panel, a drawer, a new paint of a
   * narrower desk). Put the paper point that was in the middle back in the
   * middle, at the same zoom. False when there is nothing to keep.
   */
  const recenter = (): boolean => {
    const saved = viewCenters.get(sheet.id);
    if (!saved || Math.abs(saved.zoom - camera.zoom) > 1e-9) {
      return false;
    }
    sizePaper(camera.zoom);
    if (saved.size === visibleSize()) {
      desk.scrollLeft = camera.scrollLeft;
      desk.scrollTop = camera.scrollTop;
      return true;
    }
    const d = desk.getBoundingClientRect();
    const p = paperAt();
    // Only the bottom edge moved (the Schedule band rose, sank or was dragged): the paper holds
    // still on screen and the band covers or gives back its foot, as at Fit (holdFit). Keeping the
    // middle threw the plan up or down half the band's height the frame the band landed (KAL-864).
    if (saved.rect && saved.paperLeft !== undefined && saved.paperTop !== undefined && !isPhoneViewport() && onlyBottomEdge(saved.rect, rectNow())) {
      desk.scrollLeft = camera.scrollLeft + (p.left - saved.paperLeft);
      desk.scrollTop = camera.scrollTop + (p.top - saved.paperTop);
    } else {
      const c = saved.size === "" ? { x: d.width / 2, y: desk.clientHeight / 2 } : visibleCenter();
      const per = camera.zoom * PX_PER_IN;
      desk.scrollLeft = camera.scrollLeft + (p.left + saved.xIn * per - (d.left + c.x));
      desk.scrollTop = camera.scrollTop + (p.top + saved.yIn * per - (d.top + c.y));
    }
    camera = { ...camera, scrollLeft: desk.scrollLeft, scrollTop: desk.scrollTop, fitted: false };
    rememberCamera(sheet.id, camera);
    publish();
    return true;
  };

  const isPhoneViewport = isPhoneWindow;

  /**
   * Where the paper stands on screen, also while it glides there: the tool bar folds as the desk narrows and the
   * page rides along (bind-chrome.ts `changeBars`). Read off the glide, a hold kept the page 16 px too low.
   */
  const paperAt = (): { left: number; top: number } => {
    const shown = paperSlot.getBoundingClientRect();
    if (typeof paperSlot.getAnimations !== "function" || !paperSlot.getAnimations().length) return shown;
    const box = desk.getBoundingClientRect();
    return { left: box.left + desk.clientLeft + paperSlot.offsetLeft - desk.scrollLeft, top: box.top + desk.clientTop + paperSlot.offsetTop - desk.scrollTop };
  };

  const rectNow = (): DeskRect => {
    const box = desk.getBoundingClientRect();
    const edges = document.documentElement.style;
    const split = ["t", "r", "b", "l"].map((side) => edges.getPropertyValue(`--split-${side}`) || "0px").join(" ");
    return { left: box.left, right: box.right, top: box.top, height: desk.clientHeight, windowHeight: window.innerHeight, split };
  };
  const viewKey = (): string => `${sheet.id}|${planMoves() ? "viewport" : "paper"}`;
  const publish = (): void => {
    noteCenter();
    if (started && desk.isConnected && input.focus !== "titleBlock") {
      noteView(viewKey(), planMoves() ? { vp: vpCam } : { sheet: { zoom: camera.zoom, scrollLeft: desk.scrollLeft, scrollTop: desk.scrollTop }, fitted: camera.fitted === true });
    }
    // Zooming in a floor plan's Viewport sets the scale it prints at, so the scale button reads it live.
    if (planMoves() && viewCommits(sheet) && !liveExtraViewport(sheet)) {
      const scaleLabel = liveViewScaleLabel(sheet, input.document?.printPaper, vpCam.zoom);
      if (statusFacts.get().scaleLabel !== scaleLabel) statusFacts.set({ ...statusFacts.get(), scaleLabel });
    }
    cameraStore.set({
      // An added view reads 100% at its printed framing, not its k (docs/ui/viewports/DESIGN.md, Polish).
      zoom: planMoves() ? vpCam.zoom / viewportZoomBase() : camera.zoom,
      scrollLeft: desk.scrollLeft,
      scrollTop: desk.scrollTop,
      fitted: camera.fitted === true,
    });
  };

  /**
   * At Fit sheet, when only the desk's left edge moved since the fit (a left
   * panel opened or closed), put the paper back where the fit put it on
   * screen, at the fit's zoom. Over an open table it slides up into the empty
   * desk above it, and back down as the table closes. False when that does not
   * apply; the caller fits.
   */
  const holdFit = (): boolean => {
    const held = fitHolds.get(sheet.id);
    if (!held || isPhoneViewport() || pinned() || input.focus === "titleBlock" || Math.abs(held.zoom - camera.zoom) > 1e-9) return false;
    const now = rectNow();
    if (!onlyLeftEdge(held.rect, now) && !onlyBottomEdge(held.rect, now)) return false;
    sizePaper(camera.zoom);
    // Screen positions, not scroll offsets: a desk of another width has another overscroll margin.
    const at = paperAt();
    const was = held.rise ?? 0;
    const rise = now.height < held.fit.height - 1
      ? paperRise({ top: held.paperTop, height: paperSlot.offsetHeight }, { top: now.top + deskInset.down, bottom: now.top + now.height - deskInset.bottom })
      : 0;
    desk.scrollLeft += at.left - held.paperLeft;
    desk.scrollTop += at.top - (held.paperTop - rise);
    // A table opens and closes in one frame, so the paper eases there. A drag on the table's edge moves it a little at a time.
    if (Math.abs(rise - was) > PAPER_GAP) easePaperFrom({ left: held.paperLeft, top: held.paperTop - was, width: paperSlot.offsetWidth });
    // The next edge to move (a table after a left panel) is measured from here.
    fitHolds.set(sheet.id, { ...held, rect: now, rise });
    camera = { ...camera, scrollLeft: desk.scrollLeft, scrollTop: desk.scrollTop };
    rememberCamera(sheet.id, camera);
    publish();
    bars?.refresh();
    return true;
  };

  /**
   * At Fit sheet, a left panel opened or closed: fit to the room that is left,
   * and glide there from where the paper stood. Holding the paper still (as
   * holdFit does for a table) left a quarter of the Sheet under an opened
   * panel, and gave a closed panel's room to nothing (first-job walk,
   * 2026-11-09). A snap to the new fit is the sideways jump holdFit was written
   * to stop, so the paper is fitted at once and eased from its old spot (FLIP).
   */
  const glideFit = (): boolean => {
    const held = fitHolds.get(sheet.id);
    if (!held || isPhoneViewport() || !paperSlot || pinned() || input.focus === "titleBlock" || Math.abs(held.zoom - camera.zoom) > 1e-9) return false;
    const now = rectNow();
    // Not under a docked table: a left panel that closed there fitted the paper into the short
    // desk, 820 px down to 456 (Nov 9 walk). There the paper holds, as the table's own opening does.
    const left = onlyLeftEdge(held.rect, now) && Math.abs(held.rect.left - now.left) >= 1 && Math.abs(now.height - held.fit.height) < 1;
    // A table closed under a paper that was fitted while it was open (a job that opens with its
    // table docked): the paper stayed small on an empty desk until Ctrl+0 (Nov 9 walk).
    // The same when a left panel closed while the table was up: back at full height, the desk is
    // wider than the one the paper was fitted to.
    const grew = now.height > held.fit.height + 1 || (Math.abs(now.height - held.fit.height) < 1 && Math.abs(now.left - held.fit.left) >= 1);
    const taller = onlyBottomEdge(held.rect, now) && now.height > held.rect.height + 1 && grew;
    if (!left && !taller) return false;
    // A table closes in one frame, so the fit would snap the paper from 820 to 1084 px. It is
    // fitted at once and eased from where it stood (FLIP). A left panel slides, and each of its
    // steps is its own small fit, so that case needs no ease.
    const from = taller ? { left: held.paperLeft, top: held.paperTop - (held.rise ?? 0), width: paperSlot.getBoundingClientRect().width } : null;
    fitSheet();
    if (from) easePaperFrom(from);
    return true;
  };

  /** The zoom part way between the fits at a held glide's two ends, as far as the desk's width has gone. */
  const spanZoom = (span: HeldSpan, contentW: number, contentH: number, viewH: number): number => {
    const sides = deskInset.left + deskInset.right;
    const from = sheetFitZoom(contentW, contentH, span.from - sides, viewH, 48);
    const to = sheetFitZoom(contentW, contentH, span.to - sides, viewH, 48);
    const gone = span.to === span.from ? 1 : Math.min(1, Math.max(0, (desk.clientWidth - span.from) / (span.to - span.from)));
    return from + (to - from) * gone;
  };

  /** One frame of a held fit (holdDeskFits): the paper goes where Fit sheet would put it, by a transform. */
  let heldShift = { x: 0, y: 0 };
  const heldFitFrame = (): boolean => {
    if (!paperSlot || !desk.isConnected) return false;
    const viewW = desk.clientWidth - deskInset.left - deskInset.right;
    const viewH = desk.clientHeight - deskInset.bottom;
    if (viewW <= 0 || viewH <= 0) return false;
    const contentW = sheet.template.paper.widthIn * PX_PER_IN;
    const contentH = sheet.template.paper.heightIn * PX_PER_IN;
    const zoom = heldSpan ? spanZoom(heldSpan, contentW, contentH, viewH) : sheetFitZoom(contentW, contentH, viewW, viewH, 48);
    const box = desk.getBoundingClientRect();
    const at = paperSlot.getBoundingClientRect();
    if (!endHeldFit) heldShift = { x: 0, y: 0 };
    // Where the paper stands with no transform: the last frame's shift taken back off.
    const left = at.left - heldShift.x;
    const top = at.top - heldShift.y;
    heldShift = {
      x: box.left + deskInset.left + (viewW - contentW * zoom) / 2 - left,
      y: box.top + deskInset.down + (viewH - contentH * zoom) / 2 - top,
    };
    paperSlot.style.transition = "none";
    paperSlot.style.transformOrigin = "0 0";
    paperSlot.style.transform = `translate(${heldShift.x}px, ${heldShift.y}px) scale(${zoom / camera.zoom})`;
    endHeldFit = () => {
      paperSlot.style.transform = "";
      paperSlot.style.transformOrigin = "";
      paperSlot.style.transition = "";
      heldShift = { x: 0, y: 0 };
      if (!desk.isConnected) return;
      // No hold or glide from the old fit: the desk is a new size, and the paper is fitted to it.
      fitHolds.delete(sheet.id);
      api.refit();
    };
    return true;
  };

  /** One frame of a hold at a zoom he chose: the spot in the middle of his view stays there, by a transform. */
  const heldPanFrame = (): boolean => {
    const saved = viewCenters.get(sheet.id);
    if (!paperSlot || !desk.isConnected || desk.clientWidth <= 0 || !saved || Math.abs(saved.zoom - camera.zoom) > 1e-9) return false;
    // Only the sides moved: a dock at the bottom has its own rule (recenter).
    if (!saved.rect || saved.rect.height !== desk.clientHeight) return false;
    const box = desk.getBoundingClientRect();
    const at = paperSlot.getBoundingClientRect();
    if (!endHeldFit) heldShift = { x: 0, y: 0 };
    heldShift = { x: box.left + visibleCenter().x - saved.xIn * camera.zoom * PX_PER_IN - (at.left - heldShift.x), y: 0 };
    paperSlot.style.transition = "none";
    paperSlot.style.transform = `translate(${heldShift.x}px, 0px)`;
    endHeldFit = () => {
      paperSlot.style.transform = "";
      paperSlot.style.transition = "";
      heldShift = { x: 0, y: 0 };
      if (desk.isConnected) api.refit();
    };
    return true;
  };

  let easeFrame = 0;
  const easePaperFrom = (from: { left: number; top: number; width: number }): void => {
    if (!paperSlot || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const slot = paperSlot;
    const to = slot.getBoundingClientRect();
    if (to.width < 1 || (Math.abs(to.left - from.left) < 1 && Math.abs(to.top - from.top) < 1 && Math.abs(to.width - from.width) < 1)) return;
    cancelAnimationFrame(easeFrame);
    slot.style.transition = "none";
    slot.style.transformOrigin = "0 0";
    slot.style.transform = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})`;
    easeFrame = requestAnimationFrame(() => {
      slot.style.transition = "transform var(--motion-panel) var(--ease-out)";
      slot.style.transform = "";
      const done = (): void => {
        slot.style.transition = "";
        slot.style.transformOrigin = "";
        slot.removeEventListener("transitionend", done);
      };
      slot.addEventListener("transitionend", done);
      // A transition that never runs (a hidden tab) still lets go.
      window.setTimeout(done, 260);
    });
  };

  /** The desk size the paper and its margin were last laid out for. */
  // Taken when the camera starts, not here: read here, before presize, it laid
  // the new desk out at the old zoom and presize threw that layout away, 15 to
  // 25 ms a Sheet switch on a Wall Layout (control check 2026-10-22).
  let sizedFor = { width: 0, height: 0 };
  /** §7.3 — the graphite margin is part of the scrollable content. */
  const sizePaper = (zoom: number): void => {
    // Only on a change: a custom property written on the desk, even to the
    // same value, restyled every Device under it on every zoom notch.
    // Both sizes read before any write: a read after a write restyles the whole desk again.
    const height = desk.clientHeight;
    const width = desk.clientWidth;
    sizedFor = { width, height };
    // On the desk space alone, where they are read, and registered as not
    // inherited (desk.css): written on the desk, a Schedule opening (a shorter
    // desk) restyled every node on the Sheet, 17 ms of it (2026-10-21).
    const space = deskSpace ?? desk;
    setDeskVar(space, "--desk-overscroll", `${overscrollMargin(height, height)}px`);
    setDeskVar(space, "--desk-overscroll-x", `${overscrollMargin(width, width)}px`);
    setDeskVar(space, "--desk-phone-slack", `${height}px`);
    paper.style.transform = `scale(${zoom})`;
    paperSlot.style.width = `${sheet.template.paper.widthIn * PX_PER_IN * zoom}px`;
    paperSlot.style.height = `${sheet.template.paper.heightIn * PX_PER_IN * zoom}px`;
    zoomVars({ desk: zoom });
  };

  const applyCamera = (): void => {
    cameraLayouts.set(sheet.id, layoutNow());
    // Kept first: sizing the paper draws the handles at the camera kept here. Kept after, they were
    // one frame behind, up to a tenth too big all through a zoom.
    rememberCamera(sheet.id, camera);
    sizePaper(camera.zoom);
    desk.scrollLeft = camera.scrollLeft;
    desk.scrollTop = camera.scrollTop;
    publish();
    bars?.refresh();
  };

  const origin = (): { x: number; y: number } => ({
    x: paperSlot.offsetLeft,
    y: paperSlot.offsetTop,
  });

  const zoomPlanAbout = (nextZoom: number, about?: { clientX: number; clientY: number }): void => {
    const frame = viewportEl?.getBoundingClientRect();
    if (!frame) {
      return;
    }
    const clientX = about?.clientX ?? frame.left + frame.width / 2;
    const clientY = about?.clientY ?? frame.top + frame.height / 2;
    const world = clientToViewportWorldInches({
      frame,
      sheetZoom: camera.zoom,
      cam: vpCam,
      clientX,
      clientY,
    });
    vpCam = zoomViewportAbout({ cam: vpCam, nextZoom, aboutXIn: world.xIn, aboutYIn: world.yIn });
    applyViewportWorld();
    publish();
  };

  /**
   * Zoom about a client point, so the thing under the cursor stays under the
   * cursor (§7.5). No `about` means the center of the desk.
   */
  let pointerOnDesk: { clientX: number; clientY: number } | null = null;
  desk.addEventListener("pointermove", (event) => {
    pointerOnDesk = event.pointerType === "mouse" ? { clientX: event.clientX, clientY: event.clientY } : null;
  });
  desk.addEventListener("pointerleave", () => {
    pointerOnDesk = null;
  });
  const zoomAbout = (nextZoom: number, about?: { clientX: number; clientY: number }, stretched = false): void => {
    if (planMoves()) {
      zoomPlanAbout(nextZoom, about);
      return;
    }
    const rect = desk.getBoundingClientRect();
    const pointerX = about ? about.clientX - rect.left : desk.clientWidth / 2;
    const pointerY = about ? about.clientY - rect.top : desk.clientHeight / 2;
    const before = origin();
    const content = contentPointUnderPointer({
      pointerX,
      pointerY,
      scrollLeft: desk.scrollLeft,
      scrollTop: desk.scrollTop,
      originX: before.x,
      originY: before.y,
      zoom: camera.zoom,
    });
    // A pinch past the limits shows its stretch; it eases back when the fingers stop.
    const zoom = stretched && Number.isFinite(nextZoom) && nextZoom > 0 ? nextZoom : clampZoom(nextZoom);
    sizePaper(zoom);
    const after = origin();
    const next = scrollToKeepContentPoint({
      contentX: content.x,
      contentY: content.y,
      pointerX,
      pointerY,
      originX: after.x,
      originY: after.y,
      zoom,
    });
    dropFitGlide();
    // An explicit zoom is a choice. `fitted` stays false so a drawer or a resize
    // never drags him back to Fit sheet. AUDIT SC-8, spec §2.8.
    camera = { zoom, scrollLeft: next.scrollLeft, scrollTop: next.scrollTop, fitted: false };
    applyCamera();
    flash();
  };

  /**
   * Survey's zoom glide (zoom-glide.ts): a mouse-wheel notch or Ctrl +/- moves
   * a target and the camera eases to it once a frame, anchored where it
   * started, so the sheet grows into the zoom instead of jumping to it. In
   * Viewport mode the plan camera glides; otherwise the sheet's.
   */
  let glide: ZoomGlide | null = null;
  let glideAbout: { clientX: number; clientY: number } | undefined;
  let glidePlan = false;
  let glideFrame = 0;
  type FitGlide = { readonly to: typeof camera; zoom: number; spent: number; last: number; frame: number };
  let fitGlide: FitGlide | null = null;
  const dropFitGlide = (): void => {
    if (fitGlide) cancelAnimationFrame(fitGlide.frame);
    fitGlide = null;
  };
  const stopCameraGlide = (): void => {
    dropFitGlide();
    if (glideFrame) cancelAnimationFrame(glideFrame);
    glideFrame = 0;
    glide = null;
  };
  const stopGlide = (): void => {
    dropPlanGlide();
    stopCameraGlide();
  };
  const runGlide = (now: number): void => {
    glideFrame = 0;
    if (!glide || !desk.isConnected) {
      glide = null;
      return;
    }
    glide = stepZoomGlide(glide, now);
    const shown = glide.shown;
    asGesture(() => (glidePlan ? zoomPlanAbout(shown, glideAbout) : zoomAbout(shown, glideAbout)));
    if (!glide.done) {
      glideFrame = requestAnimationFrame(runGlide);
      return;
    }
    glide = null;
  };
  const glideTo = (target: number, about: { clientX: number; clientY: number } | undefined, mode: GlideMode): void => {
    const plan = planMoves();
    const shown = plan ? vpCam.zoom : camera.zoom;
    dropFitGlide();
    if (prefersReducedMotion() || typeof requestAnimationFrame !== "function") {
      stopGlide();
      if (plan) zoomPlanAbout(target, about);
      else zoomAbout(target, about);
      return;
    }
    const now = performance.now();
    glide = glide && glidePlan === plan ? retargetZoomGlide({ ...glide, shown }, { to: target, now, mode }) : createZoomGlide({ from: shown, to: target, now, mode });
    glidePlan = plan;
    glideAbout = about;
    if (!glideFrame) glideFrame = requestAnimationFrame(runGlide);
  };
  /** Where the glide is headed, so the next notch adds to it rather than to what is shown. */
  const glideTarget = (): number => (glide && glidePlan === planMoves() ? glide.target : planMoves() ? vpCam.zoom : camera.zoom);

  /**
   * Survey's stretch past the limit (elasticEdges.js `rubberScale`) at the top end: a pinch in past it keeps giving,
   * with resistance, and eases back 250 ms after the fingers stop. Out, the page just gets smaller, as in AutoCAD. It
   * sprang back to Fit sheet there: "it zooms me back in automatically" (Isaiah, 2026-12-27, KAL-1020).
   */
  let stretch: { raw: number; about: { clientX: number; clientY: number }; timer: number } | null = null;
  const endStretch = (): void => {
    const s = stretch;
    stretch = null;
    if (!s || !desk.isConnected) return;
    window.clearTimeout(s.timer);
    if (camera.zoom > MAX_ZOOM) glideTo(MAX_ZOOM, s.about, "return");
  };
  const pinchSheet = (factor: number, about: { clientX: number; clientY: number }): void => {
    if (!stretch) stretch = { raw: unrubberZoom(camera.zoom, MIN_ZOOM, MAX_ZOOM), about, timer: 0 };
    stretch.raw = Math.max(MIN_ZOOM, stretch.raw * factor);
    stretch.about = about;
    window.clearTimeout(stretch.timer);
    stretch.timer = window.setTimeout(endStretch, WHEEL_SETTLE_MS);
    zoomAbout(rubberZoom(stretch.raw, MIN_ZOOM, MAX_ZOOM), about, true);
  };

  const fitBox = (box: { x: number; y: number; w: number; h: number } | null, padding?: number, fitted = box === null): void => {
    // A plan on its way to its own fit inside the Viewport goes on: the page moves under it.
    stopCameraGlide();
    // §2.8 — an open drawer stands on the desk without shrinking it, so the fit
    // works against the part of the desk he can still see. W1 publishes how much.
    const phone = isPhoneViewport();
    // A phone drawer is on its way down whenever a fit happens (a Sheet picked
    // from it), so the phone fits the whole desk and the plan never jumps.
    const viewW = desk.clientWidth - deskInset.left - deskInset.right;
    const viewH = desk.clientHeight - (phone ? 0 : deskInset.bottom);
    const contentW = (box ? box.w : sheet.template.paper.widthIn) * PX_PER_IN;
    const contentH = (box ? box.h : sheet.template.paper.heightIn) * PX_PER_IN;
    const pad = padding ?? (box ? 32 : phone ? 24 : 48);
    const fit = (viewWidth: number, viewHeight: number, by: number): number =>
      fitZoom({ contentWidth: contentW, contentHeight: contentH, viewWidth, viewHeight, padding: by });
    // The phone gets the same Fit sheet as the desktop, just a tighter margin.
    // On the desk, Fit sheet leaves the blue Editing bar's height free above and
    // below the paper, so double-clicking into Viewport mode (which never moves
    // the camera) puts the bar under the frame, not on it (BUGHUNT-1, finding 13).
    const zoom = box || phone ? fit(viewW, viewH, pad) : sheetFitZoom(contentW, contentH, viewW, viewH, pad);
    sizePaper(zoom);
    const slotW = sheet.template.paper.widthIn * PX_PER_IN * zoom;
    const slotH = sheet.template.paper.heightIn * PX_PER_IN * zoom;
    const placed = origin();
    const centered = centerScroll({
      contentWidth: box ? box.w * PX_PER_IN * zoom : slotW,
      contentHeight: box ? box.h * PX_PER_IN * zoom : slotH,
      viewWidth: viewW,
      viewHeight: viewH,
      originX: placed.x + (box ? box.x * PX_PER_IN * zoom : 0) - deskInset.left,
      originY: placed.y + (box ? box.y * PX_PER_IN * zoom : 0) - (box || phone ? 0 : deskInset.down),
    });
    // A phone's paper is wider than tall: the fit is by width, and centring it left a gray band
    // above the paper (critique 7). It sits at the top of the desk instead, just under the top
    // chrome row (the Sheet pill and any mode strip, issue #631), so a drawer rising from the
    // bottom bar covers only desk.
    const shownH = box ? box.h * PX_PER_IN * zoom : slotH;
    const top = phone ? PHONE_PAPER_TOP : 0;
    const scrollTop = phone && shownH < viewH - top ? Math.max(0, placed.y + (box ? box.y * PX_PER_IN * zoom : 0) - top) : centered.scrollTop;
    camera = { zoom, scrollLeft: centered.scrollLeft, scrollTop, fitted };
    applyCamera();
    const at = paperAt();
    if (fitted && !box) fitHolds.set(sheet.id, { rect: rectNow(), paperLeft: at.left, paperTop: at.top, zoom, fit: rectNow() });
    else fitHolds.delete(sheet.id);
    flash();
  };

  const fitPaperAxis = (axis: "width" | "height"): void => {
    stopCameraGlide();
    panGlide.cancel();
    const width = desk.clientWidth - deskInset.left - deskInset.right;
    const height = desk.clientHeight - deskInset.bottom;
    const paperW = sheet.template.paper.widthIn * PX_PER_IN;
    const paperH = sheet.template.paper.heightIn * PX_PER_IN;
    const zoom = fitWidthZoom({ contentWidth: axis === "width" ? paperW : paperH, viewWidth: axis === "width" ? width : height });
    sizePaper(zoom);
    const placed = origin();
    const centered = centerScroll({
      contentWidth: paperW * zoom, contentHeight: paperH * zoom,
      viewWidth: width, viewHeight: height,
      originX: placed.x - deskInset.left, originY: placed.y - deskInset.down,
    });
    camera = { zoom, scrollLeft: centered.scrollLeft, scrollTop: centered.scrollTop, fitted: false };
    fitHolds.delete(sheet.id);
    applyCamera();
    flash();
  };

  /** The view this page prints: an added view's own, or the main view as it stood when he went in. */
  const printedCam = (): ViewportCam => {
    const view = liveExtraViewport(sheet);
    return view ? viewportCamOf(view) : IDENTITY_VIEWPORT_CAM;
  };

  /** Everything drawn on the plan, for a fit: the floor plan by its lines, not by its page's blank margins. */
  const planItems = (frame: DOMRect): PlanItem[] => {
    const items: PlanItem[] = [];
    if (!worldEl) return items;
    const per = camera.zoom * PX_PER_IN;
    /** A client box in the frame's inches at zoom 1, before the plan is moved. */
    const flat = (box: { left: number; top: number; right: number; bottom: number }): PlanItem => ({
      left: ((box.left - frame.left) / per - vpCam.xIn) / vpCam.zoom,
      top: ((box.top - frame.top) / per - vpCam.yIn) / vpCam.zoom,
      right: ((box.right - frame.left) / per - vpCam.xIn) / vpCam.zoom,
      bottom: ((box.bottom - frame.top) / per - vpCam.yIn) / vpCam.zoom,
    });
    const underlay = shownUnderlay(sheet);
    const plan = worldEl.querySelector("[data-underlay]");
    if (underlay && plan && unionClientBounds([plan])) {
      const shown = shownShare(underlay);
      const ink = planInkShare(plan, shown) ?? shown;
      const page = underlay.placement;
      const corners = [[ink.left, ink.top], [ink.right, ink.top], [ink.left, ink.bottom], [ink.right, ink.bottom]].map(([x, y]) =>
        turnVector(page.xIn + x! * page.widthIn, page.yIn + y! * page.heightIn, vpCam.rotationDeg ?? 0));
      items.push({ left: Math.min(...corners.map((c) => c.x)), top: Math.min(...corners.map((c) => c.y)), right: Math.max(...corners.map((c) => c.x)), bottom: Math.max(...corners.map((c) => c.y)) });
    }
    for (const mark of worldEl.querySelectorAll("[data-shape-id], [data-wall-id], [data-zone-id], [data-floor-area], [data-opening-id], [data-pathway], [data-pathway-id], [data-marker-id], [data-text-shape]")) {
      const box = unionClientBounds([mark]);
      if (box) items.push(flat(box));
    }
    // A Device keeps its paper size at any zoom here: only its spot moves with the plan. The spot is read from the job,
    // for a crowd drawn small is fanned apart on the desk, far off the plan. Its tag may stand on any side of it.
    const keepsSize = viewCommits(sheet) || liveExtraViewport(sheet) !== null;
    const spots = new Map(live.document?.devices.map((device) => [device.id, device.placement]));
    for (const mark of worldEl.querySelectorAll<HTMLElement>(".device-mark")) {
      const symbol = unionClientBounds([mark]);
      const spot = spots.get(mark.dataset.deviceId ?? "");
      if (!symbol || spot?.kind !== "placed") continue;
      const at = turnVector(spot.xIn, spot.yIn, vpCam.rotationDeg ?? 0);
      const tag = mark.querySelector(".device-label")?.getBoundingClientRect();
      const across = ((symbol.right - symbol.left) / 2 + (tag?.width ?? 0)) / per;
      const down = ((symbol.bottom - symbol.top) / 2 + (tag?.height ?? 0)) / per;
      const k = keepsSize ? 1 : 1 / vpCam.zoom;
      const room = { left: across * k, top: down * k, right: across * k, bottom: down * k };
      items.push(keepsSize ? { left: at.x, top: at.y, right: at.x, bottom: at.y, fixed: room } : { left: at.x - room.left, top: at.y - room.top, right: at.x + room.right, bottom: at.y + room.bottom });
    }
    return items;
  };

  /** Ctrl 0 inside a Viewport: the whole drawing, in the middle of its frame. A page Plot lays out goes back to how it prints. */
  const planExtents = (axis?: "width" | "height"): ViewportCam => {
    const printed = printedCam();
    const frame = viewportEl?.getBoundingClientRect();
    if (!frame || !(viewCommits(sheet) || liveExtraViewport(sheet))) return printed;
    const per = camera.zoom * PX_PER_IN;
    const size = { w: frame.width / per, h: frame.height / per };
    const base = viewportZoomBase();
    const found = planExtentsView(planItems(frame), size, { min: VP_MIN_ZOOM * base, max: VP_MAX_ZOOM * base }, axis, printed.zoom);
    if (!found) return printed;
    const view: ViewportCam = { ...vpCam, ...found };
    // It stands there already: the view it prints with stays, so nothing in the job changes.
    if (view.zoom === printed.zoom && Math.hypot(view.xIn - printed.xIn, view.yIn - printed.yIn) < size.w * 0.005) return printed;
    return view;
  };

  type PlanGlide = { readonly to: ViewportCam; set: ViewportCam; spent: number; last: number; frame: number };
  let planGlide: PlanGlide | null = null;
  const dropPlanGlide = (): void => {
    if (planGlide) cancelAnimationFrame(planGlide.frame);
    planGlide = null;
    planLanding = null;
  };
  /** The plan goes to a view inside its frame in one glide, a step a frame, so its tags and lines go with it. */
  const glidePlanTo = (to: ViewportCam): void => {
    const near = (a: ViewportCam, b: ViewportCam): boolean => Math.abs(a.zoom / b.zoom - 1) < 1e-3 && Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn) * camera.zoom * PX_PER_IN < 1;
    // A second press on the way there does not start the glide over.
    if (planGlide && planGlide.set === vpCam && near(planGlide.to, to)) return;
    stopGlide();
    panGlide.cancel();
    const from = vpCam;
    const show = (cam: ViewportCam): void => {
      vpCam = cam;
      asGesture(applyViewportWorld);
    };
    const land = (): void => {
      planGlide = null;
      planLanding = null;
      show(to);
      // Nothing is left to print differently, so leaving writes no view into the job.
      if (to === IDENTITY_VIEWPORT_CAM) viewportCams.delete(sheet.id);
      publish();
    };
    if (near(from, to) || prefersReducedMotion() || typeof requestAnimationFrame !== "function") {
      land();
      return;
    }
    const run: PlanGlide = { to, set: from, spent: 0, last: 0, frame: 0 };
    const tick = (now: number): void => {
      if (planGlide !== run) return;
      // A wheel or a drag on the way took the plan over, or he left the Viewport.
      if (lifetime.signal.aborted || !desk.isConnected || vpCam !== run.set) {
        dropPlanGlide();
        return;
      }
      run.spent += run.last ? Math.min(FIT_FRAME_MS, now - run.last) : 16;
      run.last = now;
      if (run.spent >= ZOOM_GLIDE_MS) {
        land();
        return;
      }
      const eased = easeOutCubic(run.spent / ZOOM_GLIDE_MS);
      const zoom = from.zoom * Math.exp(Math.log(to.zoom / from.zoom) * eased);
      // The plan's corner goes with its size, so the plan grows or shrinks about one still point.
      const gone = Math.abs(to.zoom / from.zoom - 1) < 1e-3 ? eased : (zoom - from.zoom) / (to.zoom - from.zoom);
      run.set = { ...to, zoom, xIn: from.xIn + (to.xIn - from.xIn) * gone, yIn: from.yIn + (to.yIn - from.yIn) * gone };
      show(run.set);
      publish();
      run.frame = requestAnimationFrame(tick);
    };
    planGlide = run;
    planLanding = { sheetId: sheet.id, cam: to };
    run.frame = requestAnimationFrame(tick);
  };

  /** The whole Viewport frame stands in the part of the desk he can see. */
  const frameInSight = (): boolean => {
    const frame = viewportEl?.getBoundingClientRect();
    const view = desk.getBoundingClientRect();
    return !frame || (frame.left >= view.left + deskInset.left - 1 && frame.right <= view.left + desk.clientWidth - deskInset.right + 1 && frame.top >= view.top - 1 && frame.bottom <= view.top + desk.clientHeight - deskInset.bottom + 1);
  };

  /**
   * A fit pressed inside a Viewport, as AutoCAD's ZOOM Extents in the current viewport (Isaiah, 2026-12-27): the plan
   * alone moves. The page fits too only when part of the frame is out of sight, or the middle of the plan would be.
   */
  const fitInViewport = (axis?: "width" | "height"): void => {
    const inSight = frameInSight();
    glidePlanTo(planExtents(axis));
    if (inSight) return;
    noteFit("fit-sheet");
    if (deskPin) deskPin.fit();
    else glideToFit("fit-sheet", fitSheet);
  };

  /** The page's top left inside the desk's window. */
  const slotAt = (): { left: number; top: number } => {
    const at = origin();
    return { left: at.x - desk.scrollLeft, top: at.y - desk.scrollTop };
  };

  /**
   * A fit he asks for (Ctrl 0, the View card, a menu) glides, as a zoom step does; it landed in one jump (KAL-1020).
   * The fit is worked out at once and the camera goes there a step a frame, so all that follows the camera follows
   * the glide. A new desk, a panel or a paint in the middle of it lands on the fit.
   */
  const glideToFit = (choice: "fit-sheet" | "fit-width" | "fit-height", fit: () => void, waited = 0): void => {
    if (prefersReducedMotion() || typeof requestAnimationFrame !== "function" || isPhoneViewport() || pinned() || !started) {
      fit();
      return;
    }
    // A panel is gliding and the page with it: one motion, then the other.
    if (fitsHeld && waited < 30) {
      requestAnimationFrame(() => {
        if (desk.isConnected) glideToFit(choice, fit, waited + 1);
      });
      return;
    }
    const heading = fitGlide?.to;
    const from = { ...slotAt(), zoom: camera.zoom };
    fit();
    const to = camera;
    const end = slotAt();
    if (Math.abs(end.left - from.left) < 1 && Math.abs(end.top - from.top) < 1 && Math.abs(to.zoom / from.zoom - 1) < 1e-3) return;
    // A second press on the way there does not start the glide over.
    const again = heading && Math.abs(heading.zoom - to.zoom) < 1e-9 && Math.abs(heading.scrollLeft - to.scrollLeft) < 1 && Math.abs(heading.scrollTop - to.scrollTop) < 1;
    const time = again ? ZOOM_GLIDE_MS / 2 : ZOOM_GLIDE_MS;
    const run: FitGlide = { to, zoom: from.zoom, spent: 0, last: 0, frame: 0 };
    const place = (u: number): void => {
      const eased = easeOutCubic(u);
      const zoom = from.zoom * Math.exp(Math.log(to.zoom / from.zoom) * eased);
      // The page's corner goes with its size, so the page grows or shrinks about one still point.
      const gone = Math.abs(to.zoom - from.zoom) < 1e-6 ? eased : (zoom - from.zoom) / (to.zoom - from.zoom);
      run.zoom = zoom;
      asGesture(() => {
        sizePaper(zoom);
        const at = origin();
        camera = { zoom, scrollLeft: at.x - (from.left + (end.left - from.left) * gone), scrollTop: at.y - (from.top + (end.top - from.top) * gone), fitted: to.fitted };
        applyCamera();
      });
    };
    const tick = (now: number): void => {
      if (fitGlide !== run) return;
      if (!desk.isConnected || fitsHeld || Math.abs(camera.zoom - run.zoom) > 1e-9) {
        fitGlide = null;
        return;
      }
      // A frame that comes late does not skip the glide ahead.
      run.spent += run.last ? Math.min(FIT_FRAME_MS, now - run.last) : 16;
      run.last = now;
      if (run.spent < time) {
        place(run.spent / time);
        run.frame = requestAnimationFrame(tick);
        return;
      }
      fitGlide = null;
      noteFit(choice);
      camera = to;
      applyCamera();
      flash();
    };
    fitGlide = run;
    place(0);
    run.frame = requestAnimationFrame(tick);
  };

  /**
   * A phone opens on the plan, not the whole sheet (critique 2, N5), and the
   * whole plan (critique 3, finding 4): the Viewport frame fits the space
   * between the top chrome row and the bottom bar with nothing cut off.
   */
  const fitPlanForPhone = (): boolean => {
    if (!isPhoneViewport() || isPatchingSheet(sheet)) {
      return false;
    }
    const view = viewportBoxInches(sheet);
    const viewW = desk.clientWidth - deskInset.left - deskInset.right;
    const viewH = desk.clientHeight;
    if (viewW <= 0 || viewH <= 0 || viewH <= viewW) {
      return false;
    }
    fitBox({ x: view.x, y: view.y, w: view.w, h: view.h }, 12, true);
    return true;
  };

  /**
   * Fit sheet: the whole page, on every Sheet. A Patching Sheet used to fit its
   * table's first rows, so Ctrl 0 there never showed the page (critique 8).
   */
  const fitSheet = (): void => {
    fitBox(null);
  };

  /** Re-center the plan in the phone visible canvas (e.g., after Viewport Done or closing the Device card). */
  const refitPhoneCanvas = (): void => {
    if (!isPhoneViewport() || !started || !desk.isConnected || pinned()) {
      return;
    }
    fitHolds.delete(sheet.id);
    quietBars = true;
    bars?.hush();
    try {
      if (!fitPlanForPhone()) fitSheet();
    } finally {
      quietBars = false;
    }
  };

  /** §2.9, §6.2 — minimum scroll, never a zoom change. */
  const reveal = (box: { xIn: number; yIn: number; wIn: number; hIn: number }): void => {
    const placed = origin();
    const next = revealScroll({
      boxLeft: placed.x + box.xIn * PX_PER_IN * camera.zoom,
      boxTop: placed.y + box.yIn * PX_PER_IN * camera.zoom,
      boxWidth: box.wIn * PX_PER_IN * camera.zoom,
      boxHeight: box.hIn * PX_PER_IN * camera.zoom,
      scrollLeft: desk.scrollLeft,
      scrollTop: desk.scrollTop,
      viewWidth: desk.clientWidth,
      viewHeight: desk.clientHeight,
      padding: 24,
    });
    camera = { ...camera, scrollLeft: next.scrollLeft, scrollTop: next.scrollTop };
    applyCamera();
    flash();
  };

  /**
   * Zoom to selection: fill most of what he can see with a client-space box and
   * put its middle in the middle. In Viewport mode only the plan moves, inside
   * the frame; the sheet camera stays frozen.
   */
  const zoomToClientBox = (box: { left: number; top: number; right: number; bottom: number }, how?: { fill?: number; window?: boolean }): void => {
    // Zoom to selection leaves a margin (0.6); AutoCAD's ZOOM Window fills the view with the window.
    const fill = how?.fill ?? 0.6;
    const w = Math.max(box.right - box.left, 8);
    const h = Math.max(box.bottom - box.top, 8);
    const cx = (box.left + box.right) / 2;
    const cy = (box.top + box.bottom) / 2;
    if (planMoves()) {
      const frame = viewportEl?.getBoundingClientRect();
      if (!frame) {
        return;
      }
      const world = clientToViewportWorldInches({ frame, sheetZoom: camera.zoom, cam: vpCam, clientX: cx, clientY: cy });
      const fit = Math.min((frame.width * fill) / w, (frame.height * fill) / h);
      const zoom = clampViewportZoom(vpCam.zoom * fit);
      const midXIn = frame.width / 2 / camera.zoom / PX_PER_IN;
      const midYIn = frame.height / 2 / camera.zoom / PX_PER_IN;
      vpCam = viewportCamCentered(vpCam, world, { xIn: midXIn, yIn: midYIn }, zoom);
      applyViewportWorld();
      publish();
      return;
    }
    const rect = desk.getBoundingClientRect();
    const before = origin();
    const contentX = (cx - rect.left + desk.scrollLeft - before.x) / camera.zoom;
    const contentY = (cy - rect.top + desk.scrollTop - before.y) / camera.zoom;
    const fit = Math.min((desk.clientWidth * fill) / w, (desk.clientHeight * fill) / h);
    // One Device filled the desk at 511% (feel audit 19). A small pick stops at
    // four times Fit sheet, the way draw.io caps Zoom to selection.
    const sheetFit = fitZoom({
      contentWidth: sheet.template.paper.widthIn * PX_PER_IN,
      contentHeight: sheet.template.paper.heightIn * PX_PER_IN,
      viewWidth: desk.clientWidth - deskInset.left - deskInset.right,
      viewHeight: desk.clientHeight - deskInset.bottom,
    });
    const zoom = clampZoom(how?.window ? camera.zoom * fit : Math.min(camera.zoom * fit, sheetFit * 4));
    sizePaper(zoom);
    const placed = origin();
    camera = {
      zoom,
      scrollLeft: placed.x + contentX * zoom - desk.clientWidth / 2,
      scrollTop: placed.y + contentY * zoom - desk.clientHeight / 2,
      fitted: false,
    };
    applyCamera();
    flash();
  };

  /** Put the paper where the whole set's board has the page. False when no pin is set. */
  const pinned = (): boolean => {
    const at = deskPin?.place();
    if (!at) return false;
    placePaper(at);
    return true;
  };

  /** The paper's top left at a client point, at a zoom: one exact camera, nothing fitted. */
  const placePaper = (at: { zoom: number; left: number; top: number }): void => {
    sizePaper(at.zoom);
    const rect = desk.getBoundingClientRect();
    const placed = origin();
    camera = {
      zoom: at.zoom,
      scrollLeft: placed.x - (at.left - rect.left - desk.clientLeft),
      scrollTop: placed.y - (at.top - rect.top - desk.clientTop),
      fitted: false,
    };
    applyCamera();
  };

  const refitDesk = (): void => {
    // The desk is measured and fitted on the first frame it has a size. A
    // drawer or an observer that fires before then must not write a camera:
    // that would store 100% for a Sheet nobody has looked at yet, and the
    // first fit would then be skipped as though he had chosen that zoom.
    if (!started) {
      return;
    }
    // The whole set moves its pages by picture while a panel's edge moves, and this desk is out of sight:
    // laying its Sheet out on every frame would only slow the glide.
    if (fitsHeld && deskPin) {
      return;
    }
    if (pinned()) {
      return;
    }
    // At Fit, a panel opening or closing fits again to the canvas that is
    // left, so the title block never slides under a panel (critique 3,
    // finding 7). At a zoom he chose, the zoom stays, and so does the point
    // at the center of what he can see (Rayon, feel audit 13).
    // The canvas changed size under him; the fit that follows is Plot's, so no bar blinks up,
    // not even on the scroll event it fires a moment later (Schedule dock open, 2026-10-21).
    if (fitsHeld && camera.fitted && !layoutMoved(sheet.id) && input.focus !== "titleBlock" && heldFitFrame()) return;
    if (fitsHeld && !camera.fitted && !layoutMoved(sheet.id) && !isPhoneViewport() && heldPanFrame()) return;
    quietBars = true;
    bars?.hush();
    try {
      if (camera.fitted && !layoutMoved(sheet.id) && (glideFit() || holdFit())) return;
      if (camera.fitted || layoutMoved(sheet.id)) {
        if (!fitPlanForPhone()) fitSheet();
        return;
      }
      if (!recenter()) {
        applyCamera();
      }
    } finally {
      quietBars = false;
      // The tags are laid out for the new zoom before this frame is drawn, as on a new desk.
      if (zoomLayersFrame) {
        cancelAnimationFrame(zoomLayersFrame);
        runZoomLayers();
      }
    }
  };

  const api: CameraApi = {
    ready: () => started,
    placePaper,
    setZoom(zoom, about) {
      // The big title block is up: the zoom buttons and menu work its camera (title-block-expand-gestures.ts).
      const card = liveCardCamera();
      if (card) {
        card.setZoom(zoom, about);
        return;
      }
      if (planMoves()) {
        zoomPlanAbout(zoom * viewportZoomBase(), about);
        return;
      }
      if (!about && deskPin?.zoom({ zoom })) return;
      zoomAbout(zoom, about);
    },
    zoomToClientBox(box, how) {
      // The Sheet does not move under the big title block.
      if (liveCardCamera()) return;
      zoomToClientBox(box, how);
    },
    step(direction) {
      const card = liveCardCamera();
      if (card) {
        card.step(direction);
        return;
      }
      dropSwipe();
      // Survey's buttons and Ctrl +/- glide to the next rung; a quick second
      // press carries on from where the glide is headed.
      if (planMoves()) {
        glideTo(stepZoom(glideTarget(), direction), undefined, "tween");
        return;
      }
      if (deskPin?.zoom({ step: direction })) return;
      glideTo(stepZoom(glideTarget(), direction), undefined, "tween");
    },
    apply(choice: ZoomChoice) {
      const card = liveCardCamera();
      if (card) {
        card.apply(choice);
        return;
      }
      if (choice === "fit-sheet") {
        dropSwipe();
        if (planMoves()) {
          fitInViewport();
          return;
        }
        noteFit(choice);
        if (deskPin) deskPin.fit();
        else glideToFit(choice, fitSheet);
        return;
      }
      if (choice === "fit-width" || choice === "fit-height") {
        const axis = choice === "fit-width" ? "width" : "height";
        dropSwipe();
        if (planMoves()) {
          fitInViewport(axis);
          return;
        }
        noteFit(choice);
        if (deskPin) deskPin.fit(axis);
        else glideToFit(choice, () => fitPaperAxis(axis));
        return;
      }
      const chosen = choice === "actual" ? 1 : choice;
      if (planMoves()) {
        // 100% in an added view is its printed framing.
        zoomPlanAbout(chosen * viewportZoomBase(), pointerOnDesk ?? undefined);
        return;
      }
      if (deskPin?.zoom({ zoom: chosen })) return;
      zoomAbout(chosen, pointerOnDesk ?? undefined);
    },
    pageBy: (direction) => pageBy(direction),
    keepZoom() {
      camera = { ...camera, fitted: false };
      applyCamera();
    },
    refit() {
      refitDesk();
      // Kept at his zoom, the camera has nothing new to tell, yet the marks moved: the bar over a pick follows them.
      desk.dispatchEvent(new Event("plot-desk-refit"));
    },
    reveal,
    extents() {
      if (liveCardCamera()) return false;
      // AutoCAD's ZOOM Extents: "Zooms to display the maximum extents of all objects." On the paper
      // the objects are the Sheet and its title block, so it is Fit sheet.
      if (!planMoves() || !viewportEl) {
        api.apply("fit-sheet");
        return true;
      }
      fitInViewport();
      return true;
    },
    previous() {
      if (liveCardCamera()) return false;
      settleView();
      const key = viewKey();
      const back = viewBack.get(key) ?? [];
      const mark = back.at(-1);
      if (!mark) return false;
      viewBack.set(key, back.slice(0, -1));
      viewRestoring = true;
      try {
        if (mark.vp && planMoves()) {
          vpCam = mark.vp;
          applyViewportWorld();
          publish();
        } else if (mark.sheet && !planMoves()) {
          sizePaper(mark.sheet.zoom);
          camera = { zoom: mark.sheet.zoom, scrollLeft: mark.sheet.scrollLeft, scrollTop: mark.sheet.scrollTop, fitted: false };
          applyCamera();
        }
        settleView();
      } finally {
        viewRestoring = false;
      }
      return true;
    },
  };
  cameraApi.provide(api);
  showScrollbars.provide(flash);

  const trackScroll = (): void => {
    desk.addEventListener("scroll", () => {
      // A repaint takes this desk out of the page, and the browser fires one last
      // `scroll` at 0,0 on the way out. Reading that as a scroll he asked for
      // stores a 0,0 camera and throws the paper into the corner of the next
      // desk, which is where AUDIT SC-8's drift came from.
      if (!desk.isConnected) {
        return;
      }
      // The desk grew before its refit ran (a table closing under it) and the
      // browser pulled the scroll in to fit the old margin. That is not his
      // scroll: Fit stays Fit, and the refit puts the paper back. Reading it as
      // his left the sheet tiny at the top after a table closed (2026-10-21).
      if (desk.clientWidth !== sizedFor.width || desk.clientHeight !== sizedFor.height || fitsHeld) {
        return;
      }
      // A scroll he made (not the camera putting itself back) leaves Fit.
      const moved = Math.abs(desk.scrollLeft - camera.scrollLeft) > 2 || Math.abs(desk.scrollTop - camera.scrollTop) > 2;
      camera = { ...camera, scrollLeft: desk.scrollLeft, scrollTop: desk.scrollTop, fitted: camera.fitted === true && !moved };
      rememberCamera(sheet.id, camera);
      publish();
      sharpenSoon();
    });
  };

  /**
   * The paper at the zoom the camera is about to give it, written before
   * anything reads the new desk. A fresh desk is built at 100%, so the read in
   * startCamera laid the whole paper out at 100% and the camera then laid it
   * out again at its zoom: 4 to 12 ms of each Sheet switch (2026-10-21). This
   * is only a guess (the Sheet's own camera, or Fit sheet on a desk the size
   * of the last one); the camera still decides, and a wrong guess costs what
   * the second layout cost before.
   */
  const presize = (): void => {
    if (pinned()) return;
    const phone = isPhoneViewport();
    const stored = cameras.get(sheet.id);
    const contentW = sheet.template.paper.widthIn * PX_PER_IN;
    const contentH = sheet.template.paper.heightIn * PX_PER_IN;
    const zoom = stored
      ? stored.zoom
      : lastDeskSize && !phone
        ? sheetFitZoom(contentW, contentH, lastDeskSize.width - deskInset.left - deskInset.right, lastDeskSize.height - deskInset.bottom, 48)
        : null;
    if (!zoom || !(zoom > 0)) return;
    paper.style.transform = `scale(${zoom})`;
    paperSlot.style.width = `${contentW * zoom}px`;
    paperSlot.style.height = `${contentH * zoom}px`;
    setDeskVar(desk, "--desk-zoom", String(zoom));
    setDeskVar(desk, "--kit-f", String(kitFactor(zoom)));
    setDeskVar(desk, "--kit-pad", String(padFactor(zoom)));
  };

  const startCamera = (): void => {
    const ready = desk.clientWidth > 40 && desk.clientHeight > 40 && paperSlot.offsetLeft + paperSlot.offsetTop > 0;
    if (!ready) {
      requestAnimationFrame(startCamera);
      return;
    }
    lastDeskSize = { width: desk.clientWidth, height: desk.clientHeight };
    sizedFor = lastDeskSize;
    started = true;
    if (railMount) {
      bars = bindScrollbars({ desk, mount: railMount, content: deskSpace });
    }
    quietBars = true;
    const leftViewportOnPhone = isPhoneViewport() && lastBoundFocus?.sheetId === sheet.id && lastBoundFocus.focus === "viewport" && input.focus === "sheet";
    // A Sheet opens at Fit sheet exactly once. After that the camera is his, and
    // nothing — no focus change, no re-render — refits it. AUDIT TB-2, TB-3, SC-8.
    // On phone, leaving Viewport mode (Done) re-centers the plan in the visible canvas
    // so an inspector-card scroll never leaves it stranded above a blank area (issue #631).
    const turn = pageTurn && pageTurn.from !== sheet.id ? pageTurn : null;
    pageTurn = null;
    // The Page the wheel turned to opens at the zoom he was reading at, from its top going down.
    if (turn?.camera.fitted) cameras.delete(sheet.id);
    if (pinned()) {
      // The whole set's board decides where this paper goes.
    } else if (turn && !turn.camera.fitted) {
      camera = { ...turn.camera };
      applyCamera();
      const drawn = paper.getBoundingClientRect();
      const view = desk.getBoundingClientRect();
      const top = view.top + deskInset.down;
      const bottom = view.top + desk.clientHeight - deskInset.bottom;
      // A Page that fits stands in the middle, as it does at that zoom.
      if (drawn.height <= bottom - top) recenter();
      else desk.scrollTop += turn.end === "top" ? drawn.top - top : drawn.bottom - bottom;
    } else if (!cameras.has(sheet.id) || leftViewportOnPhone) {
      fitHolds.delete(sheet.id);
      if (!fitPlanForPhone()) {
        fitSheet();
      }
    } else {
      // A repaint can bind a second desk before this one is ready, and both wait
      // on the same frame. Read the stored camera now rather than trusting the
      // snapshot taken at bind time, or the older snapshot — still at 100% — lands
      // last and throws away the Fit sheet the first one just worked out.
      camera = cameraFor(sheet.id);
      // Kept from his last visit (seedSheetView), the center is all there is: applying its empty scroll would write over it.
      const seeded = viewCenters.get(sheet.id)?.size === "";
      if (!seeded) applyCamera();
      // A paint that opened or closed a panel hands us a desk of another width:
      // at Fit it fits again, otherwise the center point holds. A left panel
      // alone holds the paper still (holdFit).
      if (seeded) {
        recenter();
        bars?.refresh();
      } else if (camera.fitted && !layoutMoved(sheet.id) && (glideFit() || holdFit())) {
        // Held where Fit sheet put it.
      } else if (camera.fitted || layoutMoved(sheet.id)) {
        if (!fitPlanForPhone()) fitSheet();
      } else {
        recenter();
      }
    }
    quietBars = false;
    // A new desk lays its tags out before its first frame is drawn, not on the
    // next: for one frame every tag sat unplaced on its symbol (flash hunt).
    if (zoomLayersFrame) {
      cancelAnimationFrame(zoomLayersFrame);
      runZoomLayers();
    }
    // Every re-render hands us a fresh, unscrolled `.desk`. His camera is back on
    // it before we start listening, so the browser pulling a freshly painted
    // input into view is never mistaken for a scroll he asked for.
    trackScroll();
    const wantMarkerPlace = Boolean(input.pendingMarkerNoteId);
    const changed = lastBoundFocus?.sheetId !== sheet.id || lastBoundFocus?.focus !== input.focus;
    const pendingChanged = lastBoundFocus?.pendingMarker !== wantMarkerPlace;
    lastBoundFocus = { sheetId: sheet.id, focus: input.focus, pendingMarker: wantMarkerPlace };
    applyViewportWorld();
    if (wantMarkerPlace && (changed || pendingChanged) && input.focus !== "viewport") {
      // Placing a Marker needs the Viewport on screen, so scroll to it. It is a
      // reveal, not a re-fit: the zoom he chose is untouched.
      const view = viewportBoxInches(sheet);
      reveal({ xIn: view.x, yIn: view.y, wIn: view.w, hIn: view.h });
    }
    if (changed && input.focus === "titleBlock" && titleBlockCameraPolicy() !== "hold") {
      // W4's switch. `hold` means the camera does not move at all, which is what
      // §6.2 asks for. Even the other value only scrolls the strip into view by
      // the minimum: entering Title block mode never refits, so the zoom he
      // chose survives either way. AUDIT TB-2, TB-3.
      reveal({
        xIn: sheet.template.paper.widthIn - STRIP_RIGHT_IN - STRIP_HEIGHT_IN,
        yIn: STRIP_INSET_Y_IN,
        wIn: STRIP_HEIGHT_IN,
        hIn: STRIP_WIDTH_IN,
      });
    }
  };
  presize();
  // Synchronously, before the browser paints. A fresh `.desk` starts at 0,0, so
  // waiting a frame here shows the paper in the corner for that frame and, worse,
  // hands the second half of a double-click a desk that has moved under it.
  startCamera();
  // Tag widths are measured in Geist; measure again once the font has landed.
  // Reading `fonts.ready` lays out the page's styles (7 ms on a plan Sheet), so
  // once the fonts have landed it is read only while a face is loading again.
  if (typeof document !== "undefined" && document.fonts && (!fontsLanded || document.fonts.status === "loading")) {
    void document.fonts.ready.then(() => {
      fontsLanded = true;
      if (desk.isConnected && live.document) {
        if (input.focus === "viewport" && viewCommits(live.sheet) && !liveExtraViewport(live.sheet)) paintLivePaperTags();
        else layoutDeviceTags(desk, paperTagsFor(live.document, live.sheet, planTextNow(live.sheet)), planTextPending(live.sheet));
        layoutViewTags(desk, live.document, live.sheet);
      }
    });
  }

  modeSwitch = (focus) => {
    const from = input.focus;
    if (!desk.isConnected || currentLive !== live) return false;
    if (from === focus) return true;
    const plain = (mode: DeskFocus): boolean => mode === "sheet" || mode === "viewport" || mode === "titleBlock";
    if (!plain(from) || !plain(focus) || input.pendingBlockId || input.pendingMarkerNoteId) return false;
    const strip = desk.querySelector<HTMLElement>(".title-strip[data-title-block]:not(.tb-float-strip)");
    const titled = from === "titleBlock" || focus === "titleBlock";
    if (titled && (!strip || !live.document || document.querySelector(".tb-float-strip"))) return false;
    if (liveViewportId() !== null || liveExtraViewport(sheet) !== null) return false;
    // Leaving with the plan zoomed or panned inside the frame keeps that view, as
    // an AutoCAD viewport does, so the layers on screen stay right as they are.
    // (This used to send every such leave to a full paint: a 300 ms stall.)
    // Every gesture bound here reads the mode at event time, so this is the switch.
    input.focus = focus;
    desk.dataset.focus = focus;
    desk.classList.toggle("is-plan-camera", focus === "viewport");
    viewportEl?.classList.toggle("is-live", focus === "viewport");
    const edge = desk.querySelector("[data-viewport-edge]");
    edge?.classList.toggle("is-live", focus === "viewport");
    edge?.classList.remove("is-picked");
    // Title block mode: the strip's own words become typeable where they sit
    // (title-block-fields.ts), with the hidden commit inputs beside them.
    if (strip && from === "titleBlock") {
      strip.classList.remove("is-editing");
      strip.parentElement?.querySelectorAll(":scope > .title-edit, :scope > .title-strip > .title-edit").forEach((bridge) => bridge.remove());
      // The words are painted again as a full paint would: a field that held the
      // caret keeps Chrome's editable-text antialiasing after its attributes go.
      if (live.document) strip.innerHTML = titleStripHtml({ sheet: live.sheet, document: live.document });
      else disarmFields(strip);
    }
    if (strip && live.document && focus === "titleBlock") {
      strip.classList.add("is-editing");
      strip.insertAdjacentHTML("beforeend", `<div class="title-edit">${titleBlockEditFields({ sheet: live.sheet, document: live.document })}</div>`);
      bindTitleCommit(strip);
    }
    // The paper shows what prints; the working zoom and pan wait in workCams and
    // come back with the Viewport (see workCams). The plan glides between the two.
    const swapTo = (cam: ViewportCam): void => {
      easePlan();
      vpCam = cam;
      applyViewportWorld();
    };
    const leftViewportOnPhone = isPhoneViewport() && from === "viewport" && focus === "sheet";
    // The paint that asked for this switch may have moved the view between the
    // two maps already (renderDeskHtml), so settle the maps, then go where they say.
    if (from === "viewport" && focus !== "viewport") {
      clearTouchMove();
      if (viewportCams.has(sheet.id)) landPlan(sheet.id);
      stopGlide();
      panGlide.cancel();
      stopViewportTransition();
      const working = viewportCams.get(sheet.id);
      if (working) {
        viewportCams.delete(sheet.id);
        if (viewCommits(sheet)) {
          if (leftViewportOnPhone) refitPhoneCanvas();
          // The plan stays exactly where he left it; the job takes that view as what prints and
          // the paint that follows shows the same picture from the new plan (AutoCAD).
          commitPlanView(sheet.id, working);
          lastBoundFocus = { sheetId: sheet.id, focus, pendingMarker: false };
          publish();
          return true;
        }
        workCams.set(sheet.id, working);
      }
    } else if (focus === "viewport") {
      const working = workCams.get(sheet.id);
      if (working) {
        workCams.delete(sheet.id);
        if (!viewCommits(sheet)) viewportCams.set(sheet.id, working);
      }
    }
    const want = viewportCamFor(sheet.id);
    if (want.zoom !== vpCam.zoom || want.xIn !== vpCam.xIn || want.yIn !== vpCam.yIn) {
      swapTo(want);
      if (want === IDENTITY_VIEWPORT_CAM) viewportCams.delete(sheet.id);
    }
    if (leftViewportOnPhone) refitPhoneCanvas();
    lastBoundFocus = { sheetId: sheet.id, focus, pendingMarker: false };
    publish();
    return true;
  };

  // §2.8 — a rail or a drawer opening or closing changes how much desk he can
  // see. Fit sheet fits the smaller box; an explicit zoom is left alone, because
  // he chose it, and `refit` is the one that knows the difference.
  const lifetime = new AbortController();
  let resizeObserver: ResizeObserver | undefined;
  let cullObserver: MutationObserver | undefined;
  disposeDesk = () => {
    lifetime.abort();
    resizeObserver?.disconnect();
    cullObserver?.disconnect();
    if (cullFrame) cancelAnimationFrame(cullFrame);
    // The next desk opens where a fit still under way was going.
    if (fitGlide) rememberCamera(sheet.id, fitGlide.to);
    dropFitGlide();
    if (viewportCams.has(sheet.id)) landPlan(sheet.id);
    if (planGlide) cancelAnimationFrame(planGlide.frame);
    planGlide = null;
  };
  const frame = input.root.closest<HTMLElement>("[data-app-frame]") ?? input.root;
  frame.addEventListener("plot:desk-inset", (event) => {
    const detail = (event as CustomEvent<{ left?: number; right?: number; bottom?: number; down?: number }>).detail ?? {};
    const was = deskInset;
    deskInset = { left: detail.left ?? 0, right: detail.right ?? 0, bottom: detail.bottom ?? 0, down: detail.down ?? 0 };
    // Each paint that keeps the frame publishes it once more, unchanged: this desk
    // was fitted to it already, and fitting again laid the whole Sheet out a
    // second time (90 ms of a long schedule's Detach, 2026-10-21).
    if (was.left === deskInset.left && was.right === deskInset.right && was.bottom === deskInset.bottom && was.down === deskInset.down) {
      return;
    }
    // A phone drawer stands over the desk and goes again: the plan holds still
    // under it (critique 3, finding 4). Panels at the sides refit.
    if (isPhoneViewport() && was.left === deskInset.left && was.right === deskInset.right) {
      return;
    }
    // The dock's room came in after the first fit (a reload): that is no table rising under a held
    // paper, so the hold is let go and the paper is fitted to the room above the tool bar. Held, it
    // kept the whole desk's fit and the tool bar stood on its bottom edge (walk at 1280x800, 2026-11-10).
    if (was.bottom !== deskInset.bottom || was.down !== deskInset.down) fitHolds.delete(sheet.id);
    api.refit();
  }, { signal: lifetime.signal });

  // The chrome is read once at a glide's end width before the glide starts (pane-slide.ts), and the browser
  // pulls the scroll in to that wider desk: at 1280 the page leapt 44px, then lost its fit and stayed small
  // on the empty canvas after the panel shut (2026-12-27). The scroll goes back as the hold starts.
  window.addEventListener("plot:hold-desk-fits", (event) => {
    if (!started || !desk.isConnected || !(event as CustomEvent<unknown>).detail || pinned()) return;
    if (Math.abs(desk.scrollLeft - camera.scrollLeft) >= 1) desk.scrollLeft = camera.scrollLeft;
    if (Math.abs(desk.scrollTop - camera.scrollTop) >= 1) desk.scrollTop = camera.scrollTop;
  }, { signal: lifetime.signal });

  const onDeviceCardClosed = (): void => {
    if (!desk.isConnected) return;
    refitPhoneCanvas();
  };
  window.addEventListener("plot:device-card-closed", onDeviceCardClosed, { signal: lifetime.signal });

  if (typeof ResizeObserver === "function") {
    // AUDIT SC-8 — the window used to leave the sheet at a 5x fragment.
    // A ResizeObserver always fires once when it starts observing, and every
    // re-render starts a new one. Refitting on that first call would throw away
    // the scroll position on every keystroke, so only a real size change counts.
    // The camera has just read it: a read here laid the new page out again.
    let seen: { width: number; height: number } | null = started ? sizedFor : { width: desk.clientWidth, height: desk.clientHeight };
    resizeObserver = new ResizeObserver(() => {
      if (!desk.isConnected) {
        resizeObserver?.disconnect();
        return;
      }
      const size = { width: desk.clientWidth, height: desk.clientHeight };
      const changed = !seen || seen.width !== size.width || seen.height !== size.height;
      seen = size;
      if (changed) {
        api.refit();
      }
    });
    resizeObserver.observe(desk);
  }

  // One wheel rule everywhere, as in Survey (docs/research/survey-interaction-model.md):
  // a plain wheel or a two-finger scroll pans, a pinch or Ctrl/Cmd + wheel zooms
  // about the cursor. Inside or outside the Viewport frame, in any mode. Only
  // which camera moves changes: Viewport mode freezes the sheet and moves the plan.
  // Survey's handle tiers and never-collide pads on HTML boxes (kit-html.ts),
  // run once a frame after anything on the desk is painted or zoomed.
  let cullFrame = 0;
  const cullSoon = (): void => {
    if (cullFrame || typeof requestAnimationFrame !== "function") return;
    cullFrame = requestAnimationFrame(() => {
      cullFrame = 0;
      if (desk.isConnected) cullKitBoxes(desk, camera.zoom);
    });
  };
  if (typeof MutationObserver === "function") {
    cullObserver = new MutationObserver((records) => {
      if (records.length > 0) cullSoon();
    });
    cullObserver.observe(desk, { childList: true, subtree: true });
  }
  desk.addEventListener("scroll", cullSoon, { passive: true });
  desk.addEventListener("plot-zoomed", cullSoon);
  cullSoon();
  guardPageZoom();
  const wheelRegime = createWheelRegimeLock();
  const mouseWheel = createMouseWheelLock();
  const onDeskWheel = (event: WheelEvent): void => {
    const regime = event.ctrlKey || event.metaKey ? wheelRegime(event, desk.clientHeight) : undefined;
    // Inside the Viewport a mouse wheel click zooms about the cursor, as in AutoCAD; a two-finger scroll pans.
    const clickZoom = input.focus === "viewport" && mouseWheel(event as WheelEvent & { wheelDeltaY?: number });
    const intent: WheelIntent = clickZoom ? { kind: "zoom", factor: wheelZoomFactor(event.deltaY, event.deltaMode, "notch", desk.clientHeight), regime: "notch" } : wheelIntent(event, desk.clientHeight, regime);
    if (intent.kind === "zoom" && intent.regime === "notch" && !prefersReducedMotion()) {
      // A mouse-wheel notch glides (Survey, owner 2026-10-07); a trackpad pinch stays 1:1 with the fingers.
      event.preventDefault();
      const at = { clientX: event.clientX, clientY: event.clientY };
      const target = glideTarget() * intent.factor;
      glideTo(planMoves() ? target : clampZoom(target), at, "chase");
      return;
    }
    if (intent.kind === "zoom") stopGlide();
    if (planMoves()) {
      event.preventDefault();
      if (intent.kind === "zoom") {
        asGesture(() => zoomPlanAbout(vpCam.zoom * intent.factor, event));
        return;
      }
      const perIn = PX_PER_IN * camera.zoom;
      vpCam = panViewport(vpCam, -intent.dxPx / perIn, -intent.dyPx / perIn);
      applyViewportWorld();
      publish();
      return;
    }
    if (intent.kind === "pan") {
      if (scrollsByShift(event)) {
        // The browser would scroll this one sideways.
        event.preventDefault();
        desk.scrollBy({ left: intent.dxPx, top: intent.dyPx, behavior: "instant" });
        flash();
        return;
      }
      if (turnsPage(event, intent.dxPx, intent.dyPx)) return;
      // The sheet camera is the desk's own scroller, so a pan is native: the
      // browser scrolls both axes, Shift+wheel goes sideways. §7.5, AUDIT SC-6.
      flash();
      return;
    }
    event.preventDefault();
    const at = { clientX: event.clientX, clientY: event.clientY };
    asGesture(() => (prefersReducedMotion() ? zoomAbout(camera.zoom * intent.factor, at) : pinchSheet(intent.factor, at)));
  };
  /** Past the end of the Page a wheel turns to the next one (wheel-page.ts). Not with a line half drawn or a button down. */
  const turnsPage = (event: WheelEvent, dx: number, dy: number): boolean => {
    if (input.focus !== "sheet" || isPhoneViewport() || event.shiftKey || event.buttons !== 0 || document.body.hasAttribute("data-drafting")) return false;
    const drawn = paper?.getBoundingClientRect();
    if (!drawn) return false;
    const view = desk.getBoundingClientRect();
    const way = dy > 0 ? 1 : -1;
    // The Page's end clears the tool bar, and its top the Page tabs, before the wheel turns it.
    const hidden = way > 0 ? drawn.bottom - (view.top + desk.clientHeight - deskInset.bottom) : view.top + deskInset.down - drawn.top;
    const does = wheelPage(wheelPaging, { dx, dy, pixels: event.deltaMode === 0, at: event.timeStamp || performance.now(), hidden, more: sheetThatWay(way) });
    if (does === "scroll") return false;
    event.preventDefault();
    if (does === "turn") {
      pageTurn = { from: sheet.id, end: way > 0 ? "top" : "bottom", camera };
      stepSheet(way);
      // The turn itself took a while on a big Page: the rest of the swipe came in behind it.
      if (wheelPaging.lockUntil > 0 && event.deltaMode === 0 && Math.abs(event.deltaY) < 50) wheelPaging.lockUntil = Math.max(wheelPaging.lockUntil, performance.now() + 220);
    }
    return true;
  };
  desk.addEventListener("wheel", onDeskWheel, { passive: false });
  deskWheel = { desk, run: onDeskWheel };
  // Safari's trackpad pinch takes the wheel pinch's own steps (safari-pinch.ts).
  bindSafariPinch(desk, {
    busy: () => pinch.size > 0,
    zoom(factor, at) {
      stopGlide();
      if (planMoves()) asGesture(() => zoomPlanAbout(vpCam.zoom * factor, at));
      else asGesture(() => (prefersReducedMotion() ? zoomAbout(camera.zoom * factor, at) : pinchSheet(factor, at)));
    },
  });

  // §7.5 — pinch zooms about the pinch center.
  const pinch = new Map<number, { x: number; y: number }>();
  let pinchStart: { gap: number; zoom: number; center: { x: number; y: number } } | null = null;
  // Read before the tools and the menus take the first finger (two-fingers.ts).
  onTwoFingers(desk, {
    start(a, b) {
      // A second finger turns a one-finger pan into a pinch, as in Survey.
      ownPan?.end(null);
      ownPan = null;
      modeTaps.reset();
      pinch.set(0, a);
      pinch.set(1, b);
      pinchStart = { gap: pinchGap(pinch), zoom: planMoves() ? vpCam.zoom : camera.zoom, center: pinchCenter(pinch) };
    },
    move(a, b) {
      pinch.set(0, a);
      pinch.set(1, b);
      if (!pinchStart || pinchStart.gap <= 0) return;
      const center = pinchCenter(pinch);
      const pinchZoom = (pinchGap(pinch) / pinchStart.gap) * pinchStart.zoom;
      asGesture(() => zoomAbout(pinchZoom, { clientX: center.x, clientY: center.y }));
      // Two fingers that travel together pan with the zoom.
      const dx = center.x - pinchStart.center.x;
      const dy = center.y - pinchStart.center.y;
      pinchStart = { ...pinchStart, center };
      if (planMoves()) {
        const perIn = PX_PER_IN * camera.zoom;
        vpCam = panViewport(vpCam, dx / perIn, dy / perIn);
        asGesture(applyViewportWorld);
        publish();
      } else {
        desk.scrollLeft -= dx;
        desk.scrollTop -= dy;
        camera = { ...camera, scrollLeft: desk.scrollLeft, scrollTop: desk.scrollTop };
        rememberCamera(sheet.id, camera);
        publish();
      }
    },
    end() {
      pinch.clear();
      pinchStart = null;
    },
  });

  // The scale button names the Sheet's Drawing Scale. No cursor readout:
  // Isaiah does not want the pointer's position shown (2026-10-02).
  // Inside an added view it names that view's scale.
  statusFacts.set({ ...statusFacts.get(), scaleLabel: deskScaleLabel(sheet, input.document?.printPaper, input.focus === "viewport") });
  calibratePaper.paper = input.document?.printPaper === "ansiB" ? "half" : "arch-d";

  /** A finger that has already lifted cannot be captured; the pan still runs. */
  const capturePan = (pointerId: number): void => {
    try {
      desk.setPointerCapture(pointerId);
    } catch {
      // InvalidStateError: the pointer is no longer active.
    }
  };

  const startPan = (event: PointerEvent): void => {
    if (event.pointerType === "touch" && pinch.size >= 2) {
      return;
    }
    // AutoCAD and Visio: a drag with the wheel button pans wherever it starts,
    // over the plan, a Device or a Shape. It used to pan only from bare paper,
    // so over a plan (most of the Viewport) the wheel button did nothing.
    const wheelButton = event.button === 1 && event.pointerType === "mouse";
    const onDrawing = wheelButton && event.target instanceof Element && event.target.closest("[data-viewport], [data-notes-frame], [data-sheet-table]") !== null && event.target.closest(`[data-scroll-rails], .scroll-thumb, .calibrate-form, .schedule-dock, .canvas-menu, input, textarea, select, ${CHROME_SURFACES}`) === null;
    if (!onDrawing && (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement)) {
      return;
    }
    if (
      !onDrawing &&
      event.target instanceof Element &&
      event.target.closest(
        // A finger on a Device pans (critique 4, finding 4) unless Move armed
        // it; then it drags that Device and never the desk under it too.
        `${event.pointerType === "touch" ? "" : "[data-underlay], "}[data-device], [data-shape-id], [data-resize-handle], [data-cone-handle], [data-notes-frame], [data-sheet-table], [data-marker-id], [data-scroll-rails], .scroll-thumb, .calibrate-form, .schedule-dock, .canvas-menu, [data-viewport-empty], .viewport-file-btn, ${CHROME_SURFACES}`,
      )
    ) {
      return;
    }
    if (isDeviceDragOwning(event.pointerId)) {
      return;
    }
    if (event.pointerType === "touch" && event.target instanceof Element && isTouchMoveArmed(event.target.closest<HTMLElement>(".device-mark")?.dataset.deviceId)) {
      return;
    }
    // §7.4 — middle mouse or a finger here. Space and the Pan tool take the
    // press before anything under it (space-pan.ts). Right-drag is the context
    // menu, as in Visio, so button 2 is never a pan. AUDIT SC-5.
    const middle = event.button === 1;
    const allow = middle || event.pointerType === "touch" || event.pointerType === "pen";
    if (!allow) {
      return;
    }
    ownPan = beginPan(event);
    capturePan(event.pointerId);
    event.preventDefault();
  };

  /**
   * Survey's glide: a pan let go while the hand still moves coasts to rest
   * (pan-momentum.ts). In Viewport mode it moves the plan, as the drag did.
   */
  const planScroll = (): { left: number; top: number } => ({ left: -vpCam.xIn * camera.zoom * PX_PER_IN, top: -vpCam.yIn * camera.zoom * PX_PER_IN });
  const panGlide = createPanGlide({
    // Any other reason is a glide cut short by a new touch.
    onSettle: (reason) => panRests(!["settled", "external-scroll", "gone"].includes(reason)),
    alive: () => desk.isConnected,
    getScroll: () => (planMoves() ? planScroll() : { left: desk.scrollLeft, top: desk.scrollTop }),
    scrollBy: (dx, dy) => {
      if (planMoves()) {
        vpCam = panViewport(vpCam, -dx / camera.zoom / PX_PER_IN, -dy / camera.zoom / PX_PER_IN);
        applyViewportWorld();
        publish();
        return;
      }
      desk.scrollLeft += dx;
      desk.scrollTop += dy;
      flash();
    },
  });
  /**
   * Survey's Page Down and Page Up (PdfjsViewerContainer.jsx): one screen on, over
   * 250 ms, easing out. A second press goes on from where the first is headed. A
   * wheel, a press or a zoom stops it. In Viewport mode the plan moves in its
   * frame, no further than its own edge.
   */
  let pageGlide: { left: number; at: number; frame: number } | null = null;
  const stopPageGlide = (): void => {
    if (pageGlide) cancelAnimationFrame(pageGlide.frame);
    pageGlide = null;
  };
  const moveDown = (dy: number): void => {
    if (planMoves()) {
      vpCam = panViewport(vpCam, 0, -dy / camera.zoom / PX_PER_IN);
      applyViewportWorld();
      publish();
      return;
    }
    desk.scrollTop += dy;
    flash();
  };
  const pageBy = (direction: 1 | -1): boolean => {
    if (liveCardCamera()) return true;
    const plan = planMoves();
    const view = desk.getBoundingClientRect();
    const frame = plan ? viewportEl?.getBoundingClientRect() : null;
    const top = Math.max(view.top, frame?.top ?? view.top);
    const bottom = Math.min(view.top + desk.clientHeight, frame?.bottom ?? Infinity);
    const drawn = plan ? unionClientBounds(viewportEl?.querySelectorAll("[data-underlay], [data-shape-layer] [data-shape-id], [data-device-layer] .device-mark") ?? []) : (paper?.getBoundingClientRect() ?? null);
    if (!drawn) return plan;
    const ahead = pageGlide?.left ?? 0;
    // How much of the page is still out of sight that way, once the glide under way lands.
    const hidden = direction > 0 ? drawn.bottom - ahead - bottom : top - (drawn.top - ahead);
    if (hidden <= 1) return plan;
    const total = ahead + direction * Math.min(bottom - top, hidden);
    stopGlide();
    panGlide.cancel();
    stopPageGlide();
    if (prefersReducedMotion() || typeof requestAnimationFrame !== "function") {
      moveDown(total);
      return true;
    }
    const run: { left: number; at: number; frame: number } = { left: total, at: performance.now(), frame: 0 };
    const tick = (now: number): void => {
      if (pageGlide !== run || !desk.isConnected || glide) {
        if (pageGlide === run) pageGlide = null;
        return;
      }
      const u = Math.min(1, Math.max(0, (now - run.at) / 250));
      const left = total * (1 - easeOutCubic(u));
      moveDown(run.left - left);
      run.left = left;
      if (u < 1) run.frame = requestAnimationFrame(tick);
      else pageGlide = null;
    };
    pageGlide = run;
    run.frame = requestAnimationFrame(tick);
    return true;
  };
  // A wheel or a press on the page takes it from a fit still gliding, there and then.
  const leaveFitGlide = (): void => {
    if (!fitGlide) return;
    dropFitGlide();
    camera = { ...camera, fitted: false };
    applyCamera();
  };
  desk.addEventListener("wheel", leaveFitGlide, { capture: true, passive: true });
  desk.addEventListener("pointerdown", leaveFitGlide, { capture: true, passive: true });
  desk.addEventListener("wheel", stopPageGlide, { capture: true, passive: true });
  desk.addEventListener("pointerdown", stopPageGlide, { capture: true, passive: true });
  // A wheel or a new press takes the view from a glide.
  desk.addEventListener("wheel", () => panGlide.cancel(), { capture: true, passive: true });

  /** One pan from this press: the desk's scroll in Sheet mode, the plan in Viewport mode. */
  const beginPan = (event: PointerEvent): PanSession => {
    panGlide.cancel();
    const velocity = createPanVelocityTracker();
    velocity.start(event.clientX, event.clientY, panEventTime(event));
    const x0 = event.clientX;
    const y0 = event.clientY;
    // Viewport mode freezes the sheet: a drag-pan anywhere moves the plan, the
    // same camera the wheel moves in this mode.
    const plan = planMoves();
    const fromCam = vpCam;
    const fromLeft = desk.scrollLeft;
    const fromTop = desk.scrollTop;
    desk.classList.add("is-panning");
    // A finger that only taps is not a pan yet.
    if (event.pointerType === "mouse") panStarts();
    return {
      move: (moved) => {
        panStarts();
        velocity.move(moved.clientX, moved.clientY, panEventTime(moved));
        if (plan) {
          vpCam = panViewport(fromCam, (moved.clientX - x0) / camera.zoom / PX_PER_IN, (moved.clientY - y0) / camera.zoom / PX_PER_IN);
          applyViewportWorld();
          publish();
          return;
        }
        desk.scrollLeft = fromLeft - (moved.clientX - x0);
        desk.scrollTop = fromTop - (moved.clientY - y0);
        flash();
      },
      end: (released) => {
        desk.classList.remove("is-panning");
        // Only a real let-go glides; a cancel, a lost focus or a second finger stops dead.
        if (!released || !desk.isConnected) {
          panEnds(false);
          return;
        }
        const v = velocity.release(panEventTime(released));
        panGlide.start(v.vx, v.vy);
        panEnds(panGlide.running());
      },
    };
  };
  let ownPan: PanSession | null = null;
  registerDeskPan(desk, (event) => {
    capturePan(event.pointerId);
    return beginPan(event);
  });

  desk.addEventListener("pointerdown", startPan);
  // Middle-click on Windows otherwise starts the browser's own autoscroll.
  desk.addEventListener("auxclick", (event) => {
    if (event.button === 1) {
      event.preventDefault();
    }
  });
  desk.addEventListener("pointermove", (event) => {
    // The release can go missing: the button came up over another window.
    if (ownPan && event.pointerType === "mouse" && event.buttons === 0) {
      ownPan.end(null);
      ownPan = null;
      return;
    }
    ownPan?.move(event);
  });
  desk.addEventListener("pointerup", (event) => {
    ownPan?.end(event);
    ownPan = null;
  });
  desk.addEventListener("pointercancel", () => {
    ownPan?.end(null);
    ownPan = null;
  });

  // Survey ends an edit on a click on empty space outside what is being edited
  // (SVGAnnotationLayer `onRequestExitEdit`). Viewport mode does the same: a
  // click on the paper or the desk outside the frame leaves, beside Done and Esc.
  // A click, not a press: a drag that starts inside and ends outside, a pan and a
  // pinch all travel, and none of them leave. Title block mode has the same rule
  // in title-block-fields.ts, where its fields commit first.
  // Any press on the desk drops the Viewport frame's pick; a press on a Device
  // in Sheet mode picks it again (desk-tools.ts), so this runs first.
  desk.addEventListener("pointerdown", () => clearFramePick(), true);
  let leavePress: { id: number; x: number; y: number } | null = null;
  const insideFrame = (clientX: number, clientY: number): boolean => clickHitsViewport(desk, clientX, clientY);
  desk.addEventListener(
    "pointerdown",
    (event) => {
      leavePress = null;
      // A second finger is a pinch, never a click.
      if (event.pointerType === "touch" && pinch.size >= 1) {
        return;
      }
      if (input.focus !== "viewport" || event.button !== 0 || spacePanHeld() || !(event.target instanceof Element)) {
        return;
      }
      if (event.target.closest(`.tool-menu, .calibrate-form, .canvas-menu, .schedule-dock, [data-scroll-rails], .scroll-thumb, ${CHROME_SURFACES}`)) {
        return;
      }
      if (insideFrame(event.clientX, event.clientY) || event.target.closest("[data-viewport]")) {
        return;
      }
      if (currentDrawSession() || calibrate.session || input.pendingBlockId || input.pendingMarkerNoteId) {
        return;
      }
      leavePress = { id: event.pointerId, x: event.clientX, y: event.clientY };
    },
    true,
  );
  desk.addEventListener(
    "pointerup",
    (event) => {
      const press = leavePress;
      leavePress = null;
      if (!press || press.id !== event.pointerId || input.focus !== "viewport") {
        return;
      }
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 5 || insideFrame(event.clientX, event.clientY)) {
        return;
      }
      if (pinch.size > 1) {
        return;
      }
      input.onFocus("sheet");
    },
    true,
  );
  desk.addEventListener("pointercancel", () => {
    leavePress = null;
  }, true);

  // Capture phase so draw/select tools cannot eat the double-click that enters a mode.
  desk.addEventListener(
    "dblclick",
    (event) => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }
      if (target.closest(`.tool-menu, .calibrate-form, ${CHROME_SURFACES}`)) {
        return;
      }
      if (target.closest("[data-sheet-view]")) {
        return;
      }
      // A schedule placed on the Sheet opens its grid (interaction-rules section 3). It used to
      // fall through to the Viewport under it and enter Viewport mode.
      if (target.closest("[data-sheet-table]") && sheet.sheetTable && live.document && !target.closest("[data-sheet-table-handle]")) {
        event.preventDefault();
        event.stopPropagation();
        runPageGo({ kind: "schedule", schedule: sheet.sheetTable.kind }, { x: event.clientX, y: event.clientY }, { document: live.document, sheet });
        return;
      }
      if (target.closest("[data-title-block]")) {
        if (input.focus !== "titleBlock") {
          event.preventDefault();
          event.stopPropagation();
          input.onFocus("titleBlock");
        }
        return;
      }
      const inViewport =
        Boolean(target.closest("[data-viewport]")) || clickHitsViewport(desk, event.clientX, event.clientY);
      // One rule on every page Plot draws: a double-click opens the editor of
      // what is under the pointer (a closet box or column, a Typical's
      // detail, a panel board or door row, a schedule row, a cover line, a
      // Legend row). Found by the pointer, not the target: the plan's layers
      // sit over the sheet's drawing.
      const hit = live.document && isPatchingSheet(sheet) && !wasOpened(event) ? generatedHitAt(desk, event.clientX, event.clientY) : null;
      // A printed schedule cell takes typing right there, or says where its words come from (Isaiah, 2026-11-16:
      // the table slid up from below, with other columns). The title, a header or a band still opens the table.
      // G01's Enclosure and Board Schedules and an H Page's tables are drawn pictures whose rows had no hit of their
      // own (or a door's): a double-click there also went into the Viewport. Any printed cell is found here first.
      if (live.document && isPatchingSheet(sheet) && !wasOpened(event) && openPrintedCell(desk, live.document, sheet, event.clientX, event.clientY)) {
        event.preventDefault();
        event.stopPropagation();
        clearFramePick();
        return;
      }
      if (hit && live.document) {
        event.preventDefault();
        event.stopPropagation();
        // The first click of the pair picked the whole frame; the item opened is the pick now.
        clearFramePick();
        runPageGo(hit, { x: event.clientX, y: event.clientY }, { document: live.document, sheet });
        // And the double-click goes into the Viewport, as on a plan (Isaiah, 2026-10-22: the
        // plan's double-click said "Viewport", another page's said nothing): one rule on every
        // page, so zoom and pan work inside any Viewport. A pick on the page stays its own.
        // A cover line that comes from the title block opens that field in Title block mode
        // (page-go.ts): going into the Viewport here took the mode straight back.
        // The picture's place opens a file chooser and nothing else: the desk stays as it is under it.
        const opensTitleBlock = hit.kind === "field" && (hit.field.startsWith("tb:") || hit.field === COVER_PICTURE_FIELD);
        // A Drawing List row opens another Sheet: that Sheet opens as its tab would, not inside its Viewport.
        // A hit that opens a list, a panel field or a left pane does that and no more: going into the
        // Viewport behind the list was a second effect of one double-click (integrator's check of v298).
        const opensList = hit.kind === "field" || hit.kind === "pane";
        if (inViewport && input.focus !== "viewport" && !opensTitleBlock && !opensList && hit.kind !== "sheet") input.onFocus("viewport");
        return;
      }
      // A page Plot draws has no Devices to pick and no added views: its Viewport mode is the zoom and pan.
      if (inViewport && isPatchingSheet(sheet)) {
        if (input.focus !== "viewport") {
          event.preventDefault();
          event.stopPropagation();
          clearFramePick();
          input.onFocus("viewport");
        }
        return;
      }
      // A diagram he draws is a Visio page: a double-click edits the Shape's text (diagram-page.ts).
      if (inViewport && !isDiagramPage(sheet)) {
        const hit = viewUnder(event.clientX, event.clientY);
        if (input.focus !== "viewport" || (hit ?? null) !== liveViewportId()) {
          event.preventDefault();
          event.stopPropagation();
          // A double-click on a Device enters Viewport mode with that Device picked.
          const device = devicesAt(event.clientX, event.clientY)[0];
          // The view under the pointer is the one he works in (docs/ui/viewports/DESIGN.md).
          setLiveViewport(hit);
          input.onFocus("viewport");
          if (device) input.onSelectItems?.([{ kind: "device", id: device }]);
        } else if (live.document) {
          // Already in the plan: a double-click on a thing with no text of its own to type into
          // opens its properties, as AutoCAD's does (the attribute editor on a block, Quick
          // Properties on the rest). A Device's tag is Plot's to number, so the keys go to its
          // Location, the words he does type. A dimension's second press is in desk-tools.ts.
          // On the Tag's own words, Rayon's rule: type the Tag right there (tag-edit.ts).
          const tagged = tagAt(event.clientX, event.clientY);
          if (tagged) {
            event.preventDefault();
            event.stopPropagation();
            input.onSelectItems?.([{ kind: "device", id: tagged }]);
            if (!editDeviceTag(tagged)) focusPanel('[data-pp-edit="device-location"]');
            return;
          }
          const device = devicesAt(event.clientX, event.clientY)[0];
          if (device) {
            event.preventDefault();
            event.stopPropagation();
            input.onSelectItems?.([{ kind: "device", id: device }]);
            focusPanel('[data-pp-edit="device-location"]');
          }
        }
      }
    },
    true,
  );

  // Rayon, draw.io, Survey: any click on empty canvas clears the pick, the gray
  // desk off the paper included (feel audit 18). A click, not a press: a pan
  // or a marquee that starts there travels and keeps it.
  let clearPress: { id: number; x: number; y: number } | null = null;
  desk.addEventListener(
    "pointerdown",
    (event) => {
      clearPress = null;
      const target = event.target instanceof Element ? event.target : null;
      if (!target || event.button !== 0 || spacePanHeld() || input.focus !== "sheet" || pinch.size > 0) return;
      if (target.closest(`[data-viewport], [data-title-block], [data-notes-frame], [data-sheet-table], [data-sheet-view], [data-scroll-rails], .scroll-thumb, .calibrate-form, .canvas-menu, .schedule-dock, ${CHROME_SURFACES}`)) return;
      clearPress = { id: event.pointerId, x: event.clientX, y: event.clientY };
      // Survey: a box select may start in the page's margin or on the gray desk too. The plan owns the box
      // (desk-tools.ts), so it gets the same press. A finger pans.
      const plan = event.pointerType !== "touch" && (input.tool ?? "select") === "select" && !input.pendingBlockId && !input.pendingMarkerNoteId ? viewport : null;
      if (!plan?.isConnected) return;
      const press = clearPress;
      plan.dispatchEvent(
        samePress(event, new PointerEvent("pointerdown", { bubbles: true, cancelable: true, composed: true, pointerId: event.pointerId, pointerType: event.pointerType, isPrimary: event.isPrimary, clientX: event.clientX, clientY: event.clientY, shiftKey: event.shiftKey, altKey: event.altKey, ctrlKey: event.ctrlKey, metaKey: event.metaKey, button: 0, buttons: 1 })),
      );
      clearPress = press;
    },
    true,
  );
  desk.addEventListener("pointerup", (event) => {
    const press = clearPress;
    clearPress = null;
    if (!press || press.id !== event.pointerId || Math.hypot(event.clientX - press.x, event.clientY - press.y) > 4) return;
    if (live.document && live.document.selection.kind !== "none") {
      input.onSelectItems?.([]);
    }
  });

  // A finger gets no `dblclick`, so a double-tap enters the mode from two
  // pointerup events, Survey's doubleTapEditEntry rule. A second finger (a
  // pinch) breaks the pair (feel audit 15).
  desk.addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType !== "touch" || input.pendingBlockId) return;
      tapDown = pinch.size === 0 ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
      if (pinch.size > 0) modeTaps.reset();
    },
    true,
  );
  desk.addEventListener(
    "pointerup",
    (event) => {
      const down = tapDown;
      if (event.pointerType !== "touch" || !down || down.id !== event.pointerId) return;
      tapDown = null;
      const target = event.target instanceof Element ? event.target : null;
      const still = Math.hypot(event.clientX - down.x, event.clientY - down.y) <= DOUBLE_TAP_TOUCH_SLOP_PX;
      const key = !still || !target || target.closest(`[data-text-shape], [data-sheet-view], ${CHROME_SURFACES}`)
        ? null
        : target.closest("[data-title-block]")
          ? "titleBlock"
          : target.closest("[data-viewport]") || clickHitsViewport(desk, event.clientX, event.clientY)
            ? "viewport"
            : null;
      const pair = modeTaps.register({ key, x: event.clientX, y: event.clientY, t: event.timeStamp, pointerType: "touch" });
      if (pair.isDoubleTap && (pair.key === "viewport" || pair.key === "titleBlock") && input.focus !== pair.key) {
        const device = pair.key === "viewport" ? devicesAt(event.clientX, event.clientY)[0] : undefined;
        if (pair.key === "viewport") setLiveViewport(viewUnder(event.clientX, event.clientY));
        input.onFocus(pair.key);
        if (device) input.onSelectItems?.([{ kind: "device", id: device }]);
      }
    },
    true,
  );

  desk.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      // AutoCAD: Esc ends LINE or PLINE and what is already placed stays ("the
      // LINE command is terminated but the single segment you just created
      // remains"). So a run with enough points to stand is kept, as Enter keeps
      // it, and the command ends; one Undo takes it away. Less than that (one
      // point, an Arc's two of three) has nothing to keep and is thrown away.
      const kept = isDrawTool(input.tool ?? "select") ? finishStandingRun() : null;
      if (kept) {
        event.preventDefault();
        event.stopPropagation();
        input.onDraw?.(kept);
        input.onReleaseTool?.(true);
        return;
      }
      if (cancelDraw()) {
        event.preventDefault();
        // One Esc, one step back, for every tool: this press threw the points
        // away, so the window's handler must not also put the tool down. Line
        // and Dimension already worked this way; Polyline, Wall, Arc, Spline,
        // Callout, Pathway and Pen dropped the draft and the tool in one press.
        event.stopPropagation();
        const hint = input.root.querySelector(".desk-hint");
        if (hint) {
          hint.textContent = isDrawTool(input.tool ?? "select")
            ? drawHint(input.tool as DeskTool, 0)
            : pickHint(input.tool ?? "select", false);
        }
        // The command bar asks for the first point again (it still asked for the second).
        if (isDrawTool(input.tool ?? "select")) paintCommandPrompt(input.root, input.tool as DeskTool, 0);
        const overlay = input.root.querySelector<SVGSVGElement>("[data-draw-overlay]");
        if (overlay && input.sheet) {
          paintDrawOverlay(overlay, input.sheet, null, camera.zoom);
        }
        input.onDropPick?.();
        return;
      }
      if (input.pendingMarkerNoteId) {
        event.preventDefault();
        input.onPlaceMarker?.();
        return;
      }
      // Calibrate, two points or the length: the window's handler ends it, from here or from the Length field.
      if (calibrate.session) return;
      // Placing, or a tool still armed: this Esc stops that and the Viewport
      // keeps its zoom; the window's handler does it (round 7 review).
      if (input.pendingBlockId || (input.tool ?? "select") !== "select" || (input.focus === "viewport" && (pickedNow.get()?.kind ?? "none") !== "none")) {
        return;
      }
      if (input.focus !== "sheet") {
        event.preventDefault();
        input.onFocus("sheet");
      }
      return;
    }
    if (pressesButton(event)) return;
    if (event.key === "Enter" && !isTextEntryTarget(event.target) && isDrawTool(input.tool ?? "select") && trackingActive()) {
      // Enter ends TRACKING (the Distance field's Enter does the work), never the draw.
      event.preventDefault();
      event.stopPropagation();
      trackingEnterHook?.();
      return;
    }
    if (event.key === "Enter" && !isTextEntryTarget(event.target) && isDrawTool(input.tool ?? "select") && currentDrawSession()) {
      event.preventDefault();
      // This Enter finishes the draw. Once is back on Select by now, and the
      // window's Enter would read that as "run the last command again" and
      // arm the tool he just finished with.
      event.stopPropagation();
      const commit = finishDraw();
      if (commit) {
        input.onDraw?.(commit);
      }
      return;
    }
    // §7.5 and §11 — the whole keyboard zoom map.
    if (event.ctrlKey || event.metaKey) {
      // Each one stops here: the window's handler (main.ts) runs the same keys when the desk does not
      // hold them, and must not run them a second time.
      if (matchesShortcut(event, "fit-sheet")) {
        event.preventDefault();
        event.stopPropagation();
        api.apply("fit-sheet");
        return;
      }
      if (matchesShortcut(event, "fit-width")) {
        event.preventDefault();
        event.stopPropagation();
        api.apply("fit-width");
        return;
      }
      if (matchesShortcut(event, "fit-height")) {
        event.preventDefault();
        event.stopPropagation();
        api.apply("fit-height");
        return;
      }
      if (matchesShortcut(event, "zoom-in")) {
        event.preventDefault();
        event.stopPropagation();
        api.step(1);
        return;
      }
      if (matchesShortcut(event, "zoom-out")) {
        event.preventDefault();
        event.stopPropagation();
        api.step(-1);
        return;
      }
    }
    // A Note, a title block field or a Schedule cell types its own space.
    // Held, Space pans (space-pan.ts); main.ts keeps the page from scrolling.
  });

  // The hidden commit inputs, here and when Title block mode is entered in place.
  const bindTitleCommit = (scope: ParentNode): void => {
    scope.querySelectorAll<HTMLInputElement>("[data-tb-field]").forEach((field) => {
      const emit = (): void => {
        const name = field.dataset.tbField;
        if (name) {
          input.onField(name, field.value);
        }
      };
      field.addEventListener("input", emit);
      field.addEventListener("change", emit);
    });
    scope.querySelectorAll<HTMLInputElement>("[data-tb-rev-row]").forEach((field) => {
      const emit = (): void => {
        const row = Number(field.dataset.tbRevRow);
        const column = field.dataset.tbRevCol;
        if (Number.isInteger(row) && column) {
          input.onRevision(row, column, field.value);
        }
      };
      field.addEventListener("input", emit);
      field.addEventListener("change", emit);
    });
    scope.querySelector<HTMLButtonElement>("[data-tb-for-record]")?.addEventListener("click", () => {
      input.onForRecord(!sheet.titleBlock.forRecord);
    });
  };
  bindTitleCommit(input.root);

  bindUnderlay({
    root: input.root,
    desk,
    signal: lifetime.signal,
    get sheet() {
      return live.sheet;
    },
    // Read at event time: Viewport mode can switch on this same desk (switchDeskMode).
    get focus() {
      return input.focus;
    },
    zoom: () => camera.zoom,
    onPlaceUnderlay: input.onPlaceUnderlay,
    onNudgeUnderlay: input.onNudgeUnderlay,
    onCalibrate: input.onCalibrate,
    onCalibrateChange: () => input.onFocus(input.focus),
    onFocus: input.onFocus,
    onSelectDevice: input.onSelectDevice,
    pendingBlockId: input.pendingBlockId ?? null,
    onDropDevice: input.onDropDevice,
    tool: input.tool ?? "select",
    get document() {
      return live.document;
    },
    circleConstruction: input.circleConstruction ?? "radius",
    arcConstruction: input.arcConstruction ?? "3point",
    stroke: input.stroke ?? defaultStroke(),
    onDraw: input.onDraw,
    onBendShape: input.onBendShape,
    onSelectItems: input.onSelectItems,
    onSelectWindow: input.onSelectWindow,
    onSelectCrossing: input.onSelectCrossing,
    onSelectLasso: input.onSelectLasso,
    onEraseAt: input.onEraseAt,
    onPartialErase: input.onPartialErase,
    onTrimAt: input.onTrimAt,
    onEditShapeText: input.onEditShapeText,
    onDropShape: input.onDropShape,
    onResizeDevice: input.onResizeDevice,
    onCancelDeviceDrag: input.onCancelDeviceDrag,
    onTurnCamera: input.onTurnCamera,
    onEditPathway: input.onEditPathway,
    onResizeBlock: input.onResizeBlock,
    onResizeRatio: input.onResizeRatio,
    pendingMarkerNoteId: input.pendingMarkerNoteId ?? null,
    pendingMarkerPuff: input.pendingMarkerPuff ?? false,
    onDropMarker: input.onDropMarker,
    onSelectMarker: input.onSelectMarker,
  });

  // W3's two gesture routers. They bind `pointerdown` in the capture phase on the
  // Viewport and their moves and releases on `window`, so a drag survives leaving
  // the paper. `main.ts` repaints between renders, which throws the Viewport's own
  // listeners away with the DOM; the `window` ones have to be taken off by hand.
  const drawOverlay = desk.querySelector<SVGSVGElement>("[data-draw-overlay]");
  const pickOverlay = desk.querySelector<SVGSVGElement>("[data-pick-overlay]");
  const viewport = desk.querySelector<HTMLElement>("[data-viewport]");
  if (viewport) {
    gestureTeardowns = [
      bindDrawGestures({
        viewport,
        root: input.root,
        // Live, as the Wall tool reads it: a shape drawn is a patch now, not a
        // rebind, and the next one snaps to it (main.ts render).
        // Hidden by Show only these: no snap lands on it.
        get sheet() {
          return deskSheet(live.sheet);
        },
        zoom: () => camera.zoom,
        tool: input.tool ?? "select",
        get document() {
          return deskDocument(live.document ?? input.document, live.sheet.id);
        },
        circleConstruction: input.circleConstruction ?? "radius",
        arcConstruction: input.arcConstruction ?? "3point",
        stroke: input.stroke ?? defaultStroke(),
        overlay: drawOverlay,
        onDraw: input.onDraw,
        onReleaseTool: input.onReleaseTool,
        onDropPick: input.onDropPick,
      }),
      bindDeviceDrag({
        viewport,
        get selection() {
          return live.document?.selection ?? null;
        },
        sheetId: sheet.id,
        // Both cameras: in Viewport mode the plan may be zoomed inside the frame.
        zoom: () => camera.zoom * vpCam.zoom,
        // Devices move inside the Viewport and right on a plan's Page (diagram-page.ts picksOnPage).
        enabled: () => (input.focus === "viewport" || (input.focus === "sheet" && picksOnPage(live.sheet))) && (input.tool ?? "select") === "select" && !input.pendingBlockId && !input.pendingMarkerNoteId,
        locked: (id) => {
          if (isReadOnlyTab()) return true;
          const device = (live.document ?? input.document)?.devices.find((item) => item.id === id);
          return Boolean(device && isDeviceLocked(live.sheet.layerStates, device));
        },
        tagsLocked: () => isLayerLocked(live.sheet.layerStates, LAYER_TAGS),
        onMoveDevices: input.onMoveDevices,
        onMoveTag: input.onMoveTag,
        onTagDrop: input.onTagDrop,
        // The marks stop at the frame's edge while he drags, as the drop will (frame-hold.ts).
        hold: (ids, dxIn, dyIn) => {
          const boxes = (live.document ?? input.document)?.devices.filter((device) => ids.includes(device.id)).flatMap((device) => placedDeviceBox(device) ?? []);
          return holdDelta(boxes ?? [], dxIn, dyIn, reachOf(sheet));
        },
        onDragFrame: (ids, dxIn, dyIn, copy) => {
          const doc = live.document ?? input.document;
          if (doc) previewDeviceDrag({ document: doc, sheet: live.sheet, ids, dxIn, dyIn, copy, pxPerIn: PX_PER_IN, zoom: camera.zoom * vpCam.zoom });
        },
      }),
      bindShapeEditing({
        viewport,
        overlay: pickOverlay,
        // Hidden by Show only these: no marquee, pick or snap takes it.
        get sheet() {
          return deskSheet(live.sheet);
        },
        zoom: () => camera.zoom,
        tool: input.tool ?? "select",
        get document() {
          return deskDocument(live.document, live.sheet.id);
        },
        pendingPlacement: Boolean(input.pendingBlockId || input.pendingMarkerNoteId),
        onSelectItems: input.onSelectItems,
        onMoveShapes: input.onMoveShapes,
        onResizeShape: input.onResizeShape,
        onRotateShape: input.onRotateShape,
        onSetShapeEnd: input.onSetShapeEnd,
        onEditVertex: input.onEditVertex,
        onBendShape: (id, mid, policy) => input.onBendShape?.(id, mid, policy),
        onDeleteShapes: input.onDeleteShapes,
        onNudge: input.onNudge,
        onTransformPick: input.onTransformPick,
        onSetDevicePin: input.onSetDevicePin,
        onSetShapePin: input.onSetShapePin,
        onEditStart: input.onEditStart,
        onEditCancel: input.onEditCancel,
        onEditEnd: input.onEditEnd,
      }),
      bindWallGestures({
        viewport,
        overlay: drawOverlay,
        get sheet() {
          return live.sheet;
        },
        tool: input.tool ?? "select",
        pointFrom: (event) => viewportInchesFromClient(viewport, camera.zoom, event.clientX, event.clientY),
        zoom: () => layerZoomFor(sheet.id),
      }),
      bindHatchGestures({
        viewport,
        overlay: drawOverlay,
        get sheet() {
          return live.sheet;
        },
        tool: input.tool ?? "select",
        pointFrom: (event) => viewportInchesFromClient(viewport, camera.zoom, event.clientX, event.clientY),
      }),
      bindPlaceMarks({
        viewport,
        overlay: drawOverlay,
        get sheet() {
          return live.sheet;
        },
        tool: input.tool ?? "select",
        pointFrom: (event) => viewportInchesFromClient(viewport, camera.zoom, event.clientX, event.clientY),
      }),
    ];
  }

  bindSheetTable({
    root: input.root,
    paper,
    sheet,
    onMove: (xIn, yIn, size) => input.onMoveSheetTable?.(xIn, yIn, size),
  });
  bindSheetViews({
    root: input.root,
    paper,
    sheet,
    liveViewId: input.liveViewId,
    onMove: (viewId, xIn, yIn, size) => input.onMoveSheetView?.(viewId, xIn, yIn, size),
    onEnter: (viewId) => input.onEnterSheetView?.(viewId),
    onZoom: (viewId, zoom) => input.onZoomSheetView?.(viewId, zoom),
  });
  void paintSheetViewCrops(input.root, sheet);
  // Enlarged closet plans (G14): zoomed frames of the same plan.
  bindEnlargedPlans({ root: input.root, paper, sheet, document: () => live.document, closets: input.document?.closets ?? [] });
  const keyView = input.document ? planFurniture(input.document, sheet)?.keyView : undefined;
  void paintEnlargedPlans(input.root, sheet, keyView ? [keyView.vp] : []);
  // An edit that swaps a view's still picture leaves its floor plan out: it is painted, not in the markup. The view stood
  // blank after Underlay went to Color, until the next full paint.
  let repainting = false;
  const repaintViews = (): void => {
    if (repainting) return;
    repainting = true;
    queueMicrotask(() => {
      repainting = false;
      const now = currentLive?.sheet.id === sheet.id ? currentLive : null;
      const key = now?.document ? planFurniture(now.document, now.sheet)?.keyView : undefined;
      if (now && input.root.isConnected) void paintEnlargedPlans(input.root, now.sheet, key ? [key.vp] : []);
    });
  };
  for (const name of ["view-still-main", ...(sheet.enlargedPlans ?? []).map((_, index) => `view-still-${index}`)]) onSlotPatched(name, repaintViews, { desk: true });

  const notesFrameInput = (root: HTMLElement, onSheet: Sheet) => ({
    root,
    paper,
    sheet: onSheet,
    locked: Boolean(onSheet.notes && isLayerLocked(onSheet.layerStates, onSheet.notes.layerId)),
    onSelectNote: (noteId: string | null) => input.onSelectNote?.(noteId),
    onEditNote: (noteId: string, patch: { number?: number; text?: string }) => input.onEditNote?.(noteId, patch),
    onMoveNotes: (xIn: number, yIn: number) => input.onMoveNotes?.(xIn, yIn),
    onResizeNotes: (box: { xIn: number; yIn: number; widthIn: number; heightIn: number }) => input.onResizeNotes?.(box),
  });
  bindNotesFrame(notesFrameInput(input.root, sheet));
  // The notes frame is a paint slot, so the notes settling into the blankest corner
  // after a job opens is a patch, not a whole repaint that drops the focus. A patch
  // that swaps it binds the new frame against the Sheet that patch painted.
  onSlotPatched("notes", (root) => bindNotesFrame(notesFrameInput(root, currentLive?.sheet.id === sheet.id ? currentLive.sheet : sheet)), { desk: true });

  input.root.querySelector<HTMLButtonElement>("[data-add-notes]")?.addEventListener("click", () => {
    input.onAddNotes?.();
  });
  input.root.querySelector<HTMLButtonElement>("[data-add-note-item]")?.addEventListener("click", () => {
    input.onAddNoteItem?.();
  });
  input.root.querySelector<HTMLButtonElement>("[data-delete-note]")?.addEventListener("click", () => {
    input.onDeleteNote?.();
  });
  input.root.querySelector<HTMLButtonElement>("[data-place-marker]")?.addEventListener("click", () => {
    input.onPlaceMarker?.();
  });
  // The Notes list is a paint slot (a Sheet switch swaps it), so its two
  // bound controls are bound again whenever a patch swaps it.
  const bindNotesListControls = (root: ParentNode): void => {
    root.querySelector<HTMLInputElement>("[data-pending-puff]")?.addEventListener("change", (event) => {
      const field = event.currentTarget;
      if (field instanceof HTMLInputElement) {
        input.onPendingPuff?.(field.checked);
      }
    });
    root.querySelector<HTMLSelectElement>("[data-retarget-marker]")?.addEventListener("change", (event) => {
      const field = event.currentTarget;
      if (field instanceof HTMLSelectElement && field.value) {
        input.onRetargetMarker?.(field.value);
      }
    });
  };
  bindNotesListControls(input.root);
  onSlotPatched("notes-list", bindNotesListControls, { desk: true });
  input.root.querySelector<HTMLButtonElement>("[data-delete-marker]")?.addEventListener("click", () => {
    input.onDeleteMarker?.();
  });

  // Two addresses now: the sheet tab's menu on a laptop, the Sheets drawer on a
  // phone. Both write the same floor.
  input.root.querySelectorAll<HTMLInputElement>("[data-building-floor]").forEach((floor) => {
    floor.addEventListener("change", (event) => {
      const field = event.currentTarget;
      if (!(field instanceof HTMLInputElement)) {
        return;
      }
      input.onBuildingFloor?.(parseFloor(field.value) ?? Number.NaN);
    });
  });
  // The dock's own controls, bound again alone when only the dock slot is swapped.
  const bindDock = (root: ParentNode): void => {
    root.querySelector<HTMLButtonElement>("[data-delete-selected]")?.addEventListener("click", () => {
      input.onDeleteSelected?.();
    });
    root.querySelector<HTMLButtonElement>("[data-command-done]")?.addEventListener("click", () => {
      const commit = finishDraw();
      if (commit) {
        input.onDraw?.(commit);
        return;
      }
      resetDrawSession();
      input.onTool?.("select");
    });
    // TRACKING: a distance adds a point square from the last; Enter with nothing typed ends it there.
    const trackingEnter = (field: HTMLInputElement | null): void => {
      const repaintTracking = (): void => {
        const overlay = root.querySelector<SVGSVGElement>("[data-draw-overlay]");
        if (overlay && input.sheet) paintDrawOverlay(overlay, input.sheet, currentDrawSession(), layerZoomFor(input.sheet.id));
        paintCommandPrompt(input.root, input.tool ?? "polyline", currentDrawSession()?.points.length ?? 0);
        replayPointer();
      };
      const underlayTk = input.sheet?.viewport.underlay ?? null;
      if (field && field.value.trim() !== "") {
        const len = parseTypedLength(field.value, underlayTk ? (pageScaleOf(underlayTk)?.paperInPerWorldIn ?? null) : null);
        if (len !== null && trackingDistance(len, currentDrawSession()?.cursor ?? null)) field.value = "";
        else field.select();
        repaintTracking();
        return;
      }
      const at = endTracking() ? takeFromBase() : null;
      const done = at ? placeTypedPoint(0, 0, at) : null;
      if (done && done !== "placed") {
        input.onDraw?.(done);
        return;
      }
      repaintTracking();
    };
    trackingEnterHook = () => trackingEnter(root.querySelector<HTMLInputElement>("[data-command-distance]"));
    const distance = root.querySelector<HTMLInputElement>("[data-command-distance]");
    // While a length is typed, the rubber band shows it (draw-ui.ts setTypedPreview).
    const previewTyped = (): void => {
      if (!distance || !input.sheet) return;
      const underlay = input.sheet.viewport.underlay ?? null;
      const paperPerWorld = underlay ? (pageScaleOf(underlay)?.paperInPerWorldIn ?? null) : null;
      const raw = distance.value.trim();
      const span = raw === "" || /[,<@#]/.test(raw) || raw.startsWith(".") && /[a-z]/i.test(raw) ? null : parseTypedLength(raw, paperPerWorld);
      const angleRaw = root.querySelector<HTMLInputElement>("[data-command-angle]")?.value.trim() ?? "";
      setTypedPreview(span, angleRaw === "" ? null : Number(angleRaw));
      const overlay = root.querySelector<SVGSVGElement>("[data-draw-overlay]");
      if (overlay) paintDrawOverlay(overlay, input.sheet, currentDrawSession(), layerZoomFor(input.sheet.id));
    };
    distance?.addEventListener("input", previewTyped);
    root.querySelector<HTMLInputElement>("[data-command-angle]")?.addEventListener("input", previewTyped);
    distance?.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") {
        return;
      }
      event.preventDefault();
      // .x or .y: AutoCAD's point filters (snap-override.ts).
      if (typedPointFilter(distance.value)) {
        distance.value = "";
        return;
      }
      if (trackingActive()) {
        trackingEnter(distance);
        return;
      }
      const underlay = input.sheet?.viewport.underlay ?? null;
      const paperPerWorld = underlay ? (pageScaleOf(underlay)?.paperInPerWorldIn ?? null) : null;
      // A typed point (x,y  @x,y  distance<angle), as AutoCAD's Dynamic Input reads a next point.
      if (/[,<@#]/.test(distance.value)) {
        const typed = parseTypedPoint(distance.value, paperPerWorld);
        const hint = input.root.querySelector(".desk-hint");
        const tell = (text: string): void => {
          editHost.peek()?.say(text, "error");
          if (hint) hint.textContent = text;
        };
        // After FROM, the offset runs from its base point (snap-override.ts).
        const fromAt = typed?.kind === "relative" ? takeFromBase() : null;
        if (typed?.kind === "absolute") {
          // Plot keeps no fixed origin to measure #x,y from.
          tell("Type a point from the last one: x,y or distance<angle");
          distance.select();
          return;
        }
        const placed = typed?.kind === "relative" ? placeTypedPoint(typed.dx, typed.dy, fromAt) : null;
        if (!placed) {
          tell(typed ? "That point is where the last one is" : "Type x,y or distance<angle, from the last point");
          distance.select();
          return;
        }
        if (placed !== "placed") {
          input.onDraw?.(placed);
          return;
        }
        const overlay = root.querySelector<SVGSVGElement>("[data-draw-overlay]");
        if (overlay && input.sheet) paintDrawOverlay(overlay, input.sheet, currentDrawSession(), layerZoomFor(input.sheet.id));
        paintCommandPrompt(input.root, input.tool ?? "polyline", currentDrawSession()?.points.length ?? 0);
        distance.value = "";
        return;
      }
      const span = parseTypedLength(distance.value, paperPerWorld);
      if (span === null) {
        if (distance.value.trim() === "" && (input.tool === "wall" || input.tool === "polyline" || input.tool === "pathway")) {
          // Rayon: Enter with nothing typed validates the run so far.
          const done = finishDraw();
          if (done) {
            input.onDraw?.(done);
          }
          return;
        }
        distance.select();
        return;
      }
      const angleField = root.querySelector<HTMLInputElement>("[data-command-angle]");
      const typed = angleField && angleField.value.trim() !== "" ? Number(angleField.value) : null;
      // After FROM, a bare distance is its offset, from the base point toward the pointer.
      const fromAt = takeFromBase();
      if (fromAt) {
        const done = placeFromDistance(fromAt, span, typed);
        if (done && done !== "placed") {
          input.onDraw?.(done);
          return;
        }
        const overlay = root.querySelector<SVGSVGElement>("[data-draw-overlay]");
        if (overlay && input.sheet) paintDrawOverlay(overlay, input.sheet, currentDrawSession(), layerZoomFor(input.sheet.id));
        paintCommandPrompt(input.root, input.tool ?? "polyline", currentDrawSession()?.points.length ?? 0);
        distance.value = "";
        return;
      }
      const placed = currentDrawSession()?.points.length ?? 0;
      const commit = commitTypedSpan(span, typed);
      if (commit) {
        input.onDraw?.(commit);
      } else if ((input.tool === "wall" || (currentDrawSession()?.points.length ?? 0) !== placed) && input.sheet && isDrawTool(input.tool ?? "select")) {
        // A Wall run keeps going after a typed length, and a length typed on a
        // tracking guide places a point: show it, clear the field for the next.
        const overlay = root.querySelector<SVGSVGElement>("[data-draw-overlay]");
        if (overlay) {
          paintDrawOverlay(overlay, input.sheet, currentDrawSession(), layerZoomFor(input.sheet.id));
        }
        paintCommandPrompt(input.root, input.tool ?? "wall", currentDrawSession()?.points.length ?? 0);
        distance.value = "";
        // The angle was for that point only, as in AutoCAD: the next length runs toward the pointer again.
        if (angleField) angleField.value = "";
      }
    });
    enterFromAngle(root.querySelector<HTMLInputElement>("[data-command-angle]"), distance);
    // After Enter has used the length, the next point is drawn to the pointer again.
    distance?.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && distance.value.trim() === "") setTypedPreview(null, null);
    });
    root.querySelectorAll<HTMLButtonElement>("[data-desk-tool]").forEach((button) => {
      button.addEventListener("click", () => {
        const tool = button.dataset.deskTool;
        // A tool picked from the dock is the plain tool; Trace arms Polygon itself after this.
        takeTraceArming();
        // Line up's points are no Polyline: they go before the run below is looked at.
        if (isMatchMode()) resetDrawSession();
        setMatchMode(null);
        if (tool === "select" || tool === "pan" || tool === "erase" || tool === "trim" || tool === "offset" || tool === "fillet" || tool === "chamfer" || tool === "rotate" || tool === "move" || tool === "copy" || tool === "scale" || tool === "mirror" || tool === "array" || tool === "dimension" || tool === "measure" || tool === "opening" || tool === "zone" || tool === "hatch" || isPlaceTool(tool ?? "") || isDrawTool(tool ?? "")) {
          // What stands of a half drawn run is kept there, so nothing is thrown away here (takeDeskTool).
          input.onTool?.(tool as DeskTool);
        }
      });
    });
    root.querySelectorAll<HTMLButtonElement>("button[data-circle-construction]").forEach((button) => {
      button.addEventListener("click", () => {
        const value = button.dataset.circleConstruction;
        if (value === "box" || value === "radius" || value === "diameter" || value === "2point" || value === "3point") {
          resetDrawSession();
          input.onCircleConstruction?.(value);
        }
      });
    });
    root.querySelectorAll<HTMLSelectElement>("select[data-circle-construction]").forEach((field) => {
      field.addEventListener("change", () => {
        const value = field.value;
        if (value === "box" || value === "radius" || value === "diameter" || value === "2point" || value === "3point") {
          resetDrawSession();
          input.onCircleConstruction?.(value);
        }
      });
    });
    root.querySelectorAll<HTMLButtonElement>("button[data-arc-construction]").forEach((button) => {
      button.addEventListener("click", () => {
        const value = button.dataset.arcConstruction;
        if (value === "3point" || value === "cse") {
          resetDrawSession();
          input.onArcConstruction?.(value);
        }
      });
    });
    root.querySelectorAll<HTMLSelectElement>("select[data-arc-construction]").forEach((field) => {
      field.addEventListener("change", () => {
        const value = field.value;
        if (value === "3point" || value === "cse") {
          resetDrawSession();
          input.onArcConstruction?.(value);
        }
      });
    });
    root.querySelector<HTMLSelectElement>("[data-stroke-weight]")?.addEventListener("change", (event) => {
      const field = event.currentTarget;
      if (field instanceof HTMLSelectElement) {
        input.onStroke?.(defaultStroke({ ...(input.stroke ?? defaultStroke()), weightIn: Number(field.value) }));
      }
    });
    root.querySelector<HTMLSelectElement>("[data-stroke-dash]")?.addEventListener("change", (event) => {
      const field = event.currentTarget;
      if (field instanceof HTMLSelectElement) {
        input.onStroke?.(
          defaultStroke({
            ...(input.stroke ?? defaultStroke()),
            dash: field.value === "dash" ? [0.08, 0.05] : [],
          }),
        );
      }
    });
    root.querySelector<HTMLButtonElement>("[data-group-pick]")?.addEventListener("click", () => {
      input.onGroup?.();
    });
    root.querySelector<HTMLButtonElement>("[data-ungroup-pick]")?.addEventListener("click", () => {
      input.onUngroup?.();
    });
  };
  bindDock(input.root);
  dockBind = (root) => {
    bindDock(root);
    bindUnderlayFiles(root, input.onPlaceUnderlay);
    // A swap that took the focused control away (Search shut) hands the keys back to the desk.
    if (!document.activeElement || document.activeElement === document.body) focusDeskForKeys(desk);
  };
  const layersInput = {
    root: input.root,
    onHide: (layerId: string, hidden: boolean) => input.onLayerHide?.(layerId, hidden),
    onLock: (layerId: string, locked: boolean) => input.onLayerLock?.(layerId, locked),
    onRename: (layerId: string, name: string) => input.onLayerRename?.(layerId, name),
  };
  bindLayersPanel(layersInput);
  // The Layers list is a paint slot; a patch that swaps it binds its rows again.
  onSlotPatched("layers-list", (root) => bindLayersPanel({ ...layersInput, root }), { desk: true });

  // A cell or control in a split view pane keeps the keys (docs/ui/split-view/DESIGN.md).
  // So does a title block field he is typing in, on the Sheet or in the big copy (title-block-expand.ts).
  // So does the schedule's Find box: a hit on another Sheet opens that Sheet, and the next Enter
  // must find again (Excel's Find Next), not walk the grid a row down (hand walk 2026-11-10).
  // So does a closet's card: a choice made there redraws the whole desk, and the next arrow moved the plan (fault 75).
  // So does Find's field: a paint that landed just after Ctrl+F (the Viewport's own, on a slow machine) took the
  // keys back, so the words typed went to the plan and Esc never reached Find (PR 912).
  if (!document.activeElement?.closest(".split-host, .tb-expand, .title-strip.is-editing, [data-grid-find], [data-grid-filter-menu], [data-grid-note], .closet-card, .find-pop")) focusDeskForKeys(desk);
}

/** The bound desk's dock binder (bindDesk), for a patch that swaps the dock slot alone. */
let dockBind: ((root: ParentNode) => void) | null = null;

/** Bind a freshly swapped dock's controls to the desk already bound. False when no desk is bound. */
export function rebindDockControls(root: ParentNode): boolean {
  if (!dockBind) return false;
  dockBind(root);
  return true;
}

type PinchPoints = ReadonlyMap<number, { x: number; y: number }>;

function pinchGap(points: PinchPoints): number {
  const [a, b] = [...points.values()];
  if (!a || !b) {
    return 0;
  }
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function pinchCenter(points: PinchPoints): { x: number; y: number } {
  const [a, b] = [...points.values()];
  if (!a || !b) {
    return { x: 0, y: 0 };
  }
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function paperPixelSize(sheet: Sheet): { width: number; height: number } {
  return {
    width: sheet.template.paper.widthIn * PX_PER_IN,
    height: sheet.template.paper.heightIn * PX_PER_IN,
  };
}

/** The plan's own legend box, when its Show box is on, as the Issue prints it (plan-legend.ts). */
function planLegendHtml(document: PlotDocument, sheet: Sheet): string {
  const legend = planLegend(document, sheet);
  if (!legend) return "";
  const view = viewportBoxInches(sheet);
  const k = PX_PER_IN;
  const b = legend.box;
  return `<svg class="front-sheet plan-legend" data-plan-legend aria-hidden="true" style="position:absolute;inset:auto;left:${view.x * k}px;top:${view.y * k}px;pointer-events:none;overflow:visible${fadeCss(deskFade(LAYER_PLAN_LEGEND))}" width="${view.w * k}" height="${view.h * k}" viewBox="0 0 ${view.w} ${view.h}"><rect class="fs-paper" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}"/>${legend.items.map(frontItemSvg).join("")}</svg>`;
}

/** EDC's camera count box and Removed box, when their Layers show, as the Issue prints them (plan-boxes.ts). */
function planBoxesHtml(document: PlotDocument, sheet: Sheet): string {
  const boxes = planBoxes(document, sheet);
  if (boxes.length === 0) return "";
  const view = viewportBoxInches(sheet);
  const k = PX_PER_IN;
  const body = boxes.map((one) => `<g data-plan-box="${one.layerId}"${fadeAttr(deskFade(one.layerId))}><rect class="fs-paper" x="${one.box.x}" y="${one.box.y}" width="${one.box.w}" height="${one.box.h}"/>${one.items.map(frontItemSvg).join("")}</g>`).join("");
  return `<svg class="front-sheet plan-legend" data-plan-boxes aria-hidden="true" style="position:absolute;inset:auto;left:${view.x * k}px;top:${view.y * k}px;pointer-events:none;overflow:visible" width="${view.w * k}" height="${view.h * k}" viewBox="0 0 ${view.w} ${view.h}">${body}</svg>`;
}

/** The bar scale and key plan over the plan, as the Issue prints them (plan-furniture.ts). */
function planFurnitureHtml(document: PlotDocument, sheet: Sheet): string {
  const furniture = planFurniture(document, sheet);
  if (!furniture) return "";
  const view = viewportBoxInches(sheet);
  const k = PX_PER_IN;
  const item = generatedColumnSvg({ ...furniture, scale: 1, typicalId: "plan-furniture" });
  // The key plan's view of the floor sits under its lines (key-plan-view.ts).
  return `${furniture.keyView ? keyPictureHtml(sheet, furniture.keyView.vp, k) : ""}<svg class="plan-furniture" data-plan-furniture aria-hidden="true" style="position:absolute;left:${view.x * k}px;top:${view.y * k}px;pointer-events:none;overflow:visible" width="${view.w * k}" height="${view.h * k}" viewBox="0 0 ${view.w} ${view.h}">${item}</svg>`;
}
