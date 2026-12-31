import type { PlotDocument } from "../document/model.ts";
import { isTextEntryTarget } from "../document/history.ts";
import { allSheets, viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { paperSizeOf } from "../document/symbol-actions.ts";
import { librarySymbol, type LibrarySymbol } from "../library/catalog.ts";
import { closeOverlaidLeftPanel, closePhoneDrawer } from "../shell/bind-chrome.ts";
import { placeMode } from "../shell/place-bar.ts";
import { currentDocument, selectItems } from "../shell/contracts.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { PX_PER_IN } from "./camera.ts";
import { clampViewportInches, clientRectOf, stencilDropTarget } from "./drop-hit.ts";
import { clientToViewportWorldInches, liveViewportCam, liveViewportTurn } from "./viewport-camera.ts";
import { applyLibraryFilter, libraryView } from "./library-panel.ts";
import { symbolPreviewSvg } from "./symbol-svg.ts";
import { isWallSymbol, openingFactFor, wallDropFor } from "./library-opening.ts";
import { setFocusedOpening } from "./wall-focus.ts";
import { SYMBOL, stopKeyPlace, syncKeyPlace, type KeyPending } from "./key-place.ts";
import { DRAG_START_PX } from "./handle-kit.ts";

/**
 * Placing a library symbol, as Rayon places a block: drag a card onto the
 * Viewport, or click a card and then click the Viewport. While one is armed a
 * true-size ghost rides the pointer; R turns it a quarter, Esc puts it down.
 * Once mode disarms after one drop; Loop keeps it for the next.
 */

export type PlaceCtx = {
  document: PlotDocument;
  getZoom: () => number;
  onRejected: (message: string) => void;
  onArmed: (message: string) => void;
};

let ctx: PlaceCtx | null = null;
let ghost: HTMLElement | null = null;
let turn = 0;

export function setPlaceCtx(next: PlaceCtx): void {
  ctx = next;
  installArmedListeners();
}

function sheetOnDesk(document: PlotDocument): Sheet | undefined {
  const desk = globalThis.document.querySelector("[data-desk]");
  const id = desk instanceof HTMLElement ? desk.dataset.sheetId : undefined;
  return id ? allSheets(document).find((item) => item.id === id) : undefined;
}

/** The symbol's size on screen as it will land. */
function shownSize(symbol: LibrarySymbol, sheet: Sheet | undefined): { widthPx: number; heightPx: number } {
  const size = sheet ? paperSizeOf(symbol, sheet) : { widthIn: symbol.worldW / 72, heightIn: symbol.worldH / 72 };
  // Both cameras: a view zoomed inside its frame shows the drop bigger.
  const k = PX_PER_IN * (ctx?.getZoom() ?? 1) * liveViewportCam().zoom;
  return { widthPx: Math.max(12, size.widthIn * k), heightPx: Math.max(12, size.heightIn * k) };
}

/** The armed symbol, for the keys to place as they place a Block (key-place.ts). */
export function symbolForKeys(): KeyPending | null {
  const symbol = libraryView.armed ? librarySymbol(libraryView.armed) : undefined;
  if (!symbol) return null;
  const shown = { ...shownSize(symbol, ctx ? sheetNow(ctx) : undefined), turn: ghostTurn() };
  return { blockId: `${SYMBOL}${symbol.id}`, art: symbolPreviewSvg(symbol, "lib-ghost-svg", 0), name: symbol.name, shown };
}

/** Enter with the keys' cross at this spot. */
export function placeSymbolByKey(xIn: number, yIn: number): void {
  const symbol = libraryView.armed ? librarySymbol(libraryView.armed) : undefined;
  if (!symbol) return;
  const keep = placeMode.repeat !== "once";
  placeAt(symbol, { xIn, yIn });
  if (!keep) armSymbol(null);
}

function makeGhost(symbol: LibrarySymbol, x: number, y: number): HTMLElement {
  ghost?.remove();
  const node = document.createElement("div");
  node.className = "lib-ghost";
  node.dataset.deviceGhost = "";
  node.dataset.symbolId = symbol.id;
  node.innerHTML = symbolPreviewSvg(symbol, "lib-ghost-svg", 0);
  const sheet = ctx ? sheetNow(ctx) : undefined;
  // The drawing's own box fills the ghost, so the ghost is the drop at true size.
  const size = shownSize(symbol, sheet);
  node.style.width = `${size.widthPx}px`;
  node.style.height = `${size.heightPx}px`;
  node.style.setProperty("--turn", ghostTurn());
  document.body.append(node);
  ghost = node;
  moveGhost(x, y);
  return node;
}

/**
 * The ghost's turn on screen: its own quarter turns plus a turned view's turn,
 * so it shows the drop as it will sit (it keeps to the plan's axes).
 */
function ghostTurn(): string {
  return `${(turn + liveViewportTurn()) % 360}deg`;
}

function moveGhost(x: number, y: number): void {
  if (ghost) {
    ghost.style.left = `${x}px`;
    ghost.style.top = `${y}px`;
    ghost.toggleAttribute("data-on-wall", ghostOnWall(x, y));
  }
}

/** True while a door or window with an Opening kind is over a Wall: it will drop in. */
function ghostOnWall(clientX: number, clientY: number): boolean {
  const c = ctx;
  const armed = ghost?.dataset.symbolId;
  const symbol = armed ? librarySymbol(armed) : undefined;
  const viewport = document.querySelector<HTMLElement>("[data-viewport]");
  const sheet = c ? sheetNow(c) : undefined;
  if (!c || !symbol || !viewport || !sheet || !isWallSymbol(symbol) || !openingFactFor(symbol)) {
    return false;
  }
  const at = planInchesAt(viewport, c.getZoom(), clientX, clientY, viewportBoxInches(sheet));
  return wallDropFor({ symbol, sheet, at, zoom: c.getZoom() })?.type === "opening";
}

function dropGhost(): void {
  ghost?.remove();
  ghost = null;
  document.querySelector("[data-viewport]")?.classList.remove("is-drop");
}

function target(clientX: number, clientY: number, startX: number, startY: number) {
  return stencilDropTarget({
    clientX,
    clientY,
    startX,
    startY,
    viewport: clientRectOf(document.querySelector("[data-viewport]")),
    titleBlock: clientRectOf(document.querySelector("[data-title-block]")),
    unplaced: null,
    notes: clientRectOf(document.querySelector("[data-notes-frame]")),
    covered: Boolean(
      document
        .elementsFromPoint(clientX, clientY)
        .find((node) => !node.closest("[data-device-ghost]"))
        ?.closest(".left-panel, .props-panel, .phone-drawer, .phone-bottom, .dock-slot, .lib-ghost"),
    ),
  });
}

/**
 * The open Sheet as the job is now. The panel is bound once and an edit on the plan does not bind it again, so
 * the document it was given goes stale: a placed symbol was not found to pick, and a Wall drawn since took no door.
 */
function sheetNow(c: PlaceCtx): ReturnType<typeof sheetOnDesk> {
  return sheetOnDesk(currentDocument.peek()?.() ?? c.document);
}

/** Put the symbol down at a client point. True when it landed. */
function place(symbolId: string, clientX: number, clientY: number): boolean {
  const c = ctx;
  const viewport = document.querySelector<HTMLElement>("[data-viewport]");
  const sheet = c ? sheetNow(c) : undefined;
  const symbol = librarySymbol(symbolId);
  if (!c || !viewport || !sheet || !symbol) {
    c?.onRejected("Open a Page to place a symbol");
    return false;
  }
  // The one screen-to-plan mapping, both cameras and a turned view's turn.
  return placeAt(symbol, planInchesAt(viewport, c.getZoom(), clientX, clientY, viewportBoxInches(sheet)));
}

/** Put the symbol down at a spot on the plan. */
function placeAt(symbol: LibrarySymbol, at: { xIn: number; yIn: number }): boolean {
  const c = ctx;
  const sheet = c ? sheetNow(c) : undefined;
  if (!c || !sheet) return false;
  // A door or window on a Wall becomes that Wall's Opening (library-opening.ts).
  const wall = wallDropFor({ symbol, sheet, at, zoom: c.getZoom() });
  if (wall?.type === "opening") {
    panelAction.peek()?.(wall.action, wall.done);
    setFocusedOpening({ wallId: wall.wallId, openingId: wall.id });
    selectItems.peek()?.([{ kind: "shape", id: wall.wallId }]);
    return true;
  }
  const id = crypto.randomUUID();
  panelAction.peek()?.({ type: "placeSymbol", sheetId: sheet.id, symbolId: symbol.id, at, id, rotationDeg: turn }, `Placed ${symbol.name}`);
  if (ctx && sheetNow(ctx)?.shapes.some((shape) => shape.id === id)) {
    selectItems.peek()?.([{ kind: "shape", id }]);
  }
  if (wall?.type === "no-kind") {
    c.onArmed(wall.note);
  }
  return true;
}

export function armSymbol(symbolId: string | null): void {
  const wasArmed = libraryView.armed !== null;
  libraryView.armed = symbolId;
  if (!symbolId) {
    turn = 0;
    dropGhost();
    syncKeyPlace();
    // The dock comes back in place of the placing bar.
    if (wasArmed) ctx?.onArmed("");
  } else {
    leaveSearch();
    closePhoneDrawer();
    // At 1024 the Libraries panel lies over the plan: it gets out of the way, as it does for a Block (UI audit 37).
    closeOverlaidLeftPanel();
    // Before the words below paint the window: that paint keeps the keys where they are.
    syncKeyPlace();
    const symbol = librarySymbol(symbolId);
    if (symbol) {
      // The Block's shape, "Click the plan…", so the status line says it and no toast repeats the placing bar.
      ctx?.onArmed(`Click the plan to place ${symbol.name}. R turns it, Esc stops.`);
    }
  }
  document.querySelectorAll<HTMLElement>(".lib-card").forEach((card) => {
    card.setAttribute("aria-pressed", String(card.dataset.symbolId === symbolId));
  });
}

/**
 * What rides the pointer takes the keys, so Esc stops it and R turns it. With them still in the search
 * box he found it with, Esc cleared the words and R typed an r. Enter in the box lets go the same way.
 */
export function leaveSearch(): void {
  const field = document.activeElement;
  if (field instanceof HTMLInputElement && field.matches("[data-stencil-search], [data-library-search]")) field.blur();
}

/** A press on a card: a drag drops it where it lets go; a tap arms it. */
export function startCardDrag(symbolId: string, event: PointerEvent): void {
  const symbol = librarySymbol(symbolId);
  if (!symbol) {
    return;
  }
  const startX = event.clientX;
  const startY = event.clientY;
  let dragging = false;
  const move = (e: PointerEvent): void => {
    if (!dragging && Math.hypot(e.clientX - startX, e.clientY - startY) >= DRAG_START_PX) {
      dragging = true;
      makeGhost(symbol, e.clientX, e.clientY);
    }
    moveGhost(e.clientX, e.clientY);
    document.querySelector("[data-viewport]")?.classList.toggle("is-drop", dragging && target(e.clientX, e.clientY, startX, startY) === "viewport");
  };
  const stop = (): void => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", finish);
    window.removeEventListener("pointercancel", finish);
    window.removeEventListener("keydown", escape, true);
    dropGhost();
  };
  // Escape drops nothing, as from a Block's tile (suite drag rule 7): it cleared the search, and letting go placed the symbol anyway.
  const escape = (key: KeyboardEvent): void => {
    if (key.key !== "Escape" || !dragging) return;
    key.preventDefault();
    key.stopImmediatePropagation();
    stop();
  };
  const finish = (e: PointerEvent): void => {
    const where = target(e.clientX, e.clientY, startX, startY);
    stop();
    if (e.type === "pointercancel") {
      return;
    }
    if (where === "pick") {
      armSymbol(libraryView.armed === symbolId ? null : symbolId);
      return;
    }
    if (where === "viewport") {
      place(symbolId, e.clientX, e.clientY);
      return;
    }
    // Let go over the panel or off the paper: nothing happens, as in Rayon.
    if (where === "title-block" || where === "notes") {
      ctx?.onRejected(where === "title-block" ? "Drop it in the Viewport, not on the title block" : "Drop it in the Viewport, not on Keynotes");
    }
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", finish);
  window.addEventListener("pointercancel", finish);
  window.addEventListener("keydown", escape, true);
}

function onArmedMove(event: PointerEvent): void {
  const armed = libraryView.armed;
  if (!armed) {
    return;
  }
  const over = target(event.clientX, event.clientY, Number.NaN, Number.NaN) === "viewport";
  if (over && !ghost) {
    const symbol = librarySymbol(armed);
    if (symbol) {
      makeGhost(symbol, event.clientX, event.clientY);
    }
  } else if (!over && ghost) {
    dropGhost();
  }
  moveGhost(event.clientX, event.clientY);
}

function onArmedDown(event: PointerEvent): void {
  const armed = libraryView.armed;
  if (!armed || event.button !== 0 || target(event.clientX, event.clientY, Number.NaN, Number.NaN) !== "viewport") {
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  const keep = placeMode.repeat !== "once";
  place(armed, event.clientX, event.clientY);
  if (!keep) {
    armSymbol(null);
  }
}

function onArmedKey(event: KeyboardEvent): void {
  if (!libraryView.armed || isTextEntryTarget(event.target)) {
    return;
  }
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    stopKeyPlace();
    armSymbol(null);
    applyLibraryFilter();
  } else if (event.key === "r" || event.key === "R") {
    event.preventDefault();
    event.stopPropagation();
    turn = (turn + (event.shiftKey ? 270 : 90)) % 360;
    ghost?.style.setProperty("--turn", ghostTurn());
    syncKeyPlace();
  }
}

function installArmedListeners(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (marks.__plotLibraryArm) {
    return;
  }
  marks.__plotLibraryArm = true;
  window.addEventListener("pointermove", onArmedMove, true);
  window.addEventListener("pointerdown", onArmedDown, true);
  window.addEventListener("keydown", onArmedKey, true);
}

/** A client point to plan inches through the live view: both cameras and its turn, kept inside the box. */
function planInchesAt(viewport: HTMLElement, zoom: number, clientX: number, clientY: number, box: { w: number; h: number }): { xIn: number; yIn: number } {
  const frame = clientRectOf(viewport) ?? viewport.getBoundingClientRect();
  return clampViewportInches(clientToViewportWorldInches({ frame, sheetZoom: zoom, cam: liveViewportCam(), clientX, clientY }), box);
}
