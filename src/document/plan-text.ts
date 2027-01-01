import type { Point } from "./geom.ts";
import { boldWidthIn, regularWidthIn } from "./print-text.ts";
import type { UnderlayPlacement } from "./underlay.ts";

/**
 * The architect's words on the plan, as boxes in Viewport paper inches: the
 * PDF Underlay's text layer (pdf.js `getTextContent`), the same layer the
 * Schedules read room names from (src/sheet/room-labels.ts). A Zone's tag
 * steps off these boxes so it never prints on top of the architect's label
 * (critique 8). Pure: the screen and the issued PDF feed it the same boxes.
 */
export type PlanTextBox = {
  readonly text: string;
  /** Words Plot prints itself (a door number, a keyed note oval, a match line label), not the architect's: bubbles keep firmly off them. */
  readonly own?: boolean;
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
};

/** What pdf.js hands back per text run, and the page view that maps it. */
export type PlanTextItem = { readonly str: string; readonly transform: readonly number[]; readonly width: number; readonly height: number };
export type PlanPageView = { readonly width: number; readonly height: number; convertToViewportPoint(x: number, y: number): number[] };

/** One run's box on the paper: its four corners, turned with the run, mapped through the placement. */
export function planTextBoxes(items: readonly PlanTextItem[], view: PlanPageView, placement: UnderlayPlacement): PlanTextBox[] {
  const out: PlanTextBox[] = [];
  const sx = placement.widthIn / Math.max(view.width, 1e-9);
  const sy = placement.heightIn / Math.max(view.height, 1e-9);
  for (const item of items) {
    const text = item.str.replace(/\s+/g, " ").trim();
    if (!text || item.transform.length < 6) continue;
    const [a, b, c, d, e, f] = item.transform as [number, number, number, number, number, number];
    const ul = Math.hypot(a, b) || 1;
    const vl = Math.hypot(c, d) || 1;
    const w = item.width;
    const h = item.height || vl;
    const corners = [
      [e, f],
      [e + (a / ul) * w, f + (b / ul) * w],
      [e + (c / vl) * h, f + (d / vl) * h],
      [e + (a / ul) * w + (c / vl) * h, f + (b / ul) * w + (d / vl) * h],
    ].map(([x, y]) => view.convertToViewportPoint(x!, y!));
    const xs = corners.map((p) => placement.xIn + p[0]! * sx);
    const ys = corners.map((p) => placement.yIn + p[1]! * sy);
    const box = { text, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
    if ([box.x0, box.y0, box.x1, box.y1].every(Number.isFinite)) out.push(box);
  }
  return out;
}

/** Room names compare by their letters and numbers: "CLASSROOM  102" is "Classroom 102". */
export function sameRoomName(a: string, b: string): boolean {
  const norm = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return norm(a).length > 0 && norm(a) === norm(b);
}

export function insideRing(point: Point, ring: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i]!;
    const b = ring[j]!;
    if (a.yIn > point.yIn !== b.yIn > point.yIn && point.xIn < ((b.xIn - a.xIn) * (point.yIn - a.yIn)) / (b.yIn - a.yIn) + a.xIn) {
      inside = !inside;
    }
  }
  return inside;
}

const center = (box: PlanTextBox): Point => ({ xIn: (box.x0 + box.x1) / 2, yIn: (box.y0 + box.y1) / 2 });

/**
 * The architect already names this room: one run inside it reads the Zone's
 * name, or two runs stacked or side by side do ("CLASSROOM" over "102").
 */
export function planNamesRoom(name: string, ring: readonly Point[], boxes: readonly PlanTextBox[]): boolean {
  if (!name.trim()) return false;
  const inside = boxes.filter((box) => insideRing(center(box), ring));
  if (inside.some((box) => sameRoomName(box.text, name))) return true;
  for (const first of inside) {
    for (const second of inside) {
      if (first === second) continue;
      const line = Math.max(first.y1 - first.y0, second.y1 - second.y0, 1e-6);
      const near = Math.abs(center(first).yIn - center(second).yIn) <= line * 2.2 && Math.abs(center(first).xIn - center(second).xIn) <= Math.max(first.x1 - first.x0, second.x1 - second.x0) * 1.6;
      if (near && sameRoomName(`${first.text} ${second.text}`, name)) return true;
    }
  }
  return false;
}

/** The type sizes the tag is set in (wall-scene.ts), kept here so this file needs no scene. */
export type ZoneTagType = { readonly namePt: number; readonly areaPt: number; readonly lineIn: number };

type Rect = { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };

/** The ink a Zone tag lays down when its anchor sits at `at`, as wall-svg.ts and print-walls.ts set it. */
export function zoneTagRect(at: Point, name: string, area: string, type: ZoneTagType): Rect {
  const half = Math.max(name ? boldWidthIn(name, type.namePt) : 0, regularWidthIn(area, type.areaPt)) / 2;
  const top = name ? at.yIn - type.lineIn / 2 + 0.03 - (type.namePt / 72) * 0.75 : at.yIn + 0.04 - (type.areaPt / 72) * 0.75;
  const areaBase = at.yIn + (name ? type.lineIn / 2 + 0.03 : 0.04);
  return { x0: at.xIn - half, y0: top, x1: at.xIn + half, y1: areaBase + (type.areaPt / 72) * 0.25 };
}

const TAG_PAD_IN = 0.04;

function overlaps(a: Rect, b: Rect, pad: number): boolean {
  return a.x0 - pad < b.x1 && a.x1 + pad > b.x0 && a.y0 - pad < b.y1 && a.y1 + pad > b.y0;
}

function segmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  const len = dx * dx + dy * dy;
  const t = len > 0 ? Math.max(0, Math.min(1, ((p.xIn - a.xIn) * dx + (p.yIn - a.yIn) * dy) / len)) : 0;
  return Math.hypot(p.xIn - (a.xIn + t * dx), p.yIn - (a.yIn + t * dy));
}

/** The whole tag sits inside the room, a little off every wall face. */
function fitsInside(rect: Rect, ring: readonly Point[]): boolean {
  const corners: Point[] = [
    { xIn: rect.x0, yIn: rect.y0 },
    { xIn: rect.x1, yIn: rect.y0 },
    { xIn: rect.x0, yIn: rect.y1 },
    { xIn: rect.x1, yIn: rect.y1 },
  ];
  if (!corners.every((corner) => insideRing(corner, ring))) return false;
  const inRect = (p: Point) => p.xIn > rect.x0 - TAG_PAD_IN && p.xIn < rect.x1 + TAG_PAD_IN && p.yIn > rect.y0 - TAG_PAD_IN && p.yIn < rect.y1 + TAG_PAD_IN;
  if (ring.some(inRect)) return false;
  const mid = { xIn: (rect.x0 + rect.x1) / 2, yIn: (rect.y0 + rect.y1) / 2 };
  const halfH = (rect.y1 - rect.y0) / 2;
  return ring.every((a, i) => segmentDistance(mid, a, ring[(i + 1) % ring.length]!) >= Math.min(halfH, (rect.x1 - rect.x0) / 2) + TAG_PAD_IN / 2);
}

export type ZoneTagPlace = { readonly at: Point; readonly hidden: boolean };

/**
 * Where a Zone's tag goes over a PDF plan. The architect's label already
 * reading the Zone's name hides the tag: the plan says it. Otherwise, when the
 * tag's usual spot (the pole of the room, `zoneLabelPoint`) would print over
 * any of the plan's words, it moves to the nearest spot inside the room that
 * is clear of them. With nowhere clear it stays where it was.
 */
export function placeZoneTag(input: {
  readonly ring: readonly Point[];
  readonly at: Point;
  readonly name: string;
  readonly area: string;
  readonly boxes: readonly PlanTextBox[];
  readonly type: ZoneTagType;
}): ZoneTagPlace {
  const { ring, at, name, area, type } = input;
  if (ring.length < 3 || input.boxes.length === 0) return { at, hidden: false };
  if (planNamesRoom(name, ring, input.boxes)) return { at, hidden: true };
  const xs = ring.map((p) => p.xIn);
  const ys = ring.map((p) => p.yIn);
  const bound = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  const boxes = input.boxes.filter((box) => overlaps(box, bound, 0.5));
  const clear = (p: Point) => !boxes.some((box) => overlaps(zoneTagRect(p, name, area, type), box, TAG_PAD_IN));
  if (clear(at)) return { at, hidden: false };
  const span = Math.max(bound.x1 - bound.x0, bound.y1 - bound.y0);
  const step = Math.max(span / 48, 0.03);
  let best: Point | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  for (let y = bound.y0 + step / 2; y < bound.y1; y += step) {
    for (let x = bound.x0 + step / 2; x < bound.x1; x += step) {
      const p = { xIn: x, yIn: y };
      const d = Math.hypot(x - at.xIn, y - at.yIn);
      if (d >= bestD || !clear(p) || !fitsInside(zoneTagRect(p, name, area, type), ring)) continue;
      best = p;
      bestD = d;
    }
  }
  return { at: best ?? at, hidden: false };
}
