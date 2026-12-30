import { documentWithoutMarks } from "../sheet/marks-hidden.ts";
import { modalShown } from "./modal-trap.ts";
import { isPhoneWindow } from "./layout.ts";
import "../styles/whole-set.css";
import type { PlotDocument } from "../document/model.ts";
import { drawingNumber, findSheet } from "../document/sheet.ts";
import { isLayerHidden } from "../document/layers.ts";
import { shownUnderlay } from "../document/plan-marks.ts";
import { isTextEntryTarget } from "../document/history.ts";
import { SetPage } from "../sheet/set-page.ts";
import { drawPagePictures, pagePictureSource } from "../sheet/page-pictures.ts";
import { SHARP_WIDTHS, SetPictures } from "../sheet/set-pictures.ts";
import { setDeskPin } from "../sheet/desk.ts";
import { createWheelRegimeLock, wheelIntent } from "../sheet/wheel.ts";
import { camera, cameraApi, showStatus } from "./contracts.ts";
import { registerCommand } from "./command-registry.ts";
import { deskTakesLostKeys, focusDeskForKeys } from "./tab-start.ts";
import { handOffPress, pressRoute } from "./press-handoff.ts";
import { DENSITY_EVENT } from "../sheet/screen-density.ts";
import { boardLook, paintBoard, sizeBoard, type BoardLook, type BoardPaint } from "./whole-set-paint.ts";
import { boardLooks } from "./board-looks.ts";
import { gridShowing, looksChanged } from "./view-looks.ts";
import { gridStepPt, printedPointPx } from "../sheet/page-look.ts";
import { PX_PER_IN, stepZoom } from "../sheet/camera.ts";
import { HOLD_FITS_EVENT } from "./panel-resize.ts";
import {
  BOARD_MIN_ZOOM,
  WHOLE_SET_OFF,
  camBetween,
  clampBoard,
  camForPagePlace,
  camForWidth,
  camToFitAll,
  camToFitAxis,
  camToFitPage,
  camToShowPage,
  currentPage,
  layoutSet,
  pagesNear,
  readWholeSet,
  screenRect,
  rectAround,
  spreadsOf,
  stepPage,
  stepSpread,
  writeWholeSet,
  zoomAbout,
  sectionNameAt,
  type Arrange,
  type BoardCam,
  type Cover,
  type PageRect,
  type SectionSpot,
  type View,
  type WholeSetState,
} from "./whole-set-layout.ts";

/**
 * The whole set view (docs/ui/whole-set/DESIGN.md). Every Sheet is a page on
 * one board with one camera, painted on one canvas from ready pictures of the
 * Sheets (set-pictures.ts), so a zoom costs the same with 5 Sheets or 100. The
 * current page is the real desk once it is big enough to work on: the desk
 * region is shrunk to the part of the page on screen and its paper is pinned
 * onto the page. While the board moves the desk is hidden and the page's
 * picture shows. A live view (set-page.ts) draws a page only where a picture
 * can't: zoomed in past the sharpest one, or just edited.
 */

export type WholeSetHost = {
  document(): PlotDocument | null;
  jobPath(): string | null;
  openSheetId(): string | null;
  selectedDeviceId(): string | null;
  openSheet(sheetId: string): void;
  showDevice(deviceId: string): void;
  /** A draw tool is armed or a Device is being placed: a press on a page draws there. */
  armed?(): boolean;
  /** The set just came up: Pages he hasn't opened are on screen now. */
  onShown?(): void;
};

/** The board rests this long after the last wheel tick or drag before the desk comes back. */
const REST_MS = 140;
/** The current page changes only once the board has been still this long: a new Sheet is a full paint of the app. */
const FOLLOW_MS = 450;
let followTimer = 0;
/** Pages near the view get sharp pictures once the board has been still this long. */
const WAKE_MS = 60;
/** While the board moves, it asks for sharper pictures this often. */
const ASK_MS = 160;
/** A page narrower than this on screen (CSS px) is too small to work on: it stays a picture, and the desk hides. */
const DESK_FROM = 360;
/** The longest a picture stands in for a desk whose floor plan is still being drawn. */
const HOLD_MS = 5000;
let holding = false;
let wakeTimer = 0;
const REPAINT_MS = 90;
const CLICK_SLOP = 4;
/** Pages this many windows from the view come alive; twice as far they go blank again. */
const WAKE_MARGIN = 1;
const SLEEP_MARGIN = 2;

let host: WholeSetHost | null = null;
let state: WholeSetState = WHOLE_SET_OFF;
let loadedFor: string | null = null;
let shown = false;
let root: HTMLElement | null = null;
let world: HTMLElement | null = null;
let canvas: HTMLCanvasElement | null = null;
let look: BoardLook | null = null;
let lookTheme = "";
let pictures: SetPictures | null = null;
let paintFrame = 0;
let lastAsk = 0;
let glideFrame = 0;
/** Where a fit's glide is going, while it is on its way. */
let landing: BoardCam | null = null;
/** Pages that draw themselves (live) at this moment, under a clear place on the canvas. */
const liveNow = new Set<string>();
const drafts = new Set<string>();
let labels: HTMLElement | null = null;
const pages = new Map<string, SetPage>();
let rects: PageRect[] = [];
let rectsKey = "";
/** Every Sheet of the job in order. Page by page the board holds only the spread he is on. */
let setIds: string[] = [];
/** The grid's Section names: where each goes, and its label in the names layer. */
let sectionSpots: SectionSpot[] = [];
let sectionEls: HTMLElement[] = [];
let cam: BoardCam | null = null;
/** The Sheet the desk is on, as this view last saw it. */
let knownSheet: string | null = null;
/** A Sheet this view asked the app to open: no jump when it arrives. */
let askedSheet: string | null = null;
let moving = false;
let restTimer = 0;
let frame = 0;
let moveFrame = 0;
let lastPaint = 0;
let trailing = 0;
let deskHeld = false;
/** The camera a fit made, and how to fit the same thing in another window. A camera he moved is no longer it. */
let fit: { cam: BoardCam; again: (view: View) => BoardCam | null } | null = null;
/** The camera from before a side panel took room, to go back to when the panel shuts and he has not moved. */
let before: { cam: BoardCam; width: number; now: BoardCam } | null = null;
/** A side panel's edge is moving (panel-resize.ts `HOLD_FITS_EVENT`): the board follows it frame by frame. */
type Edge = { cam: BoardCam; width: number; to: { cam: BoardCam; width: number } | null; set: BoardCam; frame: number };
let edge: Edge | null = null;
/** The desk region the board watches for a change of size. */
let watched: Element | null = null;
let regionSizes: ResizeObserver | null = null;
let insets = { top: -1, right: -1, bottom: -1, left: -1 };

function isPhone(): boolean {
  return isPhoneWindow();
}

/** True while the whole set is drawn: the split view stays out of the way. */
export function wholeSetShown(): boolean {
  return shown;
}

export function wholeSetState(): WholeSetState {
  return state;
}

/** Whether the whole set is on for a job, read before this view has loaded it. */
export function wholeSetOnFor(jobPath: string): boolean {
  if (isPhone()) return false;
  return loadedFor === jobPath ? state.on : readWholeSet(jobPath).on;
}

function save(): void {
  const path = host?.jobPath();
  if (path) writeWholeSet(path, state);
}

/** Turn the whole set on (in an arrangement) or off. The arrangement he is in keeps its columns and its way to scroll. */
export function setWholeSet(on: boolean, arrange: Arrange = state.arrange, layout: Pick<WholeSetState, "columns" | "flow"> = arrange === state.arrange ? state : state.columns ? { columns: state.columns } : {}): void {
  if (!host?.document()) return;
  if (on && isPhone()) {
    showStatus.peek()?.("The whole set needs a wider window.");
    return;
  }
  const next: WholeSetState = { on, arrange, ...(layout.columns ? { columns: layout.columns } : {}), ...(layout.flow ? { flow: layout.flow } : {}) };
  if (JSON.stringify(next) === JSON.stringify(state)) return;
  const arrangeChanged = on && state.on;
  state = next;
  save();
  // A split gives the desk back first, so the board measures the whole desk, not one pane (bughunt 12).
  beforeShow?.();
  if (arrangeChanged) {
    rectsKey = "";
    cam = null;
  }
  doSync(true);
}

/** The View card's rows: a whole new state (whole-set-layout.ts pickPages, pickScroll, pickColumns). */
export function pickWholeSet(next: WholeSetState): void {
  setWholeSet(next.on, next.arrange, next);
}

let beforeShow: (() => void) | null = null;

/** The split view hides its panes here, at once, before the whole set lays out. */
export function beforeWholeSetShows(fn: () => void): void {
  beforeShow = fn;
}

/** A split was picked: the whole set gives way. */
export function endWholeSet(): void {
  if (state.on) setWholeSet(false);
}

function workArea(): DOMRect | null {
  const region = document.querySelector<HTMLElement>(".region-desk");
  if (!region) return null;
  const r = region.getBoundingClientRect();
  const i = insets.top < 0 ? { top: 0, right: 0, bottom: 0, left: 0 } : insets;
  return new DOMRect(r.left - i.left, r.top - i.top, r.width + i.left + i.right, r.height + i.top + i.bottom);
}

function applyInsets(next: typeof insets): void {
  if (next.top === insets.top && next.right === insets.right && next.bottom === insets.bottom && next.left === insets.left) return;
  insets = next;
  const html = document.documentElement.style;
  html.setProperty("--ws-t", `${next.top}px`);
  html.setProperty("--ws-r", `${next.right}px`);
  html.setProperty("--ws-b", `${next.bottom}px`);
  html.setProperty("--ws-l", `${next.left}px`);
}

/** The board's box on screen, kept from the last sync: reading it mid-gesture would force a layout. */
let boardBox = { left: 0, top: 0, width: 1, height: 1 };

function view(): { width: number; height: number } {
  return { width: boardBox.width, height: boardBox.height };
}

/** How far the page tabs and the dock float over the board's top and bottom: the fit keeps pages clear of both. */
function cover(): Cover {
  const tabs = document.querySelector<HTMLElement>("[data-sheet-tabs-host]")?.getBoundingClientRect();
  const dock = document.querySelector<HTMLElement>("[data-dock-slot]")?.getBoundingClientRect();
  const top = tabs && tabs.height > 0 ? Math.max(0, tabs.bottom - boardBox.top) : 0;
  const bottom = dock && dock.height > 0 ? Math.max(0, boardBox.top + boardBox.height - dock.top) : 0;
  return { top: Math.min(top, boardBox.height / 4), bottom: Math.min(bottom, boardBox.height / 4) };
}

/** The window's shape left for the grid once the tabs and the dock are kept clear. */
function gridAspect(): number {
  const c = cover();
  return Math.max(1, boardBox.width - 96) / Math.max(1, boardBox.height - c.top - c.bottom - 48);
}

function fitted(again: (view: View) => BoardCam | null): BoardCam | null {
  const made = again(view());
  if (made) fit = { cam: made, again };
  return made;
}

function fitAllCam(): BoardCam {
  return fitted((size) => camToFitAll(rects, size, 48, cover()))!;
}

/** What a fit fits: the page he is on, or the pair it stands in. */
function spreadRect(sheetId: string | null = knownSheet): PageRect | undefined {
  const rect = rectOf(sheetId);
  if (!rect || (state.arrange !== "double" && state.arrange !== "cover")) return rect;
  const ids = spreadsOf(setIds, state.arrange).find((spread) => spread.includes(rect.sheetId)) ?? [];
  return rectAround(rects.filter((each) => ids.includes(each.sheetId))) ?? rect;
}

/** Where a picked page comes into view at the zoom he has. What stands beside it (its pair, the whole grid) comes along when there is room, so a Double never shows half a pair. */
function showPageCam(rect: PageRect, at: BoardCam): BoardCam {
  const v = view();
  const c = cover();
  const made = camToShowPage(rect, at, v, 24, c, state.flow === "page" || state.flow === "across");
  if (made.zoom !== at.zoom) return fitSpread(v, rect.sheetId) ?? made;
  const all = rectAround(rects);
  const wide = [all, spreadRect(rect.sheetId)].find((one) => one && one.w * made.zoom <= v.width - 16);
  if (wide) made.x = (v.width - wide.w * made.zoom) / 2 - wide.x * made.zoom;
  const room = v.height - c.top - c.bottom;
  if (all && state.flow === "across" && all.h * made.zoom <= room - 16) made.y = c.top + (room - all.h * made.zoom) / 2 - all.y * made.zoom;
  return made;
}

function fitSpread(size: View, sheetId: string | null = knownSheet): BoardCam | null {
  const rect = spreadRect(sheetId);
  return rect ? camToFitPage(rect, size, 48, cover()) : null;
}

/** The board's camera in a window of another width: the same fit, the one from before the panel, or his own view kept in the middle. */
function camIn(size: View, from: { cam: BoardCam; width: number }): BoardCam {
  if (before && before.now === from.cam && Math.abs(before.width - size.width) < 1) return before.cam;
  if (fit?.cam === from.cam) return fit.again(size) ?? from.cam;
  const all = rectAround(rects);
  const old = { width: from.width, height: size.height };
  const seen = all ? screenRect(all, from.cam) : null;
  const whole = seen !== null && seen.left >= 0 && seen.left + seen.width <= old.width;
  return camForWidth((whole ? all : spreadRect()) ?? null, from.cam, old, size);
}

/** The window is another width now: `next` is the camera there. */
function takeWidth(from: { cam: BoardCam; width: number }, next: BoardCam): void {
  const refit = fit?.cam === from.cam ? fit.again : null;
  before = before?.cam === next ? null : { cam: from.cam, width: from.width, now: next };
  if (refit) fit = { cam: next, again: refit };
  cam = next;
}

/** His own view of the board, from the page he is on: what the middle of the board shows, and the zoom. */
type BoardSpot = { readonly sheetId: string; readonly zoom: number; readonly xIn: number; readonly yIn: number };
/** The view this job was left in, for the board's first look (last-job-page.ts). */
let keptSpot: BoardSpot | null = null;
/** The camera the board opened on: he has not moved it, so there is nothing of his to keep. */
let openedOn: BoardCam | null = null;

export function seedWholeSetView(spot: BoardSpot | null): void {
  keptSpot = spot;
}

/** Undefined when the whole set is not on show, null when it stands where it opened or at a fit. */
export function wholeSetViewToKeep(): BoardSpot | null | undefined {
  if (!shown) return undefined;
  const rect = rectOf(knownSheet);
  if (!cam || !rect || cam === openedOn || cam === fit?.cam) return null;
  const inches = (px: number): number => Math.round((px / PX_PER_IN) * 1e4) / 1e4;
  return {
    sheetId: rect.sheetId,
    zoom: cam.zoom,
    xIn: inches((boardBox.width / 2 - cam.x) / cam.zoom - rect.x),
    yIn: inches((boardBox.height / 2 - cam.y) / cam.zoom - rect.y),
  };
}

function keptCam(): BoardCam | null {
  const spot = keptSpot;
  keptSpot = null;
  const rect = spot ? rectOf(spot.sheetId) : undefined;
  if (!spot || !rect || spot.sheetId !== knownSheet) return null;
  const zoom = clampBoard(spot.zoom);
  return camForPagePlace(rect, zoom, boardBox.width / 2 - spot.xIn * PX_PER_IN * zoom, boardBox.height / 2 - spot.yIn * PX_PER_IN * zoom);
}

/** The camera a layout opens on. A single row or column keeps the page where the desk had it. */
function openingCam(): BoardCam | null {
  const kept = keptCam();
  if (kept) return kept;
  openedOn = openingPlace();
  return openedOn;
}

function openingPlace(): BoardCam | null {
  if (state.arrange === "grid" && rects.length > 0) return fitAllCam();
  return spreadRect() && state.arrange !== "column" ? fitted(fitSpread) : entryCam();
}

function sheetWords(document: PlotDocument, sheetId: string): string {
  for (const section of document.sections) {
    const sheet = section.sheets.find((item) => item.id === sheetId);
    if (sheet) {
      const title = sheet.titleBlock.drawingTitle || sheet.name;
      // A draft (slice 19) says so in its frame name, before the title so a cut name keeps it.
      const number = sheet.inSet === false ? `${drawingNumber(sheetId)} · Draft` : drawingNumber(sheetId);
      return title ? `${number} · ${title}` : number;
    }
  }
  return drawingNumber(sheetId);
}

// --- the board and its pages -------------------------------------------------

function ensureRoot(): void {
  if (root?.isConnected && world && labels?.isConnected) return;
  root = document.createElement("div");
  root.className = "ws-host";
  root.dataset.wholeSet = "";
  root.setAttribute("aria-label", "Whole set");
  world = document.createElement("div");
  world.className = "ws-world";
  // The names float over the desk too: a name on the current page's corner stays readable.
  labels = document.createElement("div");
  labels.className = "ws-labels";
  canvas = document.createElement("canvas");
  canvas.className = "ws-board";
  canvas.setAttribute("aria-hidden", "true");
  root.append(world, canvas);
  document.body.append(labels);
  bindBoard(labels);
  document.body.append(root);
  bindBoard(root);
}

/** Lay the pages out again when the Sheets, their sizes or the arrangement changed. */
function syncPages(document: PlotDocument): void {
  const inputs = document.sections.flatMap((section) =>
    section.sheets.map((sheet) => ({ sheetId: sheet.id, section: section.letter, widthIn: sheet.template.paper.widthIn, heightIn: sheet.template.paper.heightIn })),
  );
  setIds = inputs.map((page) => page.sheetId);
  const spread = state.flow === "page" ? spreadsOf(setIds, state.arrange).findIndex((ids) => ids.includes(knownSheet ?? "")) : "";
  const key = `${state.arrange}|${state.columns ?? ""}|${state.flow ?? ""}|${spread}|${inputs.map((p) => `${p.sheetId}:${p.widthIn}x${p.heightIn}`).join(",")}`;
  if (key !== rectsKey) {
    rectsKey = key;
    const set = layoutSet(inputs, state, { aspect: gridAspect(), open: knownSheet });
    rects = set.rects;
    sectionSpots = set.sections;
  }
  syncSectionLabels(document);
  const ids = new Set(rects.map((rect) => rect.sheetId));
  drafts.clear();
  for (const section of document.sections) for (const sheet of section.sheets) if (sheet.inSet === false) drafts.add(sheet.id);
  for (const [id, page] of pages) {
    if (!ids.has(id)) {
      page.destroy();
      pages.delete(id);
    }
  }
  for (const rect of rects) {
    let page = pages.get(rect.sheetId);
    if (!page) {
      page = new SetPage(rect.sheetId, sheetWords(document, rect.sheetId));
      pages.set(rect.sheetId, page);
      world!.append(page.el);
      labels!.append(page.label);
    } else {
      page.setLabel(sheetWords(document, rect.sheetId));
    }
    page.place(rect.x, rect.y, rect.w, rect.h, rect.room);
    page.el.classList.toggle("is-current", rect.sheetId === knownSheet);
    page.label.classList.toggle("is-current", rect.sheetId === knownSheet);
    page.el.classList.toggle("is-draft", drafts.has(rect.sheetId));
    page.label.classList.toggle("is-draft", drafts.has(rect.sheetId));
  }
}

/** One name per Section over its first page in the grid: "B · Floor plans", at every zoom. */
function syncSectionLabels(document: PlotDocument): void {
  while (sectionEls.length > sectionSpots.length) sectionEls.pop()!.remove();
  sectionSpots.forEach((spot, at) => {
    let el = sectionEls[at];
    if (!el) {
      el = window.document.createElement("span");
      el.className = "ws-section";
      el.setAttribute("aria-hidden", "true");
      labels!.append(el);
      sectionEls.push(el);
    }
    const title = document.sections.find((section) => section.letter === spot.section)?.title ?? "";
    const words = title ? `${spot.section} · ${title}` : spot.section;
    if (el.textContent !== words) el.textContent = words;
  });
}

function placeSectionLabels(): void {
  if (!cam) return;
  const { zoom, x, y } = cam;
  const name = sectionNameAt(zoom);
  sectionSpots.forEach((spot, at) => {
    const el = sectionEls[at];
    if (!el) return;
    el.hidden = !name;
    if (!name) return;
    el.style.transform = `translate(${Math.round(x + spot.x * zoom)}px, ${Math.round(y + spot.y * zoom) - name.up}px) translateY(-100%)`;
    el.style.maxWidth = `${Math.max(0, Math.round(spot.w * zoom))}px`;
    el.style.maxHeight = `${name.height}px`;
  });
}

function rectOf(sheetId: string | null): PageRect | undefined {
  return sheetId ? rects.find((rect) => rect.sheetId === sheetId) : undefined;
}


function placeWorld(): void {
  if (!world || !cam) return;
  world.style.transform = `translate(${cam.x}px, ${cam.y}px) scale(${cam.zoom})`;
  const near = pagesNear(rects, cam, view(), 0.25);
  for (const page of pages.values()) page.placeLabel(cam, near.has(page.sheetId));
  placeSectionLabels();
  paint();
}

/** The View card's Page grid and Paper, on the pictures as on a Page of its own. */
function looksOnBoard(dpr: number): BoardPaint["looks"] {
  const looks = boardLooks(look!.gridInk, repaintBoard);
  const doc = host?.document();
  if (!looks || !doc) return undefined;
  const pt = printedPointPx(doc.printPaper);
  const { base, feet } = gridShowing();
  return (context, sheetId, box, scale) => {
    const sheet = findSheet(doc, sheetId);
    if (sheet) looks.paint(context, box, pt * scale, gridStepPt(sheet, doc.printPaper, base, feet), Math.max(1, Math.round(dpr)));
  };
}

/** The board's canvas, now. It is the size of the window, not the desk: a rail that opens never clears it. */
function paint(): void {
  if (!canvas || !cam || !shown) return;
  const context = canvas.getContext("2d");
  if (!context) return;
  const dpr = window.devicePixelRatio || 1;
  sizeBoard(canvas, window.innerWidth, window.innerHeight, dpr);
  const { theme: mode = "", darkPages = "" } = document.documentElement.dataset;
  const theme = `${mode} ${darkPages}`;
  if (!look || lookTheme !== theme) {
    look = boardLook(root!);
    lookTheme = theme;
  }
  paintBoard(context, {
    rects,
    cam,
    view: view(),
    dpr,
    look,
    picture: (sheetId, neededPx) => pictures?.best(sheetId, neededPx) ?? null,
    live: (sheetId) => liveNow.has(sheetId),
    draft: (sheetId) => drafts.has(sheetId),
    looks: looksOnBoard(dpr),
  });
  // How far the pictures are, for the walks and the measuring script (scripts/perf/whole-set-lag.mjs).
  const at = pictures?.stats();
  if (at) {
    canvas.dataset.ready = `${at.ready}/${at.pages}`;
    canvas.dataset.fresh = `${at.fresh}/${at.pages}`;
  }
}

/** A new picture came: show it on the next frame, moving or not. */
function repaintBoard(): void {
  if (paintFrame || !shown) return;
  paintFrame = requestAnimationFrame(() => {
    paintFrame = 0;
    paint();
    const doc = host?.document();
    if (!moving && doc) settleLive(doc);
  });
}

function setLive(sheetId: string, live: boolean): void {
  if (liveNow.has(sheetId) === live) return;
  if (live) liveNow.add(sheetId);
  else liveNow.delete(sheetId);
  pages.get(sheetId)?.el.classList.toggle("is-live", live);
}

/** How wide a page is on screen, in CSS px. */
function widthOf(sheetId: string | null): number {
  const rect = rectOf(sheetId);
  return rect && cam ? rect.w * cam.zoom : 0;
}

/** True when the current page must draw itself: its picture is behind an edit, or the zoom is past the sharpest picture. */
function needsLive(sheetId: string): boolean {
  if (!pictures || pictures.isLost(sheetId)) return true;
  if (sheetId !== knownSheet || widthOf(sheetId) < DESK_FROM) return false;
  return !pictures.isFresh(sheetId) || widthOf(sheetId) * (window.devicePixelRatio || 1) > SHARP_WIDTHS.at(-1)! * 1.1;
}

/** Ask for the pictures the view needs: the Sheets on screen, from its middle out. */
function askPictures(): void {
  if (!cam || !pictures) return;
  lastAsk = performance.now();
  const v = view();
  const dpr = window.devicePixelRatio || 1;
  const far = (rect: PageRect): number => {
    const s = screenRect(rect, cam!);
    return Math.hypot(s.left + s.width / 2 - v.width / 2, s.top + s.height / 2 - v.height / 2);
  };
  pictures.want(
    rects
      .filter(shownOnScreen)
      .map((rect) => ({ rect, far: far(rect) }))
      .sort((a, b) => a.far - b.far)
      .map(({ rect }) => ({ sheetId: rect.sheetId, neededPx: rect.w * cam!.zoom * dpr })),
  );
}

function usePictures(path: string, doc: PlotDocument): SetPictures {
  if (pictures?.key !== SetPictures.keyOf(path, doc)) {
    pictures?.destroy();
    pictures = new SetPictures(path, documentWithoutMarks(doc), () => {
      repaintBoard();
      drawPagePictures();
    });
    pagePictureSource.provide((sheetId, neededPx) => pictures?.best(sheetId, neededPx) ?? null);
  }
  pictures.setDocument(documentWithoutMarks(doc));
  return pictures;
}

function dropPictures(): void {
  pictures?.destroy();
  pictures = null;
}

/** A page keeps the zoom it was drawn for until the board's zoom is this far off. */
const ZOOM_BAND = 1.6;
let queue: string[] = [];
let queueFrame = 0;

function zoomFor(page: SetPage): number {
  const now = cam?.zoom ?? 1;
  const was = page.paintedZoom;
  return was > 0 && now / was < ZOOM_BAND && was / now < ZOOM_BAND ? was : now;
}

/** The pages that draw themselves at rest, and no others: the rest of the board is pictures. */
function settleLive(doc: PlotDocument): void {
  if (!cam) return;
  const near = pagesNear(rects, cam, view(), WAKE_MARGIN);
  queue = [];
  for (const rect of rects) {
    const page = pages.get(rect.sheetId);
    if (!page) continue;
    const live = near.has(rect.sheetId) && (pictures?.isLost(rect.sheetId) ?? false);
    // The current page sits under the desk: its live page is drawn when the board next moves (startMove).
    if (live) queue.push(rect.sheetId);
    else if (rect.sheetId !== knownSheet || !needsLive(rect.sheetId)) {
      setLive(rect.sheetId, false);
      page.sleep();
    }
  }
  pump(doc);
}

/** At rest: sharp pictures of what is on screen. */
function wakePages(doc: PlotDocument): void {
  askPictures();
  settleLive(doc);
}

function pump(doc: PlotDocument): void {
  if (queueFrame || queue.length === 0) return;
  queueFrame = requestAnimationFrame(() => {
    queueFrame = 0;
    if (moving || !shown) return;
    const selected = host?.selectedDeviceId() ?? null;
    const started = performance.now();
    let drew = false;
    while (queue.length > 0 && performance.now() - started < 12) {
      const page = pages.get(queue.shift()!);
      if (!page) continue;
      page.show(documentWithoutMarks(host?.document() ?? doc), selected, zoomFor(page));
      setLive(page.sheetId, true);
      drew = true;
    }
    if (drew) paint();
    pump(doc);
  });
}

/** The desk onto the current page's part of the window, or out of sight when none of it shows. */
function placeDesk(): void {
  const area = workArea();
  const rect = rectOf(knownSheet);
  const html = document.documentElement;
  if (moving) return;
  if (!area || !rect || !cam) {
    html.classList.add("ws-off-page");
    return;
  }
  const s = screenRect(rect, cam);
  const left = Math.max(0, Math.floor(s.left));
  const top = Math.max(0, Math.floor(s.top));
  const right = Math.min(area.width, Math.ceil(s.left + s.width));
  const bottom = Math.min(area.height, Math.ceil(s.top + s.height));
  const small = s.width < DESK_FROM && !(host?.armed?.() ?? false);
  const off = small || right - left < 48 || bottom - top < 48;
  html.classList.toggle("ws-off-page", off);
  if (off) {
    // The desk is out of sight, so the board tells the zoom button where it stands.
    if (camera.get().zoom !== cam.zoom) camera.set({ ...camera.get(), zoom: cam.zoom, fitted: false });
    return;
  }
  applyInsets({ top, left, right: Math.round(area.width - right), bottom: Math.round(area.height - bottom) });
  cameraApi.peek()?.refit();
  holdPicture();
}

/** The floor plan the desk is still drawing, or none. */
function deskDrawing(): boolean {
  const desk = document.querySelector<HTMLElement>("[data-desk]");
  const doc = host?.document();
  if (!desk || !doc || !knownSheet || host?.openSheetId() !== knownSheet) return false;
  const sheet = findSheet(doc, knownSheet);
  const underlay = sheet ? shownUnderlay(sheet) : null;
  if (!sheet || !underlay || isLayerHidden(sheet.layerStates, underlay.layerId) || !desk.querySelector("[data-underlay-host]")) return false;
  const plan = desk.querySelector<HTMLElement>("[data-underlay]");
  return !plan || (plan instanceof HTMLImageElement ? !plan.complete : plan.dataset.painted !== "1");
}

/**
 * A Sheet the desk has just opened comes up without its floor plan for a moment. Its picture is whole, so
 * the picture stays on show, and the desk works under it unseen, until the plan is there. Once he picks,
 * drags or draws on it, the desk shows over the picture (`ws-desk-over`), so what he does is there at once.
 */
function holdPicture(): void {
  const html = document.documentElement;
  if (holding || !knownSheet || !pictures || !deskDrawing()) return;
  holding = true;
  // The desk's own plan first: the pictures of the other Sheets wait for it.
  pictures.setPaused(true);
  const until = performance.now() + HOLD_MS;
  const before = host?.document();
  let pressed = false;
  const press = (): void => {
    pressed = true;
  };
  window.addEventListener("pointerdown", press, true);
  const look = (): void => {
    if (shown && deskDrawing() && performance.now() < until) {
      const has = Boolean(knownSheet && pictures?.best(knownSheet, 1));
      html.classList.toggle("ws-desk-wait", has);
      // Its live page would be without the plan too.
      if (has && !moving && liveNow.has(knownSheet!)) {
        setLive(knownSheet!, false);
        repaintBoard();
      }
      const used = pressed || Boolean(host?.selectedDeviceId() || host?.armed?.()) || host?.document() !== before;
      html.classList.toggle("ws-desk-over", used && has);
      requestAnimationFrame(look);
      return;
    }
    holding = false;
    html.classList.remove("ws-desk-wait", "ws-desk-over");
    window.removeEventListener("pointerdown", press, true);
    pictures?.setPaused(false);
  };
  look();
}

/** Where the desk's paper goes: the pin the desk reads (desk.ts `setDeskPin`). */
function pinPlace(): { zoom: number; left: number; top: number } | null {
  const area = workArea();
  const rect = rectOf(knownSheet);
  if (!shown || !area || !rect || !cam) return null;
  const s = screenRect(rect, cam);
  return { zoom: cam.zoom, left: area.left + s.left, top: area.top + s.top };
}

function fitCurrentPage(axis?: "width" | "height"): void {
  if (!spreadRect()) return;
  glideCam(fitted((size) => {
    const rect = spreadRect();
    return rect && axis ? camToFitAxis(rect, size, axis, cover()) : fitSpread(size);
  }));
}

/** The board goes to a fit in one glide, as a single page does (desk.ts `glideToFit`, KAL-1020). */
function glideCam(to: BoardCam | null): void {
  cancelAnimationFrame(glideFrame);
  landing = null;
  const from = cam;
  if (!to || !from) return;
  const there = Math.abs(to.zoom / from.zoom - 1) < 1e-3 && Math.abs(to.x - from.x) < 1 && Math.abs(to.y - from.y) < 1;
  if (there || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    cam = to;
    settle();
    return;
  }
  landing = to;
  let set = from;
  let last = performance.now();
  let spent = 0;
  const tick = (): void => {
    // A wheel, a drag or another page on the way took the camera over.
    if (cam !== set || !shown) {
      landing = null;
      return;
    }
    // A frame that comes late (pages coming into sight are drawn) does not skip the glide ahead.
    const now = performance.now();
    spent += Math.min(48, now - last);
    last = now;
    const t = Math.min(1, spent / 220);
    if (t >= 1) {
      landing = null;
      cam = to;
      settle();
      return;
    }
    set = camBetween(from, to, 1 - (1 - t) ** 3);
    cam = set;
    moved();
    glideFrame = requestAnimationFrame(tick);
  };
  tick();
}

/** More than this many screens off, a page is come to by a jump to one screen short of it, then a glide (as Survey's pageScrollGlide.js). */
const LONG_WAY = 2;

/** The board goes to a page in one glide, so he sees which way it lies. Page by page there is no way between: the next one takes its place. */
function goToPage(to: BoardCam): void {
  if (!cam || state.flow === "page") {
    cancelAnimationFrame(glideFrame);
    landing = null;
    cam = to;
    settle();
    return;
  }
  const v = view();
  const dx = to.x - cam.x;
  const dy = to.y - cam.y;
  const screens = Math.max(Math.abs(dx) / Math.max(1, v.width), Math.abs(dy) / Math.max(1, v.height));
  if (screens > LONG_WAY && to.zoom === cam.zoom) cam = { ...cam, x: to.x - dx / screens, y: to.y - dy / screens };
  glideCam(to);
}

/** A page picked in the tabs or the Pages list that is open already: the board brings it back into view. */
export function showOpenPage(): void {
  const rect = rectOf(knownSheet);
  if (!shown || !cam || !rect || edge) return;
  const at = landing ?? cam;
  const s = screenRect(rect, at);
  const c = cover();
  const v = view();
  const whole = s.left >= 0 && s.left + s.width <= v.width && s.top >= c.top && s.top + s.height <= v.height - c.bottom;
  if (!whole) goToPage(showPageCam(rect, at));
}

// --- moving, resting, following -----------------------------------------------

function deskFocus(): string {
  return document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus ?? "sheet";
}

/** The board starts to move: the desk steps aside and its page's picture shows. */
function startMove(): void {
  if (moving) return;
  moving = true;
  document.documentElement.classList.add("ws-moving");
  const doc = host?.document();
  const page = pages.get(knownSheet ?? "");
  if (!doc || !page || !knownSheet) return;
  const live = needsLive(knownSheet);
  if (live) page.show(documentWithoutMarks(doc), host?.selectedDeviceId() ?? null, zoomFor(page));
  // Its plan is drawn a moment after the rest. Until then its picture stays, softer but whole: the plan went white
  // for the first part of every zoom from close up (KAL-1020).
  const plan = live && pictures?.isFresh(knownSheet) && pictures.best(knownSheet, 1) ? page.planPaint : null;
  setLive(knownSheet, live && !plan);
  if (!plan) return;
  const sheetId = knownSheet;
  void plan.then(() => {
    if (!moving || knownSheet !== sheetId || page.planPaint || !page.isLive) return;
    setLive(sheetId, true);
    repaintBoard();
  });
}

/** The camera changed under a gesture: draw on the next frame, rest a little later. */
function moved(): void {
  startMove();
  if (!moveFrame) {
    moveFrame = requestAnimationFrame(() => {
      moveFrame = 0;
      placeWorld();
      if (performance.now() - lastAsk > ASK_MS) askPictures();
    });
  }
  window.clearTimeout(restTimer);
  restTimer = window.setTimeout(rest, REST_MS);
}

/** A camera set by a command (a page from the list, a fit): rest at once. */
function settle(): void {
  placeWorld();
  if (!moving) startMove();
  window.clearTimeout(restTimer);
  rest();
}

function rest(): void {
  restTimer = 0;
  const doc = host?.document();
  // The edge's own end settles the board.
  if (!doc || !shown || !cam || edge) return;
  if (deskHeld) {
    restTimer = window.setTimeout(rest, REST_MS);
    return;
  }
  placeWorld();
  window.clearTimeout(followTimer);
  followTimer = window.setTimeout(() => {
    if (!moving && shown) follow();
  }, FOLLOW_MS);
  moving = false;
  placeDesk();
  document.documentElement.classList.remove("ws-moving");
  deskTakesLostKeys();
  window.clearTimeout(wakeTimer);
  wakeTimer = window.setTimeout(() => {
    const now = host?.document();
    if (!moving && shown && now) wakePages(now);
  }, WAKE_MS);
  for (const sheetId of liveNow) pages.get(sheetId)?.sharpen(doc);
}

/** The board over the work area, where that is now. */
function placeBoard(area: DOMRect): void {
  for (const el of [root!, labels!]) {
    el.hidden = false;
    el.style.left = `${area.left}px`;
    el.style.top = `${area.top}px`;
    el.style.width = `${area.width}px`;
    el.style.height = `${area.height}px`;
    // Where the work area starts, for a card that hangs on the window (whole-set.css).
    document.documentElement.style.setProperty("--ws-side", `${area.left}px`);
    document.documentElement.style.setProperty("--ws-foot", `${innerHeight - area.top - area.height}px`);
  }
  boardBox = { left: area.left, top: area.top, width: Math.max(1, area.width), height: Math.max(1, area.height) };
}

/** Where an edge that says how far the desk moves will leave the board. */
function edgeEnd(from: { cam: BoardCam; width: number }, span: { from: number; to: number }): Edge["to"] {
  const width = from.width + span.to - span.from;
  if (!(span.from > 0 && span.to > 0 && width > 1) || Math.abs(width - from.width) < 1) return null;
  return { cam: camIn({ width, height: boardBox.height }, from), width };
}

/**
 * A side panel opens or shuts over 200 ms. The board stood still under it while the desk's page went along
 * with the desk, so the open page left its place in the set and stood over its neighbor (2026-12-27). Now
 * every page moves as one, by its picture, and the desk lands on its page when the edge rests.
 */
function edgeMoves(span: { from: number; to: number } | null): void {
  if (!shown || !cam) return;
  if (edge) {
    // The Properties panel says first that it moves, then how far.
    if (span && cam === edge.set) edge.to = edgeEnd(edge, span);
    return;
  }
  window.cancelAnimationFrame(glideFrame);
  // A panel moves while a fit is on its way: the board follows the panel from the fit.
  if (landing) cam = landing;
  landing = null;
  startMove();
  const start = { cam, width: boardBox.width };
  // The four insets are of the old window; the desk is out of sight now, so it can have all of it.
  applyInsets({ top: 0, right: 0, bottom: 0, left: 0 });
  const mine: Edge = { ...start, to: span ? edgeEnd(start, span) : null, set: cam, frame: 0 };
  edge = mine;
  const step = (): void => {
    if (edge !== mine || !shown) return;
    const area = workArea();
    if (area && area.width > 0) {
      placeBoard(area);
      // A wheel or a drag on the way takes the camera over; only the window goes on moving.
      if (cam === mine.set) {
        const to = mine.to;
        mine.set = to
          ? camBetween(start.cam, to.cam, Math.min(1, Math.max(0, (area.width - start.width) / (to.width - start.width))))
          : camIn(view(), start);
        cam = mine.set;
      }
      placeWorld();
    }
    mine.frame = requestAnimationFrame(step);
  };
  step();
}

function edgeRests(): void {
  const was = edge;
  edge = null;
  if (!was) return;
  cancelAnimationFrame(was.frame);
  const area = workArea();
  if (!shown || !area) return;
  placeBoard(area);
  if (cam === was.set) takeWidth(was, was.to && Math.abs(was.to.width - boardBox.width) < 1 ? was.to.cam : camIn(view(), was));
  settle();
  syncWholeSet();
}

function shownOnScreen(rect: PageRect): boolean {
  if (!cam) return false;
  const s = screenRect(rect, cam);
  const v = view();
  return s.left < v.width && s.top < v.height && s.left + s.width > 0 && s.top + s.height > 0;
}

/** Acrobat's rule: the page filling most of the window becomes the current page. */
function follow(): void {
  if (!cam || !host || deskFocus() !== "sheet" || isTextEntryTarget(document.activeElement)) return;
  const next = currentPage(rects, cam, view(), knownSheet);
  // Zoomed far out no page is being worked on: opening one would only paint the app again.
  if (!next || next === knownSheet || widthOf(next) < DESK_FROM) return;
  openPage(next);
}

/** Zoom about the window's middle, gliding: the zoom button, its menu and the keys (desk.ts `DeskPin`). */
function zoomBoard(to: { step: 1 | -1 } | { zoom: number }): boolean {
  if (!shown || !cam || deskFocus() === "viewport") return false;
  const from = cam;
  const up = "step" in to ? stepZoom(from.zoom, to.step) : to.zoom;
  // The desk's ladder ends at 4%; the board goes on down, so a set of any size fits.
  const zoom = "step" in to && to.step === -1 && up >= from.zoom ? from.zoom / 1.25 : up;
  const v = view();
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const start = performance.now();
  cancelAnimationFrame(glideFrame);
  landing = null;
  const tick = (): void => {
    const t = still ? 1 : Math.min(1, (performance.now() - start) / 220);
    const eased = 1 - (1 - t) ** 3;
    cam = zoomAbout(from, from.zoom * (Math.max(BOARD_MIN_ZOOM, zoom) / from.zoom) ** eased, v.width / 2, v.height / 2);
    moved();
    if (t < 1) glideFrame = requestAnimationFrame(tick);
  };
  tick();
  return true;
}

function markCurrent(): void {
  for (const [id, page] of pages) {
    page.el.classList.toggle("is-current", id === knownSheet);
    page.label.classList.toggle("is-current", id === knownSheet);
  }
}

/** Make a page the current one: the app opens its Sheet and the desk lands on it. */
function openPage(sheetId: string): void {
  if (!host) return;
  knownSheet = sheetId;
  askedSheet = sheetId;
  markCurrent();
  // The desk region moves onto the page first, so the new Sheet lands pinned in the right box.
  placeDesk();
  if (host.openSheetId() !== sheetId) host.openSheet(sheetId);
  // Before this frame is painted: the new Sheet's desk has no plan in it yet.
  holdPicture();
}

/** Adopt a camera the desk set itself (a zoom step, a reveal): the board follows its paper. */
function adoptDeskCamera(): void {
  if (!shown || moving || !cam || deskFocus() === "viewport") return;
  const rect = rectOf(knownSheet);
  const slot = document.querySelector<HTMLElement>("[data-desk] .paper-slot");
  const area = workArea();
  if (!rect || !slot || !area || document.documentElement.classList.contains("ws-off-page")) return;
  const r = slot.getBoundingClientRect();
  if (!(r.width > 0)) return;
  const zoom = r.width / rect.w;
  const want = pinPlace();
  if (want && Math.abs(want.left - r.left) < 1 && Math.abs(want.top - r.top) < 1 && Math.abs(zoom - cam.zoom) < 1e-4) return;
  cam = camForPagePlace(rect, zoom, r.left - area.left, r.top - area.top);
  settle();
}

// --- drawing it -----------------------------------------------------------------

function teardown(): void {
  const was = shown;
  shown = false;
  setDeskPin(null);
  cancelAnimationFrame(glideFrame);
  landing = null;
  liveNow.clear();
  pictures?.setShown(false);
  for (const page of pages.values()) page.destroy();
  pages.clear();
  rects = [];
  rectsKey = "";
  sectionSpots = [];
  for (const el of sectionEls) el.remove();
  sectionEls = [];
  cam = null;
  knownSheet = null;
  askedSheet = null;
  moving = false;
  if (edge) cancelAnimationFrame(edge.frame);
  edge = null;
  fit = null;
  before = null;
  regionSizes?.disconnect();
  watched = null;
  queue = [];
  window.clearTimeout(restTimer);
  window.clearTimeout(followTimer);
  window.clearTimeout(wakeTimer);
  if (root) root.hidden = true;
  if (labels) labels.hidden = true;
  const html = document.documentElement;
  html.classList.remove("has-whole-set", "ws-moving", "ws-off-page", "ws-desk-wait", "ws-desk-over");
  applyInsets({ top: 0, right: 0, bottom: 0, left: 0 });
  insets = { top: -1, right: -1, bottom: -1, left: -1 };
  if (was) requestAnimationFrame(() => cameraApi.peek()?.apply("fit-sheet"));
}

/** Entering: the current page stays exactly where the desk showed it. */
function entryCam(): BoardCam | null {
  const rect = rectOf(knownSheet);
  const area = workArea();
  if (!rect || !area) return null;
  const slot = document.querySelector<HTMLElement>("[data-desk] .paper-slot");
  const r = slot?.getBoundingClientRect();
  if (r && r.width > 0) return camForPagePlace(rect, r.width / rect.w, r.left - area.left, r.top - area.top);
  return camToFitPage(rect, view(), 48, cover());
}

function paintPages(doc: PlotDocument, force: boolean): void {
  if (!force && deskHeld) return;
  const now = performance.now();
  if (!force && now - lastPaint < REPAINT_MS) {
    window.clearTimeout(trailing);
    trailing = window.setTimeout(() => syncWholeSet(), REPAINT_MS);
    return;
  }
  lastPaint = now;
  if (!moving) wakePages(doc);
}

/** Draw the whole set on the next frame: after every paint of the app, and on resize. */
export function syncWholeSet(): void {
  if (typeof window === "undefined" || frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    doSync(false);
  });
}

function doSync(force: boolean): void {
  const doc = host?.document();
  const path = host?.jobPath() ?? null;
  if (!host || !doc || !path) {
    teardown();
    dropPictures();
    return;
  }
  if (loadedFor !== path) {
    loadedFor = path;
    state = readWholeSet(path);
    teardown();
  }
  const region = document.querySelector(".region-desk");
  if (!state.on || isPhone() || !region) {
    if (shown || root?.hidden === false) teardown();
    // Its pictures get ready off to the side, so it shows every Sheet the moment he turns it on.
    if (isPhone()) dropPictures();
    else usePictures(path, doc).setShown(false);
    return;
  }
  usePictures(path, doc).setShown(true);
  // The end of the edge's move draws it (edgeRests).
  if (edge) return;
  const entering = !shown;
  ensureRoot();
  if (entering) {
    shown = true;
    setDeskPin({ place: pinPlace, fit: fitCurrentPage, zoom: zoomBoard });
    host.onShown?.();
  }
  const area = workArea();
  if (!area) return;
  if (region !== watched && typeof ResizeObserver !== "undefined") {
    regionSizes ??= new ResizeObserver(() => syncWholeSet());
    regionSizes.disconnect();
    regionSizes.observe(region);
    watched = region;
  }
  const was = cam && !entering && Math.abs(area.width - boardBox.width) >= 1 ? { cam, width: boardBox.width } : null;
  placeBoard(area);
  // A panel that came or went without a glide (Reduce motion), or the window itself.
  if (was) takeWidth(was, camIn(view(), was));
  const open = host.openSheetId();
  let goal: BoardCam | null = null;
  if (open !== knownSheet) {
    // A Sheet picked in the tabs or the Sheets pane: go to its page.
    const jump = !entering && cam !== null && open !== askedSheet;
    knownSheet = open;
    askedSheet = null;
    syncPages(doc);
    const rect = rectOf(open);
    if (jump && rect && cam) {
      goal = showPageCam(rect, landing ?? cam);
    }
  } else {
    syncPages(doc);
  }
  if (!cam) cam = openingCam();
  document.documentElement.classList.add("has-whole-set");
  placeWorld();
  paintPages(doc, force || entering);
  if (goal) goToPage(goal);
  else if (!moving) placeDesk();
}

// --- gestures, keys, commands -------------------------------------------------------

const regime = createWheelRegimeLock();

function onWheel(event: WheelEvent): void {
  if (!cam || !root) return;
  cancelAnimationFrame(glideFrame);
  landing = null;
  event.preventDefault();
  event.stopPropagation();
  const r = boardBox;
  const intent = wheelIntent(event, r.height, regime(event, r.height));
  if (intent.kind === "zoom") cam = zoomAbout(cam, cam.zoom * intent.factor, event.clientX - r.left, event.clientY - r.top);
  else cam = { ...cam, x: cam.x - intent.dxPx, y: cam.y - intent.dyPx };
  moved();
}

/** A drag that pans the board; a press that does not move is a click. */
function trackPress(event: PointerEvent, onClick: ((e: PointerEvent) => void) | null): void {
  const startX = event.clientX;
  const startY = event.clientY;
  let lastX = startX;
  let lastY = startY;
  let panning = onClick === null;
  if (panning) root?.classList.add("is-panning");
  const move = (e: PointerEvent): void => {
    if (!panning && Math.hypot(e.clientX - startX, e.clientY - startY) > CLICK_SLOP) {
      panning = true;
      root?.classList.add("is-panning");
    }
    if (panning && cam) {
      cam = { ...cam, x: cam.x + e.clientX - lastX, y: cam.y + e.clientY - lastY };
      moved();
    }
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const up = (e: PointerEvent): void => {
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerup", up, true);
    window.removeEventListener("pointercancel", up, true);
    root?.classList.remove("is-panning");
    if (!panning && e.type === "pointerup") onClick?.(e);
  };
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerup", up, true);
  window.addEventListener("pointercancel", up, true);
}

/** A press on a page that is not the desk: it becomes the current page, and the Device under it is picked. */
function activate(sheetId: string, deviceId: string | null): void {
  if (!host) return;
  window.clearTimeout(restTimer);
  restTimer = 0;
  moving = false;
  document.documentElement.classList.remove("ws-moving");
  openPage(sheetId);
  doSync(true);
  if (deviceId) host.showDevice(deviceId);
  focusDeskForKeys(document.querySelector<HTMLElement>("[data-desk]"));
}

function bindBoard(el: HTMLElement): void {
  el.addEventListener("wheel", onWheel, { passive: false });
  el.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 && event.button !== 1) return;
    event.preventDefault();
    const target = event.target instanceof Element ? event.target : null;
    const label = target?.closest<HTMLElement>("[data-ws-label]");
    const pageEl = target?.closest<HTMLElement>("[data-ws-page]");
    if (event.button === 1 || (!pageEl && !label)) {
      trackPress(event, event.button === 1 ? null : () => {});
      return;
    }
    if (label) {
      const id = label.dataset.wsLabel!;
      trackPress(event, () => activate(id, null));
      return;
    }
    const id = pageEl!.dataset.wsPage!;
    const page = pages.get(id);
    // A page big enough to pick a Device on draws itself under the press; its picture has no Devices to hit.
    const doc = host?.document();
    if (doc && page && event.button === 0 && widthOf(id) >= DESK_FROM) page.show(documentWithoutMarks(doc), host?.selectedDeviceId() ?? null, zoomFor(page));
    const deviceId = event.button === 0 ? page?.deviceAt(event.clientX, event.clientY) ?? null : null;
    const armed = event.button === 0 && (host?.armed?.() ?? false);
    if (pressRoute({ button: event.button, current: id === knownSheet, armed, deviceId }) !== "own") {
      // One press: the page becomes the desk and the press goes on there (a drag, a draw).
      handOffPress({
        press: event,
        deviceId,
        deviceCenter: deviceId ? page?.markCenter(deviceId) ?? null : null,
        armed,
        activate: () => activate(id, null),
        click: (up) => activate(id, page?.deviceAt(up.clientX, up.clientY) ?? deviceId),
      });
      return;
    }
    trackPress(event, (e) => activate(id, pages.get(id)?.deviceAt(e.clientX, e.clientY) ?? null));
  });
}

/** Go to the page after or before the current one (Page Down, Page Up). */
export function stepWholeSetPage(direction: 1 | -1): void {
  if (!shown || !cam) return;
  const doc = host?.document();
  if (state.flow === "page" && doc) {
    // The next pair takes the place of this one, at the zoom he has.
    const first = stepSpread(setIds, state.arrange, knownSheet, direction);
    if (!first) return;
    knownSheet = first;
    syncPages(doc);
    const page = rectOf(first);
    const to = page ? showPageCam(page, landing ?? cam) : cam;
    openPage(first);
    goToPage(to);
    return;
  }
  const next = stepPage(rects, knownSheet, direction);
  const rect = rectOf(next);
  if (!next || !rect) return;
  const to = showPageCam(rect, landing ?? cam);
  openPage(next);
  goToPage(to);
}

function fitAll(): void {
  if (!shown) return;
  glideCam(fitAllCam());
}

export const WHOLE_SET_CHOICES: readonly { arrange: Arrange; label: string; words: string }[] = [
  { arrange: "column", label: "Whole set: one column", words: "whole set all sheets pages pdf continuous scroll stack column" },
  { arrange: "double", label: "Whole set: two side by side", words: "whole set all sheets pages double spread pair two up side by side" },
  { arrange: "cover", label: "Whole set: cover, then pairs", words: "whole set all sheets pages double spread cover book two up" },
  { arrange: "grid", label: "Whole set: grid", words: "whole set all sheets pages grid canvas overview" },
];

let installed = false;

/** `main.ts` hands over what the whole set needs from the app, once. */
export function installWholeSet(input: WholeSetHost): void {
  looksChanged.add(repaintBoard);
  host = input;
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("resize", () => syncWholeSet());
  window.addEventListener(DENSITY_EVENT, () => {
    if (shown && cam) settle();
  });
  window.addEventListener(HOLD_FITS_EVENT, (event) => {
    const detail = (event as CustomEvent<boolean | { from: number; to: number }>).detail;
    if (detail) edgeMoves(typeof detail === "object" ? detail : null);
    else edgeRests();
  });
  // The wheel and a middle-button or Space drag over the desk move the board,
  // except in Viewport mode, where only the plan moves (AGENTS.md: two cameras).
  window.addEventListener("wheel", (event) => {
    if (!shown || deskFocus() === "viewport") return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest(".region-desk")) onWheel(event);
  }, { capture: true, passive: false });
  window.addEventListener("pointerdown", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    deskHeld = Boolean(shown && target && !root?.contains(target) && !labels?.contains(target));
    if (!shown || deskFocus() === "viewport" || !target?.closest(".region-desk")) return;
    const desk = document.querySelector<HTMLElement>("[data-desk]");
    if (event.button !== 1 && !desk?.classList.contains("space-pan")) return;
    event.preventDefault();
    event.stopPropagation();
    deskHeld = false;
    trackPress(event, null);
  }, true);
  const release = (): void => {
    if (!deskHeld) return;
    deskHeld = false;
    syncWholeSet();
  };
  window.addEventListener("pointerup", release, true);
  window.addEventListener("pointercancel", release, true);
  window.addEventListener("keydown", (event) => {
    if (!shown || (event.key !== "PageDown" && event.key !== "PageUp")) return;
    if (event.ctrlKey || event.metaKey || event.altKey || isTextEntryTarget(event.target) || modalShown()) return;
    event.preventDefault();
    event.stopPropagation();
    stepWholeSetPage(event.key === "PageDown" ? 1 : -1);
  }, true);
  camera.onChange(() => {
    if (shown && !moving) requestAnimationFrame(adoptDeskCamera);
  });
  const enabled = (): boolean => Boolean(host?.document());
  registerCommand({ id: "whole-set", label: "Whole set", icon: "wholeSet", words: "whole set all sheets pages pdf view", run: () => setWholeSet(!state.on), enabled });
  for (const choice of WHOLE_SET_CHOICES) {
    registerCommand({ id: `whole-set:${choice.arrange}`, label: choice.label, icon: choice.arrange === "grid" ? "layoutGrid" : "wholeSet", words: choice.words, run: () => setWholeSet(true, choice.arrange), enabled });
  }
  registerCommand({ id: "whole-set:fit", label: "Show every page", icon: "layoutGrid", words: "whole set fit all pages zoom out overview", run: fitAll, enabled: () => shown });
  registerCommand({ id: "whole-set:next", label: "Next page", icon: "arrowDown", key: "Page Down", words: "whole set page next down", run: () => stepWholeSetPage(1), enabled: () => shown });
  registerCommand({ id: "whole-set:previous", label: "Previous page", icon: "arrowUp", key: "Page Up", words: "whole set page previous up back", run: () => stepWholeSetPage(-1), enabled: () => shown });
}
