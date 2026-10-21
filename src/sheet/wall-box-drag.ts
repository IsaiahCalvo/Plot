import type { PlotDocument } from "../document/model.ts";
import { withOverride } from "../document/overrides.ts";
import { findSheet, viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { generatedColumnSvg } from "../document/typical-drawing-svg.ts";
import { wallFieldPlan } from "../document/wall-fields/columns.ts";
import { R } from "../document/wall-fields/draw-wall.ts";
import { boxName, findBox, GearError, hideActions, offsetActions, type BoxRow } from "../document/wall-fields/gear-actions.ts";
import { gearKey, type WallOffset } from "../document/wall-fields/gear-overrides.ts";
import type { ClosetGear } from "../document/wall-fields/gear.ts";
import { wallSheetItems } from "../document/wall-fields/sheets.ts";
import { GRID_IN } from "../document/hand-gear.ts";
import { sheetHost } from "./sheet-manage.ts";

/**
 * Boxes on the wall layouts Plot draws, moved the way Visio moves a shape
 * (support.microsoft.com, "Select, move, resize, and rotate shapes"): press
 * a box and drag it, and the box itself moves under the pointer, snapped to
 * the 2 in grid of the layouts he draws himself, and kept on the plywood
 * (interaction-rules.md: "Shapes cannot leave the wall face"). Shift holds the
 * move to one axis; Esc puts it back; arrows nudge it a grid step, Shift+arrow
 * one screen pixel. The drop is the box's offset in the one overrides store
 * (gear-actions.ts), so it is one undo step and the closet card shows it with
 * "Use Plot's choice". A press on a box never picks the Viewport frame: on
 * this page a click picks the box (show-on.ts), as Visio does.
 */

const SLOP_PX = 3;
const GRID = GRID_IN.wall;

export type Spot = {
  readonly document: PlotDocument;
  readonly sheet: Sheet;
  readonly gear: ClosetGear;
  readonly row: BoxRow;
  readonly closetKey: string;
  readonly slot: string;
};

type Drawn = { readonly svg: string; readonly hit: { x: number; y: number }; readonly id: string };

/** The closet and box a hit names (`<closet key>/<slot>`; the closet key may hold a slash, the slot never does). */
export function wallBoxSpot(hit: Element): Spot | null {
  return spotOf(hit);
}

function spotOf(hit: Element): Spot | null {
  const host = sheetHost.peek();
  const document = host?.document();
  const sheet = document ? findSheet(document, host?.current() ?? "") : null;
  const name = hit.getAttribute("data-wall-box") ?? "";
  const cut = name.lastIndexOf("/");
  if (!document || !sheet || cut <= 0) return null;
  const closetKey = name.slice(0, cut), slot = name.slice(cut + 1);
  const gear = wallFieldPlan(document).gear.find((one) => one.closet.key === closetKey);
  if (!gear) return null;
  try {
    return { document, sheet, gear, row: findBox(gear, slot), closetKey, slot };
  } catch {
    return null;
  }
}

/** Can this box move on the plywood? Rack gear sits by rack unit and cannot. */
function movable(spot: Spot): boolean {
  try {
    offsetActions(spot.gear, spot.row, { dxIn: GRID, dyIn: 0 });
    return true;
  } catch {
    return false;
  }
}

const offsetOf = (spot: Spot): WallOffset => spot.row.item.offset ?? { dxIn: 0, dyIn: 0 };

/** The box's column drawn with the box at an offset, and where its hit then sits, Viewport inches. */
function drawnAt(spot: Spot, offset: WallOffset): Drawn | null {
  const doc = withOverride(spot.document, gearKey(spot.closetKey, spot.slot, "offset"), offset);
  const view = viewportBoxInches(spot.sheet);
  const tag = `gear:${spot.slot}`;
  for (const item of wallSheetItems(doc, spot.sheet, view.w, view.h)) {
    if (item.kind !== "generated") continue;
    const prim = item.column.drawing.prims.find((p) => p.t === "rect" && p.tag === tag);
    if (!prim || prim.t !== "rect") continue;
    const { box } = item.column;
    return { svg: generatedColumnSvg(item), hit: { x: item.x + (prim.x - box.x) * item.scale, y: item.y + (prim.y - box.y) * item.scale }, id: item.typicalId };
  }
  return null;
}

const snap = (v: number, step: number): number => Math.round(v / step) * step;

function svgOf(hit: Element): SVGSVGElement | null {
  return hit.closest<SVGSVGElement>("svg.wall-field-sheet");
}

function toSvg(svg: SVGSVGElement, x: number, y: number): { x: number; y: number } | null {
  const ctm = svg.getScreenCTM();
  if (!ctm) return null;
  const p = new DOMPoint(x, y).matrixTransform(ctm.inverse());
  return { x: p.x, y: p.y };
}

/** Swap in the column as drawn, and move the box's hit with it. */
function paint(svg: SVGSVGElement, hit: SVGRectElement, drawn: Drawn): void {
  const art = svg.querySelector(`g.ds-generated[data-typical-generated="${CSS.escape(drawn.id)}"]`);
  if (art) art.outerHTML = drawn.svg;
  hit.setAttribute("x", String(Math.round(drawn.hit.x * 1000) / 1000));
  hit.setAttribute("y", String(Math.round(drawn.hit.y * 1000) / 1000));
}

/** The offset a drawn spot really took: the plywood edge may stop the box short of where he asked. */
function tookOffset(spot: Spot, want: WallOffset, home: Drawn, scale: number): WallOffset {
  const now = drawnAt(spot, want);
  if (!now) return want;
  const was = offsetOf(spot);
  const k = 1 / (scale * R);
  const round = (v: number) => Math.round(v * 16) / 16;
  return { dxIn: round(was.dxIn + (now.hit.x - home.hit.x) * k), dyIn: round(was.dyIn + (now.hit.y - home.hit.y) * k) };
}

/** Viewport inches per real inch of this box's column. */
function scaleOf(spot: Spot, home: Drawn): number {
  const view = viewportBoxInches(spot.sheet);
  const item = wallSheetItems(spot.document, spot.sheet, view.w, view.h).find((one) => one.kind === "generated" && one.typicalId === home.id);
  return item && item.kind === "generated" ? item.scale : 1;
}

function commit(spot: Spot, offset: WallOffset, done: string): boolean {
  const was = offsetOf(spot);
  if (offset.dxIn === was.dxIn && offset.dyIn === was.dyIn) return true;
  try {
    const actions = offsetActions(spot.gear, spot.row, offset);
    return actions.length === 0 || (sheetHost.peek()?.run(actions, "Move a box", done) ?? false);
  } catch {
    return false;
  }
}

let cancelDrag: (() => void) | null = null;
/** The box he last pressed, for the arrows, Delete and its outline. */
let picked: string | null = null;

let pickSheet: CSSStyleSheet | null = null;

/**
 * The picked box wears Plot's pick outline, as a picked Visio shape shows its
 * selection box. A box that holds a Device is outlined by the Device's pick
 * already (show-on.ts); a UPS, a rack or a patch panel holds none, so a click
 * on one used to show nothing at all. A sheet of its own, so it lasts across
 * repaints of the page.
 */
function setPicked(key: string | null): void {
  picked = key;
  if (typeof CSSStyleSheet === "undefined") return;
  if (!pickSheet) {
    try {
      pickSheet = new CSSStyleSheet();
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, pickSheet];
    } catch {
      return;
    }
  }
  pickSheet.replaceSync(key ? `.wall-field-sheet .ds-box-hit[data-wall-box="${CSS.escape(key)}"]:not(.is-dragging) { fill: var(--accent-wash); fill-opacity: 0.4; stroke: var(--accent); stroke-width: 2px; vector-effect: non-scaling-stroke; }` : "");
}

/** The box picked on the open G Sheet, if any. */
export function pickedWallBox(): string | null {
  return picked;
}

/** Pick a box by its hit key, or let go of it (null). */
export function pickWallBox(key: string | null): void {
  setPicked(key);
}

/**
 * Delete on a picked box takes it off the wall layout, as Visio's Delete
 * takes a shape off the page ("Keyboard shortcuts for Visio": Delete). Plot
 * drew the box, so the closet card's Hide is the delete: one undo step, and
 * the card's Show brings it back. A box that holds a Device is that Device,
 * so Delete there is the plan's Delete (it asks first); a rack or a panel's
 * part says where to change it.
 */
function hidePicked(): boolean {
  const hit = picked ? document.querySelector<SVGRectElement>(`[data-desk] svg.wall-field-sheet [data-wall-box="${CSS.escape(picked)}"]`) : null;
  const spot = hit ? spotOf(hit) : null;
  if (!hit || !spot || spot.row.item.deviceId) return false;
  const host = sheetHost.peek();
  try {
    const actions = hideActions(spot.document, spot.gear, spot.row, true);
    if (actions.length > 0) host?.run(actions, "Hide a box", "");
    setPicked(null);
  } catch (error) {
    if (!(error instanceof GearError)) throw error;
    host?.say(error.message);
  }
  return true;
}

function startDrag(event: PointerEvent, svg: SVGSVGElement, hit: SVGRectElement, spot: Spot): void {
  const home = drawnAt(spot, offsetOf(spot));
  const start = toSvg(svg, event.clientX, event.clientY);
  if (!home || !start) return;
  const scale = scaleOf(spot, home);
  const from = offsetOf(spot);
  const sx = event.clientX, sy = event.clientY;
  let dragging = false;
  let want: WallOffset = from;
  let shown = `${from.dxIn},${from.dyIn}`;
  let frame = 0;
  const draw = (): void => {
    frame = 0;
    const key = `${want.dxIn},${want.dyIn}`;
    if (key === shown) return;
    const drawn = drawnAt(spot, want);
    if (!drawn) return;
    shown = key;
    paint(svg, hit, drawn);
  };
  const move = (e: PointerEvent): void => {
    if (!dragging && Math.hypot(e.clientX - sx, e.clientY - sy) < SLOP_PX) return;
    dragging = true;
    hit.classList.add("is-dragging");
    const p = toSvg(svg, e.clientX, e.clientY);
    if (!p) return;
    let dx = (p.x - start.x) / (scale * R), dy = (p.y - start.y) / (scale * R);
    // Shift holds the move to one axis, the longer one (Visio: "hold down SHIFT while you drag").
    if (e.shiftKey) {
      if (Math.abs(dx) > Math.abs(dy)) dy = 0;
      else dx = 0;
    }
    want = { dxIn: snap(from.dxIn + dx, GRID), dyIn: snap(from.dyIn + dy, GRID) };
    if (!frame) frame = requestAnimationFrame(draw);
  };
  const stop = (): void => {
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerup", done, true);
    window.removeEventListener("pointercancel", done, true);
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    cancelDrag = null;
    hit.classList.remove("is-dragging");
  };
  const putBack = (): void => {
    stop();
    if (shown !== `${from.dxIn},${from.dyIn}`) paint(svg, hit, home);
  };
  const done = (e: PointerEvent): void => {
    if (frame) draw();
    stop();
    if (!dragging) return;
    if (e.type === "pointercancel") { putBack(); return; }
    const took = tookOffset(spot, want, home, scale);
    if (!commit(spot, took, `Moved ${boxName(spot.row.item)}. Ctrl+Z puts it back.`)) paint(svg, hit, home);
  };
  cancelDrag = putBack;
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerup", done, true);
  window.addEventListener("pointercancel", done, true);
}

function nudge(key: string, fine: boolean): boolean {
  const desk = document.querySelector("[data-desk]");
  const hit = picked ? desk?.querySelector<SVGRectElement>(`svg.wall-field-sheet [data-wall-box="${CSS.escape(picked)}"]`) : null;
  const spot = hit ? spotOf(hit) : null;
  if (!hit || !spot || !movable(spot)) return false;
  const svg = svgOf(hit);
  const home = drawnAt(spot, offsetOf(spot));
  if (!svg || !home) return false;
  const scale = scaleOf(spot, home);
  const a = toSvg(svg, 0, 0), b = toSvg(svg, 1, 0);
  const pixel = a && b ? Math.abs(b.x - a.x) / (scale * R) : 0;
  // Arrows a grid step; Shift+arrow one screen pixel, on sixteenths (Visio: "hold down SHIFT while pressing an arrow key").
  const step = fine ? Math.max(1 / 16, Math.round(pixel * 16) / 16) : GRID;
  const was = offsetOf(spot);
  const dx = key === "ArrowLeft" ? -step : key === "ArrowRight" ? step : 0;
  const dy = key === "ArrowUp" ? -step : key === "ArrowDown" ? step : 0;
  const took = tookOffset(spot, { dxIn: was.dxIn + dx, dyIn: was.dyIn + dy }, home, scale);
  commit(spot, took, `Moved ${boxName(spot.row.item)}`);
  return true;
}

const typing = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/** The box under a point, unless his own Shapes, Notes or Markers sit over it (they keep the press, as on the desk). */
function boxUnder(x: number, y: number): SVGRectElement | null {
  if (typeof document.elementsFromPoint !== "function") return null;
  for (const node of document.elementsFromPoint(x, y)) {
    if (node.closest("[data-shape-id], [data-text-shape], [data-notes-frame], [data-marker-id]")) return null;
    if (node instanceof SVGRectElement && node.matches("svg.wall-field-sheet [data-wall-box]")) return node;
  }
  return null;
}

let bound = false;

/** Bind once, on the window, so every repaint of a G Sheet keeps it. */
export function bindWallBoxDrag(): void {
  if (bound || typeof window === "undefined") return;
  bound = true;
  window.addEventListener("pointerdown", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const hit = target?.closest<SVGRectElement>("svg.wall-field-sheet [data-wall-box]") ?? (target?.closest("[data-desk]") ? boxUnder(event.clientX, event.clientY) : null);
    const svg = hit ? svgOf(hit) : null;
    if (!hit || !svg || (event.button !== 0 && event.button !== 2)) {
      if (!target?.closest("[data-selection-section], [data-closet-card], .canvas-menu")) setPicked(null);
      return;
    }
    const spot = spotOf(hit);
    if (!spot) return;
    setPicked(hit.getAttribute("data-wall-box"));
    // On a wall layout a press on a box is the box's, never the Viewport frame's.
    event.stopPropagation();
    // A right-click picks the box and opens its menu (generated-shape-menu.ts); it never drags.
    if (event.button === 2) return;
    if (event.shiftKey || event.ctrlKey || event.metaKey || !movable(spot)) return;
    event.preventDefault();
    startDrag(event, svg, hit, spot);
  }, true);
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && cancelDrag) { cancelDrag(); event.preventDefault(); event.stopPropagation(); return; }
    if (!picked || typing(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Escape") { setPicked(null); return; }
    if ((event.key === "Delete" || event.key === "Backspace") && !event.shiftKey) {
      if (hidePicked()) { event.preventDefault(); event.stopPropagation(); }
      return;
    }
    if (!event.key.startsWith("Arrow")) return;
    if (nudge(event.key, event.shiftKey)) { event.preventDefault(); event.stopPropagation(); }
  }, true);
}
