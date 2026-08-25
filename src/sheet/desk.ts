import { isLayerHidden, isLayerLocked } from "../document/layers.ts";
import type { CalibrateDrawingScaleInput, PickItem, PlotDocument, ScaleApplyScope, ScalePoint, Sheet, Underlay } from "../document/model.ts";
import type { ArcConstruction, CircleConstruction, StrokeStyle } from "../document/shapes.ts";
import { defaultStroke } from "../document/shapes.ts";
import { formatDrawingScale, pageScaleOf, paperDistanceInches, parseWorldInches, resolveScalePages, underlayToViewport } from "../document/scale.ts";
import { PX_PER_IN, centerScroll, contentPointUnderPointer, fillZoom, fitZoom, nextWheelZoom, scrollToKeepContentPoint } from "./camera.ts";
import { clampViewportInches, clientToViewportInches } from "./drop-hit.ts";
import {
  CHROME_CLOSED,
  TOOL_OVERFLOW_MAX_WIDTH,
  renderDeskHudHtml,
  renderEmptyDeskActionsHtml,
  renderScheduleMenuHtml,
  renderSheetPickerHtml,
  renderSheetTabsHtml,
  type ChromeOpen,
} from "./chrome-ui.ts";
import { bindLayersPanel, renderLayersPanelHtml } from "./layers-panel.ts";
import {
  addDrawPoint,
  appendStreamPoint,
  cancelDraw,
  currentDrawSession,
  drawHint,
  ensureDrawSession,
  finishDraw,
  isClickDrawTool,
  isDrawTool,
  isStreamTool,
  paintDrawOverlay,
  renderDrawOverlayHtml,
  renderDrawToolsHtml,
  renderTextLayerHtml,
  resetDrawSession,
  resolveDrawPoint,
  type DrawCommit,
  type DeskTool,
} from "./draw-ui.ts";
import { bindNotesFrame, notesHint, renderMarkerLayerHtml, renderNotesFrameHtml, renderNotesToolsHtml } from "./notes.ts";
import {
  paintPickOverlay,
  pickHint,
  renderDeskToolsHtml,
  renderOverflowDeskToolsHtml,
  renderPickOverlayHtml,
  renderResizeHandlesHtml,
  renderShapeLayerHtml,
  selectionIsGrouped,
  selectionLabel,
} from "./select-ui.ts";
import { renderDeviceLayerHtml } from "./stencil.ts";
import { renderPatchingTableSvg } from "./patching-table.ts";
import { isPatchingSheet } from "../document/patching.ts";
import { paperSvg, titleBlockEditFields, titleStripHtml, viewportBoxInches, type DeskFocus } from "./title-block.ts";
import { STRIP_HEIGHT_IN, STRIP_INSET_Y_IN, STRIP_RIGHT_IN, STRIP_WIDTH_IN } from "./title-block-layout.ts";
import { imageUnderlaySrc, rasterPdfUnderlay } from "./underlay-raster.ts";
import { underlayPaintKey } from "./underlay-paint-key.ts";

export { underlayPaintKey } from "./underlay-paint-key.ts";

export type DeskCamera = {
  zoom: number;
  scrollLeft: number;
  scrollTop: number;
  fitted?: boolean;
};

type CalibrateSession = {
  sheetId: string;
  step: "a" | "b" | "length";
  a: ScalePoint | null;
  b: ScalePoint | null;
  length: string;
  applyKind: "thisPage" | "allPages" | "range";
  rangeFrom: string;
  rangeTo: string;
  error: string;
};

const cameras = new Map<string, DeskCamera>();
let calibrateSession: CalibrateSession | null = null;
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

export function renderDeskHtml(input: {
  document: PlotDocument;
  sheet: Sheet | null;
  focus: DeskFocus;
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
}): string {
  if (!input.sheet) {
    const chrome = input.chrome ?? CHROME_CLOSED;
    return `
      <div class="desk-stack">
        ${renderDeskHudHtml({
          hasProject: true,
          stencilOpen: chrome.stencil,
          sheetsHtml: renderSheetPickerHtml({
            document: input.document,
            selectedSheetId: null,
            open: chrome.sheets,
            newSheetFloor: input.newSheetFloor ?? 1,
            busy: input.busy ?? false,
          }),
          fileHtml: input.fileHtml ?? "",
          overflowHtml: renderScheduleMenuHtml({ scheduleView: input.document.scheduleView, open: chrome.schedules }),
          moreOpen: chrome.more,
          toast: input.toast,
        })}
        <div class="desk" data-desk="empty" tabindex="0">
          <div class="desk-pad">
            ${renderEmptyDeskActionsHtml("project")}
          </div>
        </div>
        ${renderSheetTabsHtml({
          document: input.document,
          selectedSheetId: null,
          busy: input.busy ?? false,
        })}
      </div>`;
  }

  const paper = input.sheet.template.paper;
  const paperW = paper.widthIn * PX_PER_IN;
  const paperH = paper.heightIn * PX_PER_IN;
  const editing = input.focus === "titleBlock";
  const view = viewportBoxInches(input.sheet);
  const pendingMarker = Boolean(input.pendingMarkerNoteId);
  const tool = input.tool ?? "select";
  const stroke = input.stroke ?? defaultStroke();
  const notesLine = notesHint({
    hasNotes: Boolean(input.sheet.notes),
    pendingMarker,
    focus: input.focus,
  });
  const drawLine = isDrawTool(tool) ? drawHint(tool, currentDrawSession()?.points.length ?? 0) : "";
  const focusHint = drawLine || (pendingMarker ? notesLine : "") || (tool === "select" ? "" : pickHint(tool, false));

  return `
    <div class="desk-stack">
    ${sheetToolsHtml({
      document: input.document,
      sheet: input.sheet,
      tool,
      selection: input.document.selection,
      pendingMarkerNoteId: input.pendingMarkerNoteId ?? null,
      pendingMarkerPuff: input.pendingMarkerPuff ?? false,
      circleConstruction: input.circleConstruction ?? "radius",
      arcConstruction: input.arcConstruction ?? "3point",
      stroke,
      chrome: input.chrome ?? CHROME_CLOSED,
      newSheetFloor: input.newSheetFloor ?? 1,
      busy: input.busy ?? false,
      fileHtml: input.fileHtml ?? "",
      toast: input.toast,
    })}
    <div class="desk" data-desk="sheet" data-sheet-id="${escapeAttr(input.sheet.id)}" data-focus="${input.focus}" data-tool="${tool}" tabindex="0">
      <div class="desk-space">
        <div class="paper-slot" style="width:${paperW}px;height:${paperH}px">
          <div class="paper" data-paper="true" style="width:${paperW}px;height:${paperH}px">
            ${paperSvg({ sheet: input.sheet, document: input.document, focus: input.focus })}
            <div class="viewport-hit ${input.focus === "viewport" ? "is-live" : ""} ${calibrateSession?.sheetId === input.sheet.id ? "is-calibrating" : ""} ${isPatchingSheet(input.sheet) ? "is-patching" : ""}" data-viewport="true" style="left:${view.x * PX_PER_IN}px;top:${view.y * PX_PER_IN}px;width:${view.w * PX_PER_IN}px;height:${view.h * PX_PER_IN}px">
              ${isPatchingSheet(input.sheet) ? renderPatchingTableSvg({ document: input.document, sheet: input.sheet }) : ""}
              <div class="underlay-host" data-underlay-host="true"></div>
              ${renderDeviceLayerHtml({
                document: input.document,
                sheetId: input.sheet.id,
                selectedDeviceId: input.selectedDeviceId ?? null,
                pxPerIn: PX_PER_IN,
              })}
              ${renderShapeLayerHtml({
                sheet: input.sheet,
                selection: input.document.selection,
                pxPerIn: PX_PER_IN,
                zoom: cameraFor(input.sheet.id).zoom,
              })}
              ${renderTextLayerHtml({
                sheet: input.sheet,
                selection: input.document.selection,
                pxPerIn: PX_PER_IN,
              })}
              ${renderMarkerLayerHtml({
                sheet: input.sheet,
                selection: input.document.selection,
                pxPerIn: PX_PER_IN,
              })}
              ${renderResizeHandlesHtml({
                document: input.document,
                sheet: input.sheet,
                pxPerIn: PX_PER_IN,
              })}
              ${renderPickOverlayHtml()}
              ${renderDrawOverlayHtml()}
              ${scaleOverlayHtml(input.sheet)}
            </div>
            ${
              input.sheet.notes
                ? renderNotesFrameHtml({
                    frame: input.sheet.notes,
                    markers: input.sheet.markers,
                    selection: input.document.selection,
                    pxPerIn: PX_PER_IN,
                    pendingMarker,
                    hidden: isLayerHidden(input.sheet.layerStates, input.sheet.notes.layerId),
                  })
                : ""
            }
            <div class="title-strip ${input.focus === "titleBlock" ? "is-editing" : ""}" data-title-block="true">
              ${titleStripHtml({ sheet: input.sheet, document: input.document })}
              ${editing ? `<div class="title-edit">${titleBlockEditFields({ sheet: input.sheet, document: input.document })}</div>` : ""}
            </div>
          </div>
        </div>
      </div>
    </div>
    ${!isPatchingSheet(input.sheet) ? viewportToolsHtml(input.sheet) : ""}
    <p class="desk-hint">${escapeAttr(focusHint)}</p>
    ${renderSheetTabsHtml({
      document: input.document,
      selectedSheetId: input.sheet.id,
      busy: input.busy ?? false,
    })}
    </div>`;
}

function sheetToolsHtml(input: {
  document: PlotDocument;
  sheet: Sheet;
  tool: DeskTool;
  selection: PlotDocument["selection"];
  pendingMarkerNoteId: string | null;
  pendingMarkerPuff: boolean;
  circleConstruction: CircleConstruction;
  arcConstruction: ArcConstruction;
  stroke: StrokeStyle;
  chrome: ChromeOpen;
  newSheetFloor: number;
  busy: boolean;
  fileHtml: string;
  toast?: string;
}): string {
  return renderDeskHudHtml({
    hasProject: true,
    stencilOpen: input.chrome.stencil,
    selectHtml: renderDeskToolsHtml({
      tool: input.tool,
      selectedLabel: selectionLabel(input.document),
      grouped: selectionIsGrouped(input.document),
      circle: input.circleConstruction,
      arc: input.arcConstruction,
      stroke: input.stroke,
      drawMenuOpen: input.chrome.draw,
    }),
    drawHtml: renderDrawToolsHtml({
      tool: input.tool,
      circle: input.circleConstruction,
      arc: input.arcConstruction,
      stroke: input.stroke,
      menuOpen: input.chrome.draw,
    }),
    notesHtml: renderNotesToolsHtml({
      sheet: input.sheet,
      selection: input.selection,
      pendingMarkerNoteId: input.pendingMarkerNoteId,
      pendingMarkerPuff: input.pendingMarkerPuff,
      menuOpen: input.chrome.notes,
    }),
    layersHtml: renderLayersPanelHtml({ document: input.document, sheet: input.sheet, open: input.chrome.layers }),
    sheetsHtml: renderSheetPickerHtml({
      document: input.document,
      selectedSheetId: input.sheet.id,
      open: input.chrome.sheets,
      newSheetFloor: input.newSheetFloor,
      busy: input.busy,
    }),
    fileHtml: input.fileHtml,
    overflowHtml: `${renderScheduleMenuHtml({ scheduleView: input.document.scheduleView, open: input.chrome.schedules })}
      ${renderOverflowDeskToolsHtml({
        tool: input.tool,
        selectedLabel: selectionLabel(input.document),
        grouped: selectionIsGrouped(input.document),
      })}
      <label class="floor-field">Floor
        <input data-building-floor type="number" min="1" step="1" inputmode="numeric" value="${input.sheet.buildingFloor}" />
      </label>
      <button type="button" class="secondary" data-duplicate-sheet ${isPatchingSheet(input.sheet) ? "disabled" : ""}>Duplicate</button>
      ${
        selectionLabel(input.document)
          ? `<div class="device-tools">
              <button type="button" data-delete-selected>Delete</button>
            </div>`
          : ""
      }`,
    moreOpen: input.chrome.more,
    morePressed: input.tool === "erase" || input.tool === "trim",
    toast: input.toast,
  });
}

function viewportToolsHtml(sheet: Sheet): string {
  const underlay = sheet.viewport.underlay;
  const label = underlay
    ? underlay.source.kind === "pdf"
      ? `${underlay.source.fileName} · page ${underlay.source.page} of ${underlay.source.pageCount}`
      : underlay.source.fileName
    : "Drop a PDF or image into the Viewport, or choose a file";
  const session = calibrateSession?.sheetId === sheet.id ? calibrateSession : null;
  const scale = underlay ? pageScaleOf(underlay) : null;
  const scaleChip =
    underlay && (scale?.label || sheet.viewport.drawingScale)
      ? `<p class="scale-chip" data-scale-chip>${escapeAttr(scale?.label ?? sheet.viewport.drawingScale ?? "None")}</p>`
      : `<p class="scale-chip is-none" data-scale-chip>Drawing Scale · None</p>`;
  return `
    <div class="viewport-tools">
      <label class="underlay-file">
        <input type="file" accept=".pdf,image/png,image/jpeg,image/jpg,image/gif,image/webp,image/bmp,.png,.jpg,.jpeg,.gif,.webp,.bmp" data-underlay-file />
        <span>${underlay ? "Replace Underlay" : "Place Underlay"}</span>
      </label>
      <button type="button" class="secondary" data-calibrate-start ${underlay ? "" : "disabled"} title="${underlay ? "Pick two points on the Underlay" : "Place an Underlay before you set Drawing Scale"}">Calibrate Drawing Scale</button>
      <p class="underlay-file-label" data-underlay-label>${escapeAttr(label)}</p>
      ${scaleChip}
      ${session ? calibrateFormHtml(sheet, session) : ""}
    </div>`;
}

function calibrateHint(sheet: Sheet): string {
  const session = calibrateSession?.sheetId === sheet.id ? calibrateSession : null;
  if (!session) {
    return sheet.viewport.underlay
      ? "Viewport · Drag the Underlay to nudge · Calibrate Drawing Scale · Esc returns to the Sheet"
      : "Viewport · Drop a PDF or image · Esc returns to the Sheet";
  }
  if (session.step === "a") {
    return "Calibrate · Click the first point on the Underlay · Esc cancels";
  }
  if (session.step === "b") {
    return "Calibrate · Click the second point · Esc cancels";
  }
  return "Calibrate · Type a length and choose which pages get this scale · Esc cancels";
}

function calibrateFormHtml(sheet: Sheet, session: CalibrateSession): string {
  const underlay = sheet.viewport.underlay;
  const pdf = underlay?.source.kind === "pdf";
  const pageCount = underlay?.source.pageCount ?? 1;
  const preview = scalePreview(session);
  return `
    <form class="calibrate-form" data-calibrate-form>
      <p class="calibrate-step">${
        session.step === "a"
          ? "Click the first point on the Underlay"
          : session.step === "b"
            ? "Click the second point"
            : "Type the real-world length between those points"
      }</p>
      ${
        session.step === "length"
          ? `<label class="calibrate-length">Length
              <input data-calibrate-length value="${escapeAttr(session.length)}" placeholder="20' or 10'-6&quot;" inputmode="text" autocomplete="off" />
            </label>
            <p class="calibrate-preview" data-calibrate-preview>${escapeAttr(preview)}</p>
            <fieldset class="calibrate-apply">
              <legend>Apply this scale to</legend>
              <label><input type="radio" name="calibrate-apply" data-calibrate-apply value="thisPage" ${session.applyKind === "thisPage" ? "checked" : ""} /> This page</label>
              <label><input type="radio" name="calibrate-apply" data-calibrate-apply value="allPages" ${session.applyKind === "allPages" ? "checked" : ""} /> All pages of this Underlay</label>
              <label class="calibrate-range">
                <input type="radio" name="calibrate-apply" data-calibrate-apply value="range" ${session.applyKind === "range" ? "checked" : ""} />
                Range
                <input data-calibrate-from inputmode="numeric" value="${escapeAttr(session.rangeFrom)}" aria-label="Range start" />
                <span>to</span>
                <input data-calibrate-to inputmode="numeric" value="${escapeAttr(session.rangeTo || String(pageCount))}" aria-label="Range end" />
              </label>
            </fieldset>
            <p class="calibrate-note">${
              pdf
                ? pageCount > 1
                  ? `This PDF has ${pageCount} pages. Plot still draws page ${underlay?.source.page ?? 1} in the Viewport; the other pages store the same calibration.`
                  : "This PDF is one page. A later page is stored on the document when the range or all-pages scope names it."
                : "Images have one page. All pages and a 1–1 range apply to this picture."
            }</p>`
          : ""
      }
      ${session.error ? `<p class="calibrate-error" data-calibrate-error>${escapeAttr(session.error)}</p>` : ""}
      <div class="calibrate-actions">
        ${session.step === "length" ? `<button type="submit" data-calibrate-apply-btn>Apply Drawing Scale</button>` : ""}
        <button type="button" class="secondary" data-calibrate-cancel>Cancel</button>
      </div>
    </form>`;
}

function scalePreview(session: CalibrateSession): string {
  if (!session.a || !session.b || session.length.trim().length === 0) {
    return "Drawing Scale preview appears after a length";
  }
  try {
    const world = parseWorldInches(session.length);
    const paper = paperDistanceInches(session.a, session.b);
    if (paper < 1e-4) {
      return "Those two points are the same place";
    }
    return `Will set Drawing Scale to ${formatDrawingScale(paper / world)}`;
  } catch (error) {
    return error instanceof Error ? error.message : "Type a length such as 20' or 10'-6\"";
  }
}

function scaleOverlayHtml(sheet: Sheet): string {
  const session = calibrateSession?.sheetId === sheet.id ? calibrateSession : null;
  const underlay = sheet.viewport.underlay;
  let a = session?.a ?? null;
  let b = session?.b ?? null;
  let label = session?.step === "length" ? session.length : "";
  if (!a && !b && underlay) {
    const stored = pageScaleOf(underlay);
    if (stored) {
      a = underlayToViewport(stored.a, underlay.placement);
      b = underlayToViewport(stored.b, underlay.placement);
      label = stored.label;
    }
  }
  if (!a && !b) {
    return `<svg class="calibrate-overlay" data-calibrate-overlay viewBox="0 0 1 1" aria-hidden="true"></svg>`;
  }
  const marks = [a, b]
    .filter((point): point is ScalePoint => point !== null)
    .map((point, index) => {
      const x = point.xIn * PX_PER_IN;
      const y = point.yIn * PX_PER_IN;
      return `<circle class="calibrate-point" data-point="${index === 0 ? "a" : "b"}" cx="${x}" cy="${y}" r="7" />`;
    })
    .join("");
  const line =
    a && b
      ? `<line class="calibrate-line" x1="${a.xIn * PX_PER_IN}" y1="${a.yIn * PX_PER_IN}" x2="${b.xIn * PX_PER_IN}" y2="${b.yIn * PX_PER_IN}" />`
      : "";
  const text =
    a && b && label
      ? `<text class="calibrate-label" x="${((a.xIn + b.xIn) / 2) * PX_PER_IN}" y="${((a.yIn + b.yIn) / 2) * PX_PER_IN - 10}">${escapeAttr(label)}</text>`
      : "";
  const view = viewportBoxInches(sheet);
  return `<svg class="calibrate-overlay" data-calibrate-overlay viewBox="0 0 ${view.w * PX_PER_IN} ${view.h * PX_PER_IN}" width="100%" height="100%" aria-hidden="true">${line}${marks}${text}</svg>`;
}

function readApplyScope(session: CalibrateSession): ScaleApplyScope {
  if (session.applyKind === "allPages") {
    return { kind: "allPages" };
  }
  if (session.applyKind === "range") {
    return { kind: "range", from: Number(session.rangeFrom), to: Number(session.rangeTo) };
  }
  return { kind: "thisPage" };
}

function startCalibrate(sheetId: string): void {
  calibrateSession = {
    sheetId,
    step: "a",
    a: null,
    b: null,
    length: "",
    applyKind: "thisPage",
    rangeFrom: "1",
    rangeTo: "1",
    error: "",
  };
}

function clearCalibrate(sheetId?: string): void {
  if (!sheetId || calibrateSession?.sheetId === sheetId) {
    calibrateSession = null;
  }
}

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function viewportInchesFromClient(
  viewport: HTMLElement,
  zoom: number,
  clientX: number,
  clientY: number,
  box?: { w: number; h: number },
): ScalePoint {
  const point = clientToViewportInches(viewport.getBoundingClientRect(), zoom, clientX, clientY);
  return box ? clampViewportInches(point, box) : point;
}

export function bindDesk(input: {
  root: HTMLElement;
  sheet: Sheet | null;
  focus: DeskFocus;
  onFocus: (focus: DeskFocus) => void;
  onField: (field: string, value: string) => void;
  onRevision: (row: number, column: string, value: string) => void;
  onForRecord: (value: boolean) => void;
  onPlaceUnderlay?: (file: File) => void;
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
  onBendShape?: (shapeId: string, mid: { xIn: number; yIn: number } | null) => void;
  onSelectItems?: (items: readonly PickItem[]) => void;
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
  onResizeDevice?: (deviceId: string, widthIn: number, heightIn: number) => void;
  onResizeBlock?: (blockId: string, widthIn: number, heightIn: number) => void;
  onResizeRatio?: (ratio: number) => void;
  onLayerHide?: (layerId: string, hidden: boolean) => void;
  onLayerLock?: (layerId: string, locked: boolean) => void;
  pendingMarkerNoteId?: string | null;
  pendingMarkerPuff?: boolean;
  onSelectNote?: (noteId: string | null) => void;
  onEditNote?: (noteId: string, patch: { number?: number; text?: string }) => void;
  onMoveNotes?: (xIn: number, yIn: number) => void;
  onResizeNotes?: (widthIn: number, heightIn: number) => void;
  onAddNotes?: () => void;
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
  const desk = input.root.querySelector<HTMLElement>("[data-desk]");
  if (!desk || !input.sheet) {
    return;
  }
  const sheet = input.sheet;
  const paperSlot = desk.querySelector<HTMLElement>(".paper-slot");
  const paper = desk.querySelector<HTMLElement>("[data-paper]");
  if (!paperSlot || !paper) {
    return;
  }

  let camera = cameraFor(sheet.id);
  let spaceHeld = false;
  let panning = false;
  let panX = 0;
  let panY = 0;
  let panScrollX = 0;
  let panScrollY = 0;

  const applyCamera = (): void => {
    paper.style.transform = `scale(${camera.zoom})`;
    paperSlot.style.width = `${sheet.template.paper.widthIn * PX_PER_IN * camera.zoom}px`;
    paperSlot.style.height = `${sheet.template.paper.heightIn * PX_PER_IN * camera.zoom}px`;
    desk.style.setProperty("--desk-zoom", String(camera.zoom));
    desk.scrollLeft = camera.scrollLeft;
    desk.scrollTop = camera.scrollTop;
    rememberCamera(sheet.id, camera);
  };

  const origin = (): { x: number; y: number } => ({
    x: paperSlot.offsetLeft,
    y: paperSlot.offsetTop,
  });

  const fitBox = (box: { x: number; y: number; w: number; h: number } | null): void => {
    const viewW = desk.clientWidth;
    const viewH = desk.clientHeight;
    const contentW = (box ? box.w : sheet.template.paper.widthIn) * PX_PER_IN;
    const contentH = (box ? box.h : sheet.template.paper.heightIn) * PX_PER_IN;
    const phone = typeof window !== "undefined" && window.innerWidth <= TOOL_OVERFLOW_MAX_WIDTH;
    const fillPaper = phone && !box;
    const zoom = fillPaper
      ? fillZoom({ contentHeight: contentH, viewHeight: viewH, padding: 16 })
      : fitZoom({
          contentWidth: contentW,
          contentHeight: contentH,
          viewWidth: viewW,
          viewHeight: viewH,
          padding: box ? 32 : 48,
        });
    const slotW = sheet.template.paper.widthIn * PX_PER_IN * zoom;
    const slotH = sheet.template.paper.heightIn * PX_PER_IN * zoom;
    paper.style.transform = `scale(${zoom})`;
    paperSlot.style.width = `${slotW}px`;
    paperSlot.style.height = `${slotH}px`;
    const placed = origin();
    const targetW = box ? box.w * PX_PER_IN * zoom : slotW;
    const targetH = box ? box.h * PX_PER_IN * zoom : slotH;
    const targetX = placed.x + (box ? box.x * PX_PER_IN * zoom : 0);
    const targetY = placed.y + (box ? box.y * PX_PER_IN * zoom : 0);
    const centered = centerScroll({
      contentWidth: targetW,
      contentHeight: targetH,
      viewWidth: viewW,
      viewHeight: viewH,
      originX: targetX,
      originY: targetY,
    });
    camera = {
      zoom,
      scrollLeft: fillPaper ? placed.x - 8 : centered.scrollLeft,
      scrollTop: centered.scrollTop,
      fitted: true,
    };
    applyCamera();
  };

  const fit = (mode: DeskFocus): void => {
    if (mode === "titleBlock") {
      fitBox({
        x: sheet.template.paper.widthIn - STRIP_RIGHT_IN - STRIP_HEIGHT_IN,
        y: STRIP_INSET_Y_IN,
        w: STRIP_HEIGHT_IN,
        h: STRIP_WIDTH_IN,
      });
      return;
    }
    if (isPatchingSheet(sheet) && (mode === "sheet" || mode === "viewport")) {
      fitBox({ x: 0.28, y: 0.22, w: 11.2, h: 7.1 });
      return;
    }
    if (mode === "viewport") {
      fitBox(viewportBoxInches(sheet));
      return;
    }
    fitBox(null);
  };

  const startCamera = (): void => {
    const ready = desk.clientWidth > 40 && desk.clientHeight > 40 && paperSlot.offsetLeft + paperSlot.offsetTop > 0;
    if (!ready) {
      requestAnimationFrame(startCamera);
      return;
    }
    const focusChanged = lastBoundFocus?.sheetId !== sheet.id || lastBoundFocus?.focus !== input.focus;
    const wantMarkerPlace = Boolean(input.pendingMarkerNoteId);
    const pendingChanged = lastBoundFocus?.pendingMarker !== wantMarkerPlace;
    lastBoundFocus = { sheetId: sheet.id, focus: input.focus, pendingMarker: wantMarkerPlace };
    if (wantMarkerPlace && (focusChanged || pendingChanged)) {
      fit("viewport");
    } else if (!focusChanged) {
      applyCamera();
    } else if (input.focus === "titleBlock" || input.focus === "viewport") {
      fit(input.focus);
    } else if (!camera.fitted && camera.zoom === 1 && camera.scrollLeft === 0 && camera.scrollTop === 0) {
      fit("sheet");
    } else {
      applyCamera();
    }
  };
  requestAnimationFrame(startCamera);

  desk.addEventListener("scroll", () => {
    camera = { ...camera, scrollLeft: desk.scrollLeft, scrollTop: desk.scrollTop };
    rememberCamera(sheet.id, camera);
  });

  desk.addEventListener(
    "wheel",
    (event) => {
      if (!event.ctrlKey && !event.metaKey) {
        return;
      }
      event.preventDefault();
      const rect = desk.getBoundingClientRect();
      const pointerX = event.clientX - rect.left;
      const pointerY = event.clientY - rect.top;
      const placed = origin();
      const content = contentPointUnderPointer({
        pointerX,
        pointerY,
        scrollLeft: desk.scrollLeft,
        scrollTop: desk.scrollTop,
        originX: placed.x,
        originY: placed.y,
        zoom: camera.zoom,
      });
      const zoom = nextWheelZoom(camera.zoom, event.deltaY);
      paper.style.transform = `scale(${zoom})`;
      paperSlot.style.width = `${sheet.template.paper.widthIn * PX_PER_IN * zoom}px`;
      paperSlot.style.height = `${sheet.template.paper.heightIn * PX_PER_IN * zoom}px`;
      const nextOrigin = origin();
      const nextScroll = scrollToKeepContentPoint({
        contentX: content.x,
        contentY: content.y,
        pointerX,
        pointerY,
        originX: nextOrigin.x,
        originY: nextOrigin.y,
        zoom,
      });
      camera = { zoom, scrollLeft: nextScroll.scrollLeft, scrollTop: nextScroll.scrollTop, fitted: true };
      applyCamera();
    },
    { passive: false },
  );

  const startPan = (event: PointerEvent): void => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) {
      return;
    }
    if (event.target instanceof Element && event.target.closest("[data-underlay], [data-device], [data-shape-id], [data-resize-handle], [data-notes-frame], [data-marker-id], .viewport-tools, .calibrate-form, .sheet-tools, .layers-panel, .popover, .tool-menu, .schedule-dock, .context-menu")) {
      return;
    }
    const allow = spaceHeld || event.pointerType === "touch" || event.pointerType === "pen";
    if (!allow) {
      return;
    }
    panning = true;
    panX = event.clientX;
    panY = event.clientY;
    panScrollX = desk.scrollLeft;
    panScrollY = desk.scrollTop;
    desk.classList.add("is-panning");
    desk.setPointerCapture(event.pointerId);
    event.preventDefault();
  };

  desk.addEventListener("pointerdown", startPan);
  desk.addEventListener("pointermove", (event) => {
    if (!panning) {
      return;
    }
    desk.scrollLeft = panScrollX - (event.clientX - panX);
    desk.scrollTop = panScrollY - (event.clientY - panY);
  });
  const endPan = (): void => {
    panning = false;
    desk.classList.remove("is-panning");
  };
  desk.addEventListener("pointerup", endPan);
  desk.addEventListener("pointercancel", endPan);

  // Capture phase so draw/select tools cannot eat the double-click that enters a mode.
  desk.addEventListener(
    "dblclick",
    (event) => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }
      if (target.closest(".sheet-tools, .viewport-tools, .layers-panel, .popover, .tool-menu, .dialog, .calibrate-form")) {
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
      if (target.closest("[data-viewport]")) {
        if (input.focus !== "viewport") {
          event.preventDefault();
          event.stopPropagation();
          input.onFocus("viewport");
        }
      }
    },
    true,
  );

  desk.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (cancelDraw()) {
        event.preventDefault();
        const hint = input.root.querySelector(".desk-hint");
        if (hint) {
          hint.textContent = isDrawTool(input.tool ?? "select")
            ? drawHint(input.tool as DeskTool, 0)
            : pickHint(input.tool ?? "select", false);
        }
        const overlay = input.root.querySelector<SVGSVGElement>("[data-draw-overlay]");
        if (overlay && input.sheet) {
          paintDrawOverlay(overlay, input.sheet, null, camera.zoom);
        }
        return;
      }
      if (input.pendingMarkerNoteId) {
        event.preventDefault();
        input.onPlaceMarker?.();
        return;
      }
      if (calibrateSession?.sheetId === sheet.id) {
        event.preventDefault();
        clearCalibrate(sheet.id);
        input.onFocus("viewport");
        return;
      }
      if (input.focus !== "sheet") {
        event.preventDefault();
        input.onFocus("sheet");
      }
      return;
    }
    if (event.key === "Enter" && isDrawTool(input.tool ?? "select") && currentDrawSession()) {
      event.preventDefault();
      const commit = finishDraw();
      if (commit) {
        input.onDraw?.(commit);
      }
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key === "0") {
      event.preventDefault();
      fit(input.focus === "viewport" ? "viewport" : "sheet");
      return;
    }
    if (event.code === "Space" && !(event.target instanceof HTMLInputElement)) {
      spaceHeld = true;
      desk.classList.add("space-pan");
      event.preventDefault();
    }
  });
  desk.addEventListener("keyup", (event) => {
    if (event.code === "Space") {
      spaceHeld = false;
      desk.classList.remove("space-pan");
    }
  });

  input.root.querySelectorAll<HTMLInputElement>("[data-tb-field]").forEach((field) => {
    const emit = (): void => {
      const name = field.dataset.tbField;
      if (name) {
        input.onField(name, field.value);
      }
    };
    field.addEventListener("input", emit);
    field.addEventListener("change", emit);
  });
  input.root.querySelectorAll<HTMLInputElement>("[data-tb-rev-row]").forEach((field) => {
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
  input.root.querySelector<HTMLButtonElement>("[data-tb-for-record]")?.addEventListener("click", () => {
    input.onForRecord(!sheet.titleBlock.forRecord);
  });

  bindUnderlay({
    root: input.root,
    desk,
    sheet,
    focus: input.focus,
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
    document: input.document,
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
    onResizeBlock: input.onResizeBlock,
    onResizeRatio: input.onResizeRatio,
    pendingMarkerNoteId: input.pendingMarkerNoteId ?? null,
    pendingMarkerPuff: input.pendingMarkerPuff ?? false,
    onDropMarker: input.onDropMarker,
    onSelectMarker: input.onSelectMarker,
  });

  bindNotesFrame({
    root: input.root,
    paper,
    sheet,
    locked: Boolean(sheet.notes && isLayerLocked(sheet.layerStates, sheet.notes.layerId)),
    onSelectNote: (noteId) => input.onSelectNote?.(noteId),
    onEditNote: (noteId, patch) => input.onEditNote?.(noteId, patch),
    onMoveNotes: (xIn, yIn) => input.onMoveNotes?.(xIn, yIn),
    onResizeNotes: (widthIn, heightIn) => input.onResizeNotes?.(widthIn, heightIn),
  });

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
  input.root.querySelector<HTMLInputElement>("[data-pending-puff]")?.addEventListener("change", (event) => {
    const field = event.currentTarget;
    if (field instanceof HTMLInputElement) {
      input.onPendingPuff?.(field.checked);
    }
  });
  input.root.querySelector<HTMLSelectElement>("[data-retarget-marker]")?.addEventListener("change", (event) => {
    const field = event.currentTarget;
    if (field instanceof HTMLSelectElement && field.value) {
      input.onRetargetMarker?.(field.value);
    }
  });
  input.root.querySelector<HTMLButtonElement>("[data-delete-marker]")?.addEventListener("click", () => {
    input.onDeleteMarker?.();
  });

  input.root.querySelector<HTMLInputElement>("[data-building-floor]")?.addEventListener("change", (event) => {
    const field = event.currentTarget;
    if (!(field instanceof HTMLInputElement)) {
      return;
    }
    input.onBuildingFloor?.(Number(field.value));
  });
  input.root.querySelector<HTMLButtonElement>("[data-delete-selected]")?.addEventListener("click", () => {
    input.onDeleteSelected?.();
  });
  input.root.querySelectorAll<HTMLButtonElement>("[data-desk-tool]").forEach((button) => {
    button.addEventListener("click", () => {
      const tool = button.dataset.deskTool;
      if (tool === "select" || tool === "erase" || tool === "trim" || isDrawTool(tool ?? "")) {
        if (tool !== input.tool) {
          resetDrawSession();
        }
        input.onTool?.(tool as DeskTool);
      }
    });
  });
  input.root.querySelectorAll<HTMLButtonElement>("button[data-circle-construction]").forEach((button) => {
    button.addEventListener("click", () => {
      const value = button.dataset.circleConstruction;
      if (value === "radius" || value === "diameter" || value === "2point" || value === "3point") {
        resetDrawSession();
        input.onCircleConstruction?.(value);
      }
    });
  });
  input.root.querySelectorAll<HTMLSelectElement>("select[data-circle-construction]").forEach((field) => {
    field.addEventListener("change", () => {
      const value = field.value;
      if (value === "radius" || value === "diameter" || value === "2point" || value === "3point") {
        resetDrawSession();
        input.onCircleConstruction?.(value);
      }
    });
  });
  input.root.querySelectorAll<HTMLButtonElement>("button[data-arc-construction]").forEach((button) => {
    button.addEventListener("click", () => {
      const value = button.dataset.arcConstruction;
      if (value === "3point" || value === "cse") {
        resetDrawSession();
        input.onArcConstruction?.(value);
      }
    });
  });
  input.root.querySelectorAll<HTMLSelectElement>("select[data-arc-construction]").forEach((field) => {
    field.addEventListener("change", () => {
      const value = field.value;
      if (value === "3point" || value === "cse") {
        resetDrawSession();
        input.onArcConstruction?.(value);
      }
    });
  });
  input.root.querySelector<HTMLSelectElement>("[data-stroke-weight]")?.addEventListener("change", (event) => {
    const field = event.currentTarget;
    if (field instanceof HTMLSelectElement) {
      input.onStroke?.(defaultStroke({ ...(input.stroke ?? defaultStroke()), weightIn: Number(field.value) }));
    }
  });
  input.root.querySelector<HTMLSelectElement>("[data-stroke-dash]")?.addEventListener("change", (event) => {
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
  input.root.querySelector<HTMLButtonElement>("[data-group-pick]")?.addEventListener("click", () => {
    input.onGroup?.();
  });
  input.root.querySelector<HTMLButtonElement>("[data-ungroup-pick]")?.addEventListener("click", () => {
    input.onUngroup?.();
  });
  bindLayersPanel({
    root: input.root,
    onHide: (layerId, hidden) => input.onLayerHide?.(layerId, hidden),
    onLock: (layerId, locked) => input.onLayerLock?.(layerId, locked),
  });

  desk.focus({ preventScroll: true });
}

function bindUnderlay(input: {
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
      if (!(field instanceof HTMLInputElement) || !calibrateSession || calibrateSession.sheetId !== input.sheet.id) {
        return;
      }
      calibrateSession.length = field.value;
      calibrateSession.error = "";
      const preview = input.root.querySelector("[data-calibrate-preview]");
      if (preview) {
        preview.textContent = scalePreview(calibrateSession);
      }
      input.root.querySelector("[data-calibrate-error]")?.remove();
    });
    input.root.querySelectorAll<HTMLInputElement>("[data-calibrate-apply]").forEach((radio) => {
      radio.addEventListener("change", () => {
        if (!calibrateSession || calibrateSession.sheetId !== input.sheet.id) {
          return;
        }
        if (radio.value === "thisPage" || radio.value === "allPages" || radio.value === "range") {
          calibrateSession.applyKind = radio.value;
        }
      });
    });
    input.root.querySelector<HTMLInputElement>("[data-calibrate-from]")?.addEventListener("input", (event) => {
      if (calibrateSession && event.currentTarget instanceof HTMLInputElement) {
        calibrateSession.rangeFrom = event.currentTarget.value;
      }
    });
    input.root.querySelector<HTMLInputElement>("[data-calibrate-to]")?.addEventListener("input", (event) => {
      if (calibrateSession && event.currentTarget instanceof HTMLInputElement) {
        calibrateSession.rangeTo = event.currentTarget.value;
      }
    });
    input.root.querySelector<HTMLFormElement>("[data-calibrate-form]")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const session = calibrateSession;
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
    if (calibrateSession) {
      calibrateSession.rangeTo = String(count);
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
    if (hint && isDrawTool(tool) && !calibrateSession) {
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
    if (hint && !calibrateSession) {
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
    const liveCalibrate = calibrateSession?.sheetId === input.sheet.id ? calibrateSession : null;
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
      !calibrateSession &&
      !isDrawTool(tool)
    ) {
      bending = { shapeId: bendHit.getAttribute("data-bend-handle")! };
      viewport.setPointerCapture(event.pointerId);
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (isStreamTool(tool) && !calibrateSession && !input.pendingBlockId && !input.pendingMarkerNoteId) {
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
    if (isClickDrawTool(tool) && !calibrateSession && !input.pendingBlockId && !input.pendingMarkerNoteId) {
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
      !calibrateSession &&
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
      !calibrateSession &&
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
    if (input.pendingBlockId && input.onDropDevice && !calibrateSession) {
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
    if (input.pendingMarkerNoteId && input.onDropMarker && !calibrateSession) {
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
    if (!calibrateSession && (input.tool ?? "select") === "select") {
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
    const session = calibrateSession?.sheetId === input.sheet.id ? calibrateSession : null;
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
      if (form && calibrateSession) {
        form.outerHTML = calibrateFormHtml(input.sheet, calibrateSession);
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
    if (streaming && isStreamTool(tool) && !calibrateSession) {
      appendStreamPoint(pointFromEvent(event));
      refreshDraw();
      return;
    }
    if (eraseSwipe) {
      eraseSwipe = [...eraseSwipe, pointFromEvent(event)];
      return;
    }
    if (isClickDrawTool(tool) && !calibrateSession) {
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
        if (travel > 0.08 || path.length > 4) {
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

export function paperPixelSize(sheet: Sheet): { width: number; height: number } {
  return {
    width: sheet.template.paper.widthIn * PX_PER_IN,
    height: sheet.template.paper.heightIn * PX_PER_IN,
  };
}
