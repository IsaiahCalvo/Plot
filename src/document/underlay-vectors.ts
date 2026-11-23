import type { Point } from "./geom.ts";
import type { Underlay } from "./underlay.ts";

/**
 * Snap to the floor plan's own lines: the walls, doors and grid an architect's
 * CAD set draws as PDF vectors (AutoCAD's PDFOSNAP; CADCraft and Open CAD
 * Studio snap to an underlay the same way). A scanned plan holds no lines, so
 * it gives nothing here.
 *
 * The page's drawing operators (pdf.js `getOperatorList`) are flattened once to
 * straight pieces in the page's own units (from the top left, after /Rotate,
 * as the Underlay's crop is kept), and put in a grid so a pointer move only
 * looks at the few cells under it. Curves (a door's swing) give pieces to slide
 * along and their two ends, never the inside points where they were cut.
 */

/** pdf.js's operator numbers this reader needs (`pdfjs.OPS`), passed in so Node tests never load pdf.js. */
export type PdfOps = {
  readonly save: number;
  readonly restore: number;
  readonly transform: number;
  readonly constructPath: number;
  readonly paintFormXObjectBegin: number;
  readonly paintFormXObjectEnd: number;
  readonly endPath: number;
  /** Marked content, for plan layers switched off (plan-layers.ts): `/OC /L0 BDC` ... `EMC`. */
  readonly beginMarkedContent?: number;
  readonly beginMarkedContentProps?: number;
  readonly endMarkedContent?: number;
};

/** pdf.js's path codes inside a `constructPath` (DrawOPS). */
const MOVE = 0;
const LINE = 1;
const CURVE = 2;
const CLOSE = 3;

/** Pieces shorter than this (page points) are hatching, glyph strokes and dots: snapping there only gets in the way. */
export const PLAN_LINE_MIN_PT = 3;
/** A page past this many pieces is not worth the memory; it snaps to nothing. */
export const PLAN_LINE_CAP = 400_000;
/** Pieces a curve is cut into for sliding along it. */
const CURVE_STEPS = 8;

export type PlanVectors = {
  /** x0, y0, x1, y1 per piece, page units. */
  readonly seg: Float64Array;
  /** 1 where the piece is a straight line of the page (ends and middle snap), 0 for a cut of a curve. */
  readonly straight: Uint8Array;
  /** Curve ends, x, y pairs. */
  readonly curveEnds: Float64Array;
  readonly count: number;
  readonly width: number;
  readonly height: number;
  readonly cell: number;
  readonly cols: number;
  readonly rows: number;
  /** Piece indices per grid cell, row by row. */
  readonly cells: readonly (readonly number[])[];
  /** Curve-end indices per grid cell. */
  readonly endCells: readonly (readonly number[])[];
};

type M = [number, number, number, number, number, number];
const times = (m: M, n: readonly number[]): M => [
  m[0] * n[0]! + m[2] * n[1]!,
  m[1] * n[0]! + m[3] * n[1]!,
  m[0] * n[2]! + m[2] * n[3]!,
  m[1] * n[2]! + m[3] * n[3]!,
  m[0] * n[4]! + m[2] * n[5]! + m[4],
  m[1] * n[4]! + m[3] * n[5]! + m[5],
];

/**
 * The page's pieces from its operator list. `view` is the page's viewport transform at scale 1 (pdf.js
 * `viewport.transform`): PDF space to the page as it shows, top left, y down.
 */
export function planVectorsFromOps(
  list: { readonly fnArray: ArrayLike<number>; readonly argsArray: ArrayLike<unknown> },
  ops: PdfOps,
  view: readonly number[],
  size: { readonly width: number; readonly height: number },
  /** Whether an optional content group draws (pdf.js `OptionalContentConfig.isVisible`): lines on a hidden plan layer give no snaps. */
  visible?: (group: unknown) => boolean,
): PlanVectors {
  const seg: number[] = [];
  const straight: number[] = [];
  const ends: number[] = [];
  const seen = new Set<string>();
  let m: M = [view[0]!, view[1]!, view[2]!, view[3]!, view[4]!, view[5]!];
  const stack: M[] = [];
  let full = false;
  // One entry per open marked run: true while it, or a run round it, is a hidden layer.
  const hiddenRuns: boolean[] = [];
  const at = (x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const add = (a: [number, number], b: [number, number], isLine: boolean): void => {
    if (full) return;
    if (isLine && Math.hypot(b[0] - a[0], b[1] - a[1]) < PLAN_LINE_MIN_PT) return;
    // CAD sets often draw one line twice (a wall and its layer copy); keep one.
    const key = a[0] < b[0] || (a[0] === b[0] && a[1] <= b[1]) ? `${a[0].toFixed(1)},${a[1].toFixed(1)},${b[0].toFixed(1)},${b[1].toFixed(1)}` : `${b[0].toFixed(1)},${b[1].toFixed(1)},${a[0].toFixed(1)},${a[1].toFixed(1)}`;
    if (isLine) {
      if (seen.has(key)) return;
      seen.add(key);
    }
    seg.push(a[0], a[1], b[0], b[1]);
    straight.push(isLine ? 1 : 0);
    if (straight.length >= PLAN_LINE_CAP) full = true;
  };

  for (let i = 0; i < list.fnArray.length && !full; i += 1) {
    const fn = list.fnArray[i]!;
    const args = list.argsArray[i] as unknown[] | null;
    if (fn === ops.save || fn === ops.paintFormXObjectBegin) {
      stack.push(m);
      if (fn === ops.paintFormXObjectBegin && Array.isArray(args?.[0])) m = times(m, args[0] as number[]);
    } else if (fn === ops.restore || fn === ops.paintFormXObjectEnd) {
      m = stack.pop() ?? m;
    } else if (fn === ops.transform && args) {
      m = times(m, args as number[]);
    } else if (visible && fn === ops.beginMarkedContentProps) {
      const inHidden = hiddenRuns[hiddenRuns.length - 1] ?? false;
      hiddenRuns.push(inHidden || (args?.[0] === "OC" && !visible(args[1])));
    } else if (visible && fn === ops.beginMarkedContent) {
      hiddenRuns.push(hiddenRuns[hiddenRuns.length - 1] ?? false);
    } else if (visible && fn === ops.endMarkedContent) {
      hiddenRuns.pop();
    } else if (fn === ops.constructPath && args) {
      if (hiddenRuns[hiddenRuns.length - 1]) continue;
      // A clip path paints nothing; its edge is not a line he sees.
      if (args[0] === ops.endPath) continue;
      const data = (args[1] as ArrayLike<ArrayLike<number> | null> | undefined)?.[0];
      if (!data || typeof data.length !== "number") continue;
      readPath(data, at, add, ends);
    }
  }
  return indexPlanVectors(seg, straight, ends, size);
}

function readPath(
  d: ArrayLike<number>,
  at: (x: number, y: number) => [number, number],
  add: (a: [number, number], b: [number, number], isLine: boolean) => void,
  ends: number[],
): void {
  let cur: [number, number] | null = null;
  let start: [number, number] | null = null;
  for (let k = 0; k < d.length; ) {
    const code = d[k++];
    if (code === MOVE) {
      cur = at(d[k++]!, d[k++]!);
      start = cur;
    } else if (code === LINE) {
      const p = at(d[k++]!, d[k++]!);
      if (cur) add(cur, p, true);
      cur = p;
    } else if (code === CURVE) {
      const c1 = at(d[k++]!, d[k++]!);
      const c2 = at(d[k++]!, d[k++]!);
      const p = at(d[k++]!, d[k++]!);
      const reach = cur ? Math.hypot(c1[0] - cur[0], c1[1] - cur[1]) + Math.hypot(c2[0] - c1[0], c2[1] - c1[1]) + Math.hypot(p[0] - c2[0], p[1] - c2[1]) : 0;
      if (cur && reach >= PLAN_LINE_MIN_PT) {
        let prev = cur;
        for (let s = 1; s <= CURVE_STEPS; s += 1) {
          const t = s / CURVE_STEPS;
          const u = 1 - t;
          const q: [number, number] = [
            u * u * u * cur[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p[0],
            u * u * u * cur[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p[1],
          ];
          add(prev, q, false);
          prev = q;
        }
        ends.push(cur[0], cur[1], p[0], p[1]);
      }
      cur = p;
    } else if (code === CLOSE) {
      if (cur && start) add(cur, start, true);
      cur = start;
    } else {
      return;
    }
  }
}

/** Cells along the page's long side. */
const GRID = 256;

export function indexPlanVectors(seg: readonly number[], straight: readonly number[], ends: readonly number[], size: { readonly width: number; readonly height: number }): PlanVectors {
  const width = Math.max(1, size.width);
  const height = Math.max(1, size.height);
  const cell = Math.max(width, height) / GRID;
  const cols = Math.max(1, Math.ceil(width / cell));
  const rows = Math.max(1, Math.ceil(height / cell));
  const cells: number[][] = Array.from({ length: cols * rows }, () => []);
  const endCells: number[][] = Array.from({ length: cols * rows }, () => []);
  const col = (x: number) => Math.min(cols - 1, Math.max(0, Math.floor(x / cell)));
  const row = (y: number) => Math.min(rows - 1, Math.max(0, Math.floor(y / cell)));
  const count = straight.length;
  for (let i = 0; i < count; i += 1) {
    const x0 = seg[i * 4]!, y0 = seg[i * 4 + 1]!, x1 = seg[i * 4 + 2]!, y1 = seg[i * 4 + 3]!;
    // A piece wholly off the page (a CAD sheet's stray model space) can never be under the pointer.
    if (Math.max(x0, x1) < 0 || Math.min(x0, x1) > width || Math.max(y0, y1) < 0 || Math.min(y0, y1) > height) continue;
    for (let r = row(Math.min(y0, y1)); r <= row(Math.max(y0, y1)); r += 1) {
      for (let c = col(Math.min(x0, x1)); c <= col(Math.max(x0, x1)); c += 1) cells[r * cols + c]!.push(i);
    }
  }
  for (let j = 0; j < ends.length / 2; j += 1) {
    const x = ends[j * 2]!, y = ends[j * 2 + 1]!;
    if (x < 0 || y < 0 || x > width || y > height) continue;
    endCells[row(y) * cols + col(x)]!.push(j);
  }
  return { seg: Float64Array.from(seg), straight: Uint8Array.from(straight), curveEnds: Float64Array.from(ends), count, width, height, cell, cols, rows, cells, endCells };
}

/** The plan's lines near the pointer, as snap.ts collects geometry: plan (Viewport) inches. */
export type PlanSnapGeom = {
  readonly segments: { readonly a: Point; readonly b: Point }[];
  readonly endpoints: Point[];
  readonly midpoints: Point[];
};

/** Most pieces one look takes: a pointer over a dense stair or hatch stays quick. */
const NEAR_CAP = 400;

/**
 * The plan's pieces within `apertureIn` of the pointer, in the Viewport's inches, mapped through the Underlay's
 * placement (`desk-underlay.ts` draws the page with the same linear fit). Null when the pointer is off the
 * shown part of the page.
 */
export function planLinesNear(vec: PlanVectors, underlay: Pick<Underlay, "placement" | "source" | "clip">, cursor: Point, apertureIn: number): PlanSnapGeom | null {
  const { placement, source } = underlay;
  if (!(placement.widthIn > 0 && placement.heightIn > 0 && source.width > 0 && source.height > 0)) return null;
  const sx = placement.widthIn / source.width;
  const sy = placement.heightIn / source.height;
  const u = (cursor.xIn - placement.xIn) / sx;
  const v = (cursor.yIn - placement.yIn) / sy;
  const ru = apertureIn / sx;
  const rv = apertureIn / sy;
  const clip = underlay.clip ?? { x0: 0, y0: 0, x1: source.width, y1: source.height };
  if (u < clip.x0 - ru || v < clip.y0 - rv || u > clip.x1 + ru || v > clip.y1 + rv) return null;
  const shown = (x: number, y: number) => x >= clip.x0 && y >= clip.y0 && x <= clip.x1 && y <= clip.y1;
  // The page's own units to the page vectors' (they match unless the stored size was rounded).
  const ku = vec.width / source.width;
  const kv = vec.height / source.height;
  const toPlan = (x: number, y: number): Point => ({ xIn: placement.xIn + (x / ku) * sx, yIn: placement.yIn + (y / kv) * sy });
  const c0 = Math.max(0, Math.floor(((u - ru) * ku) / vec.cell));
  const c1 = Math.min(vec.cols - 1, Math.floor(((u + ru) * ku) / vec.cell));
  const r0 = Math.max(0, Math.floor(((v - rv) * kv) / vec.cell));
  const r1 = Math.min(vec.rows - 1, Math.floor(((v + rv) * kv) / vec.cell));
  const out: PlanSnapGeom = { segments: [], endpoints: [], midpoints: [] };
  if (c0 > c1 || r0 > r1) return out;
  const took = new Set<number>();
  const pu = u * ku, pv = v * kv, reach = Math.max(ru * ku, rv * kv);
  for (let r = r0; r <= r1 && took.size < NEAR_CAP; r += 1) {
    for (let c = c0; c <= c1 && took.size < NEAR_CAP; c += 1) {
      for (const i of vec.cells[r * vec.cols + c]!) {
        if (took.has(i)) continue;
        const x0 = vec.seg[i * 4]!, y0 = vec.seg[i * 4 + 1]!, x1 = vec.seg[i * 4 + 2]!, y1 = vec.seg[i * 4 + 3]!;
        if (pieceDistance(pu, pv, x0, y0, x1, y1) > reach) continue;
        took.add(i);
        const a = toPlan(x0, y0);
        const b = toPlan(x1, y1);
        out.segments.push({ a, b });
        if (vec.straight[i] === 1) {
          if (shown(x0 / ku, y0 / kv)) out.endpoints.push(a);
          if (shown(x1 / ku, y1 / kv)) out.endpoints.push(b);
          const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
          if (shown(mx / ku, my / kv)) out.midpoints.push(toPlan(mx, my));
        }
      }
      for (const j of vec.endCells[r * vec.cols + c]!) {
        const x = vec.curveEnds[j * 2]!, y = vec.curveEnds[j * 2 + 1]!;
        if (shown(x / ku, y / kv)) out.endpoints.push(toPlan(x, y));
      }
    }
  }
  return out;
}

function pieceDistance(px: number, py: number, x0: number, y0: number, x1: number, y1: number): number {
  const dx = x1 - x0, dy = y1 - y0;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.min(1, Math.max(0, ((px - x0) * dx + (py - y0) * dy) / len2)) : 0;
  return Math.hypot(px - (x0 + t * dx), py - (y0 + t * dy));
}
