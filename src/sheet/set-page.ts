import { pageLookStyle } from "./page-look.ts";
import { NAME_PX } from "../shell/whole-set-layout.ts";
import type { PlotDocument, Sheet } from "../document/model.ts";
import { findSheet } from "../document/sheet.ts";
import { PX_PER_IN } from "./camera.ts";
import { renderPaperHtml } from "./desk.ts";
import { paintUnderlay } from "./desk-underlay.ts";
import { IDENTITY_VIEWPORT_CAM } from "./viewport-camera.ts";
import { layoutDeviceTags } from "./device-tags.ts";
import { paperTagsFor } from "../document/print-devices.ts";
import { planTextNow } from "../document/plan-text-read.ts";
import { refreshUnderlayDetail } from "./underlay-detail.ts";
import { isLayerHidden } from "../document/layers.ts";
import { shownUnderlay } from "../document/plan-marks.ts";
import { watchPdfMarks } from "./desk-pdf-marks.ts";
import { paneSheetStyles } from "./split-pane-styles.ts";
import { samePaper } from "./split-pane-paper.ts";

/**
 * One page of the whole set view (docs/ui/whole-set/DESIGN.md): the same paper
 * the desk draws, live, in its own shadow root so no desk lookup can land on
 * it. The board scales the page; the page draws its paper at paper px and
 * takes the board's zoom only for the layers that keep a screen size.
 *
 * Most of the time a page is a picture on the board's canvas and this is an
 * empty box that takes presses (`sleep`), cheap to keep.
 */
/** A page is as tall as its paper, not the window: the app caps `#app` at 100dvh. */
let pageSheet: CSSStyleSheet | null = null;
function pageStyles(): CSSStyleSheet[] {
  try {
    if (!pageSheet) {
      pageSheet = new CSSStyleSheet();
      pageSheet.replaceSync("#app, #app > .app.sp-app { max-height: none; } .sp-desk.desk { background: var(--paper); }");
    }
    return [...paneSheetStyles(), pageSheet];
  } catch {
    return paneSheetStyles();
  }
}

/** A page's name is this tall on screen. */
const LABEL_PX = NAME_PX.full;
/** The least gap between a name and the page above it; less, and the name is cut to fit. */
const LABEL_CLEAR_PX = NAME_PX.clear;
/** Shorter than this, a name can't be read, so it leaves. */
const LABEL_MIN_PX = NAME_PX.least;

/** Below this zoom a page shows a small copy of its plan's bitmap. */
const THUMB_BELOW = 0.25;

export class SetPage {
  readonly el: HTMLElement;
  /** The page's name: the board keeps it in a layer of its own, above the page, unscaled. */
  readonly label: HTMLButtonElement;
  private readonly paper: HTMLElement;
  private root!: ShadowRoot;
  private view!: HTMLElement;
  private world!: HTMLElement;
  private painted: { document: PlotDocument; selected: string | null; zoom: number } | null = null;
  readonly sheetId: string;
  private box = { x: 0, y: 0, w: 0, h: 0, room: 0 };
  private labelAt = "";
  /** The floor plan's paint still under way, or null: the page shows without its plan until then. */
  planPaint: Promise<void> | null = null;

  constructor(sheetId: string, label: string) {
    this.sheetId = sheetId;
    this.el = document.createElement("div");
    this.el.className = "ws-page";
    this.el.dataset.wsPage = sheetId;
    this.label = document.createElement("button");
    this.label.type = "button";
    this.label.className = "ws-label";
    this.label.dataset.wsLabel = sheetId;
    this.label.textContent = label;
    this.label.tabIndex = -1;
    const paper = document.createElement("div");
    paper.className = "ws-paper";
    this.el.append(paper);
    this.paper = paper;
  }

  /** The page's own tree, made the first time it draws itself: most pages of a set are only ever pictures. */
  private build(): void {
    if (this.root) return;
    this.root = this.paper.attachShadow({ mode: "open" });
    watchPdfMarks(this.root);
    this.root.adoptedStyleSheets = pageStyles();
    this.root.innerHTML = `<div id="app"><div class="app is-desk has-project has-sheet sp-app"><div class="desk sp-desk" data-desk="sheet" data-focus="sheet" data-tool="select"><div class="sp-world"></div></div></div></div>`;
    this.view = this.root.querySelector<HTMLElement>(".sp-desk")!;
    this.world = this.root.querySelector<HTMLElement>(".sp-world")!;
  }

  get isLive(): boolean {
    return this.painted !== null;
  }

  /** The zoom its screen-size layers were drawn for; 0 while blank. */
  get paintedZoom(): number {
    return this.painted?.zoom ?? 0;
  }

  /** True when a paint now would draw the same paper (job, pick and zoom unchanged). */
  isFresh(document: PlotDocument, selected: string | null, zoom: number): boolean {
    const was = this.painted;
    return Boolean(was && Math.abs(was.zoom - zoom) < 1e-6 && samePaper(was.document, was.selected, document, selected, this.sheetId));
  }

  /**
   * The name sits just above the page in screen px, 12 px at any zoom, and only
   * near the view. Moving it never touches the scaled board, so a zoom does not
   * draw the pages again (Chrome redraws a layer whose content changed).
   * It never sits on the page: a chip on the corner hid a small schedule's table
   * (G01, K01) so the page read blank (bughunt 13, Left 3). Zoomed so far out
   * that the gap above is shorter than the name, it is cut to the gap, so it
   * never covers the page above either, and leaves when the gap is too thin to read.
   */
  placeLabel(cam: { zoom: number; x: number; y: number }, shown: boolean): void {
    const gap = Math.floor(this.box.room * cam.zoom - LABEL_CLEAR_PX / 2);
    const fits = gap >= LABEL_MIN_PX;
    const at = shown && fits ? `${Math.round(cam.x + this.box.x * cam.zoom)},${Math.round(cam.y + this.box.y * cam.zoom)},${Math.round(this.box.w * cam.zoom)},${Math.min(gap, LABEL_PX)}` : "off";
    if (at === this.labelAt) return;
    this.labelAt = at;
    if (at === "off") {
      this.label.hidden = true;
      return;
    }
    const [x, y, w, h] = at.split(",").map(Number) as [number, number, number, number];
    this.label.hidden = false;
    this.label.style.transform = `translate(${x}px, ${y}px) translateY(-100%)`;
    this.label.style.maxWidth = `${Math.max(0, w)}px`;
    this.label.style.maxHeight = h < LABEL_PX ? `${h}px` : "";
  }

  setLabel(label: string): void {
    if (this.label.textContent !== label) this.label.textContent = label;
  }

  place(x: number, y: number, w: number, h: number, room: number): void {
    this.box = { x, y, w, h, room };
    const s = this.el.style;
    const next = [`${x}px`, `${y}px`, `${w}px`, `${h}px`];
    if (s.left !== next[0]) s.left = next[0]!;
    if (s.top !== next[1]) s.top = next[1]!;
    if (s.width !== next[2]) s.width = next[2]!;
    if (s.height !== next[3]) s.height = next[3]!;
  }

  /** Back to blank paper: the page is far from the view. */
  sleep(): void {
    if (!this.painted) return;
    this.world.replaceChildren();
    this.painted = null;
    this.planPaint = null;
  }

  /** Draw the page if its paper, the pick or the zoom changed since the last paint. True when it drew. */
  show(document: PlotDocument, selected: string | null, zoom: number, force = false): boolean {
    const sheet = findSheet(document, this.sheetId);
    if (!sheet) return false;
    if (!force && this.isFresh(document, selected, zoom)) return false;
    this.build();
    this.paint(document, sheet, selected, zoom);
    return true;
  }

  private paint(document: PlotDocument, sheet: Sheet, selected: string | null, zoom: number): void {
    this.planPaint = null;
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
      const done = paintUnderlay(host, underlay).then(() => {
        if (this.planPaint === done) this.planPaint = null;
        void this.thumbUnderlay(zoom);
      });
      this.planPaint = done;
    }
    layoutDeviceTags(this.view, paperTagsFor(document, sheet, planTextNow(sheet)));
    this.painted = { document, selected, zoom };
  }

  /**
   * Zoomed out, a plan's full-size bitmap (a PDF raster or an aerial photo,
   * millions of pixels) is shrunk again on every frame of a pan or a zoom, for
   * every page. Below a quarter size the page shows a small copy instead, made
   * once at twice the size it shows; the full bitmap stays, hidden, for the
   * next zoom in.
   */
  private async thumbUnderlay(zoom: number): Promise<void> {
    const full = this.world.querySelector<HTMLCanvasElement | HTMLImageElement>("[data-underlay]");
    this.world.querySelectorAll(".ws-thumb").forEach((node) => node.remove());
    if (!full || !this.painted || this.painted.zoom !== zoom) return;
    full.style.display = "";
    if (zoom >= THUMB_BELOW) return;
    if (full instanceof HTMLImageElement) {
      try {
        await full.decode();
      } catch {
        return;
      }
    } else if (!full.dataset.baked || full.width === 0) {
      return;
    }
    if (!full.isConnected || !this.painted || this.painted.zoom !== zoom) return;
    const cssW = full instanceof HTMLImageElement ? full.offsetWidth : Number.parseFloat(full.style.width) || full.offsetWidth;
    const cssH = full instanceof HTMLImageElement ? full.offsetHeight : Number.parseFloat(full.style.height) || full.offsetHeight;
    if (!(cssW > 0 && cssH > 0)) return;
    const scale = Math.min(1, zoom * 2 * (window.devicePixelRatio || 1));
    const thumb = document.createElement("canvas");
    thumb.className = `${full.className} ws-thumb`;
    thumb.width = Math.max(1, Math.round(cssW * scale));
    thumb.height = Math.max(1, Math.round(cssH * scale));
    thumb.getContext("2d")?.drawImage(full, 0, 0, thumb.width, thumb.height);
    thumb.style.cssText = full.style.cssText;
    thumb.style.width = `${cssW}px`;
    thumb.style.height = `${cssH}px`;
    full.after(thumb);
    full.style.display = "none";
  }

  /** The plan drawn sharp for the zoom on screen; only for a page in view. */
  sharpen(document: PlotDocument): void {
    const sheet = findSheet(document, this.sheetId);
    if (sheet && this.painted && this.el.isConnected) refreshUnderlayDetail(this.view, shownUnderlay(sheet));
  }

  /** The Device under a client point, if any. */
  /** The middle of a Device's mark on this page, in client px. */
  markCenter(deviceId: string): { x: number; y: number } | null {
    const mark = this.root?.querySelector<HTMLElement>(`.device-mark[data-device-id="${CSS.escape(deviceId)}"]`);
    const r = mark?.getBoundingClientRect();
    return r && r.width > 0 ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  }

  deviceAt(clientX: number, clientY: number): string | null {
    if (!this.painted) return null;
    for (const el of this.root.elementsFromPoint(clientX, clientY)) {
      const mark = el.closest<HTMLElement>("[data-device-id]");
      if (mark) return mark.dataset.deviceId ?? null;
    }
    return null;
  }

  destroy(): void {
    this.el.remove();
    this.label.remove();
  }
}
