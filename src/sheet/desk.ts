import type { PlotDocument, Sheet, Underlay } from "../document/model.ts";
import { PX_PER_IN, centerScroll, clampZoom, contentPointUnderPointer, fitZoom, nextWheelZoom, scrollToKeepContentPoint } from "./camera.ts";
import { paperSvg, titleBlockEditFields, titleStripSvg, viewportBoxInches, type DeskFocus } from "./title-block.ts";
import { STRIP_HEIGHT_IN, STRIP_WIDTH_IN } from "./title-block-layout.ts";
import { imageUnderlaySrc, rasterPdfUnderlay } from "./underlay-raster.ts";

export type DeskCamera = {
  zoom: number;
  scrollLeft: number;
  scrollTop: number;
  fitted?: boolean;
};

const cameras = new Map<string, DeskCamera>();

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
  const underlay = input.sheet.viewport.underlay;
  const view = viewportBoxInches(input.sheet);
  const focusHint =
    input.focus === "viewport"
      ? underlay
        ? "Viewport · Drag the Underlay to nudge · Esc returns to the Sheet"
        : "Viewport · Drop a PDF or image · Esc returns to the Sheet"
      : input.focus === "titleBlock"
        ? "Title block · Esc returns to the Sheet"
        : "Sheet · Ctrl+wheel zoom · Wheel scroll · Space pan · Ctrl+0 fit";

  return `
    <div class="desk" data-desk="sheet" data-sheet-id="${escapeAttr(input.sheet.id)}" data-focus="${input.focus}" tabindex="0">
      <div class="desk-space">
        <div class="paper-slot" style="width:${paperW}px;height:${paperH}px">
          <div class="paper" data-paper="true" style="width:${paperW}px;height:${paperH}px">
            ${paperSvg({ sheet: input.sheet, document: input.document, focus: input.focus })}
            <div class="viewport-hit ${input.focus === "viewport" ? "is-live" : ""}" data-viewport="true" style="left:${view.x * PX_PER_IN}px;top:${view.y * PX_PER_IN}px;width:${view.w * PX_PER_IN}px;height:${view.h * PX_PER_IN}px">
              <div class="underlay-host" data-underlay-host="true"></div>
            </div>
            <div class="title-strip ${input.focus === "titleBlock" ? "is-editing" : ""}" data-title-block="true" style="width:${STRIP_WIDTH_IN * PX_PER_IN}px;height:${STRIP_HEIGHT_IN * PX_PER_IN}px">
              ${titleStripSvg({ sheet: input.sheet, document: input.document })}
              ${editing ? `<div class="title-edit">${titleBlockEditFields({ sheet: input.sheet, document: input.document })}</div>` : ""}
            </div>
          </div>
        </div>
      </div>
    </div>
    ${input.focus === "viewport" ? viewportToolsHtml(underlay) : ""}
    <p class="desk-hint">${escapeAttr(focusHint)}</p>`;
}

function viewportToolsHtml(underlay: Underlay | null): string {
  const label = underlay
    ? underlay.source.kind === "pdf"
      ? `${underlay.source.fileName} · page ${underlay.source.page}`
      : underlay.source.fileName
    : "Drop a PDF or image into the Viewport, or choose a file";
  return `
    <div class="viewport-tools">
      <label class="underlay-file">
        <input type="file" accept=".pdf,image/png,image/jpeg,image/jpg,image/gif,image/webp,image/bmp,.png,.jpg,.jpeg,.gif,.webp,.bmp" data-underlay-file />
        <span>${underlay ? "Replace Underlay" : "Place Underlay"}</span>
      </label>
      <p class="underlay-file-label" data-underlay-label>${escapeAttr(label)}</p>
    </div>`;
}

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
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
    if (input.focus === "titleBlock" || input.focus === "viewport") {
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
    if (event.target instanceof Element && event.target.closest("[data-underlay], .viewport-tools")) {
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

  viewport.addEventListener("pointerdown", (event) => {
    if (input.focus !== "viewport" || !input.sheet.viewport.underlay) {
      return;
    }
    if (!(event.target instanceof Element) || !event.target.closest("[data-underlay]")) {
      return;
    }
    if (event.target.closest(".viewport-tools")) {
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
