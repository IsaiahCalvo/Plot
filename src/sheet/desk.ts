import type { CalibrateDrawingScaleInput, PlotDocument, ScaleApplyScope, ScalePoint, Sheet, Underlay } from "../document/model.ts";
import { formatDrawingScale, pageScaleOf, paperDistanceInches, parseWorldInches, underlayToViewport } from "../document/scale.ts";
import { PX_PER_IN, centerScroll, contentPointUnderPointer, fitZoom, nextWheelZoom, scrollToKeepContentPoint } from "./camera.ts";
import { bindNotesFrame, notesHint, renderMarkerLayerHtml, renderNotesFrameHtml, renderNotesToolsHtml } from "./notes.ts";
import { renderDeviceLayerHtml } from "./stencil.ts";
import { paperSvg, titleBlockEditFields, titleStripSvg, viewportBoxInches, type DeskFocus } from "./title-block.ts";
import { STRIP_HEIGHT_IN, STRIP_WIDTH_IN } from "./title-block-layout.ts";
import { imageUnderlaySrc, rasterPdfUnderlay } from "./underlay-raster.ts";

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
}): string {
  if (!input.sheet) {
    return `
      <div class="desk" data-desk="empty" tabindex="0">
        <div class="desk-pad">
          <p class="desk-empty">The desk is empty. Add a Sheet to drop Arch D paper here.</p>
        </div>
      </div>`;
  }

  const paper = input.sheet.template.paper;
  const paperW = paper.widthIn * PX_PER_IN;
  const paperH = paper.heightIn * PX_PER_IN;
  const editing = input.focus === "titleBlock";
  const view = viewportBoxInches(input.sheet);
  const selected = input.document.devices.find((device) => device.id === input.selectedDeviceId);
  const pendingMarker = Boolean(input.pendingMarkerNoteId);
  const notesLine = notesHint({
    hasNotes: Boolean(input.sheet.notes),
    pendingMarker,
    focus: input.focus,
  });
  const focusHint =
    notesLine ||
    (input.focus === "viewport"
      ? calibrateHint(input.sheet)
      : input.focus === "titleBlock"
        ? "Title block · Esc returns to the Sheet"
        : "Sheet · Drop a Block from the Stencil · Add Notes · Ctrl+wheel zoom · Wheel scroll · Space pan · Ctrl+0 fit");

  return `
    <div class="desk-stack">
    ${sheetToolsHtml({
      sheet: input.sheet,
      selectedName: selected?.name ?? null,
      selection: input.document.selection,
      pendingMarkerNoteId: input.pendingMarkerNoteId ?? null,
      pendingMarkerPuff: input.pendingMarkerPuff ?? false,
    })}
    <div class="desk" data-desk="sheet" data-sheet-id="${escapeAttr(input.sheet.id)}" data-focus="${input.focus}" tabindex="0">
      <div class="desk-space">
        <div class="paper-slot" style="width:${paperW}px;height:${paperH}px">
          <div class="paper" data-paper="true" style="width:${paperW}px;height:${paperH}px">
            ${paperSvg({ sheet: input.sheet, document: input.document, focus: input.focus })}
            <div class="viewport-hit ${input.focus === "viewport" ? "is-live" : ""} ${calibrateSession?.sheetId === input.sheet.id ? "is-calibrating" : ""}" data-viewport="true" style="left:${view.x * PX_PER_IN}px;top:${view.y * PX_PER_IN}px;width:${view.w * PX_PER_IN}px;height:${view.h * PX_PER_IN}px">
              <div class="underlay-host" data-underlay-host="true"></div>
              ${renderDeviceLayerHtml({
                document: input.document,
                sheetId: input.sheet.id,
                selectedDeviceId: input.selectedDeviceId ?? null,
                pxPerIn: PX_PER_IN,
              })}
              ${renderMarkerLayerHtml({
                sheet: input.sheet,
                selection: input.document.selection,
                pxPerIn: PX_PER_IN,
              })}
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
                  })
                : ""
            }
            <div class="title-strip ${input.focus === "titleBlock" ? "is-editing" : ""}" data-title-block="true" style="width:${STRIP_WIDTH_IN * PX_PER_IN}px;height:${STRIP_HEIGHT_IN * PX_PER_IN}px">
              ${titleStripSvg({ sheet: input.sheet, document: input.document })}
              ${editing ? `<div class="title-edit">${titleBlockEditFields({ sheet: input.sheet, document: input.document })}</div>` : ""}
            </div>
          </div>
        </div>
      </div>
    </div>
    ${input.focus === "viewport" ? viewportToolsHtml(input.sheet) : ""}
    <p class="desk-hint">${escapeAttr(focusHint)}</p>
    </div>`;
}

function sheetToolsHtml(input: {
  sheet: Sheet;
  selectedName: string | null;
  selection: PlotDocument["selection"];
  pendingMarkerNoteId: string | null;
  pendingMarkerPuff: boolean;
}): string {
  return `
    <div class="sheet-tools">
      <label class="floor-field">Building floor
        <input data-building-floor type="number" min="1" step="1" inputmode="numeric" value="${input.sheet.buildingFloor}" />
      </label>
      <p class="floor-note">Tags use this building floor, not the page number.</p>
      ${renderNotesToolsHtml({
        sheet: input.sheet,
        selection: input.selection,
        pendingMarkerNoteId: input.pendingMarkerNoteId,
        pendingMarkerPuff: input.pendingMarkerPuff,
      })}
      ${
        input.selectedName
          ? `<div class="device-tools">
              <p class="selected-device">${escapeAttr(input.selectedName)}</p>
              <button type="button" data-delete-selected>Delete</button>
            </div>`
          : ""
      }
    </div>`;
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
): ScalePoint {
  const rect = viewport.getBoundingClientRect();
  return {
    xIn: (clientX - rect.left) / (PX_PER_IN * zoom),
    yIn: (clientY - rect.top) / (PX_PER_IN * zoom),
  };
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
    const zoom = fitZoom({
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
    camera = { zoom, scrollLeft: centered.scrollLeft, scrollTop: centered.scrollTop, fitted: true };
    applyCamera();
  };

  const fit = (mode: DeskFocus): void => {
    if (mode === "titleBlock") {
      fitBox({
        x: sheet.template.paper.widthIn - STRIP_HEIGHT_IN,
        y: 18.4,
        w: STRIP_HEIGHT_IN,
        h: 4.4,
      });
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
    const wantNotes = Boolean(input.fitNotes && sheet.notes && input.focus === "sheet" && !input.pendingMarkerNoteId);
    const wantMarkerPlace = Boolean(input.pendingMarkerNoteId);
    const notesChanged = lastBoundFocus?.notesFit !== wantNotes;
    const pendingChanged = lastBoundFocus?.pendingMarker !== wantMarkerPlace;
    lastBoundFocus = { sheetId: sheet.id, focus: input.focus, notesFit: wantNotes, pendingMarker: wantMarkerPlace };
    if (wantMarkerPlace && (focusChanged || pendingChanged || !camera.fitted)) {
      fit("viewport");
    } else if (wantNotes && sheet.notes && (focusChanged || notesChanged || !camera.fitted)) {
      fitBox({
        x: sheet.notes.xIn,
        y: sheet.notes.yIn,
        w: sheet.notes.widthIn,
        h: sheet.notes.heightIn,
      });
    } else if (focusChanged && (input.focus === "titleBlock" || input.focus === "viewport" || input.focus === "sheet")) {
      fit(input.focus);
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
    if (event.target instanceof Element && event.target.closest("[data-underlay], [data-device], [data-notes-frame], [data-marker-id], .viewport-tools, .calibrate-form, .sheet-tools")) {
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

  desk.addEventListener("dblclick", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }
    if (target.closest("[data-title-block]")) {
      if (input.focus !== "titleBlock") {
        input.onFocus("titleBlock");
      }
      return;
    }
    if (target.closest("[data-viewport]")) {
      input.onFocus("viewport");
    }
  });

  desk.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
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
    onSelectDevice: input.onSelectDevice,
    pendingBlockId: input.pendingBlockId ?? null,
    onDropDevice: input.onDropDevice,
    pendingMarkerNoteId: input.pendingMarkerNoteId ?? null,
    pendingMarkerPuff: input.pendingMarkerPuff ?? false,
    onDropMarker: input.onDropMarker,
    onSelectMarker: input.onSelectMarker,
  });

  bindNotesFrame({
    root: input.root,
    paper,
    sheet,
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
  onSelectDevice?: (deviceId: string | null) => void;
  pendingBlockId?: string | null;
  onDropDevice?: (blockId: string, xIn: number, yIn: number) => void;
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

  void paintUnderlay(host, input.sheet.viewport.underlay);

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
    refreshCalibrate();
  });

  viewport.addEventListener("pointerdown", (event) => {
    const markerHit = event.target instanceof Element ? event.target.closest("[data-marker-id]") : null;
    if (markerHit instanceof HTMLElement && markerHit.dataset.markerId) {
      event.preventDefault();
      event.stopPropagation();
      input.onSelectMarker?.(markerHit.dataset.markerId);
      return;
    }
    const deviceHit = event.target instanceof Element ? event.target.closest("[data-device-id]") : null;
    if (deviceHit instanceof HTMLElement && deviceHit.dataset.deviceId) {
      event.preventDefault();
      event.stopPropagation();
      input.onSelectDevice?.(deviceHit.dataset.deviceId);
      return;
    }
    if (input.pendingMarkerNoteId && input.onDropMarker && !calibrateSession) {
      const point = pointFromEvent(event);
      event.preventDefault();
      event.stopPropagation();
      input.onDropMarker(input.pendingMarkerNoteId, point.xIn, point.yIn, input.pendingMarkerPuff === true);
      return;
    }
    if (input.pendingBlockId && input.onDropDevice && !calibrateSession) {
      const point = pointFromEvent(event);
      event.preventDefault();
      event.stopPropagation();
      input.onDropDevice(input.pendingBlockId, point.xIn, point.yIn);
      return;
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

  const endNudge = (): void => {
    if (!nudging) {
      return;
    }
    nudging = false;
    placed()?.classList.remove("is-nudging");
    input.onNudgeUnderlay?.(liveX, liveY);
  };
  viewport.addEventListener("pointerup", endNudge);
  viewport.addEventListener("pointercancel", endNudge);
}

async function paintUnderlay(host: HTMLElement, underlay: Underlay | null): Promise<void> {
  host.replaceChildren();
  if (!underlay) {
    return;
  }
  const left = underlay.placement.xIn * PX_PER_IN;
  const top = underlay.placement.yIn * PX_PER_IN;
  const width = underlay.placement.widthIn * PX_PER_IN;
  const height = underlay.placement.heightIn * PX_PER_IN;
  if (underlay.source.kind === "image") {
    const image = document.createElement("img");
    image.className = "underlay-graphic";
    image.dataset.underlay = "image";
    image.alt = underlay.source.fileName;
    image.draggable = false;
    image.src = imageUnderlaySrc(underlay);
    image.style.left = `${left}px`;
    image.style.top = `${top}px`;
    image.style.width = `${width}px`;
    image.style.height = `${height}px`;
    if (pageScaleOf(underlay)) {
      image.classList.add("is-calibrated");
    }
    host.append(image);
    return;
  }
  const canvas = document.createElement("canvas");
  canvas.className = "underlay-graphic";
  canvas.dataset.underlay = "pdf";
  canvas.style.left = `${left}px`;
  canvas.style.top = `${top}px`;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  if (pageScaleOf(underlay)) {
    canvas.classList.add("is-calibrated");
  }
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
