import { isTextEntryTarget } from "../document/history.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { clampViewportInches } from "./drop-hit.ts";
import { arrowToPlanAxis } from "./viewport-camera.ts";
import { viewportInchesFromClient } from "./desk.ts";
import { figureSvg } from "./figures.ts";
import type { FigureId } from "../document/device.ts";
import { camera } from "../shell/contracts.ts";

/**
 * Placing a Block with no mouse (critique 5, finding 6). In the Stencil the
 * arrow keys walk the tiles and Enter arms one, as before. Armed from the
 * keyboard, a placement cursor stands in the middle of the plan: the arrows
 * move it (Shift for a long step), Enter drops the Device there, and the
 * cursor steps right so the next Enter drops the next tag beside it. Esc stops,
 * as it does for a click-armed Block. An arrow press arms the cursor too.
 */

export type KeyPlaceHost = {
  pending: () => { blockId: string; figure: FigureId | null; name: string } | null;
  sheet: () => Sheet | null;
  zoom: () => number;
  drop: (blockId: string, xIn: number, yIn: number) => void;
};

let host: KeyPlaceHost | null = null;
let cursor: { blockId: string; sheetId: string; xIn: number; yIn: number } | null = null;
let lastInput: "key" | "pointer" = "pointer";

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

/** Start the cursor in the middle of the part of the plan he can see. */
function startCursor(): boolean {
  const pending = host?.pending();
  const sheet = host?.sheet();
  const frame = viewport();
  const desk = frame?.closest<HTMLElement>("[data-desk]");
  if (!pending || !sheet || !frame || !desk || !host) return false;
  const f = frame.getBoundingClientRect();
  const d = desk.getBoundingClientRect();
  const cx = (Math.max(f.left, d.left) + Math.min(f.right, d.right)) / 2;
  const cy = (Math.max(f.top, d.top) + Math.min(f.bottom, d.bottom)) / 2;
  const at = viewportInchesFromClient(frame, host.zoom(), cx, cy, viewportBoxInches(sheet));
  cursor = { blockId: pending.blockId, sheetId: sheet.id, xIn: at.xIn, yIn: at.yIn };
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
    node.innerHTML = `<span class="key-place-cross"></span>${pending.figure ? figureSvg(pending.figure) : ""}`;
    document.body.append(node);
  }
  node.style.left = `${Math.round(at.x)}px`;
  node.style.top = `${Math.round(at.y)}px`;
}

/** One arrow step, in inches: 12 screen px, or 60 with Shift. */
function stepIn(long: boolean): number {
  const a = toClient(0, 0);
  const b = toClient(1, 0);
  const px = a && b ? Math.abs(b.x - a.x) : 96;
  return (long ? 60 : 12) / Math.max(px, 1e-6);
}

function onKey(event: KeyboardEvent): void {
  // Only a key that arms or moves counts; Shift for a 15° step does not bring the cursor.
  if (event.key === "Enter" || event.key === " " || event.key.startsWith("Arrow")) lastInput = "key";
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
  const box = viewportBoxInches(sheet);
  if (dir) {
    const step = stepIn(event.shiftKey);
    const along = arrowToPlanAxis(dir[0] * step, dir[1] * step);
    const next = clampViewportInches({ xIn: cursor.xIn + along.dx, yIn: cursor.yIn + along.dy }, box);
    cursor = { ...cursor, ...next };
    syncKeyPlace();
    return;
  }
  const { blockId, xIn, yIn } = cursor;
  // The next tag goes one long step to the right, so Enter, Enter lays a row.
  cursor = { ...cursor, ...clampViewportInches({ xIn: xIn + stepIn(true), yIn }, box) };
  host.drop(blockId, xIn, yIn);
  syncKeyPlace();
}

/** Arrow keys walk the Stencil's tiles by where they sit on screen. */
function onTileKey(event: KeyboardEvent): void {
  const tile = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>("[data-stencil] .tile[data-block-id]") : null;
  if (!tile || event.ctrlKey || event.metaKey || event.altKey) return;
  const dirs: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const dir = dirs[event.key];
  if (!dir) return;
  const tiles = [...document.querySelectorAll<HTMLElement>("[data-stencil] .tile[data-block-id]")].filter((node) => !node.hidden && node.getClientRects().length > 0);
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
    tile.closest("[data-left-pane]")?.querySelector<HTMLInputElement>("[data-stencil-search]")?.focus();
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
