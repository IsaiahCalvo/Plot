import type { Point } from "./geom.ts";
import type { Shape } from "./shapes.ts";

/**
 * The Pen's and the Highlighter's types, with Survey's names, widths and numbers (its penTypes.js, measured off Drawboard):
 * Basic keeps one width; Pressure (stored as "pro") follows a pen's pressure, or a mouse's speed;
 * Calligraphy follows the way the line runs, wide going down and thin going across. A stroke keeps a share of its picked width for each of
 * its points, so a new width keeps its look.
 */
export type PenType = "basic" | "pro" | "calligraphy";

export const PEN_TYPES: readonly { readonly value: PenType; readonly label: string; readonly sub: string }[] = [
  { value: "basic", label: "Basic", sub: "Fixed width" },
  { value: "pro", label: "Pressure", sub: "Variable width" },
  { value: "calligraphy", label: "Calligraphy", sub: "Dynamic width" },
];

/**
 * What the tools offer, as Survey (KAL-1064). Calligraphy is no longer offered: a stroke drawn with it
 * keeps its look, and a tool that had it picked goes back to Basic.
 */
export const OFFERED_PEN_TYPES = PEN_TYPES.filter((type) => type.value !== "calligraphy");

export const isPenType = (value: unknown): value is PenType => PEN_TYPES.some((type) => type.value === value);
export const penTypeWord = (type: PenType): string => PEN_TYPES.find((item) => item.value === type)!.label;

/** A point as the pointer gave it: when, how hard, and with what. */
export type InkSample = Point & { readonly t?: number; readonly p?: number; readonly k?: string; readonly tiltX?: number; readonly tiltY?: number };

const PT = 72;
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const gapPt = (a: Point, b: Point): number => Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn) * PT;

/** Pro with a pen: how hard you press. */
export function proPressureFactor(pressure: number): number {
  const p = Number(pressure) || 0;
  if (p <= 0.05) return 0.5;
  if (p <= 0.13) return lerp(0.5, 0.75, (p - 0.05) / 0.08);
  if (p <= 0.27) return lerp(0.75, 1, (p - 0.13) / 0.14);
  return 1;
}

/** Pro with a mouse, in points a millisecond: slow is the full width, fast is half. */
export function proSpeedFactor(speed: number): number {
  return 1 - 0.5 * clamp01((speed - 0.25) / (3.5 - 0.25));
}

const NIB: readonly (readonly [number, number])[] = [[0, 0.5], [45, 1.2], [90, 1.75], [135, 0.75], [180, 0.5]];

/** Calligraphy: the width for a direction, in degrees with y down. */
export function calligraphyFactor(angleDeg: number): number {
  const a = ((angleDeg % 360) + 360) % 360;
  if (a > 180) return 0.5;
  for (let i = 1; i < NIB.length; i += 1) {
    const [a1, f1] = NIB[i]!;
    if (a > a1) continue;
    const [a0, f0] = NIB[i - 1]!;
    return lerp(f0, f1, (1 - Math.cos((Math.PI * (a - a0)) / (a1 - a0))) / 2);
  }
  return 0.5;
}

/** The shares eased along the stroke, so the width never jumps. */
function eased(points: readonly Point[], factors: readonly number[], spanPt: number): number[] {
  if (factors.length < 3 || !(spanPt > 0)) return [...factors];
  let prev = factors[0]!;
  return factors.map((factor, i) => {
    if (i > 0) prev += (factor - prev) * (1 - Math.exp(-gapPt(points[i]!, points[i - 1]!) / spanPt));
    return prev;
  });
}

const pressed = (pt: InkSample): boolean => pt.k === "pen" && pt.p !== undefined && pt.p > 0 && pt.p !== 0.5;

/** The share of the picked width at each point, or null for Basic. */
export function penWidths(points: readonly InkSample[], type: PenType, weightIn: number): number[] | null {
  if (type === "basic" || points.length === 0) return null;
  const w = Math.max(0.5, weightIn * PT);
  if (type === "calligraphy") {
    const raw = points.map((pt, i) => {
      let a = i;
      let b = i;
      while (a > 0 && gapPt(pt, points[a]!) < w) a -= 1;
      while (b < points.length - 1 && gapPt(pt, points[b]!) < w) b += 1;
      if (pt.k === "pen" && Math.hypot(pt.tiltX ?? 0, pt.tiltY ?? 0) >= 5) return calligraphyFactor((Math.atan2(pt.tiltY!, pt.tiltX!) * 180) / Math.PI);
      const dx = points[b]!.xIn - points[a]!.xIn;
      const dy = points[b]!.yIn - points[a]!.yIn;
      return dx === 0 && dy === 0 ? null : calligraphyFactor((Math.atan2(dy, dx) * 180) / Math.PI);
    });
    let last = raw.find((f) => f !== null) ?? 1;
    return eased(points, raw.map((f) => (f === null ? last : (last = f))), w * 0.75);
  }
  const first = points.find(pressed);
  if (first) {
    let last = first.p!;
    return eased(points, points.map((pt) => {
      if (pressed(pt)) last = pt.p!;
      return proPressureFactor(last) * (1 + Math.min(60, Math.hypot(pt.tiltX ?? 0, pt.tiltY ?? 0)) / 400);
    }), w * 0.5);
  }
  const timed = points.every((pt) => Number.isFinite(pt.t));
  const speeds = eased(points, points.map((pt, i) => (!timed || i === 0 ? 1 : proSpeedFactor(gapPt(pt, points[i - 1]!) / Math.max(1, pt.t! - points[i - 1]!.t!)))), w * 2);
  // A short taper at the start, from half the width to all of it over four widths.
  let run = 0;
  return speeds.map((f, i) => {
    if (i > 0) run += gapPt(points[i]!, points[i - 1]!);
    return Math.min(f, 0.5 + 0.5 * clamp01(run / (4 * w)));
  });
}

const rounded = (widths: readonly number[]): number[] => widths.map((f) => Math.round(f * 1000) / 1000);

function lengths(points: readonly Point[]): number[] {
  let run = 0;
  return points.map((pt, i) => (i === 0 ? 0 : (run += gapPt(pt, points[i - 1]!))));
}

/** The shares of `from` read at the same share of the way along `to`: the kept line is the drawn one with the shake out. */
function alongTheWay(from: readonly Point[], widths: readonly number[], to: readonly Point[]): number[] {
  const was = lengths(from);
  const now = lengths(to);
  const scale = (was[was.length - 1] ?? 0) / Math.max(1e-9, now[now.length - 1] ?? 0);
  let i = 0;
  return now.map((d) => {
    const at = d * scale;
    while (i < was.length - 2 && was[i + 1]! < at) i += 1;
    const span = (was[i + 1] ?? was[i]!) - was[i]!;
    return lerp(widths[i]!, widths[i + 1] ?? widths[i]!, span > 0 ? clamp01((at - was[i]!) / span) : 0);
  });
}

/** What a new stroke stores for its type: `drawn` as the pointer gave it, `kept` with the shake out. */
export function inkFor(type: PenType, drawn: readonly InkSample[], kept: readonly Point[], weightIn: number): { readonly pen?: "pro" | "calligraphy"; readonly widths?: readonly number[] } {
  if (type === "basic" || kept.length < 2) return {};
  const widths = type === "pro" ? alongTheWay(drawn, penWidths(drawn, "pro", weightIn)!, kept) : penWidths(kept, "calligraphy", weightIn)!;
  return { pen: type, widths: rounded(widths) };
}

/**
 * The shares for points that lie on the old line: after thinning, or a cut by the eraser. The points come
 * in the line's own order, so each is looked for from where the last was found.
 */
export function widthsOn(from: readonly Point[], widths: readonly number[], to: readonly Point[]): number[] {
  let at = 0;
  return to.map((pt) => {
    let best = { d: Infinity, i: at, t: 0 };
    for (let i = at; i < from.length - 1; i += 1) {
      const a = from[i]!;
      const b = from[i + 1]!;
      const dx = b.xIn - a.xIn;
      const dy = b.yIn - a.yIn;
      const len2 = dx * dx + dy * dy;
      const t = len2 > 0 ? clamp01(((pt.xIn - a.xIn) * dx + (pt.yIn - a.yIn) * dy) / len2) : 0;
      const d = Math.hypot(a.xIn + dx * t - pt.xIn, a.yIn + dy * t - pt.yIn);
      if (d < best.d) best = { d, i, t };
      if (d < 1e-7) break;
    }
    at = best.i;
    return Math.round(lerp(widths[best.i]!, widths[best.i + 1] ?? widths[best.i]!, best.t) * 1000) / 1000;
  });
}

/** A Pen stroke, not a Highlighter's: the only mark that takes a pen type. */
export const takesPenType = (shape: Pick<Shape, "geom">): boolean => shape.geom.kind === "pen";

export const penTypeOf = (shape: Pick<Shape, "geom">): PenType => (shape.geom.kind === "pen" ? (shape.geom.pen ?? "basic") : "basic");

/** The stroke as another type, read again from its line; Pro has no speed or pressure left, so it is full width with the short taper. */
export function withPenType(shape: Shape, type: PenType): Shape {
  if (shape.geom.kind !== "pen" || penTypeOf(shape) === type) return shape;
  const { points } = shape.geom;
  return { ...shape, geom: { kind: "pen", points, ...inkFor(type, points, points, shape.stroke.weightIn) } };
}

/** The stored type and shares, or nothing when they don't fit the line. */
export function parseInk(value: { readonly pen?: unknown; readonly widths?: unknown }, count: number): { readonly pen?: "pro" | "calligraphy"; readonly widths?: readonly number[] } {
  if (value.pen !== "pro" && value.pen !== "calligraphy") return {};
  if (!Array.isArray(value.widths) || value.widths.length !== count || !value.widths.every((f) => typeof f === "number" && f > 0 && f <= 4)) return {};
  return { pen: value.pen, widths: value.widths as number[] };
}
