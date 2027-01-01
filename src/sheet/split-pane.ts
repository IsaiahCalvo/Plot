import { pageLookStyle } from "./page-look.ts";
import type { PlotDocument, Sheet } from "../document/model.ts";
import { findSheet } from "../document/sheet.ts";
import { PX_PER_IN, ZOOM_STEP, clampZoom } from "./camera.ts";
import { FIT_SIDE_PX, WHOLE_SHEET, renderPaperHtml } from "./desk.ts";
import { dropSwipe } from "./wheel-tail.ts";
import { ZOOM_GLIDE_MS, prefersReducedMotion } from "./zoom-glide.ts";
import { easeOutCubic } from "../vendor/survey-feel/zoomGlide.js";
import { paintUnderlay } from "./desk-underlay.ts";
import { IDENTITY_VIEWPORT_CAM } from "./viewport-camera.ts";
import { createWheelRegimeLock, wheelIntent } from "./wheel.ts";
import { layoutDeviceTags } from "./device-tags.ts";
import { paperTagsFor } from "../document/print-devices.ts";
import { planTextNow } from "../document/plan-text-read.ts";
import { refreshUnderlayDetail } from "./underlay-detail.ts";
import { DENSITY_EVENT } from "./screen-density.ts";
import { isLayerHidden } from "../document/layers.ts";
import { shownUnderlay } from "../document/plan-marks.ts";
import { watchPdfMarks } from "./desk-pdf-marks.ts";
import { paneSheetStyles } from "./split-pane-styles.ts";
import { samePaper } from "./split-pane-paper.ts";

/**
 * A Sheet in a split view pane (docs/ui/split-view/DESIGN.md): the same paper
 * the desk draws, live, at the pane's own camera. It lives in a shadow root,
 * so none of the desk's `document.querySelector("[data-desk]")` lookups can
 * land on it. A click hands it to the split view, which moves the desk here.
 */

/** Screen px per paper px, and where the paper's top left sits in the pane. */
export type PaneCam = { zoom: number; x: number; y: number; fitted: boolean };

/** A part of the paper, in inches: what a pane shows, handed to and from the desk. */
export type PaperBox = { xIn: number; yIn: number; wIn: number; hIn: number };

/**
 * Fit sheet as the desk does it (desk.ts `sheetFitZoom`): the same room at the sides, and the
 * blue Editing bar's height (46 px) free above and below. The pane's header floats
 * like the desk's page card, so side-by-side papers fit the same box and line up (UI audit 8).
 */
const FIT_PAD_Y = 2 * 46;
/** Layers that keep a screen size (glyph floors, tags) are drawn again once the zoom rests. */
const SETTLE_MS = 140;
/** A press that moves less than this is a click, not a pan. */
const CLICK_SLOP = 4;

export type PaneHit = { clientX: number; clientY: number; deviceId: string | null };

export class SheetPane {
  readonly host: HTMLElement;
  private readonly root: ShadowRoot;
  private readonly view: HTMLElement;
  private readonly world: HTMLElement;
  private sheetId: string | null = null;
  private cam: PaneCam | null = null;
  /** The camera a fit's glide last set: while it is still `cam`, the pane is on its way to the fit. */
  private gliding: PaneCam | null = null;
  private painted: { document: PlotDocument; sheetId: string; selected: string | null; zoom: number } | null = null;
  private settle = 0;
  private readonly regime = createWheelRegimeLock();
  private readonly resizeObserver: ResizeObserver | null;
  onClick: ((hit: PaneHit) => void) | null = null;
  /** He moved this pane's camera (a pan, a zoom, a fit): plan panes that zoom together follow. */
  onCamera: ((cam: PaneCam) => void) | null = null;
  /** A left press, before the pane pans: true when the split view takes it over (a drag, a draw). */
  onPress: ((event: PointerEvent, deviceId: string | null) => boolean) | null = null;

  constructor(host: HTMLElement) {
    this.host = host;
    this.root = host.attachShadow({ mode: "open" });
    this.root.adoptedStyleSheets = paneSheetStyles();
    watchPdfMarks(this.root);
    this.root.innerHTML = `<div id="app"><div class="app is-desk has-project has-sheet sp-app"><div class="desk sp-desk" data-desk="sheet" data-focus="sheet" data-tool="select"><div class="sp-world"></div></div></div></div>`;
    this.view = this.root.querySelector<HTMLElement>(".sp-desk")!;
    this.world = this.root.querySelector<HTMLElement>(".sp-world")!;
    this.bindGestures();
    this.resizeObserver = typeof ResizeObserver === "function" ? new ResizeObserver(() => this.resized()) : null;
    this.resizeObserver?.observe(this.view);
    window.addEventListener(DENSITY_EVENT, this.sharpenNow);
    // The tool bar went to one line or back: the room the desk keeps for it changed, and the panes keep the same.
    window.addEventListener("plot:desk-inset", this.roomMoved);
  }

  get shownSheetId(): string | null {
    return this.sheetId;
  }

  destroy(): void {
    this.resizeObserver?.disconnect();
    window.removeEventListener(DENSITY_EVENT, this.sharpenNow);
    window.removeEventListener("plot:desk-inset", this.roomMoved);
    window.clearTimeout(this.settle);
    this.host.remove();
  }

  /** Paint the Sheet if the job, the pick or the Sheet changed since the last paint. */
  show(document: PlotDocument, sheetId: string, selected: string | null, force = false): void {
    const sheet = findSheet(document, sheetId);
    if (!sheet) return;
    if (sheetId !== this.sheetId) {
      this.sheetId = sheetId;
      this.cam = null;
      this.painted = null;
    }
    if (!this.cam) this.fit(sheet);
    const zoom = this.cam!.zoom;
    const was = this.painted;
    if (!force && was && was.zoom === zoom && samePaper(was.document, was.selected, document, selected, sheetId)) return;
    this.paint(document, sheet, selected, zoom);
  }

  private paint(document: PlotDocument, sheet: Sheet, selected: string | null, zoom: number): void {
    const keep = this.world.querySelector<HTMLElement>("[data-underlay]");
    keep?.remove();
    const paperW = sheet.template.paper.widthIn * PX_PER_IN;
    const paperH = sheet.template.paper.heightIn * PX_PER_IN;
    const paper = renderPaperHtml({ document, sheet, focus: "sheet", selectedDeviceId: selected }, sheet, { cam: IDENTITY_VIEWPORT_CAM, zoom });
    this.world.innerHTML = `<div class="paper-slot" translate="no" style="width:${paperW}px;height:${paperH}px${pageLookStyle(document, sheet)}">${paper}</div>`;
    this.view.style.setProperty("--desk-zoom", String(zoom));
    this.view.querySelector<HTMLElement>("[data-viewport-world]")?.style.setProperty("--plan-zoom", "1");
    const host = this.world.querySelector<HTMLElement>("[data-underlay-host]");
    const underlay = shownUnderlay(sheet);
    if (host && underlay && !isLayerHidden(sheet.layerStates, underlay.layerId)) {
      if (keep && keep.dataset.underlayKey) host.append(keep);
      void paintUnderlay(host, underlay).then(() => this.sharpenSoon());
    }
    layoutDeviceTags(this.view, paperTagsFor(document, sheet, planTextNow(sheet)));
    this.painted = { document, sheetId: sheet.id, selected, zoom };
    this.place();
  }

  private place(): void {
    if (!this.cam) return;
    this.world.style.transform = `translate(${this.cam.x}px, ${this.cam.y}px) scale(${this.cam.zoom})`;
  }

  private paperSize(): { w: number; h: number } | null {
    const slot = this.world.querySelector<HTMLElement>(".paper-slot");
    if (!slot) return null;
    return { w: Number.parseFloat(slot.style.width) || 0, h: Number.parseFloat(slot.style.height) || 0 };
  }

  private fit(sheet?: Sheet): void {
    const w = sheet ? sheet.template.paper.widthIn * PX_PER_IN : this.paperSize()?.w ?? 0;
    const h = sheet ? sheet.template.paper.heightIn * PX_PER_IN : this.paperSize()?.h ?? 0;
    const vw = this.view.clientWidth || 1;
    // The desk fits above the dock's strip and under the Page strip (bind-chrome.ts publishes both): a view pane
    // keeps the same room, so papers line up and a press that moves the desk here moves nothing.
    const inset = document.querySelector<HTMLElement>("[data-app-frame]")?.dataset.deskInset?.split(",").map(Number) ?? [];
    const dock = inset[2] || 0;
    const down = inset[4] || 0;
    const vh = Math.max(1, (this.view.clientHeight || 1) - dock);
    if (!w || !h) return;
    const zoom = clampZoom(Math.min(Math.max(80, vw - 2 * FIT_SIDE_PX) / (w * WHOLE_SHEET), Math.max(80, vh - FIT_PAD_Y) / h));
    this.cam = { zoom, x: (vw - w * zoom) / 2, y: down + (vh - h * zoom) / 2, fitted: true };
    this.place();
  }

  /** Back to Fit sheet, gliding as the desk's own fit does. */
  fitSheet(): void {
    const from = this.cam;
    dropSwipe();
    this.fit();
    const to = this.cam;
    if (!to) return;
    const land = (cam: PaneCam): void => {
      this.cam = cam;
      this.place();
      this.onCamera?.(cam);
    };
    const still = !from || (Math.abs(from.zoom / to.zoom - 1) < 1e-3 && Math.abs(from.x - to.x) < 1 && Math.abs(from.y - to.y) < 1);
    if (still || prefersReducedMotion() || typeof requestAnimationFrame !== "function") {
      land(to);
      this.zoomRests();
      return;
    }
    const start = performance.now();
    let mine = from;
    land(from);
    this.gliding = from;
    const tick = (): void => {
      // A pan, a zoom, a resize or another Page took the pane's camera.
      if (this.cam !== mine || !this.host.isConnected) return;
      const u = Math.min(1, (performance.now() - start) / ZOOM_GLIDE_MS);
      const eased = easeOutCubic(u);
      const zoom = from.zoom * Math.exp(Math.log(to.zoom / from.zoom) * eased);
      const gone = Math.abs(to.zoom - from.zoom) < 1e-6 ? eased : (zoom - from.zoom) / (to.zoom - from.zoom);
      mine = u >= 1 ? to : { zoom, x: from.x + (to.x - from.x) * gone, y: from.y + (to.y - from.y) * gone, fitted: false };
      this.gliding = mine;
      land(mine);
      if (u < 1) requestAnimationFrame(tick);
      else this.zoomRests();
    };
    requestAnimationFrame(tick);
  }

  get isFitted(): boolean {
    return this.cam?.fitted ?? true;
  }

  private readonly roomMoved = (): void => this.resized();

  private resized(): void {
    if (!this.cam || !this.sheetId) return;
    if (this.cam.fitted || this.cam === this.gliding) {
      this.fit();
      this.zoomRests();
    }
  }

  /** The zoom stopped moving: draw the screen-size layers and the sharp plan again. */
  private zoomRests(): void {
    window.clearTimeout(this.settle);
    this.settle = window.setTimeout(() => {
      const was = this.painted;
      if (!was || !this.cam || !this.host.isConnected) return;
      const sheet = findSheet(was.document, was.sheetId);
      if (sheet && Math.abs(was.zoom - this.cam.zoom) > 1e-6) this.paint(was.document, sheet, was.selected, this.cam.zoom);
      else this.sharpenSoon();
    }, SETTLE_MS);
  }

  private readonly sharpenNow = (): void => this.sharpenSoon();

  private sharpenSoon(): void {
    const sheet = this.painted ? findSheet(this.painted.document, this.painted.sheetId) : undefined;
    if (sheet && this.host.isConnected) refreshUnderlayDetail(this.view, shownUnderlay(sheet));
  }

  /** What the pane shows, in paper inches, for the desk to take over. */
  visibleBox(): PaperBox | null {
    const size = this.paperSize();
    if (!this.cam || !size) return null;
    const per = this.cam.zoom * PX_PER_IN;
    const x0 = Math.max(0, -this.cam.x / per);
    const y0 = Math.max(0, -this.cam.y / per);
    const x1 = Math.min(size.w / PX_PER_IN, (this.view.clientWidth - this.cam.x) / per);
    const y1 = Math.min(size.h / PX_PER_IN, (this.view.clientHeight - this.cam.y) / per);
    if (x1 <= x0 || y1 <= y0) return null;
    return { xIn: x0, yIn: y0, wIn: x1 - x0, hIn: y1 - y0 };
  }

  /** Show a part of the paper, filling the pane, centered: the desk's view handed back. */
  showBox(box: PaperBox): void {
    const vw = this.view.clientWidth || 1;
    const vh = this.view.clientHeight || 1;
    const zoom = clampZoom(Math.min(vw / (box.wIn * PX_PER_IN), vh / (box.hIn * PX_PER_IN)));
    const cx = (box.xIn + box.wIn / 2) * PX_PER_IN * zoom;
    const cy = (box.yIn + box.hIn / 2) * PX_PER_IN * zoom;
    this.cam = { zoom, x: vw / 2 - cx, y: vh / 2 - cy, fitted: false };
    this.place();
    this.zoomRests();
  }

  /** Pan the least so a Device's mark is in view (a row picked in a table pane). */
  revealDevice(deviceId: string): boolean {
    const mark = this.root.querySelector<HTMLElement>(`[data-device-id="${CSS.escape(deviceId)}"]`);
    if (!mark || !this.cam) return false;
    const box = mark.getBoundingClientRect();
    const view = this.view.getBoundingClientRect();
    const margin = 48;
    let dx = 0;
    let dy = 0;
    if (box.left < view.left + margin) dx = view.left + margin - box.left;
    else if (box.right > view.right - margin) dx = view.right - margin - box.right;
    if (box.top < view.top + margin) dy = view.top + margin - box.top;
    else if (box.bottom > view.bottom - margin) dy = view.bottom - margin - box.bottom;
    if (dx || dy) this.panBy(dx, dy);
    return true;
  }

  private panBy(dx: number, dy: number): void {
    if (!this.cam) return;
    this.cam = { ...this.cam, x: this.cam.x + dx, y: this.cam.y + dy, fitted: false };
    this.place();
    if (this.cam) this.onCamera?.(this.cam);
  }

  /** Take another pane's camera (zoom plans together): no echo back. */
  followCam(cam: { zoom: number; x: number; y: number }): void {
    if (!this.cam) return;
    const zoomed = Math.abs(cam.zoom - this.cam.zoom) > 1e-6;
    this.cam = { zoom: cam.zoom, x: cam.x, y: cam.y, fitted: false };
    this.place();
    if (zoomed) this.zoomRests();
  }

  get camNow(): PaneCam | null {
    return this.cam;
  }

  private zoomAbout(factor: number, clientX: number, clientY: number): void {
    if (!this.cam) return;
    const rect = this.view.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const zoom = clampZoom(this.cam.zoom * factor);
    const f = zoom / this.cam.zoom;
    this.cam = { zoom, x: px - (px - this.cam.x) * f, y: py - (py - this.cam.y) * f, fitted: false };
    this.place();
    this.zoomRests();
    this.onCamera?.(this.cam);
  }

  /** Zoom in or out a step about the pane's middle (the keys + and -). */
  step(direction: 1 | -1): void {
    const rect = this.view.getBoundingClientRect();
    this.zoomAbout(direction > 0 ? ZOOM_STEP : 1 / ZOOM_STEP, rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  /** The middle of a Device's mark in this pane, in client px. */
  markCenter(deviceId: string): { x: number; y: number } | null {
    const mark = this.root.querySelector<HTMLElement>(`.device-mark[data-device-id="${CSS.escape(deviceId)}"]`);
    const r = mark?.getBoundingClientRect();
    return r && r.width > 0 ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  }

  /** Where the paper's top left is on screen, and the zoom: for the desk to take over exactly. */
  paperPlace(): { zoom: number; left: number; top: number } | null {
    if (!this.cam) return null;
    const r = this.view.getBoundingClientRect();
    return { zoom: this.cam.zoom, left: r.left + this.cam.x, top: r.top + this.cam.y };
  }

  /** The Device under a client point, if any. */
  deviceAt(clientX: number, clientY: number): string | null {
    for (const el of this.root.elementsFromPoint(clientX, clientY)) {
      const mark = el.closest<HTMLElement>("[data-device-id]");
      if (mark) return mark.dataset.deviceId ?? null;
    }
    return null;
  }

  private bindGestures(): void {
    this.view.addEventListener("wheel", (event) => {
      event.preventDefault();
      const intent = wheelIntent(event, this.view.clientHeight, this.regime(event, this.view.clientHeight));
      if (intent.kind === "zoom") this.zoomAbout(intent.factor, event.clientX, event.clientY);
      else this.panBy(-intent.dxPx, -intent.dyPx);
    }, { passive: false });
    this.view.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 && event.button !== 1) return;
      event.preventDefault();
      if (event.button === 0 && this.onPress?.(event, this.deviceAt(event.clientX, event.clientY))) return;
      const startX = event.clientX;
      const startY = event.clientY;
      let lastX = startX;
      let lastY = startY;
      let panning = event.button === 1;
      this.view.setPointerCapture?.(event.pointerId);
      const move = (e: PointerEvent): void => {
        if (!panning && Math.hypot(e.clientX - startX, e.clientY - startY) > CLICK_SLOP) {
          panning = true;
          this.view.classList.add("is-panning");
          // The paper catches up with the travel before the pan began, so the
          // point he pressed stays under the pointer (it trailed by 4 px).
          lastX = startX;
          lastY = startY;
        }
        if (panning) this.panBy(e.clientX - lastX, e.clientY - lastY);
        lastX = e.clientX;
        lastY = e.clientY;
      };
      const up = (e: PointerEvent): void => {
        this.view.removeEventListener("pointermove", move);
        this.view.removeEventListener("pointerup", up);
        this.view.removeEventListener("pointercancel", up);
        this.view.classList.remove("is-panning");
        if (!panning && e.type === "pointerup") {
          this.onClick?.({ clientX: e.clientX, clientY: e.clientY, deviceId: this.deviceAt(e.clientX, e.clientY) });
        }
      };
      this.view.addEventListener("pointermove", move);
      this.view.addEventListener("pointerup", up);
      this.view.addEventListener("pointercancel", up);
    });
  }
}
