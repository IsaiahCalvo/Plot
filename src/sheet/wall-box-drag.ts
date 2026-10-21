import type { PlotDocument } from "../document/model.ts";
import { withOverride } from "../document/overrides.ts";
import { findSheet, viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { generatedColumnSvg } from "../document/typical-drawing-svg.ts";
import { wallFieldPlan } from "../document/wall-fields/columns.ts";
import { R } from "../document/wall-fields/draw-wall.ts";
import { boxName, findBox, GearError, hideActions, offsetActions, type BoxRow } from "../document/wall-fields/gear-actions.ts";
import { gearKey, type WallOffset } from "../document/wall-fields/gear-overrides.ts";
import type { ClosetGear } from "../document/wall-fields/gear.ts";
import { wallColumnsOnSheet, wallSheetItems } from "../document/wall-fields/sheets.ts";
import { GRID_IN } from "../document/hand-gear.ts";
import { sheetHost } from "./sheet-manage.ts";
import { clearFramePick, pickFrame } from "./frame-pick.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { selection } from "../shell/contracts.ts";
import { pickDevices, pickedDeviceIds } from "../shell/show-on.ts";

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

/** The columns as drawn (svg by column id) and where each box's hit sits, by hit key, Viewport inches. */
type Drawn = { readonly columns: ReadonlyMap<string, string>; readonly hits: ReadonlyMap<string, { x: number; y: number }> };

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

const keyOf = (spot: Spot): string => `${spot.closetKey}/${spot.slot}`;

/** The columns drawn with each box at its offset, and where each box's hit then sits. */
function drawnAt(spots: readonly Spot[], offsets: readonly WallOffset[]): Drawn | null {
  const first = spots[0];
  if (!first) return null;
  let doc = first.document;
  spots.forEach((spot, at) => {
    doc = withOverride(doc, gearKey(spot.closetKey, spot.slot, "offset"), offsets[at]);
  });
  const view = viewportBoxInches(first.sheet);
  const closetOf = new Map(wallColumnsOnSheet(doc, first.sheet).map((column) => [column.id, column.closetKey]));
  const closets = new Set(spots.map((spot) => spot.closetKey));
  const columns = new Map<string, string>();
  const hits = new Map<string, { x: number; y: number }>();
  for (const item of wallSheetItems(doc, first.sheet, view.w, view.h)) {
    if (item.kind !== "generated") continue;
    const closetKey = closetOf.get(item.typicalId);
    if (!closetKey || !closets.has(closetKey)) continue;
    columns.set(item.typicalId, generatedColumnSvg(item));
    const { box } = item.column;
    for (const spot of spots) {
      if (spot.closetKey !== closetKey) continue;
      const prim = item.column.drawing.prims.find((p) => p.t === "rect" && p.tag === `gear:${spot.slot}`);
      if (prim && prim.t === "rect") hits.set(keyOf(spot), { x: item.x + (prim.x - box.x) * item.scale, y: item.y + (prim.y - box.y) * item.scale });
    }
  }
  return hits.size > 0 ? { columns, hits } : null;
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

const hitFor = (svg: SVGSVGElement, key: string): SVGRectElement | null => svg.querySelector<SVGRectElement>(`[data-wall-box="${CSS.escape(key)}"]`);

/** Swap in the columns as drawn, and move each box's hit with it. */
function paint(svg: SVGSVGElement, drawn: Drawn): void {
  for (const [id, art] of drawn.columns) {
    const old = svg.querySelector(`g.ds-generated[data-typical-generated="${CSS.escape(id)}"]`);
    if (old) old.outerHTML = art;
  }
  for (const [key, at] of drawn.hits) {
    const hit = hitFor(svg, key);
    hit?.setAttribute("x", String(Math.round(at.x * 1000) / 1000));
    hit?.setAttribute("y", String(Math.round(at.y * 1000) / 1000));
  }
}

/** Viewport inches per real inch of this box's column. */
function scaleOf(spot: Spot): number {
  const view = viewportBoxInches(spot.sheet);
  const id = wallColumnsOnSheet(spot.document, spot.sheet).find((column) => column.closetKey === spot.closetKey)?.id;
  const item = wallSheetItems(spot.document, spot.sheet, view.w, view.h).find((one) => one.kind === "generated" && one.typicalId === id);
  return item && item.kind === "generated" ? item.scale : 1;
}

/**
 * Where the picked boxes land moved by `want` (real inches): each stops at
 * its plywood's edge, so the move every box can take is the shortest one on
 * each axis, and the group keeps its shape (Visio moves a selection as one).
 */
function groupMove(spots: readonly Spot[], scales: readonly number[], home: Drawn, want: WallOffset): { delta: WallOffset; drawn: Drawn | null } {
  const tried = drawnAt(spots, spots.map((spot) => ({ dxIn: offsetOf(spot).dxIn + want.dxIn, dyIn: offsetOf(spot).dyIn + want.dyIn })));
  if (!tried) return { delta: want, drawn: null };
  const round = (v: number) => Math.round(v * 16) / 16;
  let dx = want.dxIn, dy = want.dyIn;
  spots.forEach((spot, at) => {
    const was = home.hits.get(keyOf(spot)), now = tried.hits.get(keyOf(spot));
    if (!was || !now) return;
    const k = 1 / (scales[at]! * R);
    const tx = round((now.x - was.x) * k), ty = round((now.y - was.y) * k);
    if (Math.abs(tx) < Math.abs(dx)) dx = tx;
    if (Math.abs(ty) < Math.abs(dy)) dy = ty;
  });
  if (dx === want.dxIn && dy === want.dyIn) return { delta: want, drawn: tried };
  const delta = { dxIn: dx, dyIn: dy };
  return { delta, drawn: drawnAt(spots, spots.map((spot) => ({ dxIn: offsetOf(spot).dxIn + dx, dyIn: offsetOf(spot).dyIn + dy }))) };
}

/** Move every box by `delta` as one undo step. */
function commit(spots: readonly Spot[], delta: WallOffset, done: string): boolean {
  if (delta.dxIn === 0 && delta.dyIn === 0) return true;
  try {
    const actions = spots.flatMap((spot) => offsetActions(spot.gear, spot.row, { dxIn: offsetOf(spot).dxIn + delta.dxIn, dyIn: offsetOf(spot).dyIn + delta.dyIn }));
    return actions.length === 0 || (sheetHost.peek()?.run(actions, spots.length === 1 ? "Move a box" : "Move boxes", done) ?? false);
  } catch {
    return false;
  }
}

let cancelDrag: (() => void) | null = null;
/** The boxes picked on the open G Sheet, by hit key: the arrows, Delete and a drag act on all of them. */
let picks: string[] = [];

let pickSheet: CSSStyleSheet | null = null;

/**
 * Each picked box wears Plot's pick outline, as a picked Visio shape shows its
 * selection box. A box that holds a Device is outlined by the Device's pick
 * already (show-on.ts); a UPS, a rack or a patch panel holds none, so a click
 * on one used to show nothing at all. A sheet of its own, so it lasts across
 * repaints of the page.
 */
function setPicks(keys: readonly string[]): void {
  picks = [...new Set(keys)];
  if (typeof CSSStyleSheet === "undefined") return;
  if (!pickSheet) {
    try {
      pickSheet = new CSSStyleSheet();
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, pickSheet];
    } catch {
      return;
    }
  }
  const list = picks.map((key) => `.wall-field-sheet .ds-box-hit[data-wall-box="${CSS.escape(key)}"]:not(.is-dragging)`).join(", ");
  pickSheet.replaceSync(list ? `:is(${list}) { fill: var(--accent-wash); fill-opacity: 0.4; stroke: var(--accent); stroke-width: 2px; vector-effect: non-scaling-stroke; }` : "");
}

/** The first box picked on the open G Sheet, if any. */
export function pickedWallBox(): string | null {
  return picks[0] ?? null;
}

/** Pick a box by its hit key, or let go (null). A box already in the pick keeps the pick as it is, as Visio's right-click does. */
export function pickWallBox(key: string | null): void {
  if (key && picks.includes(key)) return;
  setPicks(key ? [key] : []);
}

function deskSvg(): SVGSVGElement | null {
  return document.querySelector<SVGSVGElement>("[data-desk] svg.wall-field-sheet");
}

/** The picked boxes still on the open page, as spots. */
function pickedSpots(): Spot[] {
  const svg = deskSvg();
  if (!svg) return [];
  return picks.flatMap((key) => {
    const hit = hitFor(svg, key);
    const spot = hit ? spotOf(hit) : null;
    return spot ? [spot] : [];
  });
}

/**
 * Delete on the pick takes its boxes off the wall layout, as Visio's Delete
 * takes shapes off the page ("Keyboard shortcuts for Visio": Delete). Plot
 * drew the boxes, so the closet card's Hide is the delete: one undo step for
 * all of them. A box that holds a Device is that Device, so a pick of only
 * those leaves Delete to the plan's (it asks first); a rack or a panel's part
 * says where to change it.
 */
function hidePicked(): boolean {
  const spots = pickedSpots();
  const own = spots.filter((spot) => !spot.row.item.deviceId);
  if (own.length === 0) return false;
  const host = sheetHost.peek();
  const actions: ReturnType<typeof hideActions> = [];
  let refused = "";
  for (const spot of own) {
    try {
      actions.push(...hideActions(spot.document, spot.gear, spot.row, true));
    } catch (error) {
      if (!(error instanceof GearError)) throw error;
      refused ||= error.message;
    }
  }
  if (actions.length > 0) {
    host?.run(actions, own.length === 1 ? "Hide a box" : "Hide boxes", "");
    setPicks(picks.filter((key) => !own.some((spot) => keyOf(spot) === key)));
  } else if (refused) {
    host?.say(refused);
  }
  return true;
}

function startDrag(event: PointerEvent, svg: SVGSVGElement, spots: readonly Spot[]): void {
  const home = drawnAt(spots, spots.map(offsetOf));
  const start = toSvg(svg, event.clientX, event.clientY);
  if (!home || !start) return;
  const scales = spots.map(scaleOf);
  // The pressed box's column sets the grid step under the pointer.
  const scale = scales[0]!;
  const hits = spots.flatMap((spot) => hitFor(svg, keyOf(spot)) ?? []);
  const sx = event.clientX, sy = event.clientY;
  let dragging = false;
  let want: WallOffset = { dxIn: 0, dyIn: 0 };
  let took: WallOffset = want;
  let shown = "0,0";
  let frame = 0;
  const draw = (): void => {
    frame = 0;
    const key = `${want.dxIn},${want.dyIn}`;
    if (key === shown) return;
    const moved = groupMove(spots, scales, home, want);
    if (!moved.drawn) return;
    shown = key;
    took = moved.delta;
    paint(svg, moved.drawn);
  };
  const move = (e: PointerEvent): void => {
    if (!dragging && Math.hypot(e.clientX - sx, e.clientY - sy) < SLOP_PX) return;
    dragging = true;
    hits.forEach((hit) => hit.classList.add("is-dragging"));
    const p = toSvg(svg, e.clientX, e.clientY);
    if (!p) return;
    let dx = (p.x - start.x) / (scale * R), dy = (p.y - start.y) / (scale * R);
    // Shift holds the move to one axis, the longer one (Visio: "hold down SHIFT while you drag").
    if (e.shiftKey) {
      if (Math.abs(dx) > Math.abs(dy)) dy = 0;
      else dx = 0;
    }
    // The pressed box snaps to the grid; the others keep their places beside it.
    const lead = offsetOf(spots[0]!);
    want = { dxIn: snap(lead.dxIn + dx, GRID) - lead.dxIn, dyIn: snap(lead.dyIn + dy, GRID) - lead.dyIn };
    if (!frame) frame = requestAnimationFrame(draw);
  };
  const stop = (): void => {
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerup", done, true);
    window.removeEventListener("pointercancel", done, true);
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    cancelDrag = null;
    hits.forEach((hit) => hit.classList.remove("is-dragging"));
  };
  const putBack = (): void => {
    stop();
    if (shown !== "0,0") paint(svg, home);
  };
  const done = (e: PointerEvent): void => {
    if (frame) draw();
    stop();
    // A click that never travelled picks the pressed box alone, as the click picks its Device alone (show-on.ts).
    if (!dragging) {
      if (spots.length > 1) setPicks([keyOf(spots[0]!)]);
      return;
    }
    if (e.type === "pointercancel") { putBack(); return; }
    const words = spots.length === 1 ? `Moved ${boxName(spots[0]!.row.item)}. Ctrl+Z puts it back.` : `Moved ${spots.length} boxes. Ctrl+Z puts them back.`;
    if (!commit(spots, took, words)) paint(svg, home);
  };
  cancelDrag = putBack;
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerup", done, true);
  window.addEventListener("pointercancel", done, true);
}

function nudge(key: string, fine: boolean): boolean {
  const svg = deskSvg();
  const spots = pickedSpots().filter(movable);
  if (!svg || spots.length === 0) return false;
  const home = drawnAt(spots, spots.map(offsetOf));
  if (!home) return false;
  const scales = spots.map(scaleOf);
  const a = toSvg(svg, 0, 0), b = toSvg(svg, 1, 0);
  const pixel = a && b ? Math.abs(b.x - a.x) / (scales[0]! * R) : 0;
  // Arrows a grid step; Shift+arrow one screen pixel, on sixteenths (Visio: "hold down SHIFT while pressing an arrow key").
  const step = fine ? Math.max(1 / 16, Math.round(pixel * 16) / 16) : GRID;
  const dx = key === "ArrowLeft" ? -step : key === "ArrowRight" ? step : 0;
  const dy = key === "ArrowUp" ? -step : key === "ArrowDown" ? step : 0;
  const { delta } = groupMove(spots, scales, home, { dxIn: dx, dyIn: dy });
  commit(spots, delta, spots.length === 1 ? `Moved ${boxName(spots[0]!.row.item)}` : `Moved ${spots.length} boxes`);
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

/** The Devices the picked boxes hold or show, for the selection bar and the card. */
function devicesOf(keys: readonly string[]): string[] {
  const svg = deskSvg();
  if (!svg) return [];
  return keys.flatMap((key) => {
    const hit = hitFor(svg, key);
    const own = hit?.getAttribute("data-pick-device");
    return own ? [own] : [];
  });
}

/** Pick these boxes, and the Devices they hold so the right panel and the plan agree. */
function pickBoxes(keys: readonly string[]): void {
  setPicks(keys);
  clearFramePick();
  const doc = sheetHost.peek()?.document();
  const ids = devicesOf(keys);
  if (doc && ids.length > 0) pickDevices(doc, ids, sheetHost.peek()?.current() ?? "", true);
  else if (doc && pickedDeviceIds(selection.get() ?? doc.selection).length > 0) panelAction.peek()?.({ type: "clearSelection" }, "");
}

/** Every box on the open page (Visio's Ctrl+A, "Select all"). */
function pickAll(): boolean {
  const svg = deskSvg();
  if (!svg) return false;
  pickBoxes([...svg.querySelectorAll<SVGRectElement>("[data-wall-box]")].map((hit) => hit.getAttribute("data-wall-box") ?? "").filter(Boolean));
  return true;
}

/**
 * A drag from empty paper on a wall layout draws Visio's area select: the
 * boxes wholly inside it are picked (Visio's "Area Select" takes "shapes that
 * are completely inside the area"); Shift adds them to the pick. A press that
 * does not travel is a click, and picks the Viewport frame as before.
 */
function startArea(event: PointerEvent, svg: SVGSVGElement, sheetId: string): void {
  const sx = event.clientX, sy = event.clientY;
  const adding = event.shiftKey || event.ctrlKey || event.metaKey;
  let box: HTMLDivElement | null = null;
  let rect = { left: sx, top: sy, right: sx, bottom: sy };
  const move = (e: PointerEvent): void => {
    if (!box && Math.hypot(e.clientX - sx, e.clientY - sy) < SLOP_PX) return;
    if (!box) {
      box = document.createElement("div");
      box.className = "wall-area-pick";
      box.setAttribute("aria-hidden", "true");
      document.body.append(box);
    }
    rect = { left: Math.min(sx, e.clientX), top: Math.min(sy, e.clientY), right: Math.max(sx, e.clientX), bottom: Math.max(sy, e.clientY) };
    box.style.transform = `translate(${rect.left}px, ${rect.top}px)`;
    box.style.width = `${rect.right - rect.left}px`;
    box.style.height = `${rect.bottom - rect.top}px`;
  };
  const end = (): void => {
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerup", up, true);
    window.removeEventListener("pointercancel", cancel, true);
    window.removeEventListener("keydown", key, true);
    box?.remove();
    cancelDrag = null;
  };
  const up = (): void => {
    const drew = box !== null;
    end();
    if (!drew) {
      setPicks([]);
      if (sheetHost.peek()?.document()?.selection.kind !== "none") panelAction.peek()?.({ type: "clearSelection" }, "");
      pickFrame(sheetId);
      return;
    }
    const inside = [...svg.querySelectorAll<SVGRectElement>("[data-wall-box]")].filter((hit) => {
      const r = hit.getBoundingClientRect();
      return r.left >= rect.left && r.right <= rect.right && r.top >= rect.top && r.bottom <= rect.bottom;
    }).map((hit) => hit.getAttribute("data-wall-box") ?? "");
    pickBoxes(adding ? [...picks, ...inside] : inside);
  };
  const cancel = (): void => end();
  const key = (e: KeyboardEvent): void => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    end();
  };
  cancelDrag = end;
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerup", up, true);
  window.addEventListener("pointercancel", cancel, true);
  window.addEventListener("keydown", key, true);
}

/** A press on the wall page's paper, away from his own Shapes and the page's other controls, in Sheet mode with the pick tool. */
function paperPress(event: PointerEvent): { svg: SVGSVGElement; sheetId: string } | null {
  const target = event.target instanceof Element ? event.target : null;
  const desk = target?.closest<HTMLElement>("[data-desk]");
  if (!desk || event.button !== 0 || desk.dataset.focus !== "sheet" || (desk.dataset.tool ?? "select") !== "select") return null;
  if (desk.classList.contains("space-pan") || desk.classList.contains("is-panning")) return null;
  if (!target?.closest("[data-viewport]") || target.closest("[data-shape-id], [data-text-shape], [data-notes-frame], [data-marker-id], .viewport-tools, .sheet-tools")) return null;
  const svg = desk.querySelector<SVGSVGElement>("svg.wall-field-sheet");
  return svg && desk.dataset.sheetId ? { svg, sheetId: desk.dataset.sheetId } : null;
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
      const paper = !hit ? paperPress(event) : null;
      if (paper) {
        // Ahead of the frame's own pick (desk-tools.ts), which would flash blue under a box select.
        event.stopPropagation();
        event.preventDefault();
        startArea(event, paper.svg, paper.sheetId);
        return;
      }
      if (!target?.closest("[data-selection-section], [data-closet-card], .canvas-menu")) setPicks([]);
      return;
    }
    const spot = spotOf(hit);
    if (!spot) return;
    const key = hit.getAttribute("data-wall-box") ?? "";
    // On a wall layout a press on a box is the box's, never the Viewport frame's.
    event.stopPropagation();
    // A right-click picks the box and opens its menu (generated-shape-menu.ts); it never drags.
    if (event.button === 2) {
      pickWallBox(key);
      return;
    }
    // Shift or Ctrl adds the box to the pick or takes it out (show-on.ts does the same for its Device).
    if (event.shiftKey || event.ctrlKey || event.metaKey) {
      setPicks(picks.includes(key) ? picks.filter((one) => one !== key) : [...picks, key]);
      return;
    }
    // A press on a box of the pick drags the whole pick; on another box, that box alone.
    if (!picks.includes(key)) setPicks([key]);
    if (!movable(spot)) return;
    const group = [spot, ...pickedSpots().filter((one) => keyOf(one) !== key && movable(one))];
    event.preventDefault();
    startDrag(event, svg, group);
  }, true);
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && cancelDrag) { cancelDrag(); event.preventDefault(); event.stopPropagation(); return; }
    if (typing(event.target) || event.altKey) return;
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === "a" && deskSvg() && document.querySelector("[data-desk]")?.getAttribute("data-focus") === "sheet") {
      if (pickAll()) { event.preventDefault(); event.stopPropagation(); }
      return;
    }
    if (picks.length === 0 || event.ctrlKey || event.metaKey) return;
    if (event.key === "Escape") { setPicks([]); return; }
    if ((event.key === "Delete" || event.key === "Backspace") && !event.shiftKey) {
      if (hidePicked()) { event.preventDefault(); event.stopPropagation(); }
      return;
    }
    if (!event.key.startsWith("Arrow")) return;
    if (nudge(event.key, event.shiftKey)) { event.preventDefault(); event.stopPropagation(); }
  }, true);
}
