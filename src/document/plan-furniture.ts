import { isLayerHidden, LAYER_PLAN_FURNITURE } from "./layers.ts";
import type { Prim } from "./typical-gen/geometry.ts";
import { contentHash, inkBox, type GeneratedColumn } from "./typical-drawing.ts";
import { allSheets, drawingNumber, viewportBoxInches, type PlotLike, type Sheet } from "./sheet.ts";
import { pageScaleOf, scaleOfLabel } from "./scale.ts";
import { keyAreaOnPaper, keyPlanView, type KeyPlanView } from "./key-plan-view.ts";
import { floorAreasOf } from "./floor-areas.ts";
import { primsColumn } from "./view-callout.ts";
import { generatedColumnSvg } from "./typical-drawing-svg.ts";
import { viewportTitle, VIEW_TITLE_PT, type PlotViewport } from "./viewports.ts";
import { widthIn } from "./print-title-block-css.ts";
import { NORTH_SPOT, STRIP_HEIGHT_IN, STRIP_INSET_Y_IN, STRIP_RIGHT_IN, STRIP_WIDTH_IN } from "../sheet/title-block-layout.ts";

/**
 * A floor plan Sheet's furniture, drawn by Plot. In the lower right corner of
 * the drawing area, as a drafter sets it: the bar scale and, when one floor
 * takes more than one Sheet, a key plan of that floor's Sheets with this one
 * hatched. Viewport inches, so the desk and the Issue draw the same column
 * (print-typical-gen, typical-drawing-svg). In the title block on the right
 * (Isaiah, 2026-12-27, KAL-1019): the north arrow, which turns with the plan
 * (Sheet.north).
 */

export const NORTH_RADIUS_IN = 0.42;
const EDGE_IN = 0.3;
const KEY_BOX = { w: 1.1, h: 0.7, gap: 0.12 };
/** More Sheets than this on one floor, with no plan in common, print no row of boxes. */
const KEY_BOXES_MAX = 6;

/** The frame Plot keeps for a key plan picture of his own (`Sheet.keyPlanOwn`). */
const OWN_KEY_TAG = "keyOwnFrame";

/**
 * The Sheet's own key plan place, or undefined once its picture is gone: the picture deleted like any Shape left an
 * empty framed box titled KEY PLAN on the page (hub, Rahway Franklin B03, 2026-11-12). Plot's own key plan shows again.
 */
export function ownKeyPlanOf(sheet: Pick<Sheet, "keyPlanOwn" | "shapes">): Sheet["keyPlanOwn"] {
  const own = sheet.keyPlanOwn;
  return own?.shapeId && !sheet.shapes.some((shape) => shape.id === own.shapeId) ? undefined : own;
}

/** Where that frame stands, in the Sheet's Viewport inches, or null when the Sheet keeps none. */
export function ownKeyPlanBox(document: PlotLike, sheet: Sheet): { xIn: number; yIn: number; widthIn: number; heightIn: number } | null {
  const frame = planFurniture(document, sheet)?.column.drawing.prims.find((prim) => prim.t === "rect" && prim.tag === OWN_KEY_TAG);
  return frame && frame.t === "rect" ? { xIn: frame.x, yIn: frame.y, widthIn: frame.w, heightIn: frame.h } : null;
}

/** A Section B plan, the only Sheets that carry a north arrow. */
export function isFloorPlanSheet(sheet: Pick<Sheet, "id" | "kind">): boolean {
  return sheet.kind === "plan" && /^B\d+$/.test(sheet.id);
}

/** Degrees clockwise from straight up that north points, or null when the arrow is off. */
export function northDegOf(sheet: Sheet): number | null {
  // An elevation or photo of a building front has no north (Harrington Park, hub job 54).
  if (!isFloorPlanSheet(sheet) || sheet.north?.hidden || sheet.elevation) return null;
  return sheet.north?.deg ?? 0;
}

/**
 * A site plan: a Section B Sheet named or titled for the site ("Site Plan",
 * "Overall Site"). It shows the grounds, not part of a floor, so it takes no
 * part in a floor's key plan (UI audit 2), even though its Devices carry a
 * floor number for their tags.
 */
export function isSitePlanSheet(sheet: Pick<Sheet, "name" | "titleBlock">): boolean {
  const site = /\bsite\b/i;
  return site.test(sheet.name) || site.test(sheet.titleBlock?.drawingTitle ?? "");
}

/**
 * The floors a plan Sheet shows, as "building|floor" keys: its own, and each floor area's (floor-areas.ts). The
 * page outside every area is on the Sheet's floor, so that one always counts.
 */
export function sheetFloorKeys(sheet: Sheet): Set<string> {
  const key = (building: string | undefined, floor: number): string => `${(building ?? "").trim().toLowerCase()}|${floor}`;
  const out = new Set([key(sheet.building, sheet.buildingFloor)]);
  for (const area of floorAreasOf(sheet)) out.add(key(area.building?.trim() || sheet.building, area.buildingFloor));
  return out;
}

/**
 * The plan Sheets of this Sheet's floor (and building), in set order, when there are two or more. A site plan is on no floor's key plan.
 * A Sheet of several floors (KAL-719) is on each of its floors' key plans: Bellmawr B01 holds Burke's basement and
 * first floor, so a Sheet of Burke's first floor keys B01 beside itself.
 */
export function keyPlanSheets(document: PlotLike, sheet: Sheet): Sheet[] {
  if (!isFloorPlanSheet(sheet) || isSitePlanSheet(sheet) || ownKeyPlanOf(sheet)) return [];
  const mine = sheetFloorKeys(sheet);
  const same = allSheets(document).filter((one) => isFloorPlanSheet(one) && !isSitePlanSheet(one) && [...sheetFloorKeys(one)].some((key) => mine.has(key)));
  return same.length > 1 ? same : [];
}

function northArrow(cx: number, cy: number, deg: number, r = NORTH_RADIUS_IN, size = 12): Prim[] {
  const rad = (deg * Math.PI) / 180;
  const at = (along: number, across: number): [number, number] => [cx + along * Math.sin(rad) + across * Math.cos(rad), cy - along * Math.cos(rad) + across * Math.sin(rad)];
  const tip = at(r * 0.92, 0);
  const tail = at(-r * 0.7, 0);
  const left = at(-r * 0.92, -r * 0.42);
  const right = at(-r * 0.92, r * 0.42);
  const letter = at(r + size / 75, 0);
  return [
    { t: "circle", cx, cy, r, sw: 0.75, tag: "northRing" },
    // Schneider's half-filled dart: the east half solid, the west half outlined.
    { t: "poly", pts: [tip, tail, right], w: 0.75, closed: true, fill: "#000000", tag: "northArrow" },
    { t: "poly", pts: [tip, left, tail], w: 0.75, closed: true, tag: "northArrow" },
    { t: "text", x: letter[0], y: letter[1] + size / 200, s: "N", size, bold: true, anchor: "middle", font: "arial", tag: "northLetter" },
  ];
}

/** The arrow's turn when the Sheet prints one: north known, and the "Arrow and scale" Layer on. */
function printedNorthDeg(sheet: Sheet): number | null {
  return isLayerHidden(sheet.layerStates, LAYER_PLAN_FURNITURE) ? null : northDegOf(sheet);
}

/**
 * The north arrow in the title block, where the strip is always blank: above the project, under the revisions, as
 * the Yonkers, Tarrytown and Bedford school sets print theirs. `prims` are paper inches and stand as the page does,
 * so the arrow points where north is on the plan though the strip's own words read up the page. `x`, `y`: its middle.
 */
export function titleBlockNorth(sheet: Sheet): { x: number; y: number; prims: Prim[] } | null {
  const deg = printedNorthDeg(sheet);
  if (deg === null) return null;
  const paper = sheet.template.paper;
  const x = paper.widthIn - STRIP_RIGHT_IN - STRIP_HEIGHT_IN + NORTH_SPOT.y;
  const y = paper.heightIn - STRIP_INSET_Y_IN - NORTH_SPOT.x;
  return { x, y, prims: northArrow(x, y, deg) };
}

/** The same arrow for the desk's title block, in strip inches. The strip is turned a quarter left on the page, so this is turned a quarter right. */
export function stripNorthSvg(sheet: Sheet): string {
  const deg = printedNorthDeg(sheet);
  if (deg === null) return "";
  const { x, y } = NORTH_SPOT;
  const item = generatedColumnSvg({ ...primsColumn(northArrow(x, y, deg), STRIP_WIDTH_IN, STRIP_HEIGHT_IN), typicalId: "north-arrow" });
  return `<svg class="tb-north" data-tb-north aria-hidden="true" viewBox="0 0 ${STRIP_WIDTH_IN} ${STRIP_HEIGHT_IN}" preserveAspectRatio="none"><g transform="rotate(90 ${x} ${y})">${item}</g></svg>`;
}

const VIEW_NORTH = { r: 0.14, sizePt: 10, inIn: 0.32, downIn: 0.31 };

/**
 * A small arrow at the right end of an added view's title, only when that view is turned: the title block's arrow
 * speaks for the plan, and would be wrong for a view that stands another way. Paper inches.
 */
export function viewNorthPrims(sheet: Sheet, vp: PlotViewport, titleX: number): Prim[] {
  const deg = printedNorthDeg(sheet);
  if (deg === null || vp.kind === "main" || vp.rotationDeg % 360 === 0) return [];
  const titleEnd = titleX + widthIn(viewportTitle(vp), { sizePt: VIEW_TITLE_PT, line: 1, bold: true });
  const cx = Math.max(vp.frame.xIn + vp.frame.widthIn - VIEW_NORTH.inIn, titleEnd + VIEW_NORTH.inIn);
  return northArrow(cx, vp.frame.yIn + vp.frame.heightIn + VIEW_NORTH.downIn, deg + vp.rotationDeg, VIEW_NORTH.r, VIEW_NORTH.sizePt);
}

/** Canvas inches per real inch on a plan Sheet, or null when it has no scale set. */
export function planScaleOf(sheet: Sheet): number | null {
  const underlay = sheet.viewport.underlay;
  if (!underlay) return null;
  const own = pageScaleOf(underlay)?.paperInPerWorldIn;
  const scale = own && own > 0 ? own : scaleOfLabel(sheet.viewport.drawingScale);
  return scale && scale > 0 && Number.isFinite(scale) ? scale : null;
}

// Units whose half is a whole foot (past 1), so no label reads 2.5'.
const BAR_FEET = [1, 2, 4, 8, 10, 16, 20, 40, 80, 100, 200, 400, 1000];
const BAR_TARGET_IN = 1;
const BAR_HEIGHT_IN = 0.07;

/**
 * A bar scale: 0, one unit, two units, the first unit halved, in feet. A text
 * scale is true at one paper size only; the bar stays true on 11x17, on
 * Arch D and on a copy shrunk to letter (Los Alamos CSM200 207.1: a graphic
 * scale on every drawing made to scale). SE-011's plans carry none.
 */
export function barScale(right: number, bottom: number, canvasInPerWorldIn: number): Prim[] {
  const perFoot = canvasInPerWorldIn * 12;
  const unit = BAR_FEET.find((feet) => feet * perFoot >= BAR_TARGET_IN) ?? BAR_FEET.at(-1)!;
  const w = unit * perFoot;
  // A scale so large or small that two units run under half an inch or past five says nothing useful.
  if (!(w * 2 >= 0.5 && w * 2 <= 5)) return [];
  const x0 = right - w * 2;
  const y = bottom - 0.2 - BAR_HEIGHT_IN;
  const feet = (value: number): string => (Number.isInteger(value) ? `${value}'` : `${Math.round(value * 12)}"`);
  const label = (x: number, s: string): Prim => ({ t: "text", x, y: bottom, s, size: 11, anchor: "middle", font: "arial", tag: "barLabel" });
  return [
    // White under it, as under the key plan's number: a plan that runs to the frame would cross the labels.
    { t: "rect", x: x0 - 0.12, y: y - 0.06, w: w * 2 + 0.3, h: bottom - y + 0.1, sw: 0, fill: "#ffffff", tag: "barBack" },
    { t: "rect", x: x0, y, w: w / 2, h: BAR_HEIGHT_IN, sw: 0.6, fill: "#000000", tag: "barFill" },
    { t: "rect", x: x0 + w / 2, y, w: w / 2, h: BAR_HEIGHT_IN, sw: 0.6, tag: "barBox" },
    { t: "rect", x: x0 + w, y, w, h: BAR_HEIGHT_IN, sw: 0.6, fill: "#000000", tag: "barFill" },
    label(x0, "0"),
    label(x0 + w / 2, feet(unit / 2)),
    label(x0 + w, feet(unit)),
    label(x0 + w * 2, feet(unit * 2)),
  ];
}

function keyPlan(right: number, bottom: number, sheets: readonly Sheet[], here: string): Prim[] {
  const out: Prim[] = [];
  const width = sheets.length * KEY_BOX.w + (sheets.length - 1) * KEY_BOX.gap;
  const x0 = right - width;
  const y0 = bottom - 0.22 - KEY_BOX.h;
  sheets.forEach((sheet, index) => {
    const x = x0 + index * (KEY_BOX.w + KEY_BOX.gap);
    if (sheet.id === here) {
      for (let d = 0.1; d < KEY_BOX.w + KEY_BOX.h; d += 0.1) {
        const ax = x + Math.max(0, d - KEY_BOX.h), ay = y0 + Math.min(KEY_BOX.h, d);
        const bx = x + Math.min(KEY_BOX.w, d), by = y0 + Math.max(0, d - KEY_BOX.w);
        out.push({ t: "line", x1: ax, y1: ay, x2: bx, y2: by, w: 0.35, tag: "keyHatch" });
      }
      out.push({ t: "rect", x: x + KEY_BOX.w / 2 - 0.26, y: y0 + KEY_BOX.h / 2 - 0.1, w: 0.52, h: 0.18, sw: 0, fill: "#ffffff", tag: "keyLabelBack" });
    }
    out.push({ t: "rect", x, y: y0, w: KEY_BOX.w, h: KEY_BOX.h, sw: sheet.id === here ? 1.2 : 0.6, tag: "keyBox" });
    out.push({ t: "text", x: x + KEY_BOX.w / 2, y: y0 + KEY_BOX.h / 2 + 0.05, s: drawingNumber(sheet.id), size: 10, bold: sheet.id === here, anchor: "middle", font: "arial", tag: "keyNumber" });
  });
  out.push({ t: "text", x: x0, y: bottom, s: "KEY PLAN", size: 10, bold: true, font: "arial", tag: "keyTitle" });
  return out;
}

function hatch(x: number, y: number, w: number, h: number, step: number, tag: string): Prim[] {
  const out: Prim[] = [];
  for (let d = step; d < w + h; d += step) {
    const ax = x + Math.max(0, d - h), ay = y + Math.min(h, d);
    const bx = x + Math.min(w, d), by = y + Math.max(0, d - w);
    out.push({ t: "line", x1: ax, y1: ay, x2: bx, y2: by, w: 0.35, tag });
  }
  return out;
}

/**
 * The key plan drawn over its view of the floor (key-plan-view.ts): the
 * frame, each Sheet's part outlined and numbered, this one hatched and
 * heavier, and KEY PLAN under it. The floor plan itself is painted under
 * these lines by the desk and the PDF. Main view inches.
 */
function keyViewPrims(sheet: Sheet, view: KeyPlanView): Prim[] {
  const box = viewportBoxInches(sheet);
  const f = view.vp.frame;
  const fx = f.xIn - box.x;
  const fy = f.yIn - box.y;
  const out: Prim[] = [];
  for (const area of view.areas) {
    const pts = keyAreaOnPaper(view, area).map((p) => [p.xIn - box.x, p.yIn - box.y] as [number, number]);
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    // Kept inside the frame, so a part that runs past the floor's edge still reads.
    const x = Math.max(fx, Math.min(...xs));
    const y = Math.max(fy, Math.min(...ys));
    const r = { x, y, w: Math.min(fx + f.widthIn, Math.max(...xs)) - x, h: Math.min(fy + f.heightIn, Math.max(...ys)) - y };
    if (area.here) out.push(...hatch(r.x, r.y, r.w, r.h, 0.08, "keyHatch"));
    out.push({ t: "rect", x: r.x, y: r.y, w: r.w, h: r.h, sw: area.here ? 1.2 : 0.6, tag: "keyBox" });
    if (area.here) out.push({ t: "rect", x: r.x + r.w / 2 - 0.22, y: r.y + r.h / 2 - 0.09, w: 0.44, h: 0.16, sw: 0, fill: "#ffffff", tag: "keyLabelBack" });
    out.push({ t: "text", x: r.x + r.w / 2, y: r.y + r.h / 2 + 0.045, s: area.number, size: 10, bold: area.here, anchor: "middle", font: "arial", tag: "keyNumber" });
  }
  out.push({ t: "rect", x: fx, y: fy, w: f.widthIn, h: f.heightIn, sw: 0.6, tag: "keyFrame" });
  out.push({ t: "text", x: fx, y: fy + f.heightIn + 0.22, s: "KEY PLAN", size: 10, bold: true, font: "arial", tag: "keyTitle" });
  return out;
}

/**
 * Where the bar scale will stand on a plan with no scale set yet, Viewport inches, or null. Notes and new views keep
 * off it, so the notes don't take the corner and then jump away the moment he sets the scale (KAL-1019).
 */
export function barScaleRoom(sheet: Sheet): { xIn: number; yIn: number; widthIn: number; heightIn: number } | null {
  if (!isFloorPlanSheet(sheet) || sheet.elevation || sheet.notToScale || sheet.north?.corner || planScaleOf(sheet) !== null) return null;
  if (isLayerHidden(sheet.layerStates, LAYER_PLAN_FURNITURE)) return null;
  const view = viewportBoxInches(sheet);
  const widthIn = 2 * BAR_TARGET_IN + 0.5;
  const heightIn = 0.4;
  return { xIn: view.w - EDGE_IN - widthIn, yIn: view.h - EDGE_IN - heightIn, widthIn, heightIn };
}

/** The furniture's drawing, placed in the Sheet's Viewport, or null when the Sheet has none. `keyView` is the key plan's view of the floor, when it has one, for the desk and the PDF to paint the plan under it. */
export function planFurniture(document: PlotLike, sheet: Sheet): { x: number; y: number; column: GeneratedColumn; keyView?: KeyPlanView } | null {
  // The plan furniture Layer off: no bar scale or key plan, on the desk or on paper.
  if (isLayerHidden(sheet.layerStates, LAYER_PLAN_FURNITURE)) return null;
  const floor = keyPlanSheets(document, sheet);
  // A whole PDF brought in puts 21 Pages on floor 1: a box for each would run across the foot of every one of them.
  const keys = floor.length > KEY_BOXES_MAX && !keyPlanView(sheet, floor, { right: 0, bottom: 0 }) ? [] : floor;
  // A plan marked not to scale prints no bar: a bar says the drawing can be measured (`Sheet.notToScale`).
  const scale = isFloorPlanSheet(sheet) && !sheet.notToScale && !sheet.elevation ? planScaleOf(sheet) : null;
  const own = isFloorPlanSheet(sheet) ? ownKeyPlanOf(sheet) : undefined;
  if (keys.length === 0 && scale === null && !own) return null;
  const view = viewportBoxInches(sheet);
  // Laid out in the lower right corner; for another corner, laid out again moved over so its ink meets that corner's edges.
  const layout = (dx: number, dy: number): { prims: Prim[]; keyView: KeyPlanView | null } => {
    const prims: Prim[] = [];
    const right = view.w - EDGE_IN + dx;
    const edgeB = view.h - EDGE_IN + dy;
    const keyView = keys.length ? keyPlanView(sheet, keys, { right, bottom: edgeB - 0.22 }) : null;
    if (keyView) prims.push(...keyViewPrims(sheet, keyView));
    else if (keys.length) prims.push(...keyPlan(right, edgeB, keys, sheet.id));
    // His own key plan picture: a framed place for it and its title, where Plot's key plan would stand.
    else if (own) {
      const x = right - own.widthIn;
      const y = edgeB - 0.22 - own.heightIn;
      prims.push({ t: "rect", x, y, w: own.widthIn, h: own.heightIn, sw: 0.6, tag: OWN_KEY_TAG });
      prims.push({ t: "text", x, y: edgeB, s: "KEY PLAN", size: 10, bold: true, font: "arial", tag: "keyTitle" });
    }
    // The bar scale stands left of the key plan, on the same foot line.
    if (scale !== null) prims.push(...barScale(prims.length > 0 ? inkBox(prims, "arial").x - 0.45 : right - 0.2, edgeB, scale));
    return { prims, keyView };
  };
  let laid = layout(0, 0);
  const corner = sheet.north?.corner;
  const shift = sheet.north?.shift;
  if ((corner || shift) && laid.prims.length > 0) {
    const ink = inkBox(laid.prims, "arial");
    const dx = (corner?.endsWith("left") ? EDGE_IN - ink.x : 0) + (shift?.xIn ?? 0);
    const dy = (corner?.startsWith("upper") ? EDGE_IN - ink.y : 0) + (shift?.yIn ?? 0);
    // Kept on the drawing area: a shift typed too far stops at the edge.
    const within = (d: number, low: number, high: number): number => Math.min(Math.max(d, Math.min(0, low)), Math.max(0, high));
    laid = layout(within(dx, EDGE_IN - ink.x, 0), within(dy, EDGE_IN - ink.y, 0));
  }
  const { prims, keyView } = laid;
  if (prims.length === 0) return null;
  const drawing = { width: view.w, height: view.h, prims, face: "arial" as const };
  const box = inkBox(prims, "arial");
  return { x: box.x, y: box.y, column: { drawing, box, hash: contentHash(JSON.stringify(prims)) }, ...(keyView ? { keyView } : {}) };
}
