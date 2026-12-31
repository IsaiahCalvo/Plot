import { drawnDash } from "./dash-presets.ts";
import { MATCH_LINE_WEIGHT_IN } from "./match-lines.ts";
import type { PlanTextBox } from "./plan-text.ts";
import { isLayerHidden, isShapeHidden } from "./layers.ts";
import { markPoint } from "./pdf-mark-annots.ts";
import { cloudFillPath, drawsCloud, isWords } from "./cloud-border.ts";
import { cardFill, textBackgroundOf, textBordered } from "./text-background.ts";
import type { SolidFill } from "./fill-style.ts";
import { lineStartIn, linesTopIn, textRegular, textRowOf, textSideOf, textSizeOf } from "./text-size.ts";
import { HALO_COLOR } from "./halo.ts";
import { PLAN_CASING_IN, planNeedsCasing } from "./underlay-display.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import { n, pageToPdf, pdfEscape, type PathPointIn, type PathSegmentIn, type PdfPageBuilder } from "./pdf-write.ts";
import { paintLiftedImage, paintLiftedText } from "./print-lifted-text.ts";
import { arcSegments, cloudPrintPaths, shapePrintPaths, type PrintPath } from "./print-shape-geometry.ts";
import { drawDimensions } from "./print-dimensions.ts";
import { paintOsmCredit, paintShapeFill } from "./print-fill.ts";
import { shapesUnderWalls } from "./fill-paint.ts";
import {
  boldWidthIn,
  lineWidthIn,
  SHAPE_TEXT_LINE_IN,
  SHAPE_TEXT_PAD_X_IN,
  SHAPE_TEXT_PT,
  tabPieces,
  wrapShapeText,
} from "./print-text.ts";
import { shapeTurnDeg, type Shape } from "./shapes.ts";
import { paperFontFor } from "./paper-fonts/index.ts";
import { wordRules, wordsInk } from "./word-marks.ts";
import { keepRightToLeft } from "./line-breaks.ts";
import { letterLayoutOf } from "./letter-line.ts";
import { CLOUD_DELTA_FILL, CLOUD_DELTA_STROKE_IN, cloudDelta } from "./cloud-delta.ts";
import { drawWallScene } from "./print-walls.ts";
import { wallScene, wordsAndGlyphs } from "./wall-scene.ts";
import { casingSymbol, drawSymbol } from "./print-symbols.ts";
import { VIEWPORT_EDGE_IN, VIEWPORT_RADIUS_IN, viewportContentClip } from "./viewport-frame.ts";

/** `.viewport-hit` rounds its corners at 0.42 in (src/styles/desk.css). */
export const VIEWPORT_CLIP_RADIUS_IN = VIEWPORT_RADIUS_IN;

type Offset = { readonly dx: number; readonly dy: number };

function shift(pt: PathPointIn, o: Offset): PathPointIn {
  return { xIn: pt.xIn + o.dx, yIn: pt.yIn + o.dy };
}

function shiftSegment(seg: PathSegmentIn, o: Offset): PathSegmentIn {
  return seg.kind === "L"
    ? { kind: "L", to: shift(seg.to, o) }
    : { kind: "C", c1: shift(seg.c1, o), c2: shift(seg.c2, o), to: shift(seg.to, o) };
}

/** A rounded box as one closed path: clip it (`W n`) or stroke it (`s`). */
export function roundedBoxPath(page: PdfPageBuilder, box: { x: number; y: number; w: number; h: number }, radius: number, mode: "W n" | "s" | "f"): void {
  const r = Math.max(0, Math.min(radius, box.w / 2, box.h / 2));
  const { x, y, w, h } = box;
  const corner = (cx: number, cy: number, from: number): PathSegmentIn[] =>
    r > 0 ? arcSegments(cx, cy, r, from, Math.PI / 2).segments : [];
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
  page.pathIn({ xIn: x + r, yIn: y }, segments, mode);
}

/**
 * Clip to the clear box inside the Viewport's border, so nothing in the
 * Viewport prints on the border or past it, where the screen cuts it too.
 */
export function clipToViewport(page: PdfPageBuilder, sheet: Sheet): void {
  const clip = viewportContentClip(viewportBoxInches(sheet));
  roundedBoxPath(page, clip, clip.r, "W n");
}

/** The Viewport's border, printed last over the Viewport's content: the 0.012 in hairline. */
export function drawViewportEdge(page: PdfPageBuilder, sheet: Sheet): void {
  page.save();
  page.strokeRgb("#111111").lineWidthIn(VIEWPORT_EDGE_IN).dashIn([]);
  roundedBoxPath(page, viewportBoxInches(sheet), VIEWPORT_RADIUS_IN, "s");
  page.restore();
}

/** Every ring of a filled path: the first and those that go with it. */
function ringsOf(path: PrintPath, o: Offset): PathPointIn[][] {
  return [[path.start, ...path.segments.map((seg) => seg.to)], ...(path.rings ?? [])].map((ring) => ring.map((pt) => shift(pt, o)));
}

function paintPath(page: PdfPageBuilder, path: PrintPath, shape: Shape, o: Offset): void {
  const segments = path.segments.map((seg) => shiftSegment(seg, o));
  const start = shift(path.start, o);
  if (path.paint === "fill") {
    page.fillRgb(shape.stroke.color);
    if (path.rings) page.ringsIn(ringsOf(path, o), "f");
    else page.pathIn(start, segments, "f");
    return;
  }
  page.dashIn(path.undashed ? [] : drawnDash(shape.stroke));
  page.pathIn(start, segments, path.closed ? "s" : "S");
}

/** The letters in a lettered line (letter-line.ts), in Helvetica in the line's color, turned with it. */
function paintLetters(page: PdfPageBuilder, shape: Shape, o: Offset): void {
  const layout = letterLayoutOf(shape);
  if (!layout || layout.labels.length === 0) return;
  page.save();
  for (const label of layout.labels) {
    const at = shift(label.start, o);
    page.textIn({ xIn: at.xIn, yIn: at.yIn, text: layout.text, sizePt: layout.sizePt, font: "F1", color: shape.stroke.color, angleDeg: label.angleDeg });
  }
  page.restore();
}

/** A cloud's revision delta (cloud-delta.ts): white inside, outlined, the number centered in bold. */
function paintCloudDelta(page: PdfPageBuilder, shape: Shape, o: Offset): void {
  const delta = cloudDelta(shape);
  if (!delta) return;
  const [apex, right, left] = delta.points.map((p) => shift(p, o)) as [PathPointIn, PathPointIn, PathPointIn];
  page.save().dashIn([]).fillRgb(CLOUD_DELTA_FILL).strokeRgb(shape.stroke.color).lineWidthIn(CLOUD_DELTA_STROKE_IN);
  page.pathIn(apex, [{ kind: "L", to: right }, { kind: "L", to: left }], "b");
  const at = shift(delta.textAt, o);
  page.textIn({ xIn: at.xIn - boldWidthIn(delta.label, delta.sizePt) / 2, yIn: at.yIn, text: delta.label, sizePt: delta.sizePt, font: "F2", color: shape.stroke.color });
  page.restore();
}

/**
 * A Shape's printed paths. A Text box or Callout outlines its box only for the
 * bordered backgrounds; the box outline is the last path. A clouded one is
 * drawn with its words (paintWordsCloud).
 */
function inkPaths(shape: Shape): PrintPath[] {
  const lettered = letterLayoutOf(shape);
  if (lettered) return lettered.runs.map((run) => ({ start: run[0]!, segments: run.slice(1).map((to) => ({ kind: "L" as const, to })), closed: false, paint: "stroke" as const }));
  const paths = shapePrintPaths(shape);
  const geom = shape.geom;
  if ((geom.kind === "text" || geom.kind === "callout") && (!textBordered(geom) || drawsCloud(shape))) {
    return paths.slice(0, -1);
  }
  return paths;
}

/**
 * Over a Color Underlay: every drawn line first in white, solid and wider by
 * PLAN_CASING_IN each side, all of them under all the ink, as the desk draws
 * `.plan-casing` (draw-ui.ts). Library symbols are outlined too. Walls and
 * Zones are cased with their scene (print-walls.ts); Dimensions are left out.
 */
function paintCasings(page: PdfPageBuilder, shapes: readonly Shape[], o: Offset): void {
  page.save().dashIn([]).strokeRgb("#ffffff").fillRgb("#ffffff");
  for (const shape of shapes) {
    const kind = shape.geom.kind;
    // White under a Highlighter's ink would hide the words it marks.
    if (kind === "wall" || kind === "zone" || kind === "dimension" || shape.stroke.blend === "multiply") {
      continue;
    }
    page.inLayer(shape.layerId, () => {
      page.lineWidthIn(shape.stroke.weightIn + 2 * PLAN_CASING_IN);
      if (shape.geom.kind === "symbol") {
        casingSymbol(page, shape, o);
        return;
      }
      for (const path of inkPaths(shape)) {
        const segments = path.segments.map((seg) => shiftSegment(seg, o));
        if (path.rings) page.lineWidthIn(2 * PLAN_CASING_IN).ringsIn(ringsOf(path, o), "b");
        else page.pathIn(shift(path.start, o), segments, path.paint === "fill" ? "b" : path.closed ? "s" : "S");
      }
      if (isWords(shape) && drawsCloud(shape)) {
        turnTextBox(page.save(), shape, o);
        for (const path of cloudPrintPaths(shape)) page.pathIn(shift(path.start, o), path.segments.map((seg) => shiftSegment(seg, o)), "S");
        page.restore();
      }
    });
  }
  page.restore();
}

/**
 * Words lifted off a page Plot drew (Detach): one line at the page's own size,
 * face and ink, from the box's left padding, with no halo or fill, so a
 * detached page prints as it did.
 */
/** The HTML text box on top of the stroke: its paper fill, then the wrapped words, cut at the box. */
/** Turn what follows with a Text box that stands turned: about its middle, clockwise as on the desk (the PDF's y runs up). */
function turnTextBox(page: PdfPageBuilder, shape: Shape, o: Offset): void {
  const geom = shape.geom;
  const deg = shapeTurnDeg(shape);
  if (geom.kind !== "text" || !deg) return;
  const at = pageToPdf(geom.origin.xIn + geom.widthIn / 2 + o.dx, geom.origin.yIn + geom.heightIn / 2 + o.dy);
  const r = (-deg * Math.PI) / 180;
  const [cos, sin] = [Math.cos(r), Math.sin(r)];
  // Six places: three on the turn would walk words at the page's far corner off by a point.
  page.raw(`${[cos, sin, -sin, cos, at.x - at.x * cos + at.y * sin, at.y - at.x * sin - at.y * cos].map((v) => v.toFixed(6)).join(" ")} cm`);
}

/**
 * The cloud round a Text box or a Callout's words, as in Survey: white, or the box's own color, inside the bumps unless the
 * plan shows through, then the line. It goes with the words, over the Devices, so the white never
 * covers the bumps.
 */
function paintWordsCloud(page: PdfPageBuilder, shape: Shape, o: Offset): void {
  const card = cardFill(shape);
  const run = card ? cloudFillPath(shape) : null;
  if (card && run) paintCard(page, card, () => page.pathIn(shift(run.start, o), run.segments.map((seg) => shiftSegment(seg, o)), "f"));
  const alpha = shape.stroke.opacity !== undefined && shape.stroke.opacity < 1 ? shape.stroke.opacity : null;
  page.save();
  if (alpha !== null) page.strokeAlpha(alpha);
  page.roundStroke().strokeRgb(shape.stroke.color).lineWidthIn(shape.stroke.weightIn);
  for (const path of cloudPrintPaths(shape)) paintPath(page, path, shape, o);
  page.dashIn([]).restore();
}

/** What the words sit on, in its color, see-through where the walk's was. */
function paintCard(page: PdfPageBuilder, card: SolidFill, draw: () => void): void {
  const see = card.opacity !== undefined && card.opacity < 1 ? card.opacity : null;
  if (see !== null) page.save().fillAlpha(see);
  page.fillRgb(card.color);
  draw();
  if (see !== null) page.restore();
}

function paintTextBox(page: PdfPageBuilder, shape: Shape, o: Offset): void {
  const geom = shape.geom;
  if (geom.kind !== "text" && geom.kind !== "callout") {
    return;
  }
  const x = geom.origin.xIn + o.dx;
  const y = geom.origin.yIn + o.dy;
  if (geom.kind === "text" && geom.face) {
    paintLiftedText(page, shape, geom, x, y);
    return;
  }
  const background = textBackgroundOf(geom);
  const card = cardFill(shape);
  page.save();
  turnTextBox(page, shape, o);
  if (drawsCloud(shape)) {
    paintWordsCloud(page, shape, o);
  } else if (card) {
    // A bordered box's fill stops at the middle of its line: painted to the box's edge it covered the inner half of
    // the 0.5 pt border, and a viewer at 150 dpi then dropped the top and left sides (South Amboy's "MDF (3)").
    const half = background === "border" ? Math.min(shape.stroke.weightIn / 2, geom.widthIn / 2, geom.heightIn / 2) : 0;
    paintCard(page, card, () => page.rectIn(x + half, y + half, geom.widthIn - half * 2, geom.heightIn - half * 2, "f"));
  }
  page.pathIn(
    { xIn: x, yIn: y },
    [
      { kind: "L", to: { xIn: x + geom.widthIn, yIn: y } },
      { kind: "L", to: { xIn: x + geom.widthIn, yIn: y + geom.heightIn } },
      { kind: "L", to: { xIn: x, yIn: y + geom.heightIn } },
    ],
    "W n",
  );
  // Its own size, side and place up and down (text-size.ts).
  const side = textSideOf(geom);
  const sizePt = textSizeOf(geom);
  const lineIn = (SHAPE_TEXT_LINE_IN * sizePt) / SHAPE_TEXT_PT;
  const regular = textRegular(geom);
  const lines = keepRightToLeft(wrapShapeText(geom.text, Math.max(0, geom.widthIn - SHAPE_TEXT_PAD_X_IN * 2), sizePt, regular), geom.text);
  const see = shape.stroke.opacity !== undefined && shape.stroke.opacity < 1 ? shape.stroke.opacity : 0;
  const sizeIn = sizePt / 72;
  const baseline = (lineIn - sizeIn) / 2 + sizeIn * 0.8;
  const firstTop = y + linesTopIn(textRowOf(geom), geom.heightIn, lines.length * lineIn);
  // The words' own color, else the color set on a Text box, as the desk shows them (hub, 2026-11-10: a set
  // colour was stored and the words still printed navy). A Callout's outline colour is its leader's.
  const ink = wordsInk({ geom, stroke: shape.stroke });
  const rules = wordRules(geom, sizePt);
  lines.forEach((line, index) => {
    const top = firstTop + index * lineIn;
    if (!line || top > y + geom.heightIn) {
      return;
    }
    const wide = lineWidthIn(line, sizePt, regular);
    const left = x + lineStartIn(side, geom.widthIn, wide, SHAPE_TEXT_PAD_X_IN);
    const pieces = tabPieces(line, sizePt, regular).filter((piece) => piece.text).map((piece) => ({ xIn: left + piece.atIn, yIn: top + baseline, text: piece.text, sizePt, font: regular ? ("F1" as const) : ("F2" as const), color: ink, ...(geom.italic ? { paper: paperFontFor("arial", !regular, true) } : {}) }));
    // The words take the outline's opacity, as the desk paints them (UI audit 21).
    if (see) page.save().fillAlpha(see).strokeAlpha(see);
    for (const words of pieces) {
      if (background === "none") page.haloTextIn({ ...words, halo: HALO_COLOR });
      else page.textIn(words);
    }
    for (const rule of rules) page.fillRgb(ink).rectIn(left, top + baseline + rule.atIn, wide, rule.thickIn, "f");
    if (see) page.restore();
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
function paintWipeouts(page: PdfPageBuilder, shapes: readonly Shape[], o: { dx: number; dy: number }): void {
  for (const shape of shapes) {
    if (shape.wipeout) page.inLayer(shape.layerId, () => paintShapeFill(page, shape, o.dx, o.dy));
  }
}

/** A plan's Wipeouts (wipeout.ts), printed right over its picture: they hide the plan and nothing Plot draws. */
export function drawWipeouts(page: PdfPageBuilder, sheet: Sheet): void {
  const shapes = sheet.shapes.filter((shape) => shape.wipeout && !isLayerHidden(sheet.layerStates, shape.layerId));
  if (shapes.length === 0) return;
  const view = viewportBoxInches(sheet);
  page.save();
  clipToViewport(page, sheet);
  paintWipeouts(page, shapes, { dx: view.x, dy: view.y });
  page.restore();
}

export function drawShapes(page: PdfPageBuilder, sheet: Sheet, part: "all" | "strokes" | "text" = "all", planText?: readonly PlanTextBox[], devices?: Parameters<typeof wordsAndGlyphs>[2]): void {
  // A Zone divider is an editing guide, as in Rayon: the Zones it splits print, it does not.
  const shapes = sheet.shapes.filter((shape) => shape.geom.kind !== "divider" && !isShapeHidden(sheet, shape));
  if (shapes.length === 0) {
    return;
  }
  const view = viewportBoxInches(sheet);
  const o = { dx: view.x, dy: view.y };
  page.save();
  clipToViewport(page, sheet);
  if (part !== "text") {
    // Walls, doors, windows and Zones are drawn as one scene: joined outlines, not per Shape.
    // A plan's Wipeouts print right after its picture (drawWipeouts, print.ts), under the cones;
    // on any other page, here, under the walls and every other Shape.
    if (part !== "strokes") paintWipeouts(page, shapes, o);
    // A solid Fill that lies over a Wall goes under the walls, as the desk stacks it (shapesUnderWalls).
    const under = shapesUnderWalls(shapes);
    const drawOne = (shape: Shape): void => {
      if (shape.wipeout) return;
      // Each Shape on its own Layer's PDF layer (pdf-layers.ts).
      page.inLayer(shape.layerId, () => {
        if (shape.geom.kind === "symbol") {
          drawSymbol(page, shape, o);
          return;
        }
        if (shape.geom.kind === "image") {
          const see = shape.stroke.opacity ?? 1;
          if (see < 1) page.save().fillAlpha(see);
          paintLiftedImage(page, shape.geom, o.dx, o.dy, shape.turnDeg ?? 0);
          if (see < 1) page.restore().roundStroke();
          return;
        }
        // A match line saved at the old 0.03 in weight prints at today's 1 pt, as Schneider's do.
        const weightIn = shape.geom.kind === "matchline" ? Math.min(shape.stroke.weightIn, MATCH_LINE_WEIGHT_IN) : shape.stroke.weightIn;
        const turned = shape.geom.kind === "text" && shapeTurnDeg(shape) !== 0;
        if (turned) turnTextBox(page.save(), shape, o);
        markPoint(page, sheet, shape, o);
        paintShapeFill(page, shape, o.dx, o.dy);
        paintOsmCredit(page, shape, o.dx, o.dy);
        // An outline under 100 percent opacity prints see-through, as the desk shows it (UI audit 20).
        const alpha = shape.stroke.opacity !== undefined && shape.stroke.opacity < 1 ? shape.stroke.opacity : null;
        // A Highlighter's ink multiplies over the plan, as the desk shows it: the plan's lines stay dark under it.
        const multiply = shape.stroke.blend === "multiply";
        if (multiply) page.save().blend("Multiply");
        if (alpha !== null) page.save().strokeAlpha(alpha).fillAlpha(alpha);
        page.strokeRgb(shape.stroke.color).lineWidthIn(weightIn);
        // An outline at 0 percent prints nothing, so none is written.
        if (alpha !== 0) for (const path of inkPaths(shape)) paintPath(page, path, shape, o);
        paintCloudDelta(page, shape, o);
        paintLetters(page, shape, o);
        if (alpha !== null) page.restore().roundStroke();
        if (multiply) page.restore().roundStroke();
        if (turned) page.restore().roundStroke();
      });
    };
    if (under.size > 0) {
      page.save().roundStroke();
      for (const shape of shapes) if (under.has(shape.id)) drawOne(shape);
      page.dashIn([]).restore();
    }
    drawWallScene(page, sheet, wallScene(sheet, wordsAndGlyphs(sheet, planText, devices)));
    page.roundStroke();
    if (planNeedsCasing(sheet, true)) {
      paintCasings(page, shapes.filter((shape) => !shape.wipeout && !under.has(shape.id)), o);
    }
    for (const shape of shapes) if (!under.has(shape.id)) drawOne(shape);
    page.dashIn([]);
    drawDimensions(page, sheet);
  }
  if (part !== "strokes") {
    for (const shape of shapes) {
      page.inLayer(shape.layerId, () => paintTextBox(page, shape, o));
    }
  }
  page.restore();
}
