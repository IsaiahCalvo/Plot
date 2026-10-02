import { requireFinite, requirePoint, type Point } from "./geom.ts";
import type { SymbolFill, SymbolPart } from "../library/types.ts";

/**
 * A library symbol placed on a Sheet (Rayon's library block): a desk, a sink,
 * a door, a 42U rack. It is a Shape (`geom.kind === "symbol"`), not a Device:
 * no tag, no Schedule row. Select, move, copy, rotate, mirror, group, undo and
 * the .plt treat it like any other Shape.
 *
 * The drawing travels in the job file, so a Project opens the same on a PC
 * without the library. Placement is an affine frame: `at` is the middle, `u`
 * runs from the middle to the right edge's middle, `v` from the middle to the
 * bottom edge's middle (paper inches, y down). Any move, turn, mirror or
 * stretch is a map of those three points, so every edit verb works on it.
 */

export type SymbolGeom = {
  readonly kind: "symbol";
  readonly symbolId: string;
  readonly name: string;
  readonly category: string;
  readonly set: string;
  /** The drawing's own box, in its source units. */
  readonly w: number;
  readonly h: number;
  readonly at: Point;
  readonly u: Point;
  readonly v: Point;
  readonly parts: readonly SymbolPart[];
};

export const MIN_SYMBOL_IN = 0.02;
export const MAX_SYMBOL_IN = 48;
export const SYMBOL_STROKE_IN = 0.007;
export const SYMBOL_INK = "#131313";

export type Cmd =
  | { readonly c: "M" | "L"; readonly p: readonly [number, number] }
  | { readonly c: "C"; readonly p: readonly [number, number, number, number, number, number] }
  | { readonly c: "Z" };

const parsed = new Map<string, readonly Cmd[]>();

/** Absolute M, L, C, Z only: what scripts/build-symbol-library.mjs writes. */
export function parseSymbolPath(d: string): readonly Cmd[] {
  const hit = parsed.get(d);
  if (hit) {
    return hit;
  }
  const out: Cmd[] = [];
  for (const m of d.matchAll(/([MLCZ])([^MLCZ]*)/gi)) {
    const c = m[1]!.toUpperCase();
    const nums = (m[2] ?? "").trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (nums.some((value) => !Number.isFinite(value))) {
      throw new Error("A library symbol has a broken path");
    }
    if (c === "Z") {
      out.push({ c: "Z" });
    } else if (c === "C") {
      for (let i = 0; i + 5 < nums.length; i += 6) {
        out.push({ c: "C", p: [nums[i]!, nums[i + 1]!, nums[i + 2]!, nums[i + 3]!, nums[i + 4]!, nums[i + 5]!] });
      }
    } else if (c === "M" || c === "L") {
      for (let i = 0; i + 1 < nums.length; i += 2) {
        out.push({ c: i === 0 ? (c as "M" | "L") : "L", p: [nums[i]!, nums[i + 1]!] });
      }
    } else {
      throw new Error("A library symbol has a path Plot cannot read");
    }
  }
  parsed.set(d, out);
  return out;
}

/** Source units to paper inches for this placement. */
export function symbolMapper(geom: SymbolGeom): (x: number, y: number) => Point {
  const w = geom.w > 0 ? geom.w : 1;
  const h = geom.h > 0 ? geom.h : 1;
  return (x, y) => {
    const s = (2 * x) / w - 1;
    const t = (2 * y) / h - 1;
    return { xIn: geom.at.xIn + s * geom.u.xIn + t * geom.v.xIn, yIn: geom.at.yIn + s * geom.u.yIn + t * geom.v.yIn };
  };
}

export function symbolCorners(geom: SymbolGeom): [Point, Point, Point, Point] {
  const map = symbolMapper(geom);
  return [map(0, 0), map(geom.w, 0), map(geom.w, geom.h), map(0, geom.h)];
}

export function symbolSize(geom: SymbolGeom): { widthIn: number; heightIn: number } {
  return { widthIn: 2 * Math.hypot(geom.u.xIn, geom.u.yIn), heightIn: 2 * Math.hypot(geom.v.xIn, geom.v.yIn) };
}

/** Degrees, clockwise on the paper, 0 to 360. */
export function symbolRotation(geom: SymbolGeom): number {
  const deg = (Math.atan2(geom.u.yIn, geom.u.xIn) * 180) / Math.PI;
  const out = Math.round(((deg % 360) + 360) % 360 * 100) / 100;
  return out === 360 ? 0 : out;
}

/** True when the drawing reads mirrored (its axes turn the other way). */
export function symbolFlipped(geom: SymbolGeom): boolean {
  return geom.u.xIn * geom.v.yIn - geom.u.yIn * geom.v.xIn < 0;
}

/** Carry a placement through any point map (move, turn, mirror, scale, fit). */
export function mapSymbolGeom(geom: SymbolGeom, map: (point: Point) => Point): SymbolGeom {
  const at = map(geom.at);
  const right = map({ xIn: geom.at.xIn + geom.u.xIn, yIn: geom.at.yIn + geom.u.yIn });
  const down = map({ xIn: geom.at.xIn + geom.v.xIn, yIn: geom.at.yIn + geom.v.yIn });
  return {
    ...geom,
    at,
    u: { xIn: right.xIn - at.xIn, yIn: right.yIn - at.yIn },
    v: { xIn: down.xIn - at.xIn, yIn: down.yIn - at.yIn },
  };
}

function inQuad(point: Point, quad: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = quad.length - 1; i < quad.length; j = i, i += 1) {
    const a = quad[i]!;
    const b = quad[j]!;
    if (a.yIn > point.yIn !== b.yIn > point.yIn && point.xIn < ((b.xIn - a.xIn) * (point.yIn - a.yIn)) / (b.yIn - a.yIn) + a.xIn) {
      inside = !inside;
    }
  }
  return inside;
}

function toSegment(point: Point, a: Point, b: Point): number {
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.min(1, Math.max(0, ((point.xIn - a.xIn) * dx + (point.yIn - a.yIn) * dy) / len2)) : 0;
  return Math.hypot(point.xIn - (a.xIn + dx * t), point.yIn - (a.yIn + dy * t));
}

/** A symbol is picked anywhere on its footprint, as a Rayon block is. */
export function distanceToSymbol(point: Point, geom: SymbolGeom): number {
  const quad = symbolCorners(geom);
  if (inQuad(point, quad)) {
    return 0;
  }
  return Math.min(...quad.map((a, i) => toSegment(point, a, quad[(i + 1) % 4]!)));
}

export function symbolContainsPoint(geom: SymbolGeom, point: Point): boolean {
  return inQuad(point, symbolCorners(geom));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parsePart(value: unknown): SymbolPart {
  if (!isRecord(value) || typeof value.d !== "string") {
    throw new Error("A symbol's drawing is damaged.");
  }
  parseSymbolPath(value.d);
  const fill: SymbolFill = value.fill === "paper" || value.fill === "ink" ? value.fill : null;
  return { d: value.d, fill, stroke: value.stroke !== false };
}

export function parseSymbolGeom(value: Record<string, unknown>): SymbolGeom {
  const text = (key: string, fallback = ""): string => (typeof value[key] === "string" ? (value[key] as string) : fallback);
  const w = requireFinite(value.w as number, "Symbol width");
  const h = requireFinite(value.h as number, "Symbol height");
  if (w <= 0 || h <= 0) {
    throw new Error("A symbol's size is damaged.");
  }
  if (!Array.isArray(value.parts) || value.parts.length === 0) {
    throw new Error("A symbol is damaged: it has no drawing.");
  }
  return {
    kind: "symbol",
    symbolId: text("symbolId"),
    name: text("name", "Symbol"),
    category: text("category"),
    set: text("set"),
    w,
    h,
    at: requirePoint(value.at, "Symbol middle"),
    u: requirePoint(value.u, "Symbol width axis"),
    v: requirePoint(value.v, "Symbol height axis"),
    parts: value.parts.map(parsePart),
  };
}
