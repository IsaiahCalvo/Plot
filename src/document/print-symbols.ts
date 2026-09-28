import type { Point } from "./geom.ts";
import type { PathSegmentIn, PdfPageBuilder } from "./pdf-write.ts";
import type { Shape } from "./shapes.ts";
import { parseSymbolPath, symbolMapper } from "./symbols.ts";

/**
 * Library symbols on the issued PDF: the same parts, in the same order, the
 * screen paints (src/sheet/symbol-svg.ts), at the Shape's paper weight. A paper
 * fill is white, so a desk hides the rug under it on paper as on screen.
 */

type Offset = { readonly dx: number; readonly dy: number };

type Subpath = { start: Point; segments: PathSegmentIn[]; closed: boolean };

/** One part's `d` as subpaths in page inches. */
export function symbolSubpaths(d: string, map: (x: number, y: number) => Point, o: Offset): Subpath[] {
  const out: Subpath[] = [];
  let current: Subpath | null = null;
  const at = (x: number, y: number): Point => {
    const p = map(x, y);
    return { xIn: p.xIn + o.dx, yIn: p.yIn + o.dy };
  };
  for (const cmd of parseSymbolPath(d)) {
    if (cmd.c === "M") {
      current = { start: at(cmd.p[0], cmd.p[1]), segments: [], closed: false };
      out.push(current);
    } else if (cmd.c === "L" && current) {
      current.segments.push({ kind: "L", to: at(cmd.p[0], cmd.p[1]) });
    } else if (cmd.c === "C" && current) {
      current.segments.push({ kind: "C", c1: at(cmd.p[0], cmd.p[1]), c2: at(cmd.p[2], cmd.p[3]), to: at(cmd.p[4], cmd.p[5]) });
    } else if (cmd.c === "Z" && current) {
      current.closed = true;
      current = { start: current.start, segments: [], closed: false };
    }
  }
  return out.filter((sub) => sub.segments.length > 0);
}

export function drawSymbol(page: PdfPageBuilder, shape: Shape, o: Offset): void {
  const geom = shape.geom;
  if (geom.kind !== "symbol") {
    return;
  }
  const map = symbolMapper(geom);
  page.dashIn([]);
  page.strokeRgb(shape.stroke.color).lineWidthIn(shape.stroke.weightIn);
  for (const part of geom.parts) {
    if (part.fill) {
      page.fillRgb(part.fill === "ink" ? shape.stroke.color : "#ffffff");
    }
    for (const sub of symbolSubpaths(part.d, map, o)) {
      const mode = part.fill && part.stroke ? (sub.closed ? "b" : "B") : part.fill ? "f" : sub.closed ? "s" : "S";
      page.pathIn(sub.start, sub.segments, mode);
    }
  }
}

/** A symbol's white casing over a Colour Underlay: every part stroked, unfilled, at the width already set. */
export function casingSymbol(page: PdfPageBuilder, shape: Shape, o: Offset): void {
  const geom = shape.geom;
  if (geom.kind !== "symbol") {
    return;
  }
  const map = symbolMapper(geom);
  for (const part of geom.parts) {
    for (const sub of symbolSubpaths(part.d, map, o)) {
      page.pathIn(sub.start, sub.segments, sub.closed ? "s" : "S");
    }
  }
}
