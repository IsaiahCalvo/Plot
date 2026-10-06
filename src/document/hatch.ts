import type { Point } from "./geom.ts";
import { PLOT_PAT } from "./hatch-pat.ts";

/**
 * Hatch patterns in AutoCAD's `.pat` model (docs/research/hatch-and-color.md).
 * The parser is a port of ezdxf's `PatternFileCompiler` (MIT); the patterns are
 * ezdxf's, in inches (vendor/hatch-patterns). Each pattern is a few families
 * of parallel lines; `hatchSegments` lays them across a box in page inches
 * (y down). The desk and the PDF clip the same segments to the shape.
 */

/** One family of lines: its angle (degrees, counterclockwise, y up), a point it passes through, the step to the next line in its own frame, and its dashes. */
export type PatLine = {
  readonly angleDeg: number;
  readonly x: number;
  readonly y: number;
  readonly dx: number;
  readonly dy: number;
  /** Dash > 0, dot = 0, gap < 0. Empty is a solid line. */
  readonly dashes: readonly number[];
};

export type HatchPattern = { readonly name: string; readonly label: string; readonly lines: readonly PatLine[] };

/** Reads `.pat` text: `*NAME, description` then one line of numbers per family. `;` starts a comment. */
export function parsePat(text: string): HatchPattern[] {
  const out: HatchPattern[] = [];
  let current: { name: string; label: string; lines: PatLine[] } | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith(";")) continue;
    if (line.startsWith("*")) {
      const comma = line.indexOf(",");
      const name = (comma < 0 ? line.slice(1) : line.slice(1, comma)).trim().toUpperCase();
      const label = comma < 0 ? name : line.slice(comma + 1).trim() || name;
      current = { name, label, lines: [] };
      out.push(current);
      continue;
    }
    if (!current) throw new Error("A hatch pattern line comes before its *NAME.");
    const nums = line.split(",").map((part) => Number(part.trim()));
    if (nums.length < 5 || nums.some((value) => !Number.isFinite(value))) {
      throw new Error(`Hatch pattern ${current.name} has a damaged line: ${line}`);
    }
    const [angleDeg, x, y, dx, dy, ...dashes] = nums as [number, number, number, number, number, ...number[]];
    current.lines.push({ angleDeg, x, y, dx, dy, dashes });
  }
  return out;
}

export const HATCH_PATTERNS: readonly HatchPattern[] = parsePat(PLOT_PAT);

export function hatchPattern(name: string): HatchPattern | undefined {
  const key = name.trim().toUpperCase();
  return HATCH_PATTERNS.find((pattern) => pattern.name === key);
}

/** The pattern a plain "Hatch" means: ANSI31, the 45° lines walls and traced buildings always used. */
export const DEFAULT_HATCH = "ANSI31";
export const MIN_HATCH_SCALE = 0.01;

/**
 * AutoCAD draws the AR- patterns and Gravel at a building's size (AR-CONC
 * repeats every few real inches), the rest at paper size. A new hatch of
 * these starts this much smaller, so it reads like the others on paper.
 */
const PAPER_FACTOR: Readonly<Record<string, number>> = { "AR-CONC": 0.05, "AR-SAND": 0.06, GRAVEL: 0.15 };

export function paperFactor(name: string): number {
  return PAPER_FACTOR[name.trim().toUpperCase()] ?? 1;
}
export const MAX_HATCH_SCALE = 20;
/** Past this many strokes the lines are spaced out evenly, the same on the desk and the PDF. */
export const MAX_HATCH_SEGMENTS = 20000;

export type HatchBox = { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };

export function boxOfRings(rings: readonly (readonly Point[])[]): HatchBox | null {
  const pts = rings.flat();
  if (pts.length === 0) return null;
  return {
    x0: Math.min(...pts.map((p) => p.xIn)),
    y0: Math.min(...pts.map((p) => p.yIn)),
    x1: Math.max(...pts.map((p) => p.xIn)),
    y1: Math.max(...pts.map((p) => p.yIn)),
  };
}

type Family = { ux: number; uy: number; nx: number; ny: number; bx: number; by: number; ox: number; oy: number; dashes: number[] };

/** One family in page inches (y down) at a scale and an extra turn. Null when its lines would sit on top of each other. */
function family(line: PatLine, scale: number, turnDeg: number): Family | null {
  const a = ((line.angleDeg + turnDeg) * Math.PI) / 180;
  const t = (turnDeg * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  // The origin turns with the pattern; the step is in the line's own frame.
  const bxUp = (line.x * Math.cos(t) - line.y * Math.sin(t)) * scale;
  const byUp = (line.x * Math.sin(t) + line.y * Math.cos(t)) * scale;
  const oxUp = (line.dx * cos - line.dy * sin) * scale;
  const oyUp = (line.dx * sin + line.dy * cos) * scale;
  // Page inches run y down: flip every y.
  const f = { ux: cos, uy: -sin, nx: sin, ny: cos, bx: bxUp, by: -byUp, ox: oxUp, oy: -oyUp, dashes: line.dashes.map((d) => d * scale) };
  const step = f.ox * f.nx + f.oy * f.ny;
  return Math.abs(step) < 1e-6 ? null : f;
}

function span(values: number[]): [number, number] {
  return [Math.min(...values), Math.max(...values)];
}

function countFor(fams: readonly Family[], box: HatchBox): number {
  const diag = Math.hypot(box.x1 - box.x0, box.y1 - box.y0);
  return fams.reduce((sum, f) => {
    const step = Math.abs(f.ox * f.nx + f.oy * f.ny);
    const period = f.dashes.reduce((s, d) => s + Math.abs(d), 0);
    const pieces = period > 0 ? Math.max(1, (diag / period) * f.dashes.filter((d) => d >= 0).length) : 1;
    return sum + (diag / step + 1) * pieces;
  }, 0);
}

/**
 * Every stroke of `pattern` that crosses `box`, page inches. A dot comes back
 * as a zero-length segment: drawn with round caps it prints as a dot. The
 * caller clips to the shape. Unknown patterns draw ANSI31.
 */
export function hatchSegments(patternName: string, box: HatchBox, scale = 1, angleDeg = 0): [Point, Point][] {
  const pattern = hatchPattern(patternName) ?? hatchPattern(DEFAULT_HATCH)!;
  let s = Math.min(MAX_HATCH_SCALE, Math.max(MIN_HATCH_SCALE, Number.isFinite(scale) ? scale : 1));
  const turn = Number.isFinite(angleDeg) ? angleDeg : 0;
  let fams = pattern.lines.map((line) => family(line, s, turn)).filter((f): f is Family => f !== null);
  const estimate = countFor(fams, box);
  if (estimate > MAX_HATCH_SEGMENTS) {
    s *= Math.sqrt(estimate / MAX_HATCH_SEGMENTS);
    fams = pattern.lines.map((line) => family(line, s, turn)).filter((f): f is Family => f !== null);
  }
  const corners = [
    { x: box.x0, y: box.y0 },
    { x: box.x1, y: box.y0 },
    { x: box.x1, y: box.y1 },
    { x: box.x0, y: box.y1 },
  ];
  const out: [Point, Point][] = [];
  for (const f of fams) {
    const step = f.ox * f.nx + f.oy * f.ny;
    const [n0, n1] = span(corners.map((c) => (c.x - f.bx) * f.nx + (c.y - f.by) * f.ny));
    const k0 = Math.ceil(Math.min(n0 / step, n1 / step) - 1e-9);
    const k1 = Math.floor(Math.max(n0 / step, n1 / step) + 1e-9);
    const period = f.dashes.reduce((sum, d) => sum + Math.abs(d), 0);
    for (let k = k0; k <= k1 && out.length < MAX_HATCH_SEGMENTS * 1.5; k += 1) {
      const px = f.bx + k * f.ox;
      const py = f.by + k * f.oy;
      const [t0, t1] = span(corners.map((c) => (c.x - px) * f.ux + (c.y - py) * f.uy));
      const at = (t: number): Point => ({ xIn: px + f.ux * t, yIn: py + f.uy * t });
      if (f.dashes.length === 0 || period <= 1e-9) {
        out.push([at(t0), at(t1)]);
        continue;
      }
      let t = Math.floor(t0 / period) * period;
      while (t < t1 && out.length < MAX_HATCH_SEGMENTS * 1.5) {
        for (const d of f.dashes) {
          const len = Math.abs(d);
          if (d >= 0 && t + len >= t0 && t <= t1) out.push([at(t), at(t + len)]);
          t += len;
        }
      }
    }
  }
  return out;
}
