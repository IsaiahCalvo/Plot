import { isReadOnlyTab } from "../shell/read-only.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { withOverride } from "../document/overrides.ts";
import { findSheet, viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { generatedColumnSvg } from "../document/typical-drawing-svg.ts";
import { wallFieldPlan } from "../document/wall-fields/columns.ts";
import { R } from "../document/wall-fields/draw-wall.ts";
import type { AlignTo } from "../document/edit-arrange.ts";
import { ALIGN_ROW } from "./edit-spec.ts";
import { primaryShifts } from "./box-align.ts";
import { boxName, findBox, GearError, hideActions, offsetActions, type BoxRow } from "../document/wall-fields/gear-actions.ts";
import { gearKey, type WallOffset } from "../document/wall-fields/gear-overrides.ts";
import type { ClosetGear } from "../document/wall-fields/gear.ts";
import { wallColumnsOnSheet, wallPageHeld, wallPageIndexOf, wallSheetItems } from "../document/wall-fields/sheets.ts";
import { dragStepIn, GRID_IN } from "../document/hand-gear.ts";
import { sheetHost } from "./sheet-manage.ts";
import { openClosetCard } from "./closet-card.ts";
import { clearFramePick, pickFrameAt } from "./frame-pick.ts";
import { paperPressOn, startAreaSelect, toolPress } from "./area-select.ts";
import { markOpened } from "./page-opened.ts";
import { burstQuiet, panelAction } from "../shell/selection-panel.ts";
import { selection } from "../shell/contracts.ts";
import { pickDevices, pickedDeviceIds } from "../shell/show-on.ts";
import { writeSheetCss } from "./write-sheet-css.ts";
import { markSlotDirty } from "../shell/paint-slots.ts";
import { offerFirstPick } from "./first-pick.ts";
import { focusDeskForKeys } from "../shell/tab-start.ts";
import { screenMatrix } from "./screen-matrix.ts";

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

const SLOP_PX = 4;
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
  // The Sheet's page number among the wall layouts does not move with a box: found once per job.
  let pages = pageOf.get(first.document);
  if (!pages) pageOf.set(first.document, (pages = new Map()));
  let index = pages.get(first.sheet.id);
  if (index === undefined) pages.set(first.sheet.id, (index = wallPageIndexOf(first.document, first.sheet)));
  return wallPageHeld(first.sheet, index, () => drawnWith(first, spots, offsets));
}

const pageOf = new WeakMap<object, Map<string, number>>();

function drawnWith(first: Spot, spots: readonly Spot[], offsets: readonly WallOffset[]): Drawn | null {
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
  const ctm = screenMatrix(svg);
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
  const css = list ? `:is(${list}) { fill: var(--accent); fill-opacity: 0.06; stroke: var(--accent); stroke-width: calc(2 * var(--screen-px, 1px)); vector-effect: non-scaling-stroke; }` : "";
  writeSheetCss(pickSheet, css);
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

/** Open the box's own row in its closet's card, beside the box (Visio: double-click or F2 opens the shape's data). */
function openBoxCard(hit: Element): boolean {
  const spot = spotOf(hit);
  if (!spot) return false;
  const r = hit.getBoundingClientRect();
  openClosetCard(spot.closetKey, { x: r.left, y: r.bottom }, spot.row.item.key);
  return true;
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

/** How many boxes are picked on the open G Sheet (the menu offers Align at 2, Distribute at 3, as Visio does). */
export function wallPickCount(): number {
  return pickedSpots().length;
}

/**
 * Align or Distribute the picked boxes (box-align.ts): Align to the primary
 * box, the one picked first; Distribute keeps the outer two. One undo step. A
 * rack's gear sits by rack unit and a box stops at its plywood's edge; one
 * that cannot reach its place stays where it is, as half a move lines nothing
 * up, and Plot says which.
 */
export function alignPickedWallBoxes(to: AlignTo): void {
  const svg = deskSvg();
  const host = sheetHost.peek();
  const spots = pickedSpots();
  if (!svg || !host || spots.length < 2) return;
  const boxes = spots.flatMap((spot) => {
    const hit = hitFor(svg, keyOf(spot));
    return hit ? [{ key: keyOf(spot), ...rectOf(hit) }] : [];
  });
  const shifts = primaryShifts(boxes, to);
  const round = (v: number): number => Math.round(v * 16) / 16;
  const moving: Spot[] = [];
  const offsets: WallOffset[] = [];
  const racked: string[] = [];
  const stuck: string[] = [];
  for (const spot of spots) {
    const shift = shifts.get(keyOf(spot));
    if (!shift) continue;
    if (!movable(spot)) {
      racked.push(boxName(spot.row.item));
      continue;
    }
    const k = scaleOf(spot) * R;
    moving.push(spot);
    offsets.push({ dxIn: round(offsetOf(spot).dxIn + shift.dx / k), dyIn: round(offsetOf(spot).dyIn + shift.dy / k) });
  }
  // Draw the moves once to find any box its plywood's edge holds back.
  const drawn = moving.length > 0 ? drawnAt(moving, offsets) : null;
  const actions = moving.flatMap((spot, at) => {
    const was = boxes.find((box) => box.key === keyOf(spot))!;
    const shift = shifts.get(keyOf(spot))!;
    const now = drawn?.hits.get(keyOf(spot));
    const k = scaleOf(spot) * R;
    // A sixteenth of an inch is as close as an offset lands.
    const tol = k / 16 + 1e-6;
    if (now && (Math.abs(now.x - (was.x + shift.dx)) > tol || Math.abs(now.y - (was.y + shift.dy)) > tol)) {
      stuck.push(boxName(spot.row.item));
      return [];
    }
    return offsetActions(spot.gear, spot.row, offsets[at]!);
  });
  const name = ALIGN_ROW.find(([key]) => key === to)?.[1] ?? "Align";
  if (actions.length > 0) host.run(actions, name, "");
  const why = [
    racked.length > 0 ? `${racked.join(", ")} ${racked.length === 1 ? "stays" : "stay"} put: rack gear sits by rack unit.` : "",
    stuck.length > 0 ? `${stuck.join(", ")} ${stuck.length === 1 ? "stays" : "stay"} put: the plywood's edge is in the way.` : "",
  ].filter(Boolean).join(" ");
  if (why) host.say(why);
}

/** Screen px a box snaps from onto another box's edge or center (Visio's dynamic grid "gently snaps"). */
const ALIGN_PX = 6;

type Rect = { x: number; y: number; w: number; h: number };
const rectOf = (el: SVGRectElement): Rect => ({ x: el.x.baseVal.value, y: el.y.baseVal.value, w: el.width.baseVal.value, h: el.height.baseVal.value });

/** The nearest of `lines` to any of `edges` within `reach`: the shift onto it and the line. */
function nearestLine(edges: readonly number[], lines: readonly number[], reach: number): { shift: number; line: number } | null {
  let best: { shift: number; line: number } | null = null;
  for (const edge of edges) {
    for (const line of lines) {
      const shift = line - edge;
      if (Math.abs(shift) <= reach && (!best || Math.abs(shift) < Math.abs(best.shift))) best = { shift, line };
    }
  }
  return best;
}

/**
 * Visio's dynamic grid ("Improve shape placement by using the dynamic grid"): "Alignment guides appear
 * when the centers or sides of shapes align", and the shape "gently snaps" onto them. The other boxes
 * on the same closet's wall are the guides; a dashed hairline shows the one it holds to.
 */
function drawWallGuides(svg: SVGSVGElement, gx: number | null, gy: number | null): void {
  svg.querySelectorAll(".wall-guide").forEach((el) => el.remove());
  const view = svg.viewBox.baseVal;
  const add = (x1: number, y1: number, x2: number, y2: number): void => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", "line");
    el.setAttribute("class", "wall-guide");
    el.setAttribute("x1", String(x1));
    el.setAttribute("y1", String(y1));
    el.setAttribute("x2", String(x2));
    el.setAttribute("y2", String(y2));
    svg.append(el);
  };
  if (gx !== null) add(gx, view.y, gx, view.y + view.height);
  if (gy !== null) add(view.x, gy, view.x + view.width, gy);
}

function startDrag(event: PointerEvent, svg: SVGSVGElement, spots: readonly Spot[]): void {
  const home = drawnAt(spots, spots.map(offsetOf));
  const start = toSvg(svg, event.clientX, event.clientY);
  if (!home || !start) return;
  const scales = spots.map(scaleOf);
  // The pressed box's column sets the grid step under the pointer.
  const scale = scales[0]!;
  const hits = spots.flatMap((spot) => hitFor(svg, keyOf(spot)) ?? []);
  // The pressed box's own rect where the drag began, and every other box on its closet's wall: the guides.
  const leadHit = hitFor(svg, keyOf(spots[0]!));
  const leadRect = leadHit ? rectOf(leadHit) : null;
  const moving = new Set(spots.map(keyOf));
  const guides = [...svg.querySelectorAll<SVGRectElement>("[data-wall-box]")]
    .filter((el) => {
      const key = el.getAttribute("data-wall-box") ?? "";
      return !moving.has(key) && key.slice(0, key.lastIndexOf("/")) === spots[0]!.closetKey;
    })
    .map(rectOf);
  const reach = (() => {
    const a = toSvg(svg, 0, 0), b = toSvg(svg, ALIGN_PX, 0);
    return a && b ? Math.abs(b.x - a.x) : 0;
  })();
  // Visio's variable grid: the step halves while one step is more than 8 px on screen, down to a
  // quarter inch, so a box follows the hand at any zoom. A fixed 2" step hopped 8 px at fit and
  // 27 px at 100% (drag audit, 2026-11-09).
  const step = dragStepIn(GRID, reach > 0 ? (scale * R * ALIGN_PX) / reach : 0);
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
    // A box held back at the plywood's edge is not on the guide it was snapping to: take the guide away.
    if (took.dxIn !== want.dxIn || took.dyIn !== want.dyIn) drawWallGuides(svg, null, null);
  };
  const move = (e: PointerEvent): void => {
    if (!dragging && Math.hypot(e.clientX - sx, e.clientY - sy) < SLOP_PX) return;
    dragging = true;
    document.body.classList.add("is-wall-box-dragging");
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
    // An axis Shift holds still stays still, even when the box sits off the grid (a guide put it there).
    want = { dxIn: dx === 0 ? 0 : snap(lead.dxIn + dx, step) - lead.dxIn, dyIn: dy === 0 ? 0 : snap(lead.dyIn + dy, step) - lead.dyIn };
    // Then onto another box's side or center when one is near (dynamic grid); Alt drags free of both.
    let gx: number | null = null, gy: number | null = null;
    if (e.altKey) want = { dxIn: Math.round(dx * 16) / 16, dyIn: Math.round(dy * 16) / 16 };
    else if (leadRect && guides.length > 0) {
      const k = scale * R;
      const fx = (dxIn: number): number[] => { const x = leadRect.x + dxIn * k; return [x, x + leadRect.w / 2, x + leadRect.w]; };
      const fy = (dyIn: number): number[] => { const y = leadRect.y + dyIn * k; return [y, y + leadRect.h / 2, y + leadRect.h]; };
      const rawX = dx, rawY = dy;
      // Like with like, as Survey's guides pair them: a side lines up with a side and a middle with a
      // middle. A side against a middle held the box on lines nobody reads (drag audit, 2026-11-09).
      const like = (mine: number[], sides: number[], middles: number[]): ReturnType<typeof nearestLine> => {
        const side = nearestLine([mine[0]!, mine[2]!], sides, reach);
        const middle = nearestLine([mine[1]!], middles, reach);
        return side && middle ? (Math.abs(middle.shift) < Math.abs(side.shift) ? middle : side) : side ?? middle;
      };
      const hx = e.shiftKey && rawX === 0 ? null : like(fx(rawX), guides.flatMap((g) => [g.x, g.x + g.w]), guides.map((g) => g.x + g.w / 2));
      const hy = e.shiftKey && rawY === 0 ? null : like(fy(rawY), guides.flatMap((g) => [g.y, g.y + g.h]), guides.map((g) => g.y + g.h / 2));
      // The nearer snap wins: a guide takes the box only when it is closer than the grid line.
      if (hx && Math.abs(hx.shift / k) <= Math.abs(want.dxIn - rawX)) { want = { ...want, dxIn: Math.round((rawX + hx.shift / k) * 16) / 16 }; gx = hx.line; }
      if (hy && Math.abs(hy.shift / k) <= Math.abs(want.dyIn - rawY)) { want = { ...want, dyIn: Math.round((rawY + hy.shift / k) * 16) / 16 }; gy = hy.line; }
    }
    drawWallGuides(svg, gx, gy);
    if (!frame) frame = requestAnimationFrame(draw);
  };
  const stop = (): void => {
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerup", done, true);
    window.removeEventListener("pointercancel", done, true);
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    cancelDrag = null;
    document.body.classList.remove("is-wall-box-dragging");
    hits.forEach((hit) => hit.classList.remove("is-dragging"));
    drawWallGuides(svg, null, null);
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
  const sig = `${spots[0]!.sheet.id}|${spots.map(keyOf).join("|")}`;
  // The last press drew the boxes where they now sit: that drawing is this press's start.
  const home = nudged && nudged.document === spots[0]!.document && nudged.sig === sig ? nudged.drawn : drawnAt(spots, spots.map(offsetOf));
  if (!home) return false;
  const scales = spots.map(scaleOf);
  const a = toSvg(svg, 0, 0), b = toSvg(svg, 1, 0);
  const pixel = a && b ? Math.abs(b.x - a.x) / (scales[0]! * R) : 0;
  // Arrows a grid step; Shift+arrow one screen pixel, on sixteenths (Visio: "hold down SHIFT while pressing an arrow key").
  const step = fine ? Math.max(1 / 16, Math.round(pixel * 16) / 16) : GRID;
  const dx = key === "ArrowLeft" ? -step : key === "ArrowRight" ? step : 0;
  const dy = key === "ArrowUp" ? -step : key === "ArrowDown" ? step : 0;
  const { delta, drawn } = groupMove(spots, scales, home, { dxIn: dx, dyIn: dy });
  const done = spots.length === 1 ? `Moved ${boxName(spots[0]!.row.item)}` : `Moved ${spots.length} boxes`;
  if (delta.dxIn === 0 && delta.dyIn === 0) return true;
  const quiet = burstQuiet.peek();
  if (!quiet || !drawn) {
    commit(spots, delta, done);
    return true;
  }
  let actions: PlotAction[];
  try {
    actions = spots.flatMap((spot) => offsetActions(spot.gear, spot.row, { dxIn: offsetOf(spot).dxIn + delta.dxIn, dyIn: offsetOf(spot).dyIn + delta.dyIn })) as PlotAction[];
  } catch {
    return true;
  }
  // The boxes are drawn where they land and the job is written, with no paint of the whole app: a press
  // cost a 34 ms frame on the small sample and 100 ms on a 44 box wall. A burst of presses is one Undo, as
  // a Device nudge is (integrator, 2026-11-10).
  if (quiet(`nudge:wall:${sig}`, actions, "Nudge", done)) {
    paint(svg, drawn);
    // The page's own paint has not seen this drawing: the next one (the burst's pause, an Undo) draws the page over.
    markSlotDirty("made");
    const now = sheetHost.peek()?.document();
    nudged = now ? { document: now, sig, drawn } : null;
  }
  return true;
}

/** The boxes as the last arrow press drew them, for the job that press wrote. */
let nudged: { document: PlotDocument; sig: string; drawn: Drawn } | null = null;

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
    // A box with no Device of its own (a power supply) stands for the Devices it shows, as its click
    // picks them (show-on.ts spotPicks). Tab onto it showed the page's card instead.
    return own ? [own] : (hit?.getAttribute("data-shows") ?? "").split(" ").filter(Boolean);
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
 * Visio's Tab and Shift+Tab: "Move from shape to shape on the drawing page"
 * (Microsoft, "Keyboard shortcuts for Visio"). From the last box picked to the
 * next one on the page, or the one before, round the end.
 */
function pickNext(back: boolean): boolean {
  const svg = deskSvg();
  const keys = svg ? [...svg.querySelectorAll<SVGRectElement>("[data-wall-box]")].map((hit) => hit.getAttribute("data-wall-box") ?? "").filter(Boolean) : [];
  const at = keys.indexOf(picks[picks.length - 1] ?? "");
  if (keys.length === 0 || at < 0) return false;
  pickBoxes([keys[(at + (back ? keys.length - 1 : 1)) % keys.length]!]);
  return true;
}

/**
 * A drag from empty paper on a wall layout draws Visio's area select
 * (area-select.ts). A press that does not travel is a click, and picks the
 * Viewport frame as before.
 */
function startArea(event: PointerEvent, svg: SVGSVGElement, sheetId: string): void {
  cancelDrag = startAreaSelect(event, {
    area: ({ caught, join }) => {
      const inside = [...svg.querySelectorAll<SVGRectElement>("[data-wall-box]")].filter(caught).map((hit) => hit.getAttribute("data-wall-box") ?? "");
      pickBoxes(join([...picks], inside));
    },
    click: () => {
      setPicks([]);
      if (sheetHost.peek()?.document()?.selection.kind !== "none") panelAction.peek()?.({ type: "clearSelection" }, "");
      pickFrameAt(sheetId, event);
    },
    ended: () => (cancelDrag = null),
  });
}

offerFirstPick((back) => {
  const svg = deskSvg();
  const doc = sheetHost.peek()?.document();
  if (!svg || picks.length > 0 || (doc && (selection.get() ?? doc.selection).kind !== "none")) return false;
  const keys = [...svg.querySelectorAll<SVGRectElement>("[data-wall-box]")].map((hit) => hit.getAttribute("data-wall-box") ?? "").filter(Boolean);
  if (keys.length === 0) return false;
  pickBoxes([keys[back ? keys.length - 1 : 0]!]);
  return true;
});

let bound = false;

/** Bind once, on the window, so every repaint of a G Sheet keeps it. */
export function bindWallBoxDrag(): void {
  if (bound || typeof window === "undefined") return;
  bound = true;
  window.addEventListener("pointerdown", (event) => {
    if (toolPress(event)) return;
    const target = event.target instanceof Element ? event.target : null;
    const hit = target?.closest<SVGRectElement>("svg.wall-field-sheet [data-wall-box]") ?? (target?.closest("[data-desk]") ? boxUnder(event.clientX, event.clientY) : null);
    const svg = hit ? svgOf(hit) : null;
    if (!hit || !svg || (event.button !== 0 && event.button !== 2)) {
      const paper = !hit ? paperPressOn(event, "svg.wall-field-sheet") : null;
      if (paper) {
        // Ahead of the frame's own pick (desk-tools.ts), which would flash blue under a box select.
        event.stopPropagation();
        event.preventDefault();
        focusDeskForKeys(paper.svg.closest<HTMLElement>("[data-desk]"));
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
    // The page takes the keys, as a press on a plan or a riser does: the box's drag stops the browser's
    // own focus move, so the keys stayed on a Sheet tab or a card button and Enter there opened the box.
    focusDeskForKeys(svg.closest<HTMLElement>("[data-desk]"));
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
    if (!movable(spot) || isReadOnlyTab()) return;
    const group = [spot, ...pickedSpots().filter((one) => keyOf(one) !== key && movable(one))];
    event.preventDefault();
    startDrag(event, svg, group);
  }, true);
  // The box hits sit under the plan picture's layer, so their own cursor never shows: the hand is
  // set from the box under the pointer instead (real-user audit, Nov 17: the arrow stayed over a box).
  let hoverFrame = 0;
  window.addEventListener("pointermove", (event) => {
    if (event.buttons !== 0 || event.pointerType === "touch" || hoverFrame) return;
    const { clientX, clientY, target } = event;
    hoverFrame = requestAnimationFrame(() => {
      hoverFrame = 0;
      const desk = target instanceof Element ? target.closest<HTMLElement>("[data-desk]") : null;
      const old = document.querySelector<HTMLElement>("[data-desk][data-wall-hover]");
      const hit = desk && desk.dataset.tool === "select" && deskSvg() ? boxUnder(clientX, clientY) : null;
      const kind = hit ? (hit.hasAttribute("data-wall-move") && !isReadOnlyTab() ? "move" : "pick") : null;
      if (old && (old !== desk || !kind)) delete old.dataset.wallHover;
      if (desk && kind && desk.dataset.wallHover !== kind) desk.dataset.wallHover = kind;
    });
  }, { passive: true });
  window.addEventListener("dblclick", (event) => {
    if (toolPress(event)) return;
    const target = event.target instanceof Element ? event.target : null;
    if (event.button !== 0 || target?.closest("[data-shape-id], [data-text-shape], [data-notes-frame], [data-marker-id]")) return;
    const hit = target?.closest<SVGRectElement>("svg.wall-field-sheet [data-wall-box]") ?? (target?.closest("[data-desk]") ? boxUnder(event.clientX, event.clientY) : null);
    if (!hit || !openBoxCard(hit)) return;
    event.preventDefault();
    // The desk still takes the double-click into the Viewport, as on every page (desk.ts).
    markOpened(event);
  }, true);
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && cancelDrag) { cancelDrag(); event.preventDefault(); event.stopPropagation(); return; }
    if (typing(event.target) || event.altKey) return;
    // Keys on a card button or a dialog are that control's: Enter on the card's More opened the box's card.
    if (event.target instanceof Element && event.target !== document.body && !event.target.closest("[data-desk]")) return;
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === "a" && deskSvg() && ["sheet", "viewport"].includes(document.querySelector("[data-desk]")?.getAttribute("data-focus") ?? "")) {
      if (pickAll()) { event.preventDefault(); event.stopPropagation(); }
      return;
    }
    if (picks.length === 0 || event.ctrlKey || event.metaKey) return;
    if (event.key === "Escape") { setPicks([]); return; }
    if (event.key === "Tab") {
      if (pickNext(event.shiftKey)) { event.preventDefault(); event.stopPropagation(); }
      return;
    }
    if ((event.key === "Delete" || event.key === "Backspace") && !event.shiftKey) {
      if (hidePicked()) { event.preventDefault(); event.stopPropagation(); }
      return;
    }
    // F2 or Enter opens the picked box's row, as a double-click does. A press on a box keeps the keyboard
    // where it was, so F2 used to reach a page tab still focused and rename the Sheet.
    if ((event.key === "F2" || event.key === "Enter") && picks.length === 1 && !event.shiftKey) {
      const svg = deskSvg();
      const hit = svg ? hitFor(svg, picks[0]!) : null;
      if (hit && openBoxCard(hit)) { event.preventDefault(); event.stopPropagation(); }
      return;
    }
    if (!event.key.startsWith("Arrow")) return;
    if (nudge(event.key, event.shiftKey)) { event.preventDefault(); event.stopPropagation(); }
  }, true);
}
