import "../styles/whole-set.css";
import type { PlotDocument } from "../document/model.ts";
import { drawingNumber } from "../document/sheet.ts";
import { isTextEntryTarget } from "../document/history.ts";
import { SetPage } from "../sheet/set-page.ts";
import { setDeskPin } from "../sheet/desk.ts";
import { createWheelRegimeLock, wheelIntent } from "../sheet/wheel.ts";
import { camera, cameraApi, showStatus } from "./contracts.ts";
import { registerCommand } from "./command-registry.ts";
import { focusDeskForKeys } from "./tab-start.ts";
import { handOffPress, pressRoute } from "./press-handoff.ts";
import {
  WHOLE_SET_OFF,
  camForPagePlace,
  camToFitAll,
  camToFitPage,
  camToShowPage,
  currentPage,
  layoutGrid,
  layoutPages,
  pagesNear,
  readWholeSet,
  screenRect,
  stepPage,
  writeWholeSet,
  zoomAbout,
  type Arrange,
  type BoardCam,
  type Cover,
  type PageRect,
  type SectionSpot,
  type WholeSetState,
} from "./whole-set-layout.ts";

/**
 * The whole set view (docs/ui/whole-set/DESIGN.md). Every Sheet is a page on
 * one board with one camera. The current page is the real desk: the desk
 * region is shrunk to the part of the page on screen and its paper is pinned
 * onto the page. Every other page is a live view (set-page.ts). While the
 * board moves the desk is hidden and the current page shows as a live view.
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
};

const PHONE_MAX = 767;
/** The board rests this long after the last wheel tick or drag before the desk comes back. */
const REST_MS = 140;
/** The current page changes only once the board has been still this long: a new Sheet is a full paint of the app. */
const FOLLOW_MS = 450;
let followTimer = 0;
/** Pages near the view draw again once the board has been still this long. */
const WAKE_MS = 300;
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
let labels: HTMLElement | null = null;
const pages = new Map<string, SetPage>();
let rects: PageRect[] = [];
let rectsKey = "";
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
let insets = { top: -1, right: -1, bottom: -1, left: -1 };

function isPhone(): boolean {
  return typeof window !== "undefined" && window.innerWidth <= PHONE_MAX;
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

/** Turn the whole set on (in an arrangement) or off. */
export function setWholeSet(on: boolean, arrange: Arrange = state.arrange): void {
  if (!host?.document()) return;
  if (on && isPhone()) {
    showStatus.peek()?.("The whole set needs a wider window.");
    return;
  }
  if (on === state.on && arrange === state.arrange) return;
  const arrangeChanged = on && state.on && arrange !== state.arrange;
  state = { on, arrange };
  save();
  // A split gives the desk back first, so the board measures the whole desk, not one pane (bughunt 12).
  beforeShow?.();
  if (arrangeChanged) {
    rectsKey = "";
    cam = null;
  }
  doSync(true);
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

function fitAllCam(): BoardCam {
  return camToFitAll(rects, view(), 48, cover());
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
  root.append(world);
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
  const key = `${state.arrange}|${inputs.map((p) => `${p.sheetId}:${p.widthIn}x${p.heightIn}`).join(",")}`;
  if (key !== rectsKey) {
    rectsKey = key;
    const grid = state.arrange === "grid" ? layoutGrid(inputs, gridAspect()) : null;
    rects = grid ? grid.rects : layoutPages(inputs, state.arrange);
    sectionSpots = grid ? grid.sections : [];
  }
  syncSectionLabels(document);
  const ids = new Set(rects.map((rect) => rect.sheetId));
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
    const draft = document.sections.some((section) => section.sheets.some((sheet) => sheet.id === rect.sheetId && sheet.inSet === false));
    page.el.classList.toggle("is-draft", draft);
    page.label.classList.toggle("is-draft", draft);
  }
}

/** One small name per Section beside its first row in the grid: "B · Floor Plans", or "B" when zoomed far out. */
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
    el.dataset.letter = spot.section;
    el.dataset.title = title ? `${spot.section} · ${title}` : spot.section;
  });
}

function placeSectionLabels(): void {
  if (!cam) return;
  sectionSpots.forEach((spot, at) => {
    const el = sectionEls[at];
    if (!el) return;
    const width = spot.w * cam!.zoom - 12;
    const words = width >= 96 ? el.dataset.title ?? "" : el.dataset.letter ?? "";
    if (el.textContent !== words) el.textContent = words;
    el.style.transform = `translate(${Math.round(cam!.x + spot.x * cam!.zoom + 4)}px, ${Math.round(cam!.y + spot.y * cam!.zoom)}px)`;
    el.style.maxWidth = `${Math.max(12, Math.round(width))}px`;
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

/**
 * Bring the pages near the view alive and let the far ones go blank. Nothing
 * is drawn while the board moves: a page that comes into view mid-fling shows
 * as blank paper with its name, as a PDF viewer does, and fills in at rest.
 * At rest the pages are drawn a few at a time, the ones on screen first, so a
 * click or the next wheel tick never waits for the whole set.
 */
function wakePages(doc: PlotDocument): void {
  if (!cam) return;
  const v = view();
  const near = pagesNear(rects, cam, v, WAKE_MARGIN);
  const keep = pagesNear(rects, cam, v, SLEEP_MARGIN);
  const onScreen: string[] = [];
  const nearby: string[] = [];
  for (const rect of rects) {
    const page = pages.get(rect.sheetId);
    if (!page) continue;
    if (!keep.has(rect.sheetId)) {
      page.sleep();
      continue;
    }
    if (!near.has(rect.sheetId) && !page.isLive) continue;
    // The current page sits under the desk: drawn last, ready for the next move.
    if (rect.sheetId === knownSheet) continue;
    (shownOnScreen(rect) ? onScreen : nearby).push(rect.sheetId);
  }
  queue = [...onScreen, ...nearby];
  if (knownSheet && pages.has(knownSheet)) queue.push(knownSheet);
  pump(doc);
}

function pump(doc: PlotDocument): void {
  if (queueFrame || queue.length === 0) return;
  queueFrame = requestAnimationFrame(() => {
    queueFrame = 0;
    if (moving || !shown) return;
    const selected = host?.selectedDeviceId() ?? null;
    const started = performance.now();
    while (queue.length > 0 && performance.now() - started < 12) {
      const page = pages.get(queue.shift()!);
      if (page) page.show(host?.document() ?? doc, selected, zoomFor(page));
    }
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
  const off = right - left < 48 || bottom - top < 48;
  html.classList.toggle("ws-off-page", off);
  if (off) return;
  applyInsets({ top, left, right: Math.round(area.width - right), bottom: Math.round(area.height - bottom) });
  cameraApi.peek()?.refit();
}

/** Where the desk's paper goes: the pin the desk reads (desk.ts `setDeskPin`). */
function pinPlace(): { zoom: number; left: number; top: number } | null {
  const area = workArea();
  const rect = rectOf(knownSheet);
  if (!shown || !area || !rect || !cam) return null;
  const s = screenRect(rect, cam);
  return { zoom: cam.zoom, left: area.left + s.left, top: area.top + s.top };
}

function fitCurrentPage(): void {
  const rect = rectOf(knownSheet);
  if (!rect) return;
  cam = camToFitPage(rect, view());
  settle();
}

// --- moving, resting, following -----------------------------------------------

function deskFocus(): string {
  return document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus ?? "sheet";
}

/** The board starts to move: the desk steps aside and its page shows live. */
function startMove(): void {
  if (moving) return;
  moving = true;
  document.documentElement.classList.add("ws-moving");
  const doc = host?.document();
  const page = pages.get(knownSheet ?? "");
  if (doc && page) page.show(doc, host?.selectedDeviceId() ?? null, zoomFor(page));
}

/** The camera changed under a gesture: draw on the next frame, rest a little later. */
function moved(): void {
  startMove();
  if (!moveFrame) {
    moveFrame = requestAnimationFrame(() => {
      moveFrame = 0;
      placeWorld();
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
  if (!doc || !shown || !cam) return;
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
  // Pages draw again a little later: a mouse wheel turned notch by notch rests between notches.
  window.clearTimeout(wakeTimer);
  wakeTimer = window.setTimeout(() => {
    const now = host?.document();
    if (!moving && shown && now) wakePages(now);
  }, WAKE_MS);
  for (const rect of rects) {
    if (shownOnScreen(rect)) pages.get(rect.sheetId)?.sharpen(doc);
  }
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
  if (!next || next === knownSheet) return;
  openPage(next);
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
  queue = [];
  window.clearTimeout(restTimer);
  window.clearTimeout(followTimer);
  window.clearTimeout(wakeTimer);
  if (root) root.hidden = true;
  if (labels) labels.hidden = true;
  const html = document.documentElement;
  html.classList.remove("has-whole-set", "ws-moving", "ws-off-page");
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
  return camToFitPage(rect, view());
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
    return;
  }
  const entering = !shown;
  ensureRoot();
  if (entering) {
    shown = true;
    setDeskPin({ place: pinPlace, fit: fitCurrentPage });
  }
  const area = workArea();
  if (!area) return;
  for (const el of [root!, labels!]) {
    el.hidden = false;
    el.style.left = `${area.left}px`;
    el.style.top = `${area.top}px`;
    el.style.width = `${area.width}px`;
    el.style.height = `${area.height}px`;
  }
  boardBox = { left: area.left, top: area.top, width: Math.max(1, area.width), height: Math.max(1, area.height) };
  const open = host.openSheetId();
  let jumped = false;
  if (open !== knownSheet) {
    // A Sheet picked in the tabs or the Sheets pane: go to its page.
    const jump = !entering && cam !== null && open !== askedSheet;
    knownSheet = open;
    askedSheet = null;
    syncPages(doc);
    const rect = rectOf(open);
    if (jump && rect && cam) {
      cam = camToShowPage(rect, cam, view());
      jumped = true;
    }
  } else {
    syncPages(doc);
  }
  if (!cam) cam = state.arrange === "grid" && rects.length > 0 ? fitAllCam() : entryCam();
  document.documentElement.classList.add("has-whole-set");
  placeWorld();
  paintPages(doc, force || entering);
  if (jumped) settle();
  else if (!moving) placeDesk();
}

// --- gestures, keys, commands -------------------------------------------------------

const regime = createWheelRegimeLock();

function onWheel(event: WheelEvent): void {
  if (!cam || !root) return;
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
  const next = stepPage(rects, knownSheet, direction);
  const rect = rectOf(next);
  if (!next || !rect) return;
  cam = camToShowPage(rect, cam, view());
  openPage(next);
  settle();
}

function fitAll(): void {
  if (!shown) return;
  cam = fitAllCam();
  settle();
}

export const WHOLE_SET_CHOICES: readonly { arrange: Arrange; label: string; words: string }[] = [
  { arrange: "column", label: "Whole set: one column", words: "whole set all sheets pages pdf continuous scroll stack column" },
  { arrange: "grid", label: "Whole set: grid", words: "whole set all sheets pages grid canvas overview" },
];

let installed = false;

/** `main.ts` hands over what the whole set needs from the app, once. */
export function installWholeSet(input: WholeSetHost): void {
  host = input;
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("resize", () => syncWholeSet());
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
    if (event.ctrlKey || event.metaKey || event.altKey || isTextEntryTarget(event.target)) return;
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
