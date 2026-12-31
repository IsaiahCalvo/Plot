import { isTextEntryTarget } from "../document/history.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { viewportInchesFromClient } from "./desk.ts";
import { camera } from "../shell/contracts.ts";

/**
 * Placing a Block with no mouse (critique 5, finding 6). In the Stencil the
 * arrow keys walk the tiles and Enter arms one, as before. Armed from the
 * keyboard, a placement cursor stands in the middle of the plan: the arrows
 * move it (Shift for a long step), Enter drops the Device there, and the
 * cursor steps right so the next Enter drops the next tag beside it. Esc stops,
 * as it does for a click-armed Block. An arrow press arms the cursor too.
 * A Library symbol is placed the same way, from its card.
 */

export type KeyPending = {
  blockId: string;
  art: string;
  name: string;
  /** A Library symbol shows at the size it lands, and turned as R left it. A Block shows its tile's symbol. */
  shown?: { widthPx: number; heightPx: number; turn: string };
};

export type KeyPlaceHost = {
  /** `art` is the symbol as the tile and the mouse's ghost draw it, a Block made from a picture too. */
  pending: () => KeyPending | null;
  sheet: () => Sheet | null;
  zoom: () => number;
  drop: (blockId: string, xIn: number, yIn: number) => void;
};

/** What the arrows walk and Enter arms: a Block's tile, or a Library symbol's card. */
const TILES = "[data-stencil] .tile[data-block-id], [data-stencil] .lib-card[data-symbol-id]";
const tileId = (tile: HTMLElement): string => tile.dataset.blockId ?? `${SYMBOL}${tile.dataset.symbolId}`;
/** A Library symbol's id among the Blocks' ids. */
export const SYMBOL = "symbol:";

let host: KeyPlaceHost | null = null;
let cursor: { blockId: string; sheetId: string; xIn: number; yIn: number } | null = null;
let lastInput: "key" | "pointer" = "pointer";
/** The tile the keys armed. They work the plan while the cursor stands, and go back to the tile on Esc. */
let armedFrom: string | null = null;
let stopped = false;

/** Esc was pressed on what the keys armed, by a listener that may run before this one: the keys go back to its tile. */
export function stopKeyPlace(): void {
  stopped = true;
}

export function provideKeyPlace(next: KeyPlaceHost): void {
  host = next;
}

function viewport(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-desk] [data-viewport]");
}

/** Inches to client px, from two probes of the desk's own client-to-inches map. */
function toClient(xIn: number, yIn: number): { x: number; y: number } | null {
  const frame = viewport();
  if (!frame || !host) return null;
  const zoom = host.zoom();
  // Three probes, so a turned view's map inverts too: plan = a + x u + y v.
  const a = viewportInchesFromClient(frame, zoom, 0, 0);
  const bx = viewportInchesFromClient(frame, zoom, 100, 0);
  const by = viewportInchesFromClient(frame, zoom, 0, 100);
  const u = { x: (bx.xIn - a.xIn) / 100, y: (bx.yIn - a.yIn) / 100 };
  const v = { x: (by.xIn - a.xIn) / 100, y: (by.yIn - a.yIn) / 100 };
  const det = u.x * v.y - u.y * v.x;
  if (!det) return null;
  const dx = xIn - a.xIn;
  const dy = yIn - a.yIn;
  return { x: (dx * v.y - dy * v.x) / det, y: (u.x * dy - u.y * dx) / det };
}

function say(text: string): void {
  let live = document.querySelector<HTMLElement>("[data-key-place-say]");
  if (!live) {
    live = document.createElement("p");
    live.className = "sr-only";
    live.setAttribute("aria-live", "polite");
    live.dataset.keyPlaceSay = "";
    document.body.append(live);
  }
  live.textContent = text;
}

/** The part of the plan he can see, in client px. */
function inView(): { left: number; right: number; top: number; bottom: number } | null {
  const frame = viewport();
  const f = frame?.getBoundingClientRect();
  const d = frame?.closest("[data-desk]")?.getBoundingClientRect();
  if (!f || !d) return null;
  const box = { left: Math.max(f.left, d.left), right: Math.min(f.right, d.right), top: Math.max(f.top, d.top), bottom: Math.min(f.bottom, d.bottom) };
  return box.right > box.left && box.bottom > box.top ? box : null;
}

/** The spot this many screen px from the cursor. The plan has no end, but the cursor never leaves what shows. */
function spotBy(dx: number, dy: number, sheet: Sheet): { xIn: number; yIn: number } | null {
  const frame = viewport();
  const at = cursor ? toClient(cursor.xIn, cursor.yIn) : null;
  const room = inView();
  if (!frame || !host || !at || !room) return null;
  const x = Math.min(room.right, Math.max(room.left, at.x + dx));
  const y = Math.min(room.bottom, Math.max(room.top, at.y + dy));
  return viewportInchesFromClient(frame, host.zoom(), x, y, viewportBoxInches(sheet));
}

/** Start the cursor in the middle of the part of the plan he can see. */
function startCursor(): boolean {
  const pending = host?.pending();
  const sheet = host?.sheet();
  const frame = viewport();
  const desk = frame?.closest<HTMLElement>("[data-desk]");
  if (!pending || !sheet || !frame || !desk || !host) return false;
  const room = inView() ?? frame.getBoundingClientRect();
  const cx = (room.left + room.right) / 2;
  const cy = (room.top + room.bottom) / 2;
  const at = viewportInchesFromClient(frame, host.zoom(), cx, cy, viewportBoxInches(sheet));
  cursor = { blockId: pending.blockId, sheetId: sheet.id, xIn: at.xIn, yIn: at.yIn };
  // Left on the tile, the arrows walked the tiles and the next Enter let the Block go again.
  const tile = document.activeElement?.closest<HTMLElement>(TILES);
  if (tile) {
    armedFrom = tileId(tile);
    desk.focus({ preventScroll: true });
  }
  say(`${pending.name} ready. Arrows move it, Enter drops it, Esc stops.`);
  return true;
}

/** After a paint, and after each key: draw the cursor where it stands, or take it away. */
export function syncKeyPlace(): void {
  const pending = host?.pending() ?? null;
  const sheet = host?.sheet() ?? null;
  if (!pending || !sheet || (cursor && (cursor.blockId !== pending.blockId || cursor.sheetId !== sheet.id))) {
    cursor = null;
  }
  if (!cursor && pending && sheet && lastInput === "key") startCursor();
  if (!pending && armedFrom) {
    const tile = [...document.querySelectorAll<HTMLElement>(TILES)].find((node) => tileId(node) === armedFrom);
    if (stopped && document.activeElement?.matches("body, [data-desk]")) tile?.focus({ preventScroll: true });
    armedFrom = null;
  }
  let node = document.querySelector<HTMLElement>("[data-key-place]");
  const at = cursor ? toClient(cursor.xIn, cursor.yIn) : null;
  if (!cursor || !pending || !at) {
    node?.remove();
    return;
  }
  if (!node || node.dataset.keyPlace !== pending.blockId) {
    node?.remove();
    node = document.createElement("div");
    node.className = "key-place";
    node.dataset.keyPlace = pending.blockId;
    node.setAttribute("aria-hidden", "true");
    node.innerHTML = `<span class="key-place-cross"></span>${pending.art}`;
    document.body.append(node);
  }
  const drawn = node.querySelector<SVGElement>(":scope > svg");
  if (drawn && pending.shown) {
    const { widthPx, heightPx, turn } = pending.shown;
    Object.assign(drawn.style, { width: `${widthPx}px`, height: `${heightPx}px`, inset: "auto", left: `calc(50% - ${widthPx / 2}px)`, top: `calc(50% - ${heightPx / 2}px)`, rotate: turn });
  }
  node.style.left = `${Math.round(at.x)}px`;
  node.style.top = `${Math.round(at.y)}px`;
}

/** One arrow step, in screen px: a long one with Shift. */
const STEP = 12;
const LONG_STEP = 60;

function onKey(event: KeyboardEvent): void {
  // Only a key that arms or moves counts; Shift for a 15° step does not bring the cursor.
  if (event.key === "Enter" || event.key === " " || event.key.startsWith("Arrow")) lastInput = "key";
  stopped = event.key === "Escape";
  if (!host?.pending() || event.ctrlKey || event.metaKey || event.altKey || isTextEntryTarget(event.target)) return;
  const from = event.target instanceof Element ? event.target : null;
  if (from?.closest("[data-stencil], .dialog, .popover, .canvas-menu, .command-line, .schedule-dock, .props-panel")) return;
  const arrows: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const dir = arrows[event.key];
  if (!dir && event.key !== "Enter") return;
  if (!cursor && !startCursor()) return;
  const sheet = host.sheet();
  if (!cursor || !sheet) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  // Enter held down on a tile must not go on to lay a row of Devices.
  if (event.repeat && !dir) return;
  if (dir) {
    const step = event.shiftKey ? LONG_STEP : STEP;
    cursor = { ...cursor, ...spotBy(dir[0] * step, dir[1] * step, sheet) };
    syncKeyPlace();
    return;
  }
  const { blockId, xIn, yIn } = cursor;
  // The next tag goes one long step to the right, so Enter, Enter lays a row. At the right edge it goes down.
  const at = toClient(xIn, yIn);
  const room = inView();
  const full = Boolean(at && room && at.x + LONG_STEP > room.right);
  cursor = { ...cursor, ...(full ? spotBy(0, LONG_STEP, sheet) : spotBy(LONG_STEP, 0, sheet)) };
  host.drop(blockId, xIn, yIn);
  syncKeyPlace();
}

/** Arrow keys walk the Stencil's tiles by where they sit on screen. */
function onTileKey(event: KeyboardEvent): void {
  const tile = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>(TILES) : null;
  if (!tile || event.ctrlKey || event.metaKey || event.altKey) return;
  const dirs: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const dir = dirs[event.key];
  if (!dir) return;
  const tiles = [...document.querySelectorAll<HTMLElement>(TILES)].filter((node) => !node.hidden && node.getClientRects().length > 0);
  const here = tile.getBoundingClientRect();
  const hx = here.left + here.width / 2;
  const hy = here.top + here.height / 2;
  let best: { node: HTMLElement; cost: number } | null = null;
  for (const node of tiles) {
    if (node === tile) continue;
    const box = node.getBoundingClientRect();
    const dx = box.left + box.width / 2 - hx;
    const dy = box.top + box.height / 2 - hy;
    const along = dx * dir[0] + dy * dir[1];
    if (along <= 4) continue;
    const across = Math.abs(dir[0] ? dy : dx);
    const cost = along + across * 3;
    if (!best || cost < best.cost) best = { node, cost };
  }
  event.preventDefault();
  event.stopImmediatePropagation();
  if (best) {
    best.node.focus();
    best.node.scrollIntoView({ block: "nearest" });
  } else if (event.key === "ArrowUp") {
    // Up from the top row goes back to the search Down came from (round four, fault 86).
    tile.closest("[data-left-pane]")?.querySelector<HTMLInputElement>(tile.matches(".lib-card") ? "[data-library-search]" : "[data-stencil-search]")?.focus();
  }
}

let installed = false;

export function installKeyPlace(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("pointerdown", () => (lastInput = "pointer"), true);
  window.addEventListener("keydown", onTileKey, true);
  window.addEventListener("keydown", onKey, true);
  // The plan moves under a still cursor when he scrolls or zooms.
  camera.onChange(() => {
    if (cursor) requestAnimationFrame(syncKeyPlace);
  });
}
