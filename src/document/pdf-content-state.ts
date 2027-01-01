import type { ContentOp } from "./pdf-content-ops.ts";

/**
 * The little of a PDF's graphics state that tells a mark from a plan line (pdf-drawn-marks.ts): the transform,
 * whether the fill and stroke colors are colored or gray, and the box of the path being built, in page space.
 */

export type Matrix = readonly [number, number, number, number, number, number];
export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];
export type Box = { x0: number; y0: number; x1: number; y1: number };

export function times(m: Matrix, n: Matrix): Matrix {
  return [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3], m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5]];
}

function nums(op: ContentOp): number[] {
  return op.args.flatMap((arg) => (arg.kind === "num" ? [arg.value] : []));
}

/**
 * A color with clear hue, as the plan look reads one (underlay-display.ts): its channels more than 40 of 255
 * apart. Black, gray and white are not colored. A pattern (a hatch) counts as colored: plans draw in plain ink.
 */
function colored(values: readonly number[], pattern: boolean): boolean {
  if (pattern) return true;
  let rgb: readonly number[];
  if (values.length === 3) rgb = values;
  else if (values.length === 4) rgb = values.slice(0, 3).map((c) => (1 - c) * (1 - values[3]!));
  else return false;
  return Math.max(...rgb) - Math.min(...rgb) > 40 / 255;
}

type Ink = { readonly fill: boolean; readonly stroke: boolean };

export class ContentState {
  ctm: Matrix;
  private ink: Ink = { fill: false, stroke: false };
  private readonly stack: { ctm: Matrix; ink: Ink }[] = [];
  private path: Box | null = null;

  constructor(ctm: Matrix) {
    this.ctm = ctm;
  }

  /** The path's box in page space, or null before a path starts. */
  get box(): Box | null {
    return this.path;
  }

  get fillColored(): boolean {
    return this.ink.fill;
  }

  get strokeColored(): boolean {
    return this.ink.stroke;
  }

  /** How much page a unit square covers under the transform: a picture's area. */
  get area(): number {
    const m = this.ctm;
    return Math.abs(m[0] * m[3] - m[1] * m[2]);
  }

  /** Where a picture lands: the unit square under the transform, as a page box. */
  get unitBox(): Box {
    const m = this.ctm;
    const xs = [m[4], m[0] + m[4], m[2] + m[4], m[0] + m[2] + m[4]];
    const ys = [m[5], m[1] + m[5], m[3] + m[5], m[1] + m[3] + m[5]];
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  }

  private add(x: number, y: number): void {
    const m = this.ctm;
    const px = m[0] * x + m[2] * y + m[4];
    const py = m[1] * x + m[3] * y + m[5];
    const b = this.path;
    this.path = b ? { x0: Math.min(b.x0, px), y0: Math.min(b.y0, py), x1: Math.max(b.x1, px), y1: Math.max(b.y1, py) } : { x0: px, y0: py, x1: px, y1: py };
  }

  /** Reads one operator. A paint operator leaves the box in place for the caller; the next path starts afresh. */
  read(op: ContentOp): void {
    const v = nums(op);
    const pattern = op.args.some((arg) => arg.kind === "name");
    switch (op.op) {
      case "q": this.stack.push({ ctm: this.ctm, ink: this.ink }); return;
      case "Q": { const top = this.stack.pop(); if (top) { this.ctm = top.ctm; this.ink = top.ink; } return; }
      case "cm": if (v.length === 6) this.ctm = times(v as unknown as Matrix, this.ctm); return;
      case "rg": case "k": case "g": this.ink = { ...this.ink, fill: colored(v, false) }; return;
      case "RG": case "K": case "G": this.ink = { ...this.ink, stroke: colored(v, false) }; return;
      case "sc": case "scn": this.ink = { ...this.ink, fill: colored(v, pattern) }; return;
      case "SC": case "SCN": this.ink = { ...this.ink, stroke: colored(v, pattern) }; return;
      case "cs": this.ink = { ...this.ink, fill: false }; return;
      case "CS": this.ink = { ...this.ink, stroke: false }; return;
      case "m": case "l": if (v.length >= 2) this.add(v[0]!, v[1]!); return;
      case "c": for (let i = 0; i + 1 < v.length; i += 2) this.add(v[i]!, v[i + 1]!); return;
      case "v": case "y": for (let i = 0; i + 1 < v.length; i += 2) this.add(v[i]!, v[i + 1]!); return;
      case "re": if (v.length === 4) { this.add(v[0]!, v[1]!); this.add(v[0]! + v[2]!, v[1]! + v[3]!); } return;
      default: return;
    }
  }

  /** After a paint or `n`: the next path starts with no box. */
  endPath(): void {
    this.path = null;
  }
}

/** Two boxes that are one shape: each edge within 1.5 pt or 3% of the shape's size. */
export function sameShape(a: Box | null, b: Box | null): boolean {
  if (!a || !b) return false;
  const tol = Math.max(1.5, 0.03 * Math.max(a.x1 - a.x0, a.y1 - a.y0, b.x1 - b.x0, b.y1 - b.y0));
  return Math.abs(a.x0 - b.x0) <= tol && Math.abs(a.y0 - b.y0) <= tol && Math.abs(a.x1 - b.x1) <= tol && Math.abs(a.y1 - b.y1) <= tol;
}
