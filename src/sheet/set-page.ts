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
import { paneSheetStyles } from "./split-pane-styles.ts";
import { samePaper } from "./split-pane-paper.ts";

/**
 * One page of the whole set view (docs/ui/whole-set/DESIGN.md): the same paper
 * the desk draws, live, in its own shadow root so no desk lookup can land on
 * it. The board scales the page; the page draws its paper at paper px and
 * takes the board's zoom only for the layers that keep a screen size.
 *
 * A page far from the view is blank paper (`sleep`), cheap to keep.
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

export class SetPage {
  readonly el: HTMLElement;
  private readonly root: ShadowRoot;
  private readonly view: HTMLElement;
  private readonly world: HTMLElement;
  private painted: { document: PlotDocument; selected: string | null; zoom: number } | null = null;
  readonly sheetId: string;

  constructor(sheetId: string, label: string) {
    this.sheetId = sheetId;
    this.el = document.createElement("div");
    this.el.className = "ws-page";
    this.el.dataset.wsPage = sheetId;
    const name = document.createElement("button");
    name.type = "button";
    name.className = "ws-label";
    name.dataset.wsLabel = sheetId;
    name.textContent = label;
    name.tabIndex = -1;
    const paper = document.createElement("div");
    paper.className = "ws-paper";
    this.el.append(name, paper);
    this.root = paper.attachShadow({ mode: "open" });
    this.root.adoptedStyleSheets = pageStyles();
    this.root.innerHTML = `<div id="app"><div class="app is-desk has-project has-sheet sp-app"><div class="desk sp-desk" data-desk="sheet" data-focus="sheet" data-tool="select"><div class="sp-world"></div></div></div></div>`;
    this.view = this.root.querySelector<HTMLElement>(".sp-desk")!;
    this.world = this.root.querySelector<HTMLElement>(".sp-world")!;
  }

  get isLive(): boolean {
    return this.painted !== null;
  }

  setLabel(label: string): void {
    const name = this.el.querySelector<HTMLElement>(".ws-label");
    if (name && name.textContent !== label) name.textContent = label;
  }

  place(x: number, y: number, w: number, h: number): void {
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
  }

  /** Draw the page if its paper, the pick or the zoom changed since the last paint. True when it drew. */
  show(document: PlotDocument, selected: string | null, zoom: number, force = false): boolean {
    const sheet = findSheet(document, this.sheetId);
    if (!sheet) return false;
    const was = this.painted;
    if (!force && was && Math.abs(was.zoom - zoom) < 1e-6 && samePaper(was.document, was.selected, document, selected, this.sheetId)) return false;
    this.paint(document, sheet, selected, zoom);
    return true;
  }

  private paint(document: PlotDocument, sheet: Sheet, selected: string | null, zoom: number): void {
    const keep = this.world.querySelector<HTMLElement>("[data-underlay]");
    keep?.remove();
    const paperW = sheet.template.paper.widthIn * PX_PER_IN;
    const paperH = sheet.template.paper.heightIn * PX_PER_IN;
    const paper = renderPaperHtml({ document, sheet, focus: "sheet", selectedDeviceId: selected }, sheet, { cam: IDENTITY_VIEWPORT_CAM, zoom });
    this.world.innerHTML = `<div class="paper-slot" style="width:${paperW}px;height:${paperH}px">${paper}</div>`;
    this.view.style.setProperty("--desk-zoom", String(zoom));
    this.view.querySelector<HTMLElement>("[data-viewport-world]")?.style.setProperty("--plan-zoom", "1");
    const host = this.world.querySelector<HTMLElement>("[data-underlay-host]");
    const underlay = sheet.viewport.underlay;
    if (host && underlay && !isLayerHidden(sheet.layerStates, underlay.layerId)) {
      if (keep && keep.dataset.underlayKey) host.append(keep);
      void paintUnderlay(host, underlay);
    }
    layoutDeviceTags(this.view, paperTagsFor(document, sheet, planTextNow(sheet)));
    this.painted = { document, selected, zoom };
  }

  /** The plan drawn sharp for the zoom on screen; only for a page in view. */
  sharpen(document: PlotDocument): void {
    const sheet = findSheet(document, this.sheetId);
    if (sheet && this.painted && this.el.isConnected) refreshUnderlayDetail(this.view, sheet.viewport.underlay);
  }

  /** The Device under a client point, if any. */
  deviceAt(clientX: number, clientY: number): string | null {
    for (const el of this.root.elementsFromPoint(clientX, clientY)) {
      const mark = el.closest<HTMLElement>("[data-device-id]");
      if (mark) return mark.dataset.deviceId ?? null;
    }
    return null;
  }

  destroy(): void {
    this.el.remove();
  }
}
