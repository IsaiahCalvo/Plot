import { documentWithoutMarks } from "../sheet/marks-hidden.ts";
import { modalShown } from "./modal-trap.ts";
import { isPhoneWindow } from "./layout.ts";
import "../styles/split-view.css";
import Split, { type SplitInstance } from "../../vendor/split-grid/split-grid.js";
import type { OpenScheduleKind, PickItem, PlotDocument } from "../document/model.ts";
import { drawingNumber, findSheet } from "../document/sheet.ts";
import { SheetPane, type PaperBox } from "../sheet/split-pane.ts";
import { holdDeskFits } from "../sheet/desk.ts";
import { GRID_NOT_LOADED, mountPaneGrid, type GridHandlers, type PaneGrid } from "../sheet/schedule-grid.ts";
import { gridEngineReady, loadGridEngine } from "../sheet/grid-engine.ts";
import { CARD_KINDS } from "../sheet/schedule-ui.ts";
import { tableSpec, tableSpecsOf } from "../document/tables/index.ts";
import { isCustomTableKind } from "../document/schedule.ts";
import { customIdOf, customTableOf } from "../document/tables/custom.ts";
import { openMenuAt } from "../sheet/context-menu-bind.ts";
import type { Row } from "../sheet/context-menu.ts";
import { icon, type IconName } from "./icons.ts";
import { camera, cameraApi, placeBars, placePanes, showStatus } from "./contracts.ts";
import { registerCommand } from "./command-registry.ts";
import { focusDeskForKeys } from "./tab-start.ts";
import { reducedMotion } from "./dialog-fade.ts";
import { easeOut } from "./edge-ease.ts";
import { HOLD_FITS_EVENT } from "./panel-resize.ts";
import { motionMs } from "./motion-time.ts";
import { handOffPress, pressRoute } from "./press-handoff.ts";
import { keyText, matchesShortcut, viewKey } from "./keymap.ts";
import { WHOLE_SET_CHOICES, beforeWholeSetShows, endWholeSet, setWholeSet, wholeSetOnFor, wholeSetState } from "./whole-set.ts";
import {
  RATIO_STEP,
  SINGLE,
  clampRatio,
  paneCount,
  planSyncKey,
  reconcile,
  readLayout,
  readSync,
  writeSync,
  sameContent,
  sheetIdsOf,
  stepPane,
  withActive,
  withMode,
  withoutPane,
  withPaneContent,
  withTable,
  writeLayout,
  type PaneContent,
  type SplitContext,
  type SplitLayout,
  type SplitMode,
} from "./split-layout.ts";

/**
 * The split view (docs/ui/split-view/DESIGN.md). One working desk and up to
 * three live views of the same job. The desk keeps its place in the frame and
 * is shrunk with four insets to the active pane's box; this module draws the
 * other panes in a fixed host over the rest of the work area, with split-grid
 * gutters between them. Clicking a view pane moves the desk there.
 */

export type SplitHost = {
  document(): PlotDocument | null;
  /** The open job's path: the layout is kept per job. */
  jobPath(): string | null;
  openSheetId(): string | null;
  selectedDeviceId(): string | null;
  openSheet(sheetId: string): void;
  /** Pick a Device and show it on the desk (opens its Sheet when needed). */
  showDevice(deviceId: string): void;
  /** A draw tool is armed or a Device is being placed: a press in a pane draws there. */
  armed?(): boolean;
  /** The panes just came up: Pages he hasn't opened are on screen now. */
  onShown?(): void;
  /** Pick Devices on a Sheet the desk may not have open; the desk stays where it is. */
  pickOnSheet(sheetId: string, items: readonly PickItem[]): void;
  /** Grid handlers for a table pane: no "is this the strip's table" check. */
  gridHandlers: GridHandlers;
  /** Close the strip after its table moved into a pane. */
  closeStrip(): void;
};

/** View panes repaint at most this often while the job keeps changing (a drag). */
const REPAINT_MS = 90;
const MIN_PANE_PX = 160;

type PaneView = {
  el: HTMLElement;
  content: PaneContent;
  active: boolean;
  sheet: SheetPane | null;
  table: PaneGrid | null;
  /** The view a pane should open at once its paper is drawn (the desk's, handed back). */
  pendingBox: PaperBox | null;
};

let host: SplitHost | null = null;
let layout: SplitLayout = SINGLE;
let loadedFor: string | null = null;
let root: HTMLElement | null = null;
let gridEl: HTMLElement | null = null;
let splitter: SplitInstance | null = null;
let builtMode: SplitMode | null = null;
let views: PaneView[] = [];
let insets = { top: 0, right: 0, bottom: 0, left: 0 };
let frame = 0;
let lastPaint = 0;
let trailing = 0;
let observedRegion: Element | null = null;
let regionObserver: ResizeObserver | null = null;
let dragging = false;
/** A press that began outside the panes (a drag on the desk) is still down. */
let deskHeld = false;

export function currentLayout(): SplitLayout {
  return layout;
}

function isPhone(): boolean {
  return isPhoneWindow();
}

function context(): SplitContext | null {
  const document = host?.document();
  if (!host || !document) return null;
  return { sheetIds: sheetIdsOf(document), openSheetId: host.openSheetId() };
}

function save(): void {
  const path = host?.jobPath();
  if (path) writeLayout(path, layout);
}

/** Change the layout, keep it, and draw it on the next frame. */
function setLayout(next: SplitLayout): void {
  if (next === layout) return;
  layout = next;
  save();
  syncSplitView();
}

/** Another split: one view, left and right, top and bottom, or four. */
export function setSplitMode(mode: SplitMode): void {
  const ctx = context();
  if (!ctx) return;
  if (mode !== "single" && isPhone()) {
    showStatus.peek()?.("Split view needs a wider window.");
    return;
  }
  // The whole set and a split never show at once: picking one ends the other.
  const path = host?.jobPath();
  if (path && wholeSetOnFor(path)) {
    endWholeSet();
    setLayout(mode === layout.mode ? layout : withMode(layout, mode, ctx));
    syncSplitView();
    return;
  }
  if (mode === layout.mode) {
    if (mode !== "single") setLayout(withMode(layout, "single", ctx));
    return;
  }
  setLayout(withMode(layout, mode, ctx));
}

/** A table into a pane of its own, from the strip's "Open in a pane". */
export function openTableInPane(table: OpenScheduleKind): void {
  const ctx = context();
  if (!ctx || isPhone()) return;
  setLayout(withTable(layout, table, ctx));
  host?.closeStrip();
}

// --- the host, the grid and its gutters ------------------------------------

/** Grid lines for each pane: columns 1 and 3 around the gutter in column 2. */
const CELLS: Record<Exclude<SplitMode, "single">, readonly (readonly [number, number])[]> = {
  columns: [[1, 1], [3, 1]],
  rows: [[1, 1], [1, 3]],
  quad: [[1, 1], [3, 1], [1, 3], [3, 3]],
};

function ensureRoot(): void {
  if (root?.isConnected && gridEl) return;
  root = document.createElement("div");
  root.className = "split-host";
  root.dataset.splitHost = "";
  gridEl = document.createElement("div");
  gridEl.className = "split-grid";
  root.append(gridEl);
  document.body.append(root);
  bindRoot(root);
  builtMode = null;
}

function destroyView(view: PaneView): void {
  view.sheet?.destroy();
  view.table?.destroy();
  view.sheet = null;
  view.table = null;
}

function gutterHtmlEl(axis: "col" | "row"): HTMLElement {
  const el = document.createElement("div");
  el.className = `split-gutter is-${axis}`;
  el.dataset.splitGutter = axis;
  el.setAttribute("role", "separator");
  el.setAttribute("aria-orientation", axis === "col" ? "vertical" : "horizontal");
  el.setAttribute("aria-label", axis === "col" ? "Pane width" : "Pane height");
  el.setAttribute("aria-valuemin", "20");
  el.setAttribute("aria-valuemax", "80");
  el.title = axis === "col" ? "Drag to make the panes wider or narrower. Double-click to make them even." : "Drag to make the panes taller or shorter. Double-click to make them even.";
  el.tabIndex = 0;
  el.style.gridColumn = axis === "col" ? "2" : "1 / -1";
  el.style.gridRow = axis === "col" ? "1 / -1" : "2";
  return el;
}

function buildGrid(mode: Exclude<SplitMode, "single">): void {
  if (!gridEl) return;
  views.forEach(destroyView);
  views = [];
  splitter?.destroy(true);
  splitter = null;
  gridEl.replaceChildren();
  gridEl.dataset.mode = mode;
  for (const [index, [col, row]] of CELLS[mode].entries()) {
    const el = document.createElement("section");
    el.className = "split-pane";
    el.dataset.splitPane = String(index);
    el.tabIndex = -1;
    el.style.gridColumn = String(col);
    el.style.gridRow = String(row);
    gridEl.append(el);
    views.push({ el, content: { kind: "empty" }, active: false, sheet: null, table: null, pendingBox: null });
  }
  const columnGutters = mode === "rows" ? [] : [{ track: 1, element: gutterHtmlEl("col") }];
  const rowGutters = mode === "columns" ? [] : [{ track: 1, element: gutterHtmlEl("row") }];
  for (const gutter of [...columnGutters, ...rowGutters]) gridEl.append(gutter.element);
  splitter = Split({
    columnGutters,
    rowGutters,
    minSize: MIN_PANE_PX,
    snapOffset: 0,
    onDragStart: () => {
      dragging = true;
      dragCalledOff = false;
      holdDeskFits(true);
      root?.classList.add("is-resizing");
      window.addEventListener("keydown", escEndsDrag, true);
    },
    onDrag: () => {
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0;
        placeDesk();
      });
    },
    onDragEnd: () => {
      dragging = false;
      root?.classList.remove("is-resizing");
      window.removeEventListener("keydown", escEndsDrag, true);
      // Esc: the divider goes back to where the press found it, and nothing is kept.
      if (dragCalledOff) place();
      else {
        readRatios();
        save();
      }
      syncSplitView();
      // The desk was moved and scaled by a transform while the divider moved; now it is fitted.
      placeDesk();
      holdDeskFits(false);
    },
  });
  builtMode = mode;
}

/** Esc in a divider drag calls it off, as in every other handle drag (interaction-rules section 7). */
let dragCalledOff = false;
function escEndsDrag(event: KeyboardEvent): void {
  if (event.key !== "Escape" || !dragging) return;
  event.preventDefault();
  event.stopPropagation();
  dragCalledOff = true;
  // The library ends its drag on the mouse coming up; this is that, with no mouse.
  window.dispatchEvent(new MouseEvent("mouseup"));
}

function trackPx(template: string): number[] {
  return template.split(" ").map((part) => Number.parseFloat(part)).filter((value) => Number.isFinite(value));
}

/** After a drag: the gutter's place, as the ratio the layout keeps. */
function readRatios(): void {
  if (!gridEl) return;
  const style = getComputedStyle(gridEl);
  const cols = trackPx(style.gridTemplateColumns);
  const rows = trackPx(style.gridTemplateRows);
  const next = { ...layout };
  if (cols.length === 3 && cols[0]! + cols[2]! > 0) next.ratioX = clampRatio(cols[0]! / (cols[0]! + cols[2]!));
  if (rows.length === 3 && rows[0]! + rows[2]! > 0) next.ratioY = clampRatio(rows[0]! / (rows[0]! + rows[2]!));
  layout = next;
}

function writeTemplate(): void {
  if (!gridEl || dragging) return;
  const x = clampRatio(layout.ratioX);
  const y = clampRatio(layout.ratioY);
  const split = (share: number): string => `${share.toFixed(4)}fr 5px ${(1 - share).toFixed(4)}fr`;
  gridEl.style.gridTemplateColumns = layout.mode === "rows" ? "1fr" : split(x);
  gridEl.style.gridTemplateRows = layout.mode === "columns" ? "1fr" : split(y);
  gridEl.querySelectorAll<HTMLElement>("[data-split-gutter]").forEach((gutter) => {
    gutter.setAttribute("aria-valuenow", String(Math.round((gutter.dataset.splitGutter === "col" ? x : y) * 100)));
  });
}

/** The area the desk and the panes share: the desk region with the split's insets put back. */
function workArea(): DOMRect | null {
  const region = document.querySelector<HTMLElement>(".region-desk");
  if (!region) return null;
  const r = region.getBoundingClientRect();
  return new DOMRect(r.left - insets.left, r.top - insets.top, r.width + insets.left + insets.right, r.height + insets.top + insets.bottom);
}

type Insets = typeof insets;
const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

/**
 * Entering and leaving a split, the desk eases between the whole work area
 * and its pane on --motion-panel, the insets written once a frame as a
 * divider drag writes them, with the desk's fits held; the other panes fade
 * in, or out. The desk halved or grew back in one frame and the panes popped
 * (KAL-864). A paint mid-glide that asks for other insets moves its end.
 */
let insetGlide: { to: Insets; readonly from: Insets; readonly start: number; readonly ms: number; frame: number; readonly done: (() => void) | null } | null = null;
/** The panes are fading out; they go when the desk is back to the whole area. */
let leaving = false;

function glideInsets(to: Insets, done: (() => void) | null = null): boolean {
  const ms = reducedMotion() ? 0 : motionMs("--motion-panel");
  if (ms <= 0 || typeof requestAnimationFrame !== "function") return false;
  endInsetGlide();
  holdDeskFits(true);
  const glide = { to, from: { ...insets }, start: performance.now(), ms, frame: 0, done };
  insetGlide = glide;
  const tick = (now: number): void => {
    if (insetGlide !== glide) return;
    const t = Math.min(1, (now - glide.start) / glide.ms);
    const k = easeOut(t);
    const at = (side: keyof Insets): number => Math.round(glide.from[side] + (glide.to[side] - glide.from[side]) * k);
    setInsets({ top: at("top"), right: at("right"), bottom: at("bottom"), left: at("left") });
    if (t >= 1) endInsetGlide();
    else glide.frame = requestAnimationFrame(tick);
  };
  glide.frame = requestAnimationFrame(tick);
  return true;
}

function endInsetGlide(): void {
  const glide = insetGlide;
  if (!glide) return;
  insetGlide = null;
  cancelAnimationFrame(glide.frame);
  setInsets(glide.to);
  holdDeskFits(false);
  glide.done?.();
  syncSplitView();
}

function fadeHost(el: HTMLElement, show: boolean): Animation | null {
  if (typeof el.animate !== "function") return null;
  const easing = getComputedStyle(document.documentElement).getPropertyValue("--ease-out").trim() || "cubic-bezier(0.33, 1, 0.68, 1)";
  return el.animate(show ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], { duration: motionMs("--motion-panel"), easing, fill: show ? "none" : "forwards" });
}

function applyInsets(next: Insets): void {
  if (insetGlide) {
    insetGlide.to = next;
    return;
  }
  setInsets(next);
}

/** A left pane slimmer than this has no room for the page strip beside an open side panel: the panel starts under it. */
const SLIM_PANE_PX = 600;

function setInsets(next: Insets): void {
  const on = next.top + next.right + next.bottom + next.left > 0;
  const html = document.documentElement;
  html.classList.toggle("has-split", on);
  html.classList.toggle("has-slim-pane", on && next.top + next.left === 0 && (workArea()?.width ?? Infinity) - next.right < SLIM_PANE_PX);
  if (next.top === insets.top && next.right === insets.right && next.bottom === insets.bottom && next.left === insets.left) return;
  insets = next;
  html.style.setProperty("--split-t", `${next.top}px`);
  html.style.setProperty("--split-r", `${next.right}px`);
  html.style.setProperty("--split-b", `${next.bottom}px`);
  html.style.setProperty("--split-l", `${next.left}px`);
  // The room is measured before the desk's own observer runs, so the dock goes with its pane in the same frame.
  placeBars.peek()?.();
}

/** Line the host up with the work area and shrink the desk to the active pane. */
function place(): void {
  const area = workArea();
  if (!root || !area) return;
  root.style.left = `${area.left}px`;
  root.style.top = `${area.top}px`;
  root.style.width = `${area.width}px`;
  root.style.height = `${area.height}px`;
  writeTemplate();
  placeDesk(area);
}

/**
 * A side panel's edge is moving: the panes keep to the work area on every frame. One frame behind it (the
 * region's observer, then the next frame), the desk's pane dipped and swelled on the way, and the dock was
 * sent to a spot 160px from its pane (2026-12-27).
 */
let edgeFrame = 0;
function followEdge(on: boolean): void {
  cancelAnimationFrame(edgeFrame);
  edgeFrame = 0;
  if (!on) return;
  const step = (): void => {
    placeNow();
    edgeFrame = requestAnimationFrame(step);
  };
  edgeFrame = requestAnimationFrame(step);
}

function placeNow(): void {
  if (root && !root.hidden && !leaving && !dragging && !insetGlide) place();
}

function placeDesk(area: DOMRect | null = workArea()): void {
  const cell = views[layout.active]?.el;
  if (!area || !cell) return;
  const r = cell.getBoundingClientRect();
  applyInsets({
    top: Math.max(0, Math.round(r.top - area.top)),
    left: Math.max(0, Math.round(r.left - area.left)),
    right: Math.max(0, Math.round(area.right - r.right)),
    bottom: Math.max(0, Math.round(area.bottom - r.bottom)),
  });
}

function hide(): void {
  if (leaving) return;
  const r = root;
  const inset = insets.top + insets.right + insets.bottom + insets.left > 0;
  if (r && !r.hidden && inset && !insetGlide) {
    leaving = true;
    const fade = fadeHost(r, false);
    const gliding = glideInsets(NO_INSETS, () => {
      leaving = false;
      fade?.cancel();
      r.inert = false;
      hideNow();
    });
    if (gliding) {
      r.inert = true;
      return;
    }
    leaving = false;
    fade?.cancel();
  }
  hideNow();
}

function hideNow(): void {
  if (root) root.hidden = true;
  views.forEach(destroyView);
  views = [];
  splitter?.destroy(true);
  splitter = null;
  builtMode = null;
  gridEl?.replaceChildren();
  applyInsets({ top: 0, right: 0, bottom: 0, left: 0 });
}

// --- what each pane shows ---------------------------------------------------

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function sheetWords(document: PlotDocument, sheetId: string): string {
  const sheet = findSheet(document, sheetId);
  const title = sheet ? sheet.titleBlock.drawingTitle || sheet.name : "";
  return title ? `${drawingNumber(sheetId)} · ${title}` : drawingNumber(sheetId);
}

export function contentWords(document: PlotDocument, content: PaneContent): string {
  if (content.kind === "sheet") return sheetWords(document, content.sheetId);
  if (content.kind === "table") return tableSpec(content.table).title;
  return "Pick a Page or a table";
}

function contentIcon(content: PaneContent): IconName {
  return content.kind === "table" ? "table" : "sheet";
}

function headHtml(document: PlotDocument, content: PaneContent): string {
  const words = contentWords(document, content);
  return `
    <header class="split-head">
      <button type="button" class="split-pick" data-split-pick aria-haspopup="menu" title="Show another Page or table in this pane">${icon(contentIcon(content))}<span class="split-pick-words">${escapeHtml(words)}</span>${icon("chev", 12)}</button>
      <span class="split-head-fill"></span>
      ${content.kind === "sheet" ? `<button type="button" class="icon-btn" data-split-work aria-label="Work in this pane" title="Work in this pane (or click the Page)">${icon("pencil")}</button>` : ""}
      <button type="button" class="icon-btn" data-split-close aria-label="Close this pane" title="Close this pane">${icon("x")}</button>
    </header>
    <div class="split-body" data-split-body></div>`;
}

/** A custom table (slice 17) whose Sheet was deleted or undone: the pane says so instead of an empty grid. */
function tableGone(document: PlotDocument, content: PaneContent): boolean {
  return content.kind === "table" && isCustomTableKind(content.table) && !customTableOf(document, customIdOf(content.table));
}

/** Build a view pane's header and content again: its content changed. */
function buildView(view: PaneView, index: number, document: PlotDocument, content: PaneContent): void {
  destroyView(view);
  view.content = content;
  view.el.innerHTML = headHtml(document, content);
  view.el.setAttribute("aria-label", contentWords(document, content));
  const body = view.el.querySelector<HTMLElement>("[data-split-body]")!;
  if (content.kind === "sheet") {
    const paper = window.document.createElement("div");
    paper.className = "split-paper";
    body.append(paper);
    view.sheet = new SheetPane(paper);
    view.sheet.onClick = (hit) => activate(index, hit.deviceId);
    view.sheet.onPress = (event, deviceId) => pressInPane(index, event, deviceId);
    view.sheet.onCamera = (cam) => followPane(index, cam);
  } else if (tableGone(document, content)) {
    body.innerHTML = `<div class="split-empty"><p>That table is gone. It went with its Page.</p><button type="button" class="btn" data-split-pick>Pick a Page or a table</button></div>`;
  } else if (content.kind === "table" && host) {
    body.classList.add("is-table");
    if (!gridEngineReady()) {
      body.setAttribute("aria-busy", "true");
      void loadGridEngine().then((ready) => {
        const now = host?.document();
        if (!body.isConnected || !now) return;
        if (ready) buildView(view, index, now, content);
        else body.innerHTML = `<div class="split-empty"><p>${GRID_NOT_LOADED}</p></div>`;
      });
      return;
    }
    view.table = mountPaneGrid({ slot: body, document, kind: content.table, handlers: host.gridHandlers });
  } else {
    body.innerHTML = `<div class="split-empty"><p>This pane is empty.</p><button type="button" class="btn" data-split-pick>Pick a Page or a table</button></div>`;
  }
}

function paintPanes(document: PlotDocument, force: boolean): void {
  const now = performance.now();
  // A drag on the desk paints the views once, on release (DESIGN.md, Performance).
  if (!force && deskHeld) return;
  if (!force && now - lastPaint < REPAINT_MS) {
    window.clearTimeout(trailing);
    trailing = window.setTimeout(() => syncSplitView(), REPAINT_MS);
    return;
  }
  lastPaint = now;
  const selected = host?.selectedDeviceId() ?? null;
  views.forEach((view, index) => {
    const content = layout.panes[index] ?? { kind: "empty" };
    const active = index === layout.active;
    view.el.classList.toggle("is-active", active);
    if (active) {
      if (!view.active || view.el.childElementCount > 0) {
        destroyView(view);
        view.el.replaceChildren();
        view.el.removeAttribute("aria-label");
      }
      view.active = true;
      view.content = content;
      return;
    }
    if (view.active || !sameContent(view.content, content) || view.el.childElementCount === 0 || (view.table && tableGone(document, content))) buildView(view, index, document, content);
    view.active = false;
    const words = view.el.querySelector<HTMLElement>(".split-pick-words");
    if (words) {
      const next = contentWords(document, content);
      if (words.textContent !== next) words.textContent = next;
    }
    if (view.sheet && content.kind === "sheet") {
      view.sheet.show(documentWithoutMarks(document), content.sheetId, selected);
      if (view.pendingBox) {
        view.sheet.showBox(view.pendingBox);
        view.pendingBox = null;
      }
    }
    view.table?.refresh(document);
  });
}

function watchRegion(): void {
  const region = document.querySelector(".region-desk");
  if (!region || region === observedRegion || typeof ResizeObserver !== "function") return;
  regionObserver?.disconnect();
  regionObserver = new ResizeObserver(() => {
    if (!dragging && !insetGlide) syncSplitView();
  });
  regionObserver.observe(region);
  observedRegion = region;
}

/** Draw the split on the next frame: after every paint of the app, and on resize. */
export function syncSplitView(): void {
  if (typeof window === "undefined" || frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    doSync(false);
  });
}

function doSync(force: boolean): void {
  const document = host?.document();
  const path = host?.jobPath() ?? null;
  if (!host || !document || !path) {
    hide();
    return;
  }
  if (loadedFor !== path) {
    loadedFor = path;
    layout = readLayout(path) ?? SINGLE;
  }
  const ctx = context()!;
  const next = reconcile(layout, ctx);
  if (next !== layout) {
    layout = next;
    if (layout.mode !== "single") save();
  }
  if (layout.mode === "single" || isPhone() || wholeSetOnFor(path) || !window.document.querySelector(".region-desk")) {
    hide();
    // The whole set measures the desk right after this: mid-glide it took one pane for the whole desk (KAL-973).
    if (leaving && wholeSetOnFor(path)) endInsetGlide();
    return;
  }
  // Back into a split while the last one fades out: that one goes at once.
  if (leaving) endInsetGlide();
  ensureRoot();
  const entering = root!.hidden || builtMode === null;
  root!.hidden = false;
  const rebuilt = builtMode !== layout.mode;
  if (rebuilt) buildGrid(layout.mode);
  watchRegion();
  // From the whole work area: the desk glides into its pane (place() sets where the glide ends).
  if (entering && !insetGlide && insets.top + insets.right + insets.bottom + insets.left === 0 && glideInsets(NO_INSETS)) fadeHost(root!, true);
  place();
  paintPanes(document, force || rebuilt);
  if (entering) host.onShown?.();
}

// --- moving the desk between panes ------------------------------------------

/** The part of the paper the desk shows, in inches, to hand to the pane it leaves. */
function deskVisibleBox(): PaperBox | null {
  const document = host?.document();
  const sheetId = host?.openSheetId();
  const sheet = document && sheetId ? findSheet(document, sheetId) : undefined;
  const desk = window.document.querySelector<HTMLElement>("[data-desk]");
  const paper = desk?.querySelector<HTMLElement>(".paper");
  if (!sheet || !desk || !paper) return null;
  const d = desk.getBoundingClientRect();
  const p = paper.getBoundingClientRect();
  const per = p.width / sheet.template.paper.widthIn;
  if (!(per > 0)) return null;
  const left = Math.max(d.left, p.left);
  const top = Math.max(d.top, p.top);
  const right = Math.min(d.right, p.right);
  const bottom = Math.min(d.bottom, p.bottom);
  if (right <= left || bottom <= top) return null;
  return { xIn: (left - p.left) / per, yIn: (top - p.top) / per, wIn: (right - left) / per, hIn: (bottom - top) / per };
}

/** Put the desk's camera on a part of the paper a pane was showing. */
function deskShowBox(box: PaperBox | null): void {
  const api = cameraApi.peek();
  if (!api) return;
  if (!box) {
    api.apply("fit-sheet");
    return;
  }
  const document = host?.document();
  const sheetId = host?.openSheetId();
  const sheet = document && sheetId ? findSheet(document, sheetId) : undefined;
  const paper = window.document.querySelector<HTMLElement>("[data-desk] .paper");
  if (!sheet || !paper) return;
  const p = paper.getBoundingClientRect();
  const per = p.width / sheet.template.paper.widthIn;
  api.zoomToClientBox({ left: p.left + box.xIn * per, top: p.top + box.yIn * per, right: p.left + (box.xIn + box.wIn) * per, bottom: p.top + (box.yIn + box.hIn) * per });
}

/**
 * Work in another pane (Revit's active view): the desk moves to its box and
 * opens its Sheet at the pane's own view; the pane it leaves shows the desk's
 * Sheet at the view the desk had. A Device under the click is picked too.
 */
export function activate(index: number, deviceId: string | null = null, options: { exact?: boolean } = {}): void {
  const view = views[index];
  const content = layout.panes[index];
  if (!host || !view || !content || content.kind !== "sheet" || index === layout.active) return;
  const box = view.sheet && !view.sheet.isFitted ? view.sheet.visibleBox() : null;
  const left = views[layout.active];
  if (left) left.pendingBox = camera.get().fitted ? null : deskVisibleBox();
  layout = withActive(layout, index);
  save();
  if (content.sheetId !== host.openSheetId()) host.openSheet(content.sheetId);
  doSync(true);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    // A press handed over places the desk itself, exactly where the pane drew the paper.
    if (!options.exact) deskShowBox(box);
    if (deviceId) host?.showDevice(deviceId);
    focusDeskForKeys(window.document.querySelector<HTMLElement>("[data-desk]"));
  }));
}

/**
 * One press in a view pane that drags a Device or draws: the pane becomes the
 * desk at exactly the view it showed, and the press goes on there.
 */
function pressInPane(index: number, event: PointerEvent, deviceId: string | null): boolean {
  const view = views[index];
  const armed = host?.armed?.() ?? false;
  if (!view?.sheet || pressRoute({ button: event.button, current: index === layout.active, armed, deviceId }) === "own") return false;
  const pane = view.sheet;
  let place: { zoom: number; left: number; top: number } | null = null;
  handOffPress({
    press: event,
    deviceId,
    deviceCenter: deviceId ? pane.markCenter(deviceId) : null,
    armed,
    activate: () => {
      place = pane.paperPlace();
      activate(index, null, { exact: true });
    },
    place: () => {
      if (place) cameraApi.peek()?.placePaper?.(place);
    },
    click: (up) => activate(index, pane.deviceAt(up.clientX, up.clientY) ?? deviceId),
  });
  return true;
}

/**
 * A row picked in a table: when a view pane shows its Device's Sheet and the
 * desk does not, pick it there and leave the desk alone. False sends the
 * caller to the usual path (the desk opens the Sheet).
 */
export function routeDevicePick(picked: string | readonly string[]): boolean {
  const document = host?.document();
  if (!host || !document || layout.mode === "single" || isPhone()) return false;
  // Several rows (slice 16) all sit on the first one's Sheet: it decides.
  const ids = typeof picked === "string" ? [picked] : picked;
  const deviceId = ids[0] ?? "";
  const device = document.devices.find((item) => item.id === deviceId);
  if (!device || device.placement.kind !== "placed") return false;
  const sheetId = device.placement.sheetId;
  if (sheetId === host.openSheetId()) return false;
  const shown = views.findIndex((view, index) => index !== layout.active && view.content.kind === "sheet" && view.content.sheetId === sheetId);
  if (shown < 0) return false;
  host.pickOnSheet(sheetId, ids.map((id) => ({ kind: "device" as const, id })));
  window.setTimeout(() => {
    doSync(true);
    views[shown]?.sheet?.revealDevice(deviceId);
  }, 0);
  return true;
}

// --- zoom plans together (Bluebeam's Sync) -----------------------------------

let syncOn: boolean | null = null;
/** True while this module moves cameras itself, so no move echoes back. */
let syncing = false;
let deskFrame = 0;

function syncPlans(): boolean {
  if (syncOn === null) syncOn = readSync();
  return syncOn;
}

/** Turn zoom plans together on or off; on, the panes line up with the desk at once. */
export function setSyncZoom(on: boolean): void {
  syncOn = on;
  writeSync(on);
  showStatus.peek()?.(on ? "Plans at the same scale now zoom and pan together." : "Each pane zooms and pans on its own.");
  if (on) followDesk();
}

function sheetKey(sheetId: string | null | undefined): string | null {
  const document = host?.document();
  const sheet = document && sheetId ? findSheet(document, sheetId) : undefined;
  return sheet ? planSyncKey(sheet) : null;
}

/** Every other plan pane with this key takes the same paper point at its middle, at the same zoom. */
function followTo(key: string, zoom: number, cx: number, cy: number, skip: number): void {
  views.forEach((view, index) => {
    if (index === skip || index === layout.active || !view.sheet || view.content.kind !== "sheet" || sheetKey(view.content.sheetId) !== key) return;
    const r = view.sheet.host.getBoundingClientRect();
    view.sheet.followCam({ zoom, x: r.width / 2 - cx * zoom, y: r.height / 2 - cy * zoom });
  });
}

/** A view pane moved: the other plan panes of its scale follow, and the desk when it shows one. */
function followPane(index: number, cam: { zoom: number; x: number; y: number }): void {
  const view = views[index];
  if (!syncPlans() || syncing || !view?.sheet || view.content.kind !== "sheet") return;
  const key = sheetKey(view.content.sheetId);
  if (!key) return;
  const r = view.sheet.host.getBoundingClientRect();
  const cx = (r.width / 2 - cam.x) / cam.zoom;
  const cy = (r.height / 2 - cam.y) / cam.zoom;
  syncing = true;
  try {
    followTo(key, cam.zoom, cx, cy, index);
    const desk = window.document.querySelector<HTMLElement>("[data-desk]");
    if (desk && desk.dataset.focus === "sheet" && sheetKey(host?.openSheetId()) === key) {
      const d = desk.getBoundingClientRect();
      cameraApi.peek()?.placePaper?.({ zoom: cam.zoom, left: d.left + d.width / 2 - cx * cam.zoom, top: d.top + d.height / 2 - cy * cam.zoom });
    }
  } finally {
    syncing = false;
  }
}

/** The desk moved (a wheel, a zoom step, a fit): the plan panes of its scale follow. */
function followDesk(): void {
  if (!syncPlans() || syncing || layout.mode === "single") return;
  const key = sheetKey(host?.openSheetId());
  const desk = window.document.querySelector<HTMLElement>("[data-desk]");
  const slot = desk?.querySelector<HTMLElement>(".paper-slot");
  const sheet = host?.document() && host?.openSheetId() ? findSheet(host.document()!, host.openSheetId()!) : undefined;
  if (!key || !desk || !slot || !sheet || desk.dataset.focus !== "sheet") return;
  const s = slot.getBoundingClientRect();
  const zoom = s.width / (sheet.template.paper.widthIn * 96);
  if (!(zoom > 0)) return;
  const d = desk.getBoundingClientRect();
  syncing = true;
  try {
    followTo(key, zoom, (d.left + d.width / 2 - s.left) / zoom, (d.top + d.height / 2 - s.top) / zoom, -1);
  } finally {
    syncing = false;
  }
}

function deskMoved(): void {
  if (syncing || deskFrame || !syncPlans() || layout.mode === "single") return;
  deskFrame = requestAnimationFrame(() => {
    deskFrame = 0;
    followDesk();
  });
}

// --- menus, keys, commands --------------------------------------------------

function pickerRows(index: number): Row[] {
  const document = host?.document();
  if (!document) return [];
  const put = (content: PaneContent) => () => {
    setLayout(withPaneContent(layout, index, content));
    // The pane was built again and its button, which held the keys, went with it: the keys go to what he
    // picked (a table's grid takes arrows and typing at once), else to the pane's new button.
    // The menu he picked from can still hold the keys for a frame or two, and a table's grid comes up
    // late: look for some frames. Looked at once, the keys were sometimes left on nothing after all.
    const land = (tries: number): void => {
      const active = window.document.activeElement;
      const pane = window.document.querySelector<HTMLElement>(`[data-split-pane="${index}"]`);
      const lost = !active || active === window.document.body || !active.isConnected || active.closest("[role=menu], .canvas-menu") !== null;
      if (!lost && !(active && pane?.contains(active) && active.matches("[data-split-pick]"))) return;
      const grid = pane?.querySelector<HTMLElement>("[data-schedule-grid]");
      if (grid) {
        grid.focus({ preventScroll: true });
        return;
      }
      if (lost) pane?.querySelector<HTMLElement>("[data-split-pick]")?.focus({ preventScroll: true });
      if (tries > 0) requestAnimationFrame(() => land(tries - 1));
    };
    requestAnimationFrame(() => requestAnimationFrame(() => land(content.kind === "table" ? 30 : 2)));
  };
  // His own tables (slice 17) follow Plot's, as in the Schedules pane.
  const tables: Row[] = tableSpecsOf(document).map((spec) => ({ kind: "item", id: `split-table-${spec.id}`, label: spec.title, icon: "table", run: put({ kind: "table", table: spec.id }) }));
  const rows: Row[] = [{ kind: "sub", id: "split-tables", label: "Tables", rows: tables }, { kind: "rule" }];
  document.sections.forEach((section, at) => {
    if (at > 0 && section.sheets.length > 0) rows.push({ kind: "rule" });
    for (const sheet of section.sheets) rows.push({ kind: "item", id: `split-sheet-${sheet.id}`, label: sheetWords(document, sheet.id), icon: "sheet", run: put({ kind: "sheet", sheetId: sheet.id }) });
  });
  return rows;
}

const MODE_FACTS: readonly { mode: SplitMode; label: string; icon: IconName; words: string }[] = [
  { mode: "single", label: "One view", icon: "square", words: "split close unsplit single" },
  { mode: "columns", label: "Split left and right", icon: "splitColumns", words: "split view side by side compare vertical columns" },
  { mode: "rows", label: "Split top and bottom", icon: "splitRows", words: "split view horizontal rows stack compare" },
  { mode: "quad", label: "Split in four", icon: "splitQuad", words: "split view quad four tile grid" },
];

function modeRows(): Row[] {
  const whole = wholeSetState();
  const path = host?.jobPath();
  const wholeOn = Boolean(path && wholeSetOnFor(path));
  const splits: Row[] = MODE_FACTS.map((fact) => ({ kind: "item", id: `split-${fact.mode}`, label: !wholeOn && layout.mode === fact.mode && fact.mode !== "single" ? `${fact.label} (on)` : fact.label, icon: fact.icon, run: () => setSplitMode(fact.mode) }));
  const wholes: Row[] = WHOLE_SET_CHOICES.map((choice) => ({
    kind: "item",
    id: `whole-set-${choice.arrange}`,
    label: wholeOn && whole.arrange === choice.arrange ? `${choice.label} (on)` : choice.label,
    icon: choice.arrange === "grid" ? "layoutGrid" : "wholeSet",
    run: () => setWholeSet(true, choice.arrange),
  }));
  const sync: Row = { kind: "item", id: "split-sync", label: syncPlans() ? "Zoom plans together (on)" : "Zoom plans together", icon: syncPlans() ? "check" : "search", run: () => setSyncZoom(!syncPlans()) };
  return [...splits, sync, { kind: "rule" }, ...wholes];
}


function paneIndexOf(node: EventTarget | null): number {
  const el = node instanceof Element ? node.closest<HTMLElement>("[data-split-pane]") : null;
  return el ? Number(el.dataset.splitPane) : -1;
}

function nudgeGutter(axis: "col" | "row", value: number): void {
  layout = axis === "col" ? { ...layout, ratioX: clampRatio(value) } : { ...layout, ratioY: clampRatio(value) };
  save();
  doSync(true);
}

function bindRoot(el: HTMLElement): void {
  el.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const index = paneIndexOf(target);
    if (!target || index < 0) return;
    const pick = target.closest<HTMLElement>("[data-split-pick]");
    if (pick) {
      const r = pick.getBoundingClientRect();
      openMenuAt(r.left, r.bottom + 4, pickerRows(index), event.detail > 0);
    } else if (target.closest("[data-split-work]")) {
      activate(index);
    } else if (target.closest("[data-split-close]")) {
      const ctx = context();
      if (ctx) setLayout(withoutPane(layout, index, ctx));
      // The button went with its pane and the keys were on nothing: the desk
      // takes them, at once. A pane that fades out stays drawn but inert for
      // its fade (hide), so a button inside it counts as gone too.
      const keysLost = (): boolean => {
        const active = window.document.activeElement;
        return !active || active === window.document.body || !active.isConnected || active.closest("[inert]") !== null;
      };
      const desk = (): void => focusDeskForKeys(window.document.querySelector<HTMLElement>("[data-desk]"));
      if (keysLost()) desk();
      requestAnimationFrame(() => {
        if (keysLost()) desk();
      });
    }
  });
  el.addEventListener("dblclick", (event) => {
    const gutter = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-split-gutter]") : null;
    if (gutter) nudgeGutter(gutter.dataset.splitGutter === "col" ? "col" : "row", 0.5);
  });
  el.addEventListener("keydown", (event) => {
    const target = event.target instanceof HTMLElement ? event.target : null;
    const gutter = target?.closest<HTMLElement>("[data-split-gutter]");
    if (gutter) {
      const axis = gutter.dataset.splitGutter === "col" ? "col" : "row";
      const now = axis === "col" ? layout.ratioX : layout.ratioY;
      const step = event.shiftKey ? RATIO_STEP * 4 : RATIO_STEP;
      const less = axis === "col" ? "ArrowLeft" : "ArrowUp";
      const more = axis === "col" ? "ArrowRight" : "ArrowDown";
      const next = event.key === less ? now - step : event.key === more ? now + step : event.key === "Home" ? 0 : event.key === "End" ? 1 : event.key === "Enter" ? 0.5 : null;
      if (next !== null) {
        event.preventDefault();
        event.stopPropagation();
        nudgeGutter(axis, next);
      }
      return;
    }
    const index = paneIndexOf(target);
    const view = views[index];
    if (!view?.sheet || target !== view.el) return;
    const keys: Record<string, () => void> = {
      Enter: () => activate(index),
      "+": () => view.sheet?.step(1),
      "=": () => view.sheet?.step(1),
      "-": () => view.sheet?.step(-1),
      "0": () => view.sheet?.fitSheet(),
    };
    // Ctrl+0 and Ctrl +/- are for the pane that holds the keys, not the one he works in.
    const chord = viewKey(event);
    const run = chord === "fit-sheet" ? keys["0"] : chord === "in" ? keys["+"] : chord === "out" ? keys["-"] : event.ctrlKey || event.metaKey || event.altKey ? undefined : keys[event.key];
    if (run) {
      event.preventDefault();
      event.stopPropagation();
      run();
    }
  });
}

/** F6 and Shift+F6: the focus to the next or previous pane. */
export function focusPane(direction: 1 | -1): void {
  if (layout.mode === "single" || isPhone() || views.length === 0) return;
  const at = paneIndexOf(document.activeElement);
  const from = at >= 0 ? at : layout.active;
  const to = stepPane(paneCount(layout.mode), from, direction);
  if (to === layout.active) focusDeskForKeys(document.querySelector<HTMLElement>("[data-desk]"));
  else views[to]?.el.focus({ preventScroll: true });
}

let installed = false;

/** `main.ts` hands over what the split needs from the app, once. */
export function installSplitView(input: SplitHost): void {
  host = input;
  if (installed || typeof window === "undefined") return;
  installed = true;
  beforeWholeSetShows(() => doSync(true));
  window.addEventListener("resize", () => syncSplitView());
  placePanes.provide(placeNow);
  window.addEventListener(HOLD_FITS_EVENT, (event) => followEdge(Boolean((event as CustomEvent<unknown>).detail)));
  camera.onChange(deskMoved);
  window.addEventListener("pointerdown", (event) => {
    deskHeld = !(event.target instanceof Node && root?.contains(event.target));
  }, true);
  const release = (): void => {
    if (!deskHeld) return;
    deskHeld = false;
    syncSplitView();
  };
  window.addEventListener("pointerup", release, true);
  window.addEventListener("pointercancel", release, true);
  window.addEventListener("keydown", (event) => {
    const back = matchesShortcut(event, "prev-pane");
    if ((!back && !matchesShortcut(event, "next-pane")) || layout.mode === "single" || modalShown()) return;
    event.preventDefault();
    event.stopPropagation();
    focusPane(back ? -1 : 1);
  }, true);
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const toPane = target?.closest<HTMLElement>("[data-schedule-to-pane]");
    const kind = toPane?.closest<HTMLElement>("[data-schedule]")?.dataset.schedule;
    if (toPane && kind && ((CARD_KINDS as readonly string[]).includes(kind) || isCustomTableKind(kind))) {
      if (isPhone()) showStatus.peek()?.("Split view needs a wider window.");
      else openTableInPane(kind as OpenScheduleKind);
      return;
    }
    const button = target?.closest<HTMLElement>("[data-split-menu]");
    if (!button) return;
    const r = button.getBoundingClientRect();
    // The button sits by the page tabs now (UI audit 6): the menu drops below it.
    openMenuAt(r.left, r.top > innerHeight / 2 ? r.top - 4 : r.bottom + 4, modeRows(), event.detail > 0);
  });
  for (const fact of MODE_FACTS) {
    registerCommand({ id: `split:${fact.mode}`, label: fact.label, icon: fact.icon, words: fact.words, run: () => setSplitMode(fact.mode), enabled: () => Boolean(host?.document()) });
  }
  registerCommand({ id: "split:sync", label: "Zoom plans together", icon: "search", words: "split sync zoom pan plans together bluebeam compare follow", run: () => setSyncZoom(!syncPlans()), enabled: () => Boolean(host?.document()) });
  registerCommand({ id: "split:next", label: "Next pane", icon: "splitQuad", get key() { return keyText("next-pane"); }, words: "split pane focus move", run: () => focusPane(1), enabled: () => layout.mode !== "single" });
  registerCommand({ id: "split:previous", label: "Previous pane", icon: "splitQuad", get key() { return keyText("prev-pane"); }, words: "split pane focus move back", run: () => focusPane(-1), enabled: () => layout.mode !== "single" });
}
