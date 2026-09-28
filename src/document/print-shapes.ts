import { isLayerHidden } from "./layers.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import type { PathPointIn, PathSegmentIn, PdfPageBuilder } from "./pdf-write.ts";
import { arcSegments, shapePrintPaths, type PrintPath } from "./print-shape-geometry.ts";
import { drawDimensions } from "./print-dimensions.ts";
import {
  SHAPE_TEXT_COLOR,
  SHAPE_TEXT_FILL,
  SHAPE_TEXT_LINE_IN,
  SHAPE_TEXT_PAD_X_IN,
  SHAPE_TEXT_PAD_Y_IN,
  SHAPE_TEXT_PT,
  wrapShapeText,
} from "./print-text.ts";
import type { Shape } from "./shapes.ts";
import { drawWallScene } from "./print-walls.ts";
import { drawSymbol } from "./print-symbols.ts";

/** `.viewport-hit` clips with `border-radius: 0.42in` (src/styles/desk.css). */
export const VIEWPORT_CLIP_RADIUS_IN = 0.42;

type Offset = { readonly dx: number; readonly dy: number };

function shift(pt: PathPointIn, o: Offset): PathPointIn {
  return { xIn: pt.xIn + o.dx, yIn: pt.yIn + o.dy };
}

function shiftSegment(seg: PathSegmentIn, o: Offset): PathSegmentIn {
  return seg.kind === "L"
    ? { kind: "L", to: shift(seg.to, o) }
    : { kind: "C", c1: shift(seg.c1, o), c2: shift(seg.c2, o), to: shift(seg.to, o) };
}

/** Clip to the Viewport's rounded box, so a Shape past its edge is cut where the screen cuts it. */
export function clipToViewport(page: PdfPageBuilder, sheet: Sheet): void {
  const view = viewportBoxInches(sheet);
  const r = Math.min(VIEWPORT_CLIP_RADIUS_IN, view.w / 2, view.h / 2);
  const { x, y, w, h } = view;
  const corner = (cx: number, cy: number, from: number): PathSegmentIn[] =>
    arcSegments(cx, cy, r, from, Math.PI / 2).segments;
  const segments: PathSegmentIn[] = [
    { kind: "L", to: { xIn: x + w - r, yIn: y } },
    ...corner(x + w - r, y + r, -Math.PI / 2),
    { kind: "L", to: { xIn: x + w, yIn: y + h - r } },
    ...corner(x + w - r, y + h - r, 0),
    { kind: "L", to: { xIn: x + r, yIn: y + h } },
    ...corner(x + r, y + h - r, Math.PI / 2),
    { kind: "L", to: { xIn: x, yIn: y + r } },
    ...corner(x + r, y + r, Math.PI),
  ];
  page.pathIn({ xIn: x + r, yIn: y }, segments, "W n");
}

function paintPath(page: PdfPageBuilder, path: PrintPath, shape: Shape, o: Offset): void {
  const segments = path.segments.map((seg) => shiftSegment(seg, o));
  const start = shift(path.start, o);
  if (path.paint === "fill") {
    page.fillRgb(shape.stroke.color).pathIn(start, segments, "f");
    return;
  }
  page.dashIn(path.undashed ? [] : shape.stroke.dash);
  page.pathIn(start, segments, path.closed ? "s" : "S");
}

/** The HTML text box on top of the stroke: its paper fill, then the wrapped words, cut at the box. */
function paintTextBox(page: PdfPageBuilder, shape: Shape, o: Offset): void {
  const geom = shape.geom;
  if (geom.kind !== "text" && geom.kind !== "callout") {
    return;
  }
  const x = geom.origin.xIn + o.dx;
  const y = geom.origin.yIn + o.dy;
  page.save();
  page.fillRgb(SHAPE_TEXT_FILL).rectIn(x, y, geom.widthIn, geom.heightIn, "f");
  page.pathIn(
    { xIn: x, yIn: y },
    [
      { kind: "L", to: { xIn: x + geom.widthIn, yIn: y } },
      { kind: "L", to: { xIn: x + geom.widthIn, yIn: y + geom.heightIn } },
      { kind: "L", to: { xIn: x, yIn: y + geom.heightIn } },
    ],
    "W n",
  );
  const lines = wrapShapeText(geom.text, Math.max(0, geom.widthIn - SHAPE_TEXT_PAD_X_IN * 2));
  const sizeIn = SHAPE_TEXT_PT / 72;
  const baseline = (SHAPE_TEXT_LINE_IN - sizeIn) / 2 + sizeIn * 0.8;
  lines.forEach((line, index) => {
    const top = y + SHAPE_TEXT_PAD_Y_IN + index * SHAPE_TEXT_LINE_IN;
    if (!line || top > y + geom.heightIn) {
      return;
    }
    page.textIn({ xIn: x + SHAPE_TEXT_PAD_X_IN, yIn: top + baseline, text: line, sizePt: SHAPE_TEXT_PT, font: "F2", color: SHAPE_TEXT_COLOR });
  });
  page.restore();
}

/**
 * Every Shape on a visible layer, in drawing order, at its true paper weight
 * and dash, clipped to the Viewport. Text sits above all strokes, as the text
 * layer sits above the shape layer on screen. Selection marks never print.
 *
 * `part` splits the two so print.ts can put the Device layer between them, as
 * the screen stacks it: shape layer, Devices (z-index 3), text layer (z-index
 * 5) in src/styles/draw.css.
 */
export function drawShapes(page: PdfPageBuilder, sheet: Sheet, part: "all" | "strokes" | "text" = "all"): void {
  const shapes = sheet.shapes.filter((shape) => !isLayerHidden(sheet.layerStates, shape.layerId));
  if (shapes.length === 0) {
    return;
  }
  const view = viewportBoxInches(sheet);
  const o = { dx: view.x, dy: view.y };
  page.save();
  clipToViewport(page, sheet);
  if (part !== "text") {
    // Walls, doors, windows and Zones are drawn as one scene: joined outlines, not per Shape.
    drawWallScene(page, sheet);
    page.roundStroke();
    for (const shape of shapes) {
      if (shape.geom.kind === "symbol") {
        drawSymbol(page, shape, o);
        continue;
      }
      page.strokeRgb(shape.stroke.color).lineWidthIn(shape.stroke.weightIn);
      for (const path of shapePrintPaths(shape)) {
        paintPath(page, path, shape, o);
      }
    }
    page.dashIn([]);
    drawDimensions(page, sheet);
  }
  if (part !== "strokes") {
    for (const shape of shapes) {
      paintTextBox(page, shape, o);
    }
  }
  page.restore();
}
