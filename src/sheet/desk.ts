import { isLayerHidden, isLayerLocked } from "../document/layers.ts";
import type { CalibrateDrawingScaleInput, PickItem, PlotDocument, ScalePoint, Sheet } from "../document/model.ts";
import type { ArcConstruction, CircleConstruction, StrokeStyle } from "../document/shapes.ts";
import { defaultStroke } from "../document/shapes.ts";
import { PX_PER_IN, centerScroll, contentPointUnderPointer, fillZoom, fitZoom, nextWheelZoom, scrollToKeepContentPoint } from "./camera.ts";
import { clearCalibrate, isCalibrating, scaleOverlayHtml } from "./calibrate-ui.ts";
import { bindUnderlay } from "./desk-tools.ts";
import { renderFrameHtml } from "../shell/layout.ts";
import { renderLegacyDeskHintHtml, renderLegacyToolPillHtml, renderLegacyViewportToolsHtml } from "../shell/legacy-chrome.ts";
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
import { bindLayersPanel } from "./layers-panel.ts";
import {
  cancelDraw,
  currentDrawSession,
  drawHint,
  finishDraw,
  isDrawTool,
  resetDrawSession,
  paintDrawOverlay,
  renderDrawOverlayHtml,
  renderTextLayerHtml,
  type DrawCommit,
  type DeskTool,
} from "./draw-ui.ts";
import { bindNotesFrame, notesHint, renderMarkerLayerHtml, renderNotesFrameHtml } from "./notes.ts";
import { pickHint, renderPickOverlayHtml, renderResizeHandlesHtml, renderShapeLayerHtml } from "./select-ui.ts";
import { renderDeviceLayerHtml } from "./stencil.ts";
import { renderPatchingTableSvg } from "./patching-table.ts";
import { isPatchingSheet } from "../document/patching.ts";
import { paperSvg, titleBlockEditFields, titleStripHtml, viewportBoxInches, type DeskFocus } from "./title-block.ts";
import { STRIP_HEIGHT_IN, STRIP_INSET_Y_IN, STRIP_RIGHT_IN, STRIP_WIDTH_IN } from "./title-block-layout.ts";
import { titleBlockCameraPolicy } from "./title-block-camera.ts";
export { underlayPaintKey } from "./underlay-paint-key.ts";
export { stashUnderlayGraphic } from "./desk-tools.ts";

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
    return renderFrameHtml({
      "title-bar": renderDeskHudHtml({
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
      }),
      desk: `
        <div class="desk" data-desk="empty" tabindex="0">
          <div class="desk-pad">
            ${renderEmptyDeskActionsHtml("project")}
          </div>
        </div>`,
      "status-strip": renderSheetTabsHtml({
        document: input.document,
        selectedSheetId: null,
        busy: input.busy ?? false,
      }),
    });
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

  const titleBar = renderLegacyToolPillHtml({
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
  });

  const deskRegion = `
    <div class="desk" data-desk="sheet" data-sheet-id="${escapeAttr(input.sheet.id)}" data-focus="${input.focus}" data-tool="${tool}" tabindex="0">
      <div class="desk-space">
        <div class="paper-slot" style="width:${paperW}px;height:${paperH}px">
          <div class="paper" data-paper="true" style="width:${paperW}px;height:${paperH}px">
            ${paperSvg({ sheet: input.sheet, document: input.document, focus: input.focus })}
            <div class="viewport-hit ${input.focus === "viewport" ? "is-live" : ""} ${isCalibrating(input.sheet.id) ? "is-calibrating" : ""} ${isPatchingSheet(input.sheet) ? "is-patching" : ""}" data-viewport="true" style="left:${view.x * PX_PER_IN}px;top:${view.y * PX_PER_IN}px;width:${view.w * PX_PER_IN}px;height:${view.h * PX_PER_IN}px">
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
    ${!isPatchingSheet(input.sheet) ? renderLegacyViewportToolsHtml(input.sheet) : ""}
    ${renderLegacyDeskHintHtml(focusHint)}`;

  return renderFrameHtml({
    "title-bar": titleBar,
    desk: deskRegion,
    "status-strip": renderSheetTabsHtml({
      document: input.document,
      selectedSheetId: input.sheet.id,
      busy: input.busy ?? false,
    }),
  });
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
      // W4's switch. `hold` leaves the camera exactly where the reader left it.
      if (titleBlockCameraPolicy() === "hold") {
        applyCamera();
        return;
      }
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

export function paperPixelSize(sheet: Sheet): { width: number; height: number } {
  return {
    width: sheet.template.paper.widthIn * PX_PER_IN,
    height: sheet.template.paper.heightIn * PX_PER_IN,
  };
}
