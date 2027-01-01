import { isShapeLocked } from "../document/mark-facts.ts";
import { hasSolidMiddle } from "../document/shape-outline.ts";
import { planTextNow } from "../document/plan-text-read.ts";
import { endTangent, hasArcs, polylineSvgPath, tangentBulge } from "../document/polyline-arcs.ts";
import { polylineDraft, setPolylineArc } from "./polyline-command.ts";
import { wordHighlight, type WordBand } from "../document/word-highlight.ts";
import { smoothInk } from "../document/ink-steady.ts";
import { letterLayoutOf, type LetterLayout } from "../document/letter-line.ts";
import { editPromptText, isEditTool, type EditTool, type NewEditTool } from "./edit-spec.ts";
import { editSession, promptNow } from "./edit-state.ts";
import { chromeState } from "../shell/chrome-state.ts";
import type { Device } from "../document/device.ts";
import { constrainSegmentTo15, distance, samePoint, MIN_SEGMENT_IN, type Point } from "../document/geom.ts";
import { isLayerHidden, isLayerLocked, isDeviceHidden, isShapeHidden } from "../document/layers.ts";
import type { PlotSelection, Sheet } from "../document/model.ts";
import { selectionItems, type PickItem } from "../document/select.ts";

import { viewportBoxInches } from "../document/sheet.ts";
import { apertureInches, snapOverride, snapPoint, type SnapAxis, type SnapHit } from "../document/snap.ts";
import { headFrom, lineRun, runShortOfEnd, calloutLeaderRuns, textBoxOf, DEFAULT_ARROW_IN, DEFAULT_WEIGHT_IN, defaultStroke, geomSegments, isClosedGeom, shapeTurnDeg, textCorners } from "../document/shapes.ts";
import { drawnDash } from "../document/dash-presets.ts";
import { END_TOOLS, headsOf } from "../document/line-ends.ts";
import { paintForTool } from "../document/tool-settings.ts";
import { toolSettings } from "./tool-settings-client.ts";
import { ellipseInBox, squareBoxEnd } from "../document/ellipse.ts";
import { arcFromConstruction, ellipseFromConstruction, type ArcConstruction, type CircleConstruction, type Shape, type ShapeGeom, type StrokeStyle } from "../document/shapes.ts";
import { cloudOutline } from "../document/cloud.ts";
import { cloudBorderD, cloudFillD, drawsCloud, isWords } from "../document/cloud-border.ts";
import { withCloudBump } from "../document/cloud-bump.ts";
import { cloudDeltaSvg } from "../document/cloud-delta.ts";
import { PLAN_CASING_IN, planNeedsCasing } from "../document/underlay-display.ts";
import { axisFromEdge, lockToAxis, sheetAxisDeg } from "../document/trace.ts";
import { rectangleTurnOf, turnedRectangleCorners } from "../document/draw.ts";
import { dragInkShape, inkMark, inkMarkGeom, inkShape, type InkShape } from "../document/ink-shape.ts";
import { edgeSnap, warmEdgeField } from "./trace-edge-cache.ts";


import { boxCorners, linkLines, stickyFigure } from "../document/placed-marks.ts";
import { cardFill, hasBorder, textBackgroundOf, textBordered } from "../document/text-background.ts";
import type { SolidFill } from "../document/fill-style.ts";
import { osmCreditSvg, shapeFillSvg } from "../document/print-fill.ts";
import { shapesUnderWalls } from "../document/fill-paint.ts";
import { textRegular, textRowOf, textSideOf } from "../document/text-size.ts";
import { SHAPE_TEXT_COLOR, SHAPE_TEXT_LINE_IN, SHAPE_TEXT_PAD_X_IN, SHAPE_TEXT_PAD_Y_IN, SHAPE_TEXT_PT } from "../document/print-text.ts";
import {
  bodyInsetIn,
  dragOutPassesGate,
  gridHeadInk,
  headSizeIn,
  isGridHead,
  screenPxToUserUnits,
  openHeadPoints,
  solidHeadPoints,
  type DragOutTool,
} from "../document/drawing-geometry.ts";
import { runLengthIn } from "../document/dimension-format.ts";
import { frameMiddle, isTurnedRectangle, shapeBox, shapeFrame, type Arrowheads, type Box, type HeadStyle } from "../document/shapes.ts";
import { PX_PER_IN } from "./camera.ts";
import { isEditingText, onTextEditChange, onTextEditGrow, typedBoxHeightIn } from "./text-edit.ts";
import {
  ENDPOINT_PX,
  GHOST_PX,
  GRIP_RING_PX,
  HANDLE_PX,
  handleSize,
  handlesForShape,
  RING_PX,
  SECONDARY_PX,
  type Handle,
  gripSize,
} from "./handles.ts";
import { kitSvg } from "./handle-svg.ts";
import { openingPrompt, zonePrompt } from "./wall-focus.ts";
import { placePrompt } from "./place-state.ts";
import { kitFrame } from "./handle-kit.ts";
import { shapePin } from "./pin-state.ts";
import { hitStrokeCss } from "./hit.ts";
import { isBoxMode, pickedVertex, syncGripState } from "./grip-state.ts";
import { startsOnBox } from "../document/vertex-edit.ts";
import { pageScaleOf } from "../document/scale.ts";
import { boxPillsSvg, crossSvg, segmentPillsSvg, sidePillSvg, sized, snapGlyphSvg } from "./canvas-feedback.ts";
import { settleTangentLine, TANGENT_TOOLS, tangentStartOf } from "./draw-tangent.ts";
import type { DeferredTangent } from "../document/snap-curves.ts";
import { clearTracking, dropTrack, guideUnderPointer, lastTrack, lockedStep, noteLastLine, noteSnap, heldStepDeg, orthoBaseDeg, orthoNow, trackingSvg, trackPoint, typedOnGuide } from "./tracking-ui.ts";
import { svgForDimension } from "./dimension-svg.ts";
import { annotatePrompt, isAnnotateTool } from "./annotate-state.ts";
import { symbolCasingSvg, symbolShapeParts } from "./symbol-svg.ts";
import { wallDraftSvg, wallScene, wallSceneAboveSvg, wallSceneBelowSvg, wallSceneCasingSvg, wallShapeParts } from "./wall-svg.ts";
import { deskFade, fadeCss, fadedSvg } from "../document/layer-fade.ts";
import { layerHtml, type LayerMarkup } from "./layer-patch.ts";
import { wordsAndGlyphs } from "../document/wall-scene.ts";
import { draftThicknessIn, syncOpeningFocus, wallDraft } from "./wall-focus.ts";
import { pathwayLayerFor } from "../document/pathways.ts";
import { editDesk } from "./edit-command.ts";
import { draftPathway, pathwayDraft } from "./pathway-command.ts";
import { arcRoute, freehandRoute } from "../document/pathway-curves.ts";
import { pathwayDraftSvg } from "./pathway-layer.ts";
import { layerColor } from "../document/layers.ts";
import { matchLineShapeParts } from "./match-line-svg.ts";
import { ensurePaperFontsOnScreen } from "./paper-fonts-screen.ts";
import { decodeUnderlayBytes } from "../document/underlay.ts";
import { splineCubics, type SplineKnots, type SplineMethod } from "../document/spline.ts";
import { splineDraft } from "./spline-command.ts";
import { calloutArrow, type CalloutHead } from "../document/callout-head.ts";
import { calloutFollowing, calloutKneeFor } from "../document/callout-bend.ts";
import { inkOutline } from "../document/ink-outline.ts";
import { inkFor, type InkSample } from "../document/pen-type.ts";
import { wordsInk, type WordMarks } from "../document/word-marks.ts";
import { draftLook } from "./draft-look.ts";
import { polygonDraft, polygonIsRegular, rectangleByThree } from "./shape-command.ts";
import { settleDrawnSquare, squareLineSvg, type SquareLine, type SquarePress } from "./square-snap.ts";
import { heightPoint, regularPolygonPoints, signedHeight, threePointRectangle } from "../document/regular-shapes.ts";

export type DrawTool =
  | "line"
  | "wall"
  | "divider"
  | "matchline"
  | "arrow"
  | "polyline"
  | "polygon"
  | "rectangle"
  | "circle"
  | "arc"
  | "pen"
  | "highlighter"
  | "freehand"
  | "spline"
  | "cloud"
  | "text"
  | "callout"
  | "view"
  | "pathway";
/** Survey's Insert tools: one click or one drag places it (place-marks.ts). */
export type PlaceTool = "stamp" | "sticky" | "hyperlink";
export const PLACE_TOOLS: readonly PlaceTool[] = ["stamp", "sticky", "hyperlink"];
export function isPlaceTool(tool: string): tool is PlaceTool {
  return (PLACE_TOOLS as readonly string[]).includes(tool);
}
export type DeskTool = "select" | "pan" | "erase" | "trim" | "offset" | "fillet" | "chamfer" | "rotate" | "move" | "copy" | "scale" | "mirror" | "array" | "dimension" | "measure" | "opening" | "zone" | "hatch" | PlaceTool | NewEditTool | DrawTool;

export const DRAW_TOOLS: readonly DrawTool[] = [
  "line",
  "wall",
  "divider",
  "matchline",
  "arrow",
  "polyline",
  "polygon",
  "rectangle",
  "circle",
  "arc",
  "pen",
  "highlighter",
  "freehand",
  "spline",
  "cloud",
  "text",
  "callout",
  "view",
  "pathway",
];

export const STREAM_TOOLS: readonly DrawTool[] = ["pen", "highlighter", "freehand"];
export const CLICK_DRAW_TOOLS: readonly DrawTool[] = [
  "line",
  "wall",
  "divider",
  "matchline",
  "arrow",
  "polyline",
  "polygon",
  "rectangle",
  "circle",
  "arc",
  "spline",
  "cloud",
  "text",
  "callout",
  "view",
  "pathway",
];

export type DrawCommit =
  | { readonly type: "drawLine"; readonly a: Point; readonly b: Point; readonly stroke: StrokeStyle }
  | { readonly type: "drawWall"; readonly a: Point; readonly b: Point; readonly stroke: StrokeStyle }
  | { readonly type: "drawZoneDivider"; readonly a: Point; readonly b: Point }
  | { readonly type: "drawMatchLine"; readonly a: Point; readonly b: Point }
  | { readonly type: "drawWalls"; readonly points: readonly Point[]; readonly closed: boolean; readonly thicknessIn: number | null }
  | { readonly type: "drawArrow"; readonly a: Point; readonly b: Point; readonly stroke: StrokeStyle; readonly heads: Arrowheads }
  | { readonly type: "drawPolyline"; readonly points: readonly Point[]; readonly stroke: StrokeStyle; readonly bulges?: readonly number[] }
  | { readonly type: "drawPolygon"; readonly points: readonly Point[]; readonly stroke: StrokeStyle; readonly traceAxisDeg?: number; readonly sketched?: true }
  /** `sketched`: a held Pen stroke (ink-shape.ts), so it takes no Fill or cloud border from the shape's own tool. */
  | { readonly type: "drawRectangle"; readonly a: Point; readonly b: Point; readonly stroke: StrokeStyle; readonly turnDeg?: number; readonly sketched?: true }
  | { readonly type: "drawCircle"; readonly construction: CircleConstruction; readonly points: readonly Point[]; readonly stroke: StrokeStyle; readonly turnDeg?: number; readonly sketched?: true }
  | { readonly type: "drawArc"; readonly construction: ArcConstruction; readonly points: readonly Point[]; readonly stroke: StrokeStyle }
  | { readonly type: "drawPen"; readonly points: readonly Point[]; readonly stroke: StrokeStyle; readonly pen?: "pro" | "calligraphy"; readonly widths?: readonly number[] }
  | { readonly type: "drawFreehand"; readonly points: readonly Point[]; readonly stroke: StrokeStyle }
  | { readonly type: "drawSpline"; readonly points: readonly Point[]; readonly method: SplineMethod; readonly knots: SplineKnots; readonly closed: boolean; readonly stroke: StrokeStyle }
  | { readonly type: "drawCloud"; readonly a: Point; readonly b: Point; readonly stroke: StrokeStyle }
  | { readonly type: "drawText"; readonly a: Point; readonly b: Point; readonly stroke: StrokeStyle; readonly text?: string }
  | { readonly type: "drawCallout"; readonly tip: Point; readonly a: Point; readonly b: Point; readonly stroke: StrokeStyle; readonly head?: CalloutHead; readonly text?: string }
  | { readonly type: "drawView"; readonly a: Point; readonly b: Point }
  | { readonly type: "drawPathway"; readonly points: readonly Point[] }
  /** Line up (two-point match): the pick's two points and where each lands. */
  | { readonly type: "matchPoints"; readonly items: readonly PickItem[]; readonly from: readonly [Point, Point]; readonly to: readonly [Point, Point] };

type DrawSession = {
  sheetId: string;
  tool: DrawTool;
  points: Point[];
  cursor: Point | null;
  shift: boolean;
  snap: SnapHit | null;
  circle: CircleConstruction;
  arc: ArcConstruction;
  stroke: StrokeStyle;
  /** The in-flight drag-out gesture, spec 4.4, or null on the click-click path. */
  drag: { pointerId: number; start: Point; current: Point } | null;
  /** A Pathway arc's middle click, waiting for the arc's end. */
  arcThrough?: Point | null;
  /** The Sheet's building axis when the pointer last moved (trace.ts). */
  sheetAxis?: number | null;
  /** The axis this trace's first edge set, kept with the Polygon when it is done. */
  traceAxisDeg?: number | null;
  /** A first click that snapped Tangent: the start slides on that Circle (draw-tangent.ts). */
  tangentStart?: DeferredTangent | null;
  /** Hold to shape (ink-shape.ts): the clean shape a Pen stroke became, as it is now. */
  inkShape?: InkShape | null;
  /** That shape as it was read, and where the Pen was then: a drag after sizes and turns it from here. */
  inkHeld?: { readonly shape: InkShape; readonly grab: Point } | null;
  /** A Polyline's bulge per placed point, for the segment leaving it (polyline-arcs.ts); the last is 0 until the next point. */
  bulges?: number[];
  /** The corner-to-corner line while the box being drawn holds at a square or circle (square-snap.ts). */
  square?: SquareLine | null;
};

let session: DrawSession | null = null;


/** A lifted label turned up a wire (Detach): turned about its first letter's baseline, as it prints (print-shapes.ts). */
function liftedTurn(geom: { readonly rotDeg?: number; readonly sizePt?: number }, pxPerIn: number): string {
  if (!geom.rotDeg) return "";
  const sizePt = geom.sizePt ?? SHAPE_TEXT_PT;
  const lineIn = (SHAPE_TEXT_LINE_IN * sizePt) / SHAPE_TEXT_PT;
  const sizeIn = sizePt / 72;
  const baseline = SHAPE_TEXT_PAD_Y_IN + (lineIn - sizeIn) / 2 + sizeIn * 0.8;
  return `;transform:rotate(${geom.rotDeg}deg);transform-origin:${SHAPE_TEXT_PAD_X_IN * pxPerIn}px ${baseline * pxPerIn}px`;
}

const MAX_LIFTED_IMAGES = 64;
const liftedImages = new Map<string, string>();

function liftedImageKey(mimeType: string, b64: string): string {
  const len = b64.length;
  const mid = Math.floor(len / 2);
  const sample = `${mimeType}|${len}|${b64.slice(0, 64)}|${b64.slice(mid, mid + 64)}|${b64.slice(-64)}`;
  let h1 = 5381;
  let h2 = 2166136261;
  for (let i = 0; i < sample.length; i += 1) {
    const code = sample.charCodeAt(i);
    h1 = ((h1 * 33) ^ code) >>> 0;
    h2 = Math.imul(h2 ^ code, 16777619) >>> 0;
  }
  return `${mimeType}:${len}:${h1.toString(36)}:${h2.toString(36)}`;
}

/** A lifted picture's address: one object URL per picture, so a repaint does not carry its bytes again. */
function liftedImageUrl(geom: { readonly mimeType: string; readonly bytesBase64: string }): string {
  const key = liftedImageKey(geom.mimeType, geom.bytesBase64);
  const hit = liftedImages.get(key);
  if (hit) {
    liftedImages.delete(key);
    liftedImages.set(key, hit);
    return hit;
  }
  let url = `data:${geom.mimeType};base64,${geom.bytesBase64}`;
  if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function" && typeof Blob !== "undefined") {
    url = URL.createObjectURL(new Blob([decodeUnderlayBytes(geom.bytesBase64) as Uint8Array<ArrayBuffer>], { type: geom.mimeType }));
  }
  liftedImages.set(key, url);
  while (liftedImages.size > MAX_LIFTED_IMAGES) {
    const oldestKey = liftedImages.keys().next().value;
    if (oldestKey === undefined) break;
    const oldestUrl = liftedImages.get(oldestKey);
    liftedImages.delete(oldestKey);
    if (typeof oldestUrl === "string" && oldestUrl.startsWith("blob:") && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
      URL.revokeObjectURL(oldestUrl);
    }
  }
  return url;
}

/** A lifted word's own typeface and lean (Detach): Calibri on a detail page paints in Carlito, as it prints. */
function liftedFamily(geom: { readonly family?: string; readonly italic?: true }): string {
  if (geom.family) ensurePaperFontsOnScreen();
  return `${geom.family ? ` data-family="${geom.family}"` : ""}${geom.italic ? " data-italic" : ""}`;
}

export function currentDrawSession(): DrawSession | null {
  return session;
}

export function resetDrawSession(): void {
  session = null;
  // Each Polyline starts with lines, as AutoCAD's PLINE does.
  if (polylineDraft.arc) setPolylineArc(false);
  clearTracking();
}

export function isDrawTool(tool: string): tool is DrawTool {
  return (DRAW_TOOLS as readonly string[]).includes(tool);
}

export function isStreamTool(tool: string): tool is "pen" | "highlighter" | "freehand" {
  return (STREAM_TOOLS as readonly string[]).includes(tool);
}

/** Pen and Freehand stream as he drags; so does a Pathway drawn Freehand. */
export function streamsNow(tool: string): tool is "pen" | "highlighter" | "freehand" | "pathway" {
  return isStreamTool(tool) || (tool === "pathway" && pathwayDraft.shape === "freehand");
}

export function isClickDrawTool(tool: string): boolean {
  return (CLICK_DRAW_TOOLS as readonly string[]).includes(tool);
}

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const DRAW_LABEL: { readonly [Tool in DrawTool]: string } = {
  highlighter: "Highlighter",
  line: "Line",
  wall: "Wall",
  divider: "Location divider",
  matchline: "Match line",
  arrow: "Arrow",
  polyline: "Polyline",
  polygon: "Polygon",
  rectangle: "Rectangle",
  circle: "Ellipse",
  arc: "Arc",
  pen: "Pen",
  freehand: "Pen",
  spline: "Spline",
  cloud: "Cloud",
  text: "Text",
  callout: "Callout",
  view: "View",
  pathway: "Pathway",
};

export function drawToolLabel(tool: DeskTool): string {
  return isDrawTool(tool) ? DRAW_LABEL[tool] : "Draw";
}

export function renderDrawToolsHtml(input: {
  tool: DeskTool;
  circle: CircleConstruction;
  arc: ArcConstruction;
  stroke: StrokeStyle;
  menuOpen?: boolean;
}): string {
  const btn = (tool: DeskTool, label: string, key?: string) =>
    `<button type="button" class="${input.tool === tool ? "" : "secondary"}" data-desk-tool="${tool}" aria-pressed="${input.tool === tool ? "true" : "false"}"${key ? ` title="${label} (${key})"` : ""}>${label}</button>`;
  const drawActive = isDrawTool(input.tool);
  const constructions =
    input.tool === "circle"
      ? `<label class="draw-construct" data-draw-construct="circle">Ellipse
          <select data-circle-construction>
            ${(["box", "radius", "diameter", "2point", "3point"] as const)
              .map((item) => `<option value="${item}" ${input.circle === item ? "selected" : ""}>${circleLabel(item)}</option>`)
              .join("")}
          </select>
        </label>`
      : input.tool === "arc"
        ? `<label class="draw-construct" data-draw-construct="arc">Arc
            <select data-arc-construction>
              <option value="3point" ${input.arc === "3point" ? "selected" : ""}>3-point</option>
              <option value="cse" ${input.arc === "cse" ? "selected" : ""}>Center / start / end</option>
            </select>
          </label>`
        : "";
  return `
    <div class="tool-menu draw-tools" data-draw-tools>
      <button type="button" class="${drawActive ? "" : "secondary"}" data-toggle-chrome="draw" aria-expanded="${input.menuOpen ? "true" : "false"}" aria-pressed="${drawActive ? "true" : "false"}">${drawToolLabel(input.tool)}</button>
      <div class="popover draw-popover" ${input.menuOpen ? "" : "hidden"}>
        ${btn("line", "Line", "L")}
        ${btn("arrow", "Arrow", "A")}
        ${btn("polyline", "Polyline")}
        ${btn("polygon", "Polygon")}
        ${btn("rectangle", "Rectangle")}
        ${btn("circle", "Ellipse")}
        ${btn("arc", "Arc")}
        ${btn("pen", "Pen", "P")}
        ${btn("cloud", "Cloud", "Q")}
        ${btn("text", "Text")}
        ${btn("callout", "Callout")}
        ${
          drawActive
            ? `<div class="draw-style" data-draw-style>
                <label>Weight
                  <select data-stroke-weight>
                    ${[0.01, 0.015, 0.02, 0.03, 0.05].map((w) => `<option value="${w}" ${input.stroke.weightIn === w ? "selected" : ""}>${w}"</option>`).join("")}
                  </select>
                </label>
                <label>Dash
                  <select data-stroke-dash>
                    <option value="solid" ${input.stroke.dash.length === 0 ? "selected" : ""}>Solid</option>
                    <option value="dash" ${input.stroke.dash.length > 0 ? "selected" : ""}>Dashed</option>
                  </select>
                </label>
              </div>`
            : ""
        }
        ${constructions}
      </div>
    </div>`;
}

function circleLabel(kind: CircleConstruction): string {
  if (kind === "box") {
    return "Box";
  }
  if (kind === "radius") {
    return "Radius";
  }
  if (kind === "diameter") {
    return "Diameter";
  }
  if (kind === "2point") {
    return "2-point";
  }
  return "3-point";
}

/** The short line Rayon puts in the bar above the dock. */
export function commandPrompt(tool: DeskTool, pending: number, circle: CircleConstruction | undefined = session?.circle): string {
  if (isAnnotateTool(tool)) {
    return annotatePrompt(tool);
  }
  if (tool === "select" || tool === "pan") {
    return "";
  }
  if (isEditTool(tool)) {
    return editSession()?.tool === tool ? promptNow(0) : editPromptText(tool as EditTool, { picking: false, step: 0, picked: 0 });
  }
  if (tool === "erase") {
    // Partial leaves every mark but ink alone, as in Survey: say so, or a drag over a Rectangle looks broken.
    return chromeState().eraseWhole ? "Click or drag over what to erase" : "Drag over Pen ink to cut it. Full Eraser takes whole marks";
  }
  if (tool === "opening") {
    return openingPrompt();
  }
  if (tool === "zone") {
    return zonePrompt();
  }
  if (isPlaceTool(tool)) {
    return placePrompt(tool);
  }
  if (tool === "hatch") {
    return "Click inside an area closed by lines, walls or arcs to fill it";
  }
  if (tool === "trim") {
    return "Click the piece to trim";
  }
  if (tool === "offset") {
    return pending ? "Click the side for the copy" : "Click a line";
  }
  if (tool === "fillet") {
    if (pending >= 2) return "Type the radius";
    return pending ? "Pick the second Line, or the next side" : "Pick a Line or a Polyline side";
  }
  if (tool === "chamfer") {
    if (pending >= 2) return "Type the distance";
    return pending ? "Pick the second Line, or the next side" : "Pick a Line or a Polyline side";
  }
  if (tool === "rotate") {
    if (pending >= 2) return "Type the angle";
    return pending ? "Pick the center" : "Pick what to rotate";
  }
  if (tool === "move" || tool === "copy") {
    if (pending >= 2) return "Pick the end";
    return pending ? "Pick the start" : "Pick an annotation";
  }
  if (tool === "scale") {
    if (pending >= 2) return "Type the factor";
    return pending ? "Pick the base" : "Pick an annotation";
  }
  if (tool === "mirror") {
    if (pending >= 2) return "Pick the second point";
    return pending ? "Pick the first point" : "Pick an annotation";
  }
  if (tool === "array") {
    if (pending >= 2) return "Pick the spacing";
    return pending ? "Pick the start" : "Pick an annotation";
  }
  if (tool === "circle") {
    if (circle === "box") return pending ? "Set the other corner. Hold Shift for a true circle" : "Drag its box, or click the first corner";
    return pending ? "Set the radius" : "Set the center";
  }
  // A text box or callout opens on placement; while typing, the prompt says so (critique 5, #582).
  if ((tool === "text" || tool === "callout") && isEditingText()) {
    return "Type the text · Esc or a click away keeps it";
  }
  if (tool === "text") {
    return pending ? "Set the other corner" : "Click where the text goes, or drag its box";
  }
  if (rectangleByThree(tool)) {
    return pending === 0 ? "Set the first corner" : pending === 1 ? "Set the next corner, or type the length" : "Set the height, or type it";
  }
  if (polygonIsRegular(tool)) {
    if (pending === 0) return "Set the center";
    return polygonDraft.by === "inscribed" ? "Set a corner, or type the radius" : "Set the middle of a side, or type the radius";
  }
  if (tool === "rectangle" || tool === "view" || tool === "cloud") {
    return pending ? "Set the other corner" : "Set the first point";
  }
  if (tool === "divider") {
    return pending ? "Set the end, on the far wall" : "Set the first point, on a wall";
  }
  if (tool === "pathway") {
    if (pathwayDraft.shape === "freehand") return "Drag the route by hand from the Block to the closet";
    if (pathwayDraft.shape === "arc" && pending) return currentDrawSession()?.arcThrough ? "Set the end of the arc" : "Set a point the arc passes through, double-click to finish";
    return pending ? "Set the next point or click a Block, double-click to finish" : "Set the first point or click a Block";
  }
  if (tool === "matchline") {
    return pending ? "Set the other end" : "Set the first point, where this plan stops";
  }
  if (tool === "spline") {
    // AutoCAD's SPLINE: "Enter next point" until Enter; Close joins the last point to the first.
    const word = splineDraft.method === "cv" ? "control vertex" : "fit point";
    return pending === 0 ? `Set the first ${word}` : pending < 3 ? `Set the next ${word}, Enter to finish` : `Set the next ${word}, Enter to finish, or the first point to close`;
  }
  if (pending > 0 && (tool === "line" || tool === "wall" || tool === "arrow" || tool === "polyline")) {
    if (tool === "polyline") return polylineDraft.arc ? "Set the end of the arc or type a distance. L for lines, double-click to finish" : "Set another point or type a distance. A for arcs, double-click to finish";
    return "Set another point or type a distance";
  }
  // Rayon's prompts move on with each press: start, end, place.
  if (tool === "callout") {
    return pending ? "Set where the text goes" : "Drag from the arrow point to where the text goes";
  }
  if (tool === "arc" && pending > 0) {
    return pending === 1 ? "Set the second point" : "Set the end point";
  }
  if (tool === "polygon" && traceMode) {
    return traceHint(pending);
  }
  if (tool === "polyline" && matchPick) {
    return MATCH_PROMPTS[Math.min(pending, 3)]!;
  }
  if (tool === "polygon" && pending > 0) {
    return pending < 3 ? "Set another point" : "Set another point, or the first point to close";
  }

  // Pen and Freehand draw as you drag (streamsNow); there is no point to set.
  if (tool === "pen" || tool === "highlighter" || tool === "freehand") {
    return "Drag to draw";
  }
  if (tool === "line" || tool === "wall" || tool === "arrow" || tool === "polyline" || tool === "arc" || tool === "polygon") {
    return "Set the first point";
  }
  return "";
}

/**
 * Place the next point from a typed distance. Angle matches the status readout:
 * 0 is to the right, and positive degrees go up the page.
 */
/** The point a typed length (and angle, else toward the pointer) puts from `origin`. Angle counts up from east. */
export function typedSpanPoint(origin: Point, cursor: Point | null | undefined, distanceIn: number, angleDeg: number | null): Point {
  const rad =
    angleDeg == null || Number.isNaN(angleDeg)
      ? cursor
        ? Math.atan2(-(cursor.yIn - origin.yIn), cursor.xIn - origin.xIn)
        : 0
      : (angleDeg * Math.PI) / 180;
  return { xIn: origin.xIn + Math.cos(rad) * distanceIn, yIn: origin.yIn - Math.sin(rad) * distanceIn };
}

/**
 * A length typed in the command bar before Enter. Rayon and AutoCAD's dynamic
 * input draw the rubber band at the typed length while you type; Plot drew it
 * to the pointer, so "10" showed 36'-4" until Enter (polish 3). Held for the
 * run's current point only: placing a point or a new run lets it go.
 */
let typedLock: { span: number; angle: number | null; count: number; start: Point } | null = null;
const TYPED_LOCK_TOOLS: ReadonlySet<string> = new Set(["line", "arrow", "polyline", "polygon", "rectangle", "divider", "matchline", "pathway"]);

/** A 3-point Rectangle waiting for its height: a typed number is the height, square to the side. */
function typedHeight(live: DrawSession): boolean {
  return rectangleByThree(live.tool) && live.points.length === 2;
}

export function setTypedPreview(distanceIn: number | null, angleDeg: number | null): void {
  const start = session?.points[0];
  typedLock = session && start && distanceIn !== null && distanceIn > 0 && TYPED_LOCK_TOOLS.has(session.tool)
    ? { span: distanceIn, angle: angleDeg !== null && Number.isFinite(angleDeg) ? angleDeg : null, count: session.points.length, start }
    : null;
}

/** The preview's last point at the typed length, when a length is typed for this point. */
export function lockTypedSpan(live: DrawSession, pts: Point[]): Point[] {
  const lock = typedLock;
  const start = live.points[0];
  if (!lock || !start || !live.cursor || live.arcThrough || !TYPED_LOCK_TOOLS.has(live.tool)) return pts;
  if (live.points.length !== lock.count || !samePoint(start, lock.start, 1e-9) || pts.length !== live.points.length + 1) return pts;
  const origin = live.points[live.points.length - 1]!;
  if (typedHeight(live)) return [...pts.slice(0, -1), heightPoint(live.points[0]!, origin, live.cursor, lock.span)];
  // The same point Enter places (commitTypedSpan): toward the pointer itself.
  return [...pts.slice(0, -1), typedSpanPoint(origin, live.cursor, lock.span, lock.angle)];
}

export function commitTypedSpan(distanceIn: number, angleDeg: number | null): DrawCommit | null {
  // On a tracking guide, the length runs along it from where the guide starts:
  // AutoCAD's direct distance entry. From a picked-up point it places the point
  // a click there would; on a guide from the last point it is that guide's angle.
  const guide = session && (angleDeg == null || Number.isNaN(angleDeg)) ? guideUnderPointer() : null;
  const last = session?.points[session.points.length - 1];
  if (guide && last && samePoint(guide.from, last, 1e-9)) {
    angleDeg = guide.deg;
  } else if (guide) {
    const onGuide = typedOnGuide(distanceIn);
    if (onGuide) {
      dropTrack();
      const done = addDrawPoint(onGuide);
      return done && done !== "pending" && done !== "close-polygon" ? done : null;
    }
  }
  if (!session || session.points.length < 1 || !(distanceIn > 0)) {
    return null;
  }
  if (session.tool === "wall") {
    return typedWallCorner(session, distanceIn, angleDeg);
  }
  if (typedHeight(session)) {
    const done = addDrawPoint(heightPoint(session.points[0]!, session.points[1]!, session.cursor, distanceIn));
    return done && done !== "pending" && done !== "close-polygon" ? done : null;
  }
  // From the last point: a Polyline or Arc already has more than one (it took the first before).
  const origin = session.points[session.points.length - 1];
  if (!origin) {
    return null;
  }
  const next = typedSpanPoint(origin, session.cursor, distanceIn, angleDeg);
  if (neededPoints(session) !== 2) {
    // A run (Polyline, Polygon, Arc...) takes the typed point as its next one and keeps going.
    const done = addDrawPoint(next);
    return done && done !== "pending" && done !== "close-polygon" ? done : null;
  }
  session.points = [origin, next];
  session.cursor = next;
  return finishDraw();
}

/**
 * Place a point typed as a coordinate (canvas-feedback.ts, parseTypedPoint), `dx`, `dy` paper inches
 * with y up, from the last point: a two-point tool finishes there; a run (Polyline, Polygon, Wall,
 * Arc...) takes it as its next point and keeps going. "placed" when the run took it.
 */
export function placeTypedPoint(dx: number, dy: number, from: Point | null = null): DrawCommit | "placed" | null {
  const live = session;
  const last = live?.points[live.points.length - 1];
  const origin = from ?? last;
  if (!live || !origin) return null;
  const next = { xIn: origin.xIn + dx, yIn: origin.yIn - dy };
  if (last && samePoint(next, last, 1e-9)) return null;
  if (!last) {
    // FROM placed the first point: a press tool waits for its second, as after a click.
    if (isDragOutTool(live.tool) && neededPoints(live) === 2) {
      live.points = [next];
      live.cursor = next;
      return "placed";
    }
    const first = addDrawPoint(next);
    return first && first !== "pending" && first !== "close-polygon" ? first : "placed";
  }
  if (neededPoints(live) === 2) {
    live.points = [live.points[0]!, next];
    live.cursor = next;
    return finishDraw();
  }
  const done = addDrawPoint(next);
  return done && done !== "pending" && done !== "close-polygon" ? done : "placed";
}

/**
 * FROM's offset typed as a bare distance: `distanceIn` from its base point `from`, toward the pointer
 * (or at `angleDeg`, up the page from the right), placed as a typed point would be.
 */
export function placeFromDistance(from: Point, distanceIn: number, angleDeg: number | null): DrawCommit | "placed" | null {
  const cursor = session?.cursor ?? null;
  if (!(distanceIn > 0)) return null;
  const rad =
    angleDeg != null && !Number.isNaN(angleDeg)
      ? (angleDeg * Math.PI) / 180
      : cursor && !samePoint(cursor, from)
        ? Math.atan2(-(cursor.yIn - from.yIn), cursor.xIn - from.xIn)
        : 0;
  return placeTypedPoint(Math.cos(rad) * distanceIn, Math.sin(rad) * distanceIn, from);
}

/**
 * A Wall run keeps going: a typed length adds the next corner from the last
 * one, the way Rayon's Wall does, and the run stays open for the next length.
 * With no typed angle the direction is the pointer's: square when it is within
 * 15 degrees of square, else the nearest 15 degrees, because walls meet square
 * far more often than not. Typing the
 * run back onto its first corner closes the room.
 */
function typedWallCorner(live: DrawSession, distanceIn: number, angleDeg: number | null): DrawCommit | null {
  const origin = live.points[live.points.length - 1]!;
  const cursor = live.cursor;
  let rad: number;
  if (angleDeg != null && !Number.isNaN(angleDeg)) {
    rad = (angleDeg * Math.PI) / 180;
  } else if (cursor && !samePoint(cursor, origin)) {
    const raw = Math.atan2(-(cursor.yIn - origin.yIn), cursor.xIn - origin.xIn);
    const square = Math.round(raw / (Math.PI / 2)) * (Math.PI / 2);
    const step = (15 * Math.PI) / 180;
    rad = Math.abs(raw - square) <= step ? square : Math.round(raw / step) * step;
  } else {
    rad = 0;
  }
  const next = { xIn: origin.xIn + Math.cos(rad) * distanceIn, yIn: origin.yIn - Math.sin(rad) * distanceIn };
  const first = live.points[0]!;
  if (live.points.length >= 3 && samePoint(first, next, 1e-3)) {
    live.points = [...live.points, first];
    return finishDraw();
  }
  live.points = [...live.points, next];
  live.cursor = next;
  return null;
}

export function drawHint(tool: DeskTool, pending: number): string {
  if (isPlaceTool(tool)) {
    return placePrompt(tool);
  }
  if (tool === "pathway") {
    return pending
      ? "Pathway · Click the next point · Click a Block to link it · Enter or double-click finishes · Esc cancels"
      : "Pathway · Click points from the Blocks to the closet · Shift for Ortho";
  }
  if (tool === "matchline") {
    return pending
      ? "Match line · Click the other end · Shift for Ortho · Esc cancels"
      : "Match line · Click two points where this plan stops and the next Page picks up";
  }
  if (tool === "divider") {
    return pending
      ? "Location divider · Click on the far wall · Shift for Ortho · Esc cancels"
      : "Location divider · Click on a wall, then across the room to another wall";
  }
  if (tool === "line") {
    return pending ? "Line · Click the other end · Shift for Ortho · Esc cancels" : "Line · Click two points · Shift for Ortho · Esc cancels";
  }
  if (tool === "wall") {
    return pending
      ? "Wall · Click the next corner or type a length · Click the first corner to close the room · Enter finishes"
      : "Wall · Click each corner · Shift for Ortho · Esc cancels";
  }
  if (tool === "offset") {
    return "Offset · click a Line, then click the side the copy sits on";
  }
  if (tool === "arrow") {
    return pending ? "Arrow · Click the tip · Shift for Ortho · Esc cancels" : "Arrow · Click two points · Shift for Ortho";
  }
  if (tool === "polyline") {
    return pending
      ? "Polyline · Click the next point · Enter or double-click finishes · Esc cancels"
      : "Polyline · Click points · Enter finishes · Esc cancels";
  }
  if (tool === "spline") {
    return pending
      ? "Spline · Click the next point · Enter finishes · The first point closes · Esc cancels"
      : "Spline · Click fit points or control vertices · Enter finishes";
  }
  if (tool === "polygon" && traceMode) {
    return traceHint(pending);
  }
  if (polygonIsRegular(tool)) {
    const target = polygonDraft.by === "inscribed" ? "a corner" : "the middle of a side";
    return pending ? `Polygon · ${polygonDraft.sides} sides · Click ${target} · Esc cancels` : `Polygon · ${polygonDraft.sides} sides · Click the center, then ${target}`;
  }
  if (rectangleByThree(tool)) {
    if (pending === 2) return "Rectangle · Click to set the height, on either side · Esc cancels";
    return pending ? "Rectangle · Click the other end of the side · Shift for Ortho · Esc cancels" : "Rectangle · Click both ends of one side, then set the height";
  }
  if (tool === "polygon") {
    return pending
      ? "Polygon · Click the next point · Click the first point or press Enter to close · Esc cancels"
      : "Polygon · Click points · Click the first point to close · Esc cancels";
  }
  if (tool === "rectangle") {
    const square = rectangleTurnNow() ? " · Square to the building (F3 draws it upright)" : "";
    return pending ? `Rectangle · Click the opposite corner${square} · Esc cancels` : `Rectangle · Click two corners${square}`;
  }
  if (tool === "circle") {
    if (session?.circle === "box") return pending ? "Ellipse · Click the other corner · Shift for a true circle · Esc cancels" : "Ellipse · Drag its box, corner to corner · Shift for a true circle";
    return pending ? "Ellipse · Click the next point · Esc cancels" : "Ellipse · Pick a method, then click in the Viewport";
  }
  if (tool === "arc") {
    return pending ? "Arc · Click the next point · Esc cancels" : "Arc · Pick 3-point or center, start, end";
  }
  if (tool === "pen") {
    return pending ? "Pen · Drag to ink · Hold still for a clean line, box or circle · Release finishes · Esc cancels" : "Pen · Press and drag to ink · Hold still at the end for a clean line, box or circle · Esc cancels";
  }
  if (tool === "highlighter") {
    return pending ? "Highlighter · Drag over the plan · Hold still for a straight stroke · Release finishes · Esc cancels" : "Highlighter · Press and drag over what you want to mark · Esc cancels";
  }
  if (tool === "freehand") {
    return pending ? "Freehand · Drag to draw · Release finishes · Esc cancels" : "Freehand · Press and drag to draw a smooth curve";
  }
  if (tool === "cloud") {
    return pending ? "Cloud · Click the opposite corner · Esc cancels" : "Cloud · Click two corners for a revision cloud";
  }
  if ((tool === "text" || tool === "callout") && isEditingText()) {
    return "Type the text · Esc or a click away keeps it";
  }
  if (tool === "text") {
    return pending ? "Text · Type now, or click the opposite corner for a width · Esc cancels" : "Text · Click, then type · Not a Keynote";
  }
  if (tool === "callout") {
    return pending ? "Callout · Click where the text goes · Esc cancels" : "Callout · Drag from the tip to the text box · Not a Keynote";
  }
  if (tool === "view") {
    return pending ? "View · drag the other corner · Esc cancels" : "View · drag a window on the Page";
  }
  return "";
}

function screenFloor(zoom: number, screenPx: number): number {
  return screenPxToUserUnits(zoom, screenPx);
}

/**
 * The ink of a mark (stroke, arrowhead, casing) is sized for one fixed zoom,
 * the paper at 100%, and then scales with the paper, as Survey draws markups
 * (its "no non-scaling-stroke" rule). Before, every zoom rebuilt the ink for
 * the new zoom, so heads, hairlines and casings jumped when a zoom came to rest
 * (Isaiah, 2026-10-20). Only handles and hit widths still follow the zoom.
 */
const INK_ZOOM = 1;

function strokeAttrs(stroke: StrokeStyle, px: number, zoom: number, inkVar = false): string {
  const dash = drawnDash(stroke).map((item) => item * px).join(" ");
  // A line draws at its own paper weight, held to 1 screen px so a hairline
  // still shows. Picking it turns it blue but keeps its width: a thicker
  // floor while picked hid every Stroke pick he made (control sweep, 2026-10-06).
  const width = Math.max(stroke.weightIn * px, screenFloor(zoom, 1));
  const alpha = stroke.opacity !== undefined && stroke.opacity < 1 ? ` stroke-opacity="${stroke.opacity}"` : "";
  // A Highlighter's ink multiplies over the plan, so the plan's lines stay dark under it.
  // `--ink-w` lets draw.css hold the line to 1 screen px at any zoom (tester #636: a 0.015 in
  // Rectangle all but vanished at Fit page) with no rebuild when the zoom comes to rest.
  const styles = [inkVar ? `--ink-w:${width}px` : "", stroke.blend === "multiply" ? MULTIPLY : ""].filter(Boolean).join(";");
  const blend = styles ? ` style="${styles}"` : "";
  return `fill="none" stroke="${escapeAttr(stroke.color)}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ""}${alpha}${blend}`;
}

/**
 * Spec 4.6. The head is `max(3 x weight, 8 screen px)`, held to its share of the
 * whole line, and it is centered on the endpoint rather than tipped at it.
 */
function arrowHead(from: Point, to: Point, weightIn: number, px: number, color: string, zoom: number, style: HeadStyle = "solid", lengthIn = distance(from, to)): string {
  const angle = Math.atan2(to.yIn - from.yIn, to.xIn - from.xIn);
  if (isGridHead(style)) {
    const ink = gridHeadInk(style, { at: to, angleRad: angle, weightIn, lengthIn });
    const line = `stroke="${escapeAttr(color)}" stroke-width="${Math.max(weightIn * px, screenFloor(zoom, 1))}"`;
    if (ink.kind === "circle") return `<circle class="shape-head" cx="${ink.center.xIn * px}" cy="${ink.center.yIn * px}" r="${ink.r * px}" fill="none" ${line} />`;
    return `<path class="shape-head" d="${pathFromPoints(ink.points, px, ink.closed)}" ${ink.fill ? `fill="${escapeAttr(color)}"` : `fill="none" ${line}`} />`;
  }
  const size = headSizeIn({ weightIn, zoom, lengthIn });
  if (style === "openCircle") {
    const width = Math.max(weightIn * px, screenFloor(zoom, 1));
    return `<circle class="shape-head" cx="${to.xIn * px}" cy="${to.yIn * px}" r="${(size / 2) * px}" fill="none" stroke="${escapeAttr(color)}" stroke-width="${width}" />`;
  }
  if (style === "vShape") {
    const width = Math.max(weightIn * px, screenFloor(zoom, 1));
    const d = pathFromPoints(openHeadPoints({ at: to, angleRad: angle, weightIn, lengthIn }), px, false);
    return `<path class="shape-head" d="${d}" fill="none" stroke="${escapeAttr(color)}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" />`;
  }
  const points = solidHeadPoints({ at: to, angleRad: angle, sizeIn: size })
    .map((point) => `${point.xIn * px},${point.yIn * px}`)
    .join(" ");
  if (style === "openTriangle") {
    const width = Math.max(weightIn * px, screenFloor(zoom, 1));
    return `<polygon class="shape-head" points="${points}" fill="none" stroke="${escapeAttr(color)}" stroke-width="${width}" stroke-linejoin="round" />`;
  }
  return `<polygon class="shape-head" points="${points}" fill="${escapeAttr(color)}" />`;
}

/** Pro or Calligraphy ink: the outline of its changing width, filled as one path (ink-outline.ts). */
function inkSvg(points: readonly Point[], widths: readonly number[], stroke: StrokeStyle, px: number): string {
  const weightIn = Math.max(stroke.weightIn, screenFloor(INK_ZOOM, 1) / px);
  const d = inkOutline(points, widths, weightIn).map((ring) => pathFromPoints(ring, px, true)).join(" ");
  const alpha = stroke.opacity !== undefined && stroke.opacity < 1 ? ` fill-opacity="${stroke.opacity}"` : "";
  return `<path class="shape-ink" fill="${escapeAttr(stroke.color)}"${alpha} d="${d}" />`;
}

function pathFromPoints(points: readonly Point[], px: number, closed: boolean): string {
  if (points.length === 0) {
    return "";
  }
  const d = points
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.xIn * px} ${point.yIn * px}`)
    .join(" ");
  return closed ? `${d} Z` : d;
}

/** A lettered line (letter-line.ts): its runs with gaps, and the letters set in the gaps, as print draws them. */
function letteredSvg(layout: LetterLayout, attrs: string, color: string, px: number): string {
  const runs = layout.runs.map((run) => pathFromPoints(run, px, false)).join(" ");
  const size = (layout.sizePt / 72) * px;
  const words = layout.labels
    .map((label) => {
      const x = label.start.xIn * px;
      const y = label.start.yIn * px;
      return `<text class="shape-letters" x="${x}" y="${y}" transform="rotate(${label.angleDeg} ${x} ${y})" font-size="${size}" fill="${escapeAttr(color)}">${escapeAttr(layout.text)}</text>`;
    })
    .join("");
  return `<path ${attrs} d="${runs}" />${words}`;
}

export function svgForShape(shape: Shape, px: number, selected: boolean, zoom = 1, withHandles = selected): string {
  const geom = shape.geom;
  const attrs = `${strokeAttrs(shape.stroke, px, INK_ZOOM, true)} class="shape-stroke" data-paper-weight="${shape.stroke.weightIn}"`;
  // A hollow mark is picked by its line, as in Survey; once picked, a drag from its middle moves it.
  const fillHit = isClosedGeom(geom) && (selected || shape.wipeout || hasSolidMiddle(shape)) ? `fill="transparent"` : `fill="none"`;
  const hit = `${fillHit} stroke="transparent" style="${hitStrokeCss(shape.stroke.weightIn)}" stroke-linecap="round" stroke-linejoin="round"`;
  let visible = "";
  let extras = "";
  if (geom.kind === "line" || geom.kind === "arrow") {
    const pts = lineRun(geom);
    const headed: { start: boolean; end: boolean; startStyle?: HeadStyle; endStyle?: HeadStyle } =
      geom.kind === "arrow" ? geom.heads : { start: false, end: false };
    // The shaft stops short of a head, so the head reads as an end and not as a
    // triangle with a line through it. Spec 4.6.
    const lengthIn = runLengthIn(pts);
    const inset = (on: boolean, style?: HeadStyle): number =>
      on ? bodyInsetIn(style ?? "solid", shape.stroke.weightIn, headSizeIn({ weightIn: shape.stroke.weightIn, zoom: INK_ZOOM, lengthIn }), lengthIn) : 0;
    const drawn = runShortOfEnd(runShortOfEnd(pts, inset(headed.end, headed.endStyle)).reverse(), inset(headed.start, headed.startStyle)).reverse();
    const lettered = geom.kind === "line" ? letterLayoutOf(shape) : null;
    visible = lettered ? letteredSvg(lettered, attrs, shape.stroke.color, px) : `<path ${attrs} d="${pathFromPoints(drawn, px, false)}" />`;
    extras = `<path ${hit} d="${pathFromPoints(pts, px, false)}" />`;
    if (geom.kind === "arrow") {
      if (geom.heads.end) {
        extras += arrowHead(headFrom(geom, "b"), geom.b, shape.stroke.weightIn, px, shape.stroke.color, INK_ZOOM, geom.heads.endStyle, lengthIn);
      }
      if (geom.heads.start) {
        extras += arrowHead(headFrom(geom, "a"), geom.a, shape.stroke.weightIn, px, shape.stroke.color, INK_ZOOM, geom.heads.startStyle, lengthIn);
      }
    }
  } else if (geom.kind === "polyline" && geom.region === "hatch") {
    // A hatch region (hatch-fill.ts) shows its Fill only, as AutoCAD's hatch. It
    // has no stroke to grab: its inside picks it, so the lines it filled keep
    // their own presses. Picked, its edges show as the dashed select frame.
    visible = shapeFillSvg(shape, px);
    if (selected) {
      const rings = [geom.points, ...(geom.holes ?? [])].map((ring) => pathFromPoints(ring, px, true)).join(" ");
      extras = `<path class="select-frame hatch-region-edge" d="${rings}" fill="none" stroke-width="${handleSize(1.5, zoom)}" stroke-dasharray="${handleSize(4, zoom)} ${handleSize(4, zoom)}" />`;
    }
  } else if (geom.kind === "polyline") {
    const d = hasArcs(geom) ? polylineSvgPath(geom, px) : pathFromPoints(geom.points, px, geom.closed);
    const lettered = letterLayoutOf(shape);
    visible = `${shapeFillSvg(shape, px)}${lettered ? letteredSvg(lettered, attrs, shape.stroke.color, px) : `<path ${attrs} d="${d}" />`}${osmCreditSvg(shape, px)}`;
    extras = `<path ${hit} d="${d}" />`;
  } else if (geom.kind === "rectangle") {
    const x = Math.min(geom.a.xIn, geom.b.xIn) * px;
    const y = Math.min(geom.a.yIn, geom.b.yIn) * px;
    const w = Math.abs(geom.b.xIn - geom.a.xIn) * px;
    const h = Math.abs(geom.b.yIn - geom.a.yIn) * px;
    visible = `${shapeFillSvg(shape, px)}<rect ${attrs} x="${x}" y="${y}" width="${w}" height="${h}" />`;
    extras = `<rect ${hit} x="${x}" y="${y}" width="${w}" height="${h}" />`;
  } else if (geom.kind === "image") {
    // A picture lifted off a detail page (Detach) or placed on the plan: its own bytes in its box, rotated by turnDeg (#590).
    const x = Math.min(geom.a.xIn, geom.b.xIn) * px;
    const y = Math.min(geom.a.yIn, geom.b.yIn) * px;
    const w = Math.abs(geom.b.xIn - geom.a.xIn) * px;
    const h = Math.abs(geom.b.yIn - geom.a.yIn) * px;
    const deg = shapeTurnDeg(shape);
    const tf = deg ? ` transform="rotate(${deg} ${x + w / 2} ${y + h / 2})"` : "";
    const see = shape.stroke.opacity !== undefined && shape.stroke.opacity < 1 ? ` opacity="${shape.stroke.opacity}"` : "";
    visible = `<image class="shape-image"${see} href="${liftedImageUrl(geom)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"${tf} />`;
    extras = `<rect ${hit} x="${x}" y="${y}" width="${w}" height="${h}"${tf} />`;
  } else if (geom.kind === "circle") {
    visible = `${shapeFillSvg(shape, px)}<circle ${attrs} cx="${geom.cx * px}" cy="${geom.cy * px}" r="${geom.r * px}" />`;
    extras = `<circle ${hit} cx="${geom.cx * px}" cy="${geom.cy * px}" r="${geom.r * px}" />`;
  } else if (geom.kind === "arc") {
    const start = { xIn: geom.cx + Math.cos(geom.startRad) * geom.r, yIn: geom.cy + Math.sin(geom.startRad) * geom.r };
    const end = { xIn: geom.cx + Math.cos(geom.endRad) * geom.r, yIn: geom.cy + Math.sin(geom.endRad) * geom.r };
    let sweep = geom.endRad - geom.startRad;
    if (sweep <= 0) {
      sweep += Math.PI * 2;
    }
    const large = sweep > Math.PI ? 1 : 0;
    const d = `M${start.xIn * px} ${start.yIn * px} A${geom.r * px} ${geom.r * px} 0 ${large} 1 ${end.xIn * px} ${end.yIn * px}`;
    visible = `<path ${attrs} d="${d}" />`;
    extras = `<path ${hit} d="${d}" />`;
  } else if (geom.kind === "pen") {
    const d = pathFromPoints(geom.points, px, false);
    visible = geom.widths ? inkSvg(geom.points, geom.widths, shape.stroke, px) : `<path ${attrs} d="${d}" />`;
    extras = `<path ${hit} d="${d}" />`;
  } else if (geom.kind === "curve") {
    const d = geom.ellipse ? `${cubicPath(geom.cubics, px)} Z` : cubicPath(geom.cubics, px);
    visible = `${geom.ellipse ? shapeFillSvg(shape, px) : ""}<path ${attrs} d="${d}" />`;
    extras = `<path ${hit} d="${d}" />`;
  } else if (geom.kind === "cloud") {
    const d = pathFromPoints(cloudOutline(geom.a, geom.b, geom.points, shape.stroke.bumpIn), px, true);
    visible = `${shapeFillSvg(shape, px)}<path ${attrs} d="${d}" />`;
    extras = `<path ${hit} d="${d}" />`;
  } else if (geom.kind === "text" || geom.kind === "callout") {
    const x = geom.origin.xIn * px;
    const y = geom.origin.yIn * px;
    const w = geom.widthIn * px;
    const h = geom.heightIn * px;
    const deg = shapeTurnDeg(shape);
    const tf = deg ? ` transform="rotate(${deg} ${x + w / 2} ${y + h / 2})"` : "";
    // White with border and Border only draw the outline; None and White draw none.
    // A cloud goes with the words (wordsCloudSvg); one still being drawn has no words layer yet.
    visible = drawsCloud(shape) ? (shape.id === "draft" ? `<path ${attrs} d="${cloudBorderD(shape, px)}" />` : "") : textBordered(geom) ? `<rect ${attrs} x="${x}" y="${y}" width="${w}" height="${h}"${tf} />` : "";
    // A label turned up a wire (Detach) is hit by its turned box, as it shows.
    extras = geom.kind === "text" && geom.face && geom.rotDeg
      ? `<path ${hit} d="${pathFromPoints(textCorners(geom), px, true)}" />`
      : `<rect ${hit} x="${x}" y="${y}" width="${w}" height="${h}"${tf} />`;
    if (geom.kind === "callout") {
      // Survey's callout: tip, one bend point, then the box edge nearest the bend. Each extra arrow alike.
      for (const run of calloutLeaderRuns(geom)) {
        const leader = pathFromPoints(run, px, false);
        extras += `<path ${hit} d="${leader}" />`;
        const { line, head } = calloutArrow(geom, run, shape.stroke.weightIn);
        extras += `<path ${attrs} d="${pathFromPoints(line, px, false)}" />`;
        if (head) extras += arrowHead(run[1]!, run[0]!, head.weightIn, px, shape.stroke.color, INK_ZOOM, head.style);
      }
    }
  }
  if (drawsCloud(shape) && !isWords(shape)) {
    // The cloud border replaces the plain outline; the old outline still takes clicks.
    // A traced outline keeps its fill and its map credit under the cloud.
    visible = `${shapeFillSvg(shape, px)}<path ${attrs} d="${cloudBorderD(shape, px)}" />${osmCreditSvg(shape, px)}${cloudDeltaSvg(shape, px)}`;
  }
  const note = stickyFigure(shape);
  if (note) {
    const d = [pathFromPoints(note.bubble, px, true), ...note.lines.map((line) => pathFromPoints(line, px, false))].join(" ");
    visible = `${shapeFillSvg(shape, px)}<path ${attrs} d="${d}" />`;
  }
  const corners = shape.link ? boxCorners(shape) : null;
  if (corners) {
    // Survey's link box: a blue tint on the desk only, and the border its style asks for.
    const lines = linkLines(shape);
    const d = lines ? lines.map((line) => pathFromPoints(line, px, false)).join(" ") : pathFromPoints(corners, px, true);
    visible = `${shapeFillSvg(shape, px)}<path class="link-tint" d="${pathFromPoints(corners, px, true)}" />${d ? `<path ${attrs} d="${d}" />` : ""}`;
  }
  if (geom.kind === "wall" || geom.kind === "zone") {
    ({ visible, extras } = wallShapeParts(shape, px));
  }
  if (geom.kind === "symbol") {
    ({ visible, extras } = symbolShapeParts(shape, px, zoom, selected));
  }
  if (geom.kind === "matchline") {
    ({ visible, extras } = matchLineShapeParts(shape, px, attrs, hit));
  }
  if (geom.kind === "divider") {
    // Rayon's Zone divider: a thin dashed guide, a hairline at every zoom. It never prints.
    const d = `M${geom.a.xIn * px} ${geom.a.yIn * px} L${geom.b.xIn * px} ${geom.b.yIn * px}`;
    extras = `<path ${hit} d="${d}" />`;
    visible = `<path class="zone-divider" d="${d}" />`;
  }
  const handles = selected && withHandles ? svgForHandles(shape, px, zoom) : "";
  // A Wipeout's outline never prints; the desk shows it dashed and faint (wipeout.ts, desk.css).
  const wipe = shape.wipeout ? " data-wipeout" : "";
  return `<g class="shape-mark ${selected ? "is-selected" : ""}" data-shape-id="${escapeAttr(shape.id)}"${wipe}>${extras}${visible}${handles}</g>`;
}

/**
 * Spec 5.2 and 5.3. Squares everywhere except the one circle, which means
 * rotate, so shape carries the meaning as well as position. Every size is a
 * screen-pixel size converted to user units so the camera leaves it the same
 * on screen, and every ring is drawn with non-scaling-stroke so it stays 1.5px.
 */
export function svgForHandles(shape: Shape, px: number, zoom: number): string {
  const geom = shape.geom;
  if (geom.kind === "text" && geom.face && geom.rotDeg) {
    // A label turned up a wire (Detach) shows its turned outline, as it prints (UI audit 13, Left 5).
    // Its size follows its words (the page's own type size), so it has no corner grips: drag it to move it.
    const frame = `<path class="select-frame" d="${pathFromPoints(textCorners(geom), px, true)}" stroke-width="${handleSize(1, zoom)}" />`;
    return `<g class="handle-layer" data-handle-layer="${escapeAttr(shape.id)}">${frame}</g>`;
  }
  // Survey: the box and its handles turn with the Shape (shapeFrame), drawn upright and turned as one.
  const shapeTurn = shapeFrame(shape);
  const boxMode = isBoxMode(shape.id, startsOnBox(shape));
  // A Callout's box handles sit on its words' box, not on the box round its arrow (Survey).
  const box = geom.kind === "callout" && !boxMode ? textBoxOf(geom) : shapeTurn.box;
  const turn = shapeTurn.deg ? { deg: shapeTurn.deg, ...frameMiddle(shapeTurn) } : null;
  const pin = shapePin(shape);
  const handles = handlesForShape({ shape, box, zoom, boxMode, pin });
  const picked = pickedVertex();
  const pickedId = picked?.shapeId === shape.id ? `v${picked.index}` : null;
  const padPx = gripPadPx(handles, zoom);
  // The box set is the shared kit (handle-kit.ts): Survey's look, Visio's pin.
  const kit = handles.filter((handle) => KIT_SHAPES.has(handle.shape));
  const rest = handles.filter((handle) => !KIT_SHAPES.has(handle.shape));
  const own = (handle: Handle): string => `data-handle="${handle.id}" data-handle-shape="${escapeAttr(shape.id)}"`;
  const kitMarks = kit.length > 0 ? kitSvg({ handles: kit, box, px, zoom, own, frame: shape.geom.kind !== "rectangle" && !isTurnedRectangle(shape), turn }) : "";
  const marks = rest.map((handle) => svgForHandle(shape.id, handle, px, zoom, handle.id === pickedId, padPx)).join("");
  // A Line's or Arrow's middle dot bends it into a curve, as in Survey, so it shows no +.
  const midMoves = geom.kind === "line" || geom.kind === "arrow" ? " data-mid-moves" : geom.kind === "callout" ? " data-callout-grips" : "";
  return `<g class="handle-layer" data-handle-layer="${escapeAttr(shape.id)}"${midMoves}>${kitMarks}${marks}</g>`;
}

const KIT_SHAPES: ReadonlySet<string> = new Set(["square", "bar-h", "bar-v", "rotate", "pin"]);

/** Survey's dashed blue frame (SVGSelectionOverlay): 2 px, dashes 4 and 4, the same at every zoom. */
export function selectFrameSvg(inner: Box, px: number, zoom: number): string {
  const box = kitFrame(inner);
  return `<rect class="select-frame kit-frame" x="${box.xIn * px}" y="${box.yIn * px}" width="${box.widthIn * px}" height="${box.heightIn * px}" stroke-width="${handleSize(2, zoom)}" stroke-dasharray="${handleSize(4, zoom)} ${handleSize(4, zoom)}" />`;
}

function lockedFrame(shape: Shape, px: number, zoom: number): string {
  const { box, deg } = shapeFrame(shape);
  const frame = selectFrameSvg(box, px, zoom);
  return deg ? `<g transform="rotate(${deg} ${(box.xIn + box.widthIn / 2) * px} ${(box.yIn + box.heightIn / 2) * px})">${frame}</g>` : frame;
}

function svgForHandle(shapeId: string, handle: Handle, px: number, zoom: number, picked = false, padPx = 16): string {
  const cx = handle.xIn * px;
  const cy = handle.yIn * px;
  const own = `data-handle="${handle.id}" data-handle-shape="${escapeAttr(shapeId)}"`;
  if (handle.shape === "vertex" || handle.shape === "ghost") {
    // Survey's grips: a round dot on every vertex, and a smaller one with a +
    // on each side's middle that adds a corner. A Line's middle dot has no +. A clear pad under each keeps a finger's 44 px target (Survey
    // handleHitPad) without painting a bigger square.
    const size = gripSize(handle.shape === "vertex" ? HANDLE_PX : GHOST_PX, zoom);
    // A ghost keeps a small pad: the stroke around it is where a drag moves the
    // Shape, and a 32 px ghost pad on a Line's middle stole that (feel audit 4).
    const pad = handleSize(handle.shape === "ghost" ? Math.min(padPx, 14) : padPx, zoom);
    const cls = handle.shape === "vertex" ? `handle handle-vertex${picked ? " is-picked" : ""}` : "handle handle-ghost";
    return `<rect class="handle-grab handle-pad" ${own} x="${cx - pad / 2}" y="${cy - pad / 2}" width="${pad}" height="${pad}" />` +
      gripDot(cls, own, cx, cy, size, zoom) +
      (handle.shape === "ghost" ? `<path class="ghost-plus" d="M${cx - size / 4} ${cy}H${cx + size / 4}M${cx} ${cy - size / 4}V${cy + size / 4}" stroke-width="${gripSize(RING_PX, zoom)}" />` : "");
  }
  if (handle.shape === "diamond") {
    const size = gripSize(SECONDARY_PX, zoom);
    // The bend diamond keeps version 1's hook so the existing bend drag still
    // finds it while the gesture layer is being rewired.
    const legacy = handle.id === "bend" ? ` data-bend-handle="${escapeAttr(shapeId)}"` : "";
    const pad = handleSize(padPx, zoom);
    return `<rect class="handle-grab handle-pad" ${own}${legacy} x="${cx - pad / 2}" y="${cy - pad / 2}" width="${pad}" height="${pad}" />` +
      `<rect class="handle handle-diamond" ${own}${legacy} x="${cx - size / 2}" y="${cy - size / 2}" width="${size}" height="${size}" transform="rotate(45 ${cx} ${cy})" />`;
  }
  const size = gripSize(handle.shape === "endpoint" ? ENDPOINT_PX : HANDLE_PX, zoom);
  const cls = handle.shape === "endpoint" ? "handle handle-endpoint" : "handle handle-square";
  // An end grip was its own 8 px and no more: a press 5 px off it moved the whole Line (drag audit, 2026-11-09).
  const pad = handleSize(padPx, zoom);
  return `<rect class="handle-grab handle-pad" ${own} x="${cx - pad / 2}" y="${cy - pad / 2}" width="${pad}" height="${pad}" />` +
    gripDot(cls, own, cx, cy, size, zoom);
}

/** Survey's point grip: a white dot with a blue ring. */
function gripDot(cls: string, own: string, cx: number, cy: number, size: number, zoom: number): string {
  return `<circle class="${cls}" ${own} cx="${cx}" cy="${cy}" r="${size / 2}" stroke-width="${gripSize(GRIP_RING_PX, zoom)}" />`;
}

function cubicPath(cubics: readonly { p0: Point; c1: Point; c2: Point; p1: Point }[], px: number): string {
  if (cubics.length === 0) {
    return "";
  }
  const first = cubics[0]!;
  const parts = [`M${first.p0.xIn * px} ${first.p0.yIn * px}`];
  for (const cubic of cubics) {
    parts.push(
      `C${cubic.c1.xIn * px} ${cubic.c1.yIn * px} ${cubic.c2.xIn * px} ${cubic.c2.yIn * px} ${cubic.p1.xIn * px} ${cubic.p1.yIn * px}`,
    );
  }
  return parts.join(" ");
}

/**
 * Over a Color Underlay every drawn line wears a white casing, all casings
 * under all ink, so a dark line reads on a roof or on asphalt the way a road
 * reads on a map. Paper-true like the PDF (print-shapes.ts), with a floor of
 * 1.5 screen px each side so it still shows when zoomed out. Library symbols
 * are cased here too; Walls, openings and Zone edges are cased by the wall
 * scene (wall-svg.ts); Dimensions keep their haloed text.
 */
function casingWidth(weightIn: number, px: number, _zoom: number): number {
  const zoom = INK_ZOOM;
  const ink = Math.max(weightIn * px, screenFloor(zoom, 1.35));
  return Math.max((weightIn + 2 * PLAN_CASING_IN) * px, ink + screenFloor(zoom, 3));
}

type DrawnCasing = { readonly px: number; readonly html: string };
const drawnCasings = new WeakMap<Shape, DrawnCasing>();

function shapeCasingsSvg(sheet: Sheet, px: number, zoom: number, skip: ReadonlySet<string>): string[] {
  return sheet.shapes
    .filter((shape) => !skip.has(shape.id) && !isLayerHidden(sheet.layerStates, shape.layerId) && casedShape(shape))
    .map((shape) => {
      const kept = drawnCasings.get(shape);
      if (kept?.px === px) return fadedSvg(kept.html, deskFade(shape.layerId));
      const width = casingWidth(shape.stroke.weightIn, px, zoom);
      if (shape.geom.kind === "symbol") {
        return symbolCasingSvg(shape, px, width);
      }
      const deg = isWords(shape) ? shapeTurnDeg(shape) : 0;
      const box = shape.geom.kind === "text" ? shape.geom : null;
      const turn = deg && box ? ` transform="rotate(${deg} ${(box.origin.xIn + box.widthIn / 2) * px} ${(box.origin.yIn + box.heightIn / 2) * px})"` : "";
      const words = isWords(shape) && drawsCloud(shape) ? `<path class="shape-stroke" fill="none" d="${cloudBorderD(shape, px)}"${turn} />` : "";
      const mark = words + svgForShape(shape, px, false, zoom, false).replace(/^<g class="shape-mark\s*" data-shape-id="[^"]*"( data-wipeout)?>/, "<g>");
      const html = `<g class="plan-casing" style="--cw:${width}px;--cwi:${2 * PLAN_CASING_IN * px}px">${mark}</g>`;
      if (!READS_ROUND.has(shape.geom.kind) && !NAMES_ITSELF.test(html)) drawnCasings.set(shape, { px, html });
      return fadedSvg(html, deskFade(shape.layerId));
    });
}

function casedShape(shape: Shape): boolean {
  // A Wipeout is the plan's own color: a white casing round it would draw the frame it hides.
  // A Highlighter's ink lets the plan show through: white under it would hide the words it marks.
  if (shape.wipeout || shape.stroke.blend === "multiply") return false;
  const kind = shape.geom.kind;
  return kind !== "wall" && kind !== "zone" && kind !== "dimension" && kind !== "divider";
}

/** The Devices the last full paint passed, so a drag's quick repaint sets room labels the same way. */
let lastDevices: Parameters<typeof wordsAndGlyphs>[2];
/** The Sheet the last paint drew, so a Highlighter stroke can find the plan's words it ran over. */
let lastSheet: Sheet | null = null;
/** The zoom of the last paint: a Pen stroke's shake is measured in screen pixels (ink-steady.ts). */
let lastZoom = 1;

type ShapeLayerInput = {
  sheet: Sheet;
  selection: PlotSelection;
  pxPerIn: number;
  zoom?: number;
  /** Room labels step off their symbols, as they print. */
  devices?: Parameters<typeof wordsAndGlyphs>[2];
};

/** The last few layers drawn, by their markup: a paint of the whole desk hands back only the string. */
const drawnLayers: { readonly html: string; readonly markup: LayerMarkup }[] = [];

export function renderShapeLayerHtml(input: ShapeLayerInput): string {
  const markup = shapeLayerMarkup(input);
  const html = layerHtml(markup);
  drawnLayers.unshift({ html, markup });
  drawnLayers.length = Math.min(drawnLayers.length, 3);
  return html;
}

/** How the layer this markup made was put together; null when it is not one of the last few. */
export function shapeLayerDrawnAs(html: string): LayerMarkup | null {
  return drawnLayers.find((drawn) => drawn.html === html)?.markup ?? null;
}

type DrawnMark = { readonly px: number; readonly zoom: number; readonly selected: boolean; readonly html: string };
const drawnMarks = new WeakMap<Shape, DrawnMark>();
/** Kinds whose drawing also reads the Sheet or the shapes round them: worked out each time. */
const READS_ROUND = new Set<string>(["wall", "zone", "symbol", "matchline", "dimension", "image"]);

/** A hatch's clip has an id of its own in each drawing: two pages may both show it, so it is never kept. */
const NAMES_ITSELF = / id="/;

/** One Shape's mark. A Shape is never changed in place, so its drawing is kept: a drag moves a few marks of many. Only a picked one reads the zoom. */
function markSvg(shape: Shape, px: number, selected: boolean, zoom: number): string {
  const make = (): string => withoutHighlightInk(shape, svgForShape(shape, px, selected, zoom, false));
  if (READS_ROUND.has(shape.geom.kind)) return make();
  const kept = drawnMarks.get(shape);
  if (kept && kept.px === px && kept.selected === selected && (kept.zoom === zoom || !selected)) return kept.html;
  const html = make();
  if (!NAMES_ITSELF.test(html)) drawnMarks.set(shape, { px, zoom, selected, html });
  return html;
}

export function shapeLayerMarkup(input: ShapeLayerInput): LayerMarkup {
  if (input.devices) lastDevices = input.devices;
  lastSheet = input.sheet;
  lastZoom = input.zoom ?? 1;
  const selected = new Set(
    selectionItems(input.selection)
      .filter((item) => item.kind === "shape")
      .map((item) => item.id),
  );
  const view = viewportBoxInches(input.sheet);
  const zoom = input.zoom ?? 1;
  // Rayon: one Shape shows its own handles; a multi-selection shows one box
  // around everything (drawn by the resize layer) and blue strokes, no handles.
  const single = selectionItems(input.selection).length === 1;
  syncOpeningFocus([...selected]);
  syncGripState(single ? [...selected] : []);
  // The plan's words once read, so a Zone tag steps off the architect's label as it will on paper.
  const scene = wallScene(input.sheet, wordsAndGlyphs(input.sheet, planTextNow(input.sheet), input.devices ?? lastDevices));
  const cased = planNeedsCasing(input.sheet);
  // A solid Fill over a Wall sits under the walls, as it prints (shapesUnderWalls); its own gray backs its line, so no casing.
  const under = shapesUnderWalls(input.sheet.shapes);
  const casing = cased ? shapeCasingsSvg(input.sheet, input.pxPerIn, zoom, under) : [];
  const sceneCasing = cased ? wallSceneCasingSvg(scene, input.sheet, input.pxPerIn, (weightIn) => casingWidth(weightIn, input.pxPerIn, zoom)) : "";
  // Wipeouts paint in their own layer right over the plan (renderWipeoutLayerHtml), under everything Plot draws.
  const shown = input.sheet.shapes.filter((shape) => !shape.wipeout && !isShapeHidden(input.sheet, shape));
  // The picked Shape's handles paint after every Shape, not inside its own
  // mark: a Shape drawn later lay over them, so a press on the rotate handle
  // or a corner that sat on a neighbour picked the neighbour (drag trace,
  // 2026-11-09). Survey draws its handles in one overlay above all marks
  // (SVGSelectionOverlay), as Figma and Visio do.
  // A faded Layer's Shapes each sit in a group at its opacity (layer-fade.ts), as the PDF prints them.
  const markOf = (shape: Shape): string => fadedSvg(
    shape.geom.kind === "dimension"
      ? svgForDimension({ shape, sheet: input.sheet, selected: selected.has(shape.id), zoom })
      : markSvg(shape, input.pxPerIn, selected.has(shape.id), zoom),
    deskFade(shape.layerId),
  );
  const marks = shown.filter((shape) => !under.has(shape.id)).map(markOf);
  const underMarks = under.size > 0 ? shown.filter((shape) => under.has(shape.id)).map(markOf).join("") : "";
  // The handles are their own layer above the Devices and their tags (renderShapeHandlesHtml).
  return {
    open: `<svg class="shape-layer" data-shape-layer viewBox="0 0 ${view.w * input.pxPerIn} ${view.h * input.pxPerIn}" aria-hidden="true">`,
    parts: [
      { items: [`${underMarks}${wallSceneBelowSvg(scene, input.pxPerIn, sceneCasing, input.sheet)}`], each: false },
      { items: casing, each: true },
      { items: marks, each: true },
      { items: [wallSceneAboveSvg(scene, input.sheet, input.pxPerIn, true)], each: false },
    ],
    close: "</svg>",
  };
}

const MULTIPLY = "mix-blend-mode:multiply";

/** A Highlighter's mark keeps its place, its press and its halo in the Shape layer; its ink shows in the layer over it. */
function withoutHighlightInk(shape: Shape, mark: string): string {
  return shape.stroke.blend === "multiply" ? mark.replaceAll(MULTIPLY, "stroke-opacity:0") : mark;
}

/**
 * The Highlighters' ink, in a layer of its own that multiplies over the plan as the PDF prints it. An svg on the
 * page blends inside itself only, so ink in the Shape layer never met the plan: a solid yellow hid the words under it.
 */
export function renderHighlightLayerHtml(input: { sheet: Sheet; pxPerIn: number }): string {
  return layerHtml(highlightLayerMarkup(input));
}

const drawnInks = new WeakMap<Shape, { readonly px: number; readonly html: string }>();

export function highlightLayerMarkup(input: { sheet: Sheet; pxPerIn: number }): LayerMarkup {
  const view = viewportBoxInches(input.sheet);
  const px = input.pxPerIn;
  const ink = input.sheet.shapes
    .filter((shape) => shape.stroke.blend === "multiply" && !shape.wipeout && !isShapeHidden(input.sheet, shape))
    .map((shape) => {
      const kept = drawnInks.get(shape);
      const html = kept?.px === px ? kept.html : svgForShape(shape, px, false, INK_ZOOM, false).replace(/^<g class="shape-mark[^>]*>/, `<g data-highlight-ink="${escapeAttr(shape.id)}">`);
      if (kept?.px !== px && !READS_ROUND.has(shape.geom.kind) && !NAMES_ITSELF.test(html)) drawnInks.set(shape, { px, html });
      return fadedSvg(html, deskFade(shape.layerId));
    });
  return {
    open: `<svg class="shape-layer highlight-layer" data-highlight-layer${ink.length > 0 ? ` style="${MULTIPLY}"` : ""} viewBox="0 0 ${view.w * px} ${view.h * px}" aria-hidden="true">`,
    parts: [{ items: ink, each: true }],
    close: "</svg>",
  };
}

/**
 * The picked Shape's handles, in a layer of their own above every Shape, Device and tag. Inside
 * the Shape layer they sat under the Device layer: a tag bubble over a side handle took the press
 * and the tag moved, not the handle (2026-11-10). In Visio and AutoCAD the grips of the pick are
 * drawn last and always take the press; Survey draws them in one overlay above all marks.
 * Each handle layer carries its Shape's id (`data-shape-id`), so every "did the press land on a
 * Shape" test still says yes for a handle.
 */
export function renderShapeHandlesHtml(input: { sheet: Sheet; selection: PlotSelection; pxPerIn: number; zoom?: number }): string {
  const items = selectionItems(input.selection);
  const view = viewportBoxInches(input.sheet);
  const zoom = input.zoom ?? 1;
  const picked = items.length === 1 && items[0]!.kind === "shape" ? input.sheet.shapes.find((shape) => shape.id === items[0]!.id && !shape.wipeout && !isLayerHidden(input.sheet.layerStates, shape.layerId)) : undefined;
  // A locked mark shows the pick's frame and no grips: it is picked, and nothing on it can be dragged.
  const handles = picked && isShapeLocked(input.sheet, picked) ? `<g class="handle-layer is-locked" data-shape-id="${escapeAttr(picked.id)}">${lockedFrame(picked, input.pxPerIn, zoom)}</g>` : picked ? svgForHandles(picked, input.pxPerIn, zoom).replace('<g class="handle-layer"', `<g class="handle-layer" data-shape-id="${escapeAttr(picked.id)}"`) : "";
  return `<svg class="shape-layer shape-handles" data-shape-handles viewBox="0 0 ${view.w * input.pxPerIn} ${view.h * input.pxPerIn}" aria-hidden="true">${handles}</svg>`;
}

/**
 * The Wipeouts (document/wipeout.ts) in their own layer, right over the plan:
 * they hide the picture and nothing Plot draws, so camera cones, runs, walls,
 * Shapes and Devices all show over them, as the PDF prints them.
 */
export function renderWipeoutLayerHtml(input: { sheet: Sheet; selection: PlotSelection; pxPerIn: number; zoom?: number }): string {
  const wipeouts = input.sheet.shapes.filter((shape) => shape.wipeout && !isLayerHidden(input.sheet.layerStates, shape.layerId));
  if (wipeouts.length === 0) return "";
  const picked = selectionItems(input.selection);
  const selected = new Set(picked.filter((item) => item.kind === "shape").map((item) => item.id));
  const view = viewportBoxInches(input.sheet);
  const marks = wipeouts.map((shape) => fadedSvg(svgForShape(shape, input.pxPerIn, selected.has(shape.id), input.zoom ?? 1, picked.length === 1), deskFade(shape.layerId))).join("");
  return `<svg class="shape-layer wipeout-layer" data-wipeout-layer viewBox="0 0 ${view.w * input.pxPerIn} ${view.h * input.pxPerIn}" aria-hidden="true">${marks}</svg>`;
}

/** A Text box's own color behind its words (text-background.ts `cardFill`), as CSS. */
function cardCss({ color, opacity = 1 }: SolidFill): string {
  return opacity < 1 ? `color-mix(in srgb, ${escapeAttr(color)} ${Math.round(opacity * 100)}%, transparent)` : escapeAttr(color);
}

/** The cloud round a Text box or a Callout's words, under them in their own box, so it turns and stacks with them as it prints. */
function wordsCloudSvg(shape: Shape, px: number): string {
  if (!isWords(shape) || !drawsCloud(shape)) return "";
  const geom = shape.geom as Extract<Shape["geom"], { kind: "text" | "callout" }>;
  const card = cardFill(shape);
  const fill = card ? `<path class="words-cloud-fill"${shape.fill ? ` style="fill:${cardCss(card)}"` : ""} d="${cloudFillD(shape, px)}" />` : "";
  return `<svg class="words-cloud" viewBox="${geom.origin.xIn * px} ${geom.origin.yIn * px} ${geom.widthIn * px} ${geom.heightIn * px}" aria-hidden="true">${fill}<path ${strokeAttrs(shape.stroke, px, INK_ZOOM, true)} class="shape-stroke" d="${cloudBorderD(shape, px)}" /></svg>`;
}

/** Italic, underline and strikethrough (draw.css). A lifted line's lean goes with its face (liftedFamily). */
export function wordMarkAttrs(geom: WordMarks & { readonly face?: string }): string {
  return `${geom.italic && !geom.face ? " data-italic" : ""}${geom.underline ? " data-underline" : ""}${geom.strike ? " data-strike" : ""}`;
}

export function renderTextLayerHtml(input: {
  sheet: Sheet;
  selection: PlotSelection;
  pxPerIn: number;
}): string {
  const selected = new Set(
    selectionItems(input.selection)
      .filter((item) => item.kind === "shape")
      .map((item) => item.id),
  );
  const boxes = input.sheet.shapes
    .filter((shape) => (shape.geom.kind === "text" || shape.geom.kind === "callout") && !isLayerHidden(input.sheet.layerStates, shape.layerId))
    .map((shape) => {
      if (shape.geom.kind !== "text" && shape.geom.kind !== "callout") {
        return "";
      }
      const geom = shape.geom;
      // Words lifted off a page Plot drew (Detach) set as the page set them: its face and ink, from the left, no halo.
      const face = geom.kind === "text" && geom.face ? ` data-face="${geom.face}"${liftedFamily(geom)}${geom.halo ? " data-halo" : ""}${geom.stretch ? " data-stretch" : ""}` : "";
      const lifted = geom.kind === "text" && geom.face ? `;font-size:${((geom.sizePt ?? 9.75) / 9.75) * 13}px;color:${escapeAttr(wordsInk({ geom, stroke: shape.stroke }))};display:flex;align-items:center${geom.stretch ? `;--stretch:${geom.stretch}` : ""}${liftedTurn(geom, input.pxPerIn)}` : "";
      // Its own size (text-size.ts).
      const sized = !lifted && geom.sizePt ? `;font-size:${(geom.sizePt / 9.75) * 13}px` : "";
      // A Text box's words in the colour set on it, as the PDF prints them. Navy is the Sheet's own text ink.
      const ink = wordsInk({ geom, stroke: shape.stroke });
      const inked = !lifted && ink.toLowerCase() !== SHAPE_TEXT_COLOR ? `;color:${escapeAttr(ink)}` : "";
      const card = !lifted && shape.fill && !drawsCloud(shape) ? cardFill(shape) : null;
      // The border is on the layer under this one, half inside the box: the white or the color stops just under its inner edge, or it would look half as wide as it prints.
      const paint = card ? cardCss(card) : !lifted && !drawsCloud(shape) && textBackgroundOf(geom) === "border" ? "var(--paper)" : "";
      const inside = paint && textBordered(geom) ? `calc(100% - ${(shape.stroke.weightIn * input.pxPerIn * 0.85).toFixed(3)}px)` : "";
      const filled = inside ? `;background:linear-gradient(${paint},${paint}) center/${inside} ${inside} no-repeat` : card ? `;background:${paint}` : "";
      const side = textSideOf(geom);
      const sided = lifted || side === "left" ? "" : `;text-align:${side}`;
      const row = lifted ? "" : ` data-row="${textRowOf(geom)}"`;
      // A Text box turned by its handle turns about its middle, box and words as one (Survey).
      const turned = !lifted && shapeTurnDeg(shape) ? `;transform:rotate(${shapeTurnDeg(shape)}deg)` : "";
      // The words take the outline's opacity, as the PDF prints them (UI audit 21).
      const see = shape.stroke.opacity !== undefined && shape.stroke.opacity < 1 ? ` data-see style="--text-opacity:${shape.stroke.opacity}"` : "";
      // A plan note set regular, as the PDF sets it (UI audit 22).
      const weight = textRegular(geom) ? ` data-weight="regular"` : "";
      return `<div class="shape-text ${selected.has(shape.id) ? "is-selected" : ""}"${geom.kind === "text" ? " data-plan-words" : ""} data-bg="${textBackgroundOf(geom)}"${drawsCloud(shape) ? " data-cloud" : ""}${face}${row}${weight}${wordMarkAttrs(geom)} data-text-shape="${escapeAttr(shape.id)}" style="left:${geom.origin.xIn * input.pxPerIn}px;top:${geom.origin.yIn * input.pxPerIn}px;width:${geom.widthIn * input.pxPerIn}px;height:${geom.heightIn * input.pxPerIn}px${filled}${lifted}${sized}${inked}${sided}${turned}${fadeCss(deskFade(shape.layerId))}">${wordsCloudSvg(shape, input.pxPerIn)}<div class="shape-text-body"${see}>${escapeHtml(geom.text)}</div></div>`;
    })
    .join("");
  return `<div class="text-layer" data-text-layer>${boxes}</div>`;
}

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function renderDrawOverlayHtml(): string {
  return `<svg class="draw-overlay" data-draw-overlay viewBox="0 0 1 1" aria-hidden="true"></svg>`;
}

/** One bulge per placed point, 0 where none was set. */
function placedBulges(live: DrawSession): number[] {
  return live.points.map((_, i) => live.bulges?.[i] ?? 0);
}

/**
 * The bulge of the next segment, from the last point to `to`: 0 in Line mode; in Arc mode the arc
 * that leaves the run the way it was going (PLINE's default arc), or heading east from a lone first point.
 */
function polylineBulgeTo(live: DrawSession, to: Point): number {
  const pts = live.points;
  const last = pts[pts.length - 1];
  if (!polylineDraft.arc || !last) return 0;
  const before = pts[pts.length - 2];
  const dir = before ? endTangent(before, last, live.bulges?.[pts.length - 2] ?? 0) : null;
  return tangentBulge(last, dir ?? { xIn: 1, yIn: 0 }, to);
}

/** The draft Polyline's bulges with the rubber-band segment to the pointer. */
function draftBulges(live: DrawSession, pts: readonly Point[]): { bulges?: number[] } {
  if (live.tool !== "polyline" || matchPick || pts.length < 2) return {};
  const placed = placedBulges(live).slice(0, pts.length - 1);
  const list = pts.length > live.points.length ? [...placed.slice(0, -1), polylineBulgeTo(live, pts[pts.length - 1]!), 0] : [...placed, 0];
  return list.some((b) => b !== 0) ? { bulges: list.slice(0, pts.length) } : {};
}

/** A regular Polygon under way: a center, then a radius point. Trace always draws free. */
function regularNow(live: DrawSession | null): boolean {
  return Boolean(live && polygonIsRegular(live.tool));
}

function neededPoints(session: DrawSession): number {
  if (regularNow(session)) {
    return 2;
  }
  if (session.tool === "polyline" || session.tool === "polygon" || session.tool === "spline" || session.tool === "pen" || session.tool === "highlighter" || session.tool === "freehand" || session.tool === "wall" || session.tool === "pathway") {
    return Number.POSITIVE_INFINITY;
  }
  if (session.tool === "circle") {
    return session.circle === "3point" ? 3 : 2;
  }
  if (rectangleByThree(session.tool)) {
    return 3;
  }
  if (session.tool === "arc") {
    return 3;
  }
  return 2;
}

/** A 3-point Rectangle's first side under way: it draws, squares and snaps like a Line. */
function threePointSide(live: DrawSession | null): boolean {
  return Boolean(live && rectangleByThree(live.tool) && live.points.length === 1);
}

function previewPoints(session: DrawSession): Point[] {
  if (!session.cursor) {
    return session.points;
  }
  const last = session.points[session.points.length - 1];
  if (session.tool === "pathway" && session.arcThrough && last) {
    return [...session.points, ...arcRoute(last, session.arcThrough, session.cursor).slice(1)];
  }
  const next =
    last &&
    !session.snap &&
    (session.tool === "line" || session.tool === "divider" || session.tool === "matchline" || session.tool === "wall" || session.tool === "arrow" || session.tool === "polyline" || session.tool === "polygon" || session.tool === "pathway" || threePointSide(session))
      ? constrainSegmentTo15(last, session.cursor, session.shift && session.sheetAxis == null && session.traceAxisDeg == null)
      : session.cursor;
  return [...session.points, next];
}

function sheetScaleOf(sheet: Sheet): number | null {
  const underlay = sheet.viewport.underlay;
  return underlay ? (pageScaleOf(underlay)?.paperInPerWorldIn ?? null) : null;
}

/** Survey's new callout: a box of this size with its top left corner at the pointer, and this far clear of the tip. */
const CALLOUT_BOX_IN = { widthIn: 120 / 72, heightIn: 32 / 72 };
const CALLOUT_CLEAR_IN = 10 / 72;

/** Where a new Callout's leader bends (callout-bend.ts). `heightIn`: the box grown taller by the words typed so far. */
export function calloutKneeAt(tip: Point, origin: Point, heightIn: number = CALLOUT_BOX_IN.heightIn): { knee?: Point } {
  return calloutKneeFor(tip, { origin, widthIn: CALLOUT_BOX_IN.widthIn, heightIn });
}

/** The box's two corners for a drag from the tip to `to`. Where it would cover the tip it slides out by the nearest side. */
export function calloutBoxAt(tip: Point, to: Point): { a: Point; b: Point } {
  const left = tip.xIn - CALLOUT_BOX_IN.widthIn - CALLOUT_CLEAR_IN;
  const right = tip.xIn + CALLOUT_CLEAR_IN;
  const top = tip.yIn - CALLOUT_BOX_IN.heightIn - CALLOUT_CLEAR_IN;
  const bottom = tip.yIn + CALLOUT_CLEAR_IN;
  let { xIn, yIn } = to;
  if (xIn > left && xIn < right && yIn > top && yIn < bottom) {
    const least = Math.min(xIn - left, right - xIn, yIn - top, bottom - yIn);
    if (least === xIn - left) xIn = left;
    else if (least === right - xIn) xIn = right;
    else if (least === yIn - top) yIn = top;
    else yIn = bottom;
  }
  return { a: { xIn, yIn }, b: { xIn: xIn + CALLOUT_BOX_IN.widthIn, yIn: yIn + CALLOUT_BOX_IN.heightIn } };
}

/** The new Callout whose words he is typing: its leader stays on the plan, as in Survey. */
let typedCallout: { tip: Point; origin: Point } | null = null;

export function setTypedCallout(next: { tip: Point; origin: Point } | null): void {
  typedCallout = next;
  repaintTyped = null;
}

/** Paints a new Callout's line again: the words he types make the box taller, and the line leaves its middle. */
let repaintTyped: (() => void) | null = null;
onTextEditGrow(() => repaintTyped?.());
onTextEditChange(() => {
  if (!isEditingText()) setTypedCallout(null);
});

/** A Callout on the page while its words are typed: its border and line go with the box. `null` puts it back. */
export function paintTypedCallout(shape: Shape, heightIn: number | null): void {
  const { geom } = shape;
  if (geom.kind !== "callout") return;
  const node = document.querySelector<SVGGElement>(`[data-shape-layer] .shape-mark[data-shape-id="${CSS.escape(shape.id)}"]`);
  if (!node) return;
  const tall = heightIn !== null && heightIn > geom.heightIn ? { ...shape, geom: calloutFollowing(geom, { ...geom, heightIn }) } : shape;
  node.outerHTML = markSvg(tall, PX_PER_IN, node.classList.contains("is-selected"), lastZoom);
}

function typedLeaderSvg(typed: { tip: Point; origin: Point }, stroke: StrokeStyle, zoom: number): string {
  const heightIn = Math.max(CALLOUT_BOX_IN.heightIn, typedBoxHeightIn());
  const [run = []] = calloutLeaderRuns({ kind: "callout", tip: typed.tip, ...calloutKneeAt(typed.tip, typed.origin, heightIn), origin: typed.origin, widthIn: CALLOUT_BOX_IN.widthIn, heightIn, text: "" });
  const { line, head } = calloutArrow(calloutHeadNow(), run, stroke.weightIn);
  const leader = svgForShape({ id: "draft", layerId: "layer-shapes", stroke, geom: { kind: "polyline", points: line, closed: false } }, PX_PER_IN, false, zoom);
  return `${leader}${head ? arrowHead(run[1]!, typed.tip, head.weightIn, PX_PER_IN, stroke.color, INK_ZOOM, head.style) : ""}`;
}

/** What the Callout tool puts at the tip of the next one. */
function calloutHeadNow(): { head?: CalloutHead } {
  const { head } = paintForTool(toolSettings(), "callout");
  return head ? { head } : {};
}

/** A stroke's line with the shake out, and its changing width when the Pen is Pro or Calligraphy. A Highlighter keeps one width. */
function inkedStroke(tool: DrawTool, drawn: readonly InkSample[], stroke: StrokeStyle, zoom: number) {
  const points = smoothInk(drawn, 96 * Math.max(zoom, 0.04)).map(({ xIn, yIn }) => ({ xIn, yIn }));
  const type = tool === "pen" || tool === "highlighter" ? paintForTool(toolSettings(), tool).pen : undefined;
  return { points, ...(type ? inkFor(type, drawn, points, stroke.weightIn) : {}) };
}

/** The next Polyline bends through its corners (Survey's Curve). Tracing and Line up keep straight sides. */
function polylineBends(tool: DrawTool): boolean {
  return tool === "polyline" && !matchPick && paintForTool(toolSettings(), "polyline").curve === true;
}

/** The fill and the cloud border the annotation being drawn will have, so it looks as it will. */
function draftLookOf(tool: DrawTool): Pick<Shape, "fill" | "border"> {
  if (tool !== "rectangle" && tool !== "circle" && tool !== "polygon" && tool !== "cloud" && tool !== "text" && tool !== "callout") return {};
  const { fill, border, background } = paintForTool(toolSettings(), tool);
  return { ...(fill ? { fill } : {}), ...(border && tool !== "cloud" && hasBorder(background) ? { border } : {}) };
}

/** The heads the Line or Arrow tool puts on what it draws next. */
function headsFor(tool: "line" | "arrow"): Arrowheads {
  return headsOf(paintForTool(toolSettings(), tool).ends ?? END_TOOLS[tool]);
}

/** A Highlighter's ink always lets the plan show through it. */
function inkOf(input: { readonly tool: DrawTool; readonly stroke: StrokeStyle }): StrokeStyle {
  return input.tool === "highlighter" ? { ...paintForTool(toolSettings(), "highlighter").stroke, blend: "multiply" } : input.stroke;
}

export function paintDrawOverlay(overlay: SVGSVGElement, sheet: Sheet, live: DrawSession | null, zoom = 1): void {
  const view = viewportBoxInches(sheet);
  overlay.setAttribute("viewBox", `0 0 ${view.w * PX_PER_IN} ${view.h * PX_PER_IN}`);
  overlay.replaceChildren();
  // The plan shows through a Highlighter's ink while it is drawn, as it will once it is down.
  overlay.style.mixBlendMode = live?.tool === "highlighter" ? "multiply" : "";
  draftLook(isDrafting(live));
  if (!live || ((live.tool === "text" || live.tool === "callout") && isEditingText())) {
    if (live && typedCallout && isEditingText()) {
      repaintTyped = () => paintDrawOverlay(overlay, sheet, live, zoom);
      overlay.insertAdjacentHTML("beforeend", typedLeaderSvg(typedCallout, defaultStroke(live.stroke), zoom));
    }
    return;
  }
  const pts = lockTypedSpan(live, previewPoints(live));
  const stroke = defaultStroke(live.stroke);
  if (live.tool === "pathway") {
    // The kind's real look, so the route reads before it is placed.
    if (pts.length >= 2) overlay.insertAdjacentHTML("beforeend", pathwayDraftSvg(draftPathway(pts), sheet, layerColor(pathwayLayerFor(pathwayDraft.kind), editDesk()?.document.layers), PX_PER_IN, zoom));
  } else if (live.tool === "wall") {
    // Rayon's wall draft: the whole run so far, joined, in selection blue.
    const closes = pts.length >= 4 && samePoint(pts[0]!, pts[pts.length - 1]!, 1e-6);
    overlay.insertAdjacentHTML("beforeend", wallDraftSvg(closes ? pts.slice(0, -1) : pts, draftThicknessIn(sheetScaleOf(sheet)), PX_PER_IN, closes));
  } else if ((live.tool === "line" || live.tool === "arrow" || live.tool === "divider" || live.tool === "matchline") && pts.length >= 2) {
    // Spec 4.5 -- a line preview is deliberately provisional: dashed, half
    // opaque, and with no arrowhead. The head appears only at commit.
    overlay.insertAdjacentHTML("beforeend", previewSegmentSvg(pts, stroke, PX_PER_IN, zoom));
  } else if (pts.length >= 2 && (rectangleByThree(live.tool) || regularNow(live))) {
    overlay.insertAdjacentHTML("beforeend", constructionPreviewSvg(live, pts, stroke, zoom));
  } else if (pts.length >= 2) {
    const draft: Shape = {
      id: "draft",
      layerId: "layer-shapes",
      stroke: withCloudBump(stroke),
      ...draftLookOf(live.tool),
      geom:
        live.tool === "rectangle" || live.tool === "view" || live.tool === "cloud" || live.tool === "text"
          ? live.tool === "cloud"
            ? { kind: "cloud", a: pts[0]!, b: pts[1]! }
            : live.tool === "text"
              ? { kind: "text", origin: { xIn: Math.min(pts[0]!.xIn, pts[1]!.xIn), yIn: Math.min(pts[0]!.yIn, pts[1]!.yIn) }, widthIn: Math.abs(pts[1]!.xIn - pts[0]!.xIn) || 0.4, heightIn: Math.abs(pts[1]!.yIn - pts[0]!.yIn) || 0.3, text: "" }
              : rectangleTurnNow(live)
                ? { kind: "polyline", points: turnedRectangleCorners(pts[0]!, pts[1]!, rectangleTurnNow(live)), closed: true }
                : { kind: "rectangle", a: pts[0]!, b: pts[1]! }
          : live.tool === "callout" && pts.length >= 2
            ? { kind: "callout", tip: pts[0]!, ...calloutKneeAt(pts[0]!, calloutBoxAt(pts[0]!, pts[1]!).a), origin: calloutBoxAt(pts[0]!, pts[1]!).a, ...CALLOUT_BOX_IN, ...calloutHeadNow(), text: "" }
          : live.tool === "spline"
            ? splinePreview(pts)
          : live.tool === "pen" || live.tool === "highlighter"
            ? live.inkShape
              ? inkMarkGeom(inkMark(live.inkShape), headsFor("arrow"))
              : { kind: "pen", ...inkedStroke(live.tool, pts, stroke, zoom) }
            : live.tool === "freehand"
              ? { kind: "polyline", points: pts, closed: false }
          : live.tool === "circle" && pts.length >= neededPoints(live)
            ? circlePreview(live, pts)
            : live.tool === "arc" && pts.length >= 3
              ? arcPreview(live, pts)
              : live.tool === "polygon"
                ? { kind: "polyline", points: pts, closed: pts.length >= 3 }
                : live.tool === "arrow"
                  ? { kind: "arrow", a: pts[0]!, b: pts[pts.length - 1]!, mid: null, heads: headsFor("arrow") }
                  : polylineBends(live.tool)
                    ? splinePreview(pts, { method: "fit", knots: "chord" })
                    : { kind: "polyline", points: pts, closed: false, ...draftBulges(live, pts) },
    };
    overlay.insertAdjacentHTML("beforeend", svgForShape(draft, PX_PER_IN, false, zoom));
    // CV: the control frame the spline is pulled toward, thin and dashed, as AutoCAD shows it.
    if (live.tool === "spline" && splineDraft.method === "cv" && pts.length >= 2) {
      overlay.insertAdjacentHTML("beforeend", `<path class="spline-frame" d="${pathFromPoints(pts, PX_PER_IN, false)}" fill="none" stroke-width="${screenFloor(zoom, 1)}" stroke-dasharray="${screenFloor(zoom, 4)} ${screenFloor(zoom, 3)}" />`);
    }
  }
  overlay.insertAdjacentHTML("beforeend", draftFeedbackSvg(sheet, live, pts, zoom) + finishTicksSvg(live, zoom));
}

/**
 * Rayon's draft feedback on top of the preview: a blue `+` on every placed
 * point and under the cursor, the live length and angle pills, and the violet
 * snap glyph. Section 6 of docs/research/rayon-live-study.md.
 */
function draftFeedbackSvg(sheet: Sheet, live: DrawSession, pts: readonly Point[], zoom: number): string {
  const underlay = sheet.viewport.underlay;
  const scale = underlay ? (pageScaleOf(underlay)?.paperInPerWorldIn ?? null) : null;
  // Ink drawn by a drag has no set points: a cross on each one it passed hid the stroke under a blue mesh.
  const inked = streamsNow(live.tool);
  const parts: string[] = inked ? [] : live.points.map((point) => crossSvg(point, zoom));
  const last = pts[pts.length - 1];
  const before = pts[pts.length - 2];
  if (last && before && pts.length >= 2 && !inked) {
    const byThree = rectangleByThree(live.tool);
    const turn = live.tool === "rectangle" && !byThree ? rectangleTurnNow(live) : 0;
    if (byThree && pts.length >= 3) {
      // The side's length and the height, each along its own side.
      const [a, b, c] = threePointRectangle(pts[0]!, pts[1]!, last).corners;
      const middle = { xIn: (a.xIn + c.xIn) / 2, yIn: (a.yIn + c.yIn) / 2 };
      parts.push(sidePillSvg(a, b, middle, zoom, scale), sidePillSvg(b, c, middle, zoom, scale));
    } else if (byThree) {
      parts.push(segmentPillsSvg(before, last, zoom, scale));
    } else if (turn) {
      // A Rectangle square to a turned building reads its two sides' lengths along those sides.
      const [a, b, c] = turnedRectangleCorners(pts[0]!, last, turn);
      const middle = { xIn: (a!.xIn + c!.xIn) / 2, yIn: (a!.yIn + c!.yIn) / 2 };
      parts.push(sidePillSvg(a!, b!, middle, zoom, scale), sidePillSvg(b!, c!, middle, zoom, scale));
    } else if (live.tool === "rectangle" || live.tool === "view" || live.tool === "cloud" || live.tool === "text" || (live.tool === "circle" && live.circle === "box")) {
      parts.push(boxPillsSvg(pts[0]!, last, zoom, scale));
    } else if (live.tool === "circle" && live.circle === "radius") {
      parts.push(segmentPillsSvg(pts[0]!, last, zoom, scale));
    } else if (live.tool !== "circle" && live.tool !== "arc" && live.tool !== "callout") {
      parts.push(segmentPillsSvg(before, last, zoom, scale));
    }
  }
  parts.push(squareLineSvg(live.square, zoom));
  // The pointer is already the blue crosshair (draw.css). When a snap pulls the
  // point off the pointer, a second crosshair shows where the point really is.
  if (live.snap) {
    parts.push(crossSvg(live.snap.point, zoom, 15));
    parts.push(snapGlyphSvg(live.snap, zoom));
  }
  parts.push(trackingSvg(zoom, sheetScaleOf(sheet)));
  return parts.join("");
}

/**
 * The line and arrow preview. Rayon draws the draft as a plain solid line; the
 * head of an arrow still appears only at commit, spec 4.5.
 */
function previewSegmentSvg(points: readonly Point[], stroke: StrokeStyle, px: number, zoom: number): string {
  const width = Math.max(stroke.weightIn * px, screenFloor(zoom, 1));
  return `<path class="shape-creation-preview" d="${pathFromPoints(points, px, false)}" fill="none" stroke="${escapeAttr(stroke.color)}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" />`;
}

/**
 * A 3-point Rectangle (its side, then the whole box) or a regular Polygon, with
 * AutoCAD's thin dashed circle the Polygon's radius sets, so Inscribed and
 * Circumscribed read at a glance.
 */
function constructionPreviewSvg(live: DrawSession, pts: readonly Point[], stroke: StrokeStyle, zoom: number): string {
  let geom: ShapeGeom;
  let guide = "";
  if (regularNow(live)) {
    const [center, through] = [pts[0]!, pts[pts.length - 1]!];
    geom = { kind: "polyline", points: regularPolygonPoints(center, through, polygonDraft.sides, polygonDraft.by === "circumscribed" ? "circumscribed" : "inscribed"), closed: true };
    const r = distance(center, through) * PX_PER_IN;
    guide = `<circle class="construct-guide" cx="${center.xIn * PX_PER_IN}" cy="${center.yIn * PX_PER_IN}" r="${r}" fill="none" stroke-width="${screenFloor(zoom, 1)}" stroke-dasharray="${screenFloor(zoom, 4)} ${screenFloor(zoom, 3)}" />`;
  } else if (pts.length >= 3) {
    geom = { kind: "polyline", points: [...threePointRectangle(pts[0]!, pts[1]!, pts[2]!).corners], closed: true };
  } else {
    geom = { kind: "polyline", points: [pts[0]!, pts[1]!], closed: false };
  }
  return guide + svgForShape({ id: "draft", layerId: "layer-shapes", stroke, geom }, PX_PER_IN, false, zoom);
}

function splinePreview(pts: Point[], how: { readonly method: SplineMethod; readonly knots: SplineKnots } = splineDraft): Shape["geom"] {
  try {
    return { kind: "curve", cubics: splineCubics(pts, { method: how.method, knots: how.knots, closed: false }) };
  } catch {
    return { kind: "polyline", points: pts, closed: false };
  }
}

function circlePreview(live: DrawSession, pts: Point[]): Shape["geom"] {
  try {
    if (live.circle === "box") return ellipseInBox(pts[0]!, pts[1]!);
    return ellipseFromConstruction(live.circle, pts);
  } catch {
    return { kind: "polyline", points: pts, closed: false };
  }
}

function arcPreview(live: DrawSession, pts: Point[]): Shape["geom"] {
  try {
    return arcFromConstruction(live.arc, pts);
  } catch {
    return { kind: "polyline", points: pts, closed: false };
  }
}

export function ensureDrawSession(input: {
  sheetId: string;
  tool: DrawTool;
  circle: CircleConstruction;
  arc: ArcConstruction;
  stroke: StrokeStyle;
}): DrawSession {
  if (input.tool !== "polygon") {
    traceMode = false;
  }
  if (input.tool !== "polyline") {
    matchPick = null;
  }
  if (!session || session.sheetId !== input.sheetId || session.tool !== input.tool) {
    session = {

      sheetId: input.sheetId,
      tool: input.tool,
      points: [],
      cursor: null,
      shift: false,
      snap: null,
      circle: input.circle,
      arc: input.arc,
      stroke: inkOf(input),
      drag: null,
    };
  } else {
    session.circle = input.circle;
    session.arc = input.arc;
    session.stroke = inkOf(input);
  }
  return session;
}

let snapping = true;

/**
 * §11 — the Snap toggle in the tool bar and the status strip. Shift's 15°
 * constraint is a separate thing and stays available with snapping off.
 */
export function setSnapping(on: boolean): void {
  snapping = on;
}

export function isSnapping(): boolean {
  return snapping;
}

/** Degrees off square a segment may lean and still lock square (Rayon's ortho feel). Snap off sets a segment free. */
export const SQUARE_LOCK_DEG = 5;

/**
 * Takeoff's polar lock (polar-lock.js): with it on, the 45° diagonals pull
 * too, within the same few degrees. Shift still steps by 15°. A user setting.
 */
let polarLock = false;

export function setPolarLock(on: boolean): void {
  polarLock = on;
}

export function isPolarLock(): boolean {
  return polarLock;
}

/**
 * The axis a new segment from `from` locks to, or null when it is free. With a
 * building axis (trace.ts) the steps start from it, so a turned school's walls
 * square to the school and not to the page.
 */
export function segmentAxis(from: Point, cursor: Point, ortho: boolean, axisDeg: number | null = null, stepDeg = 90): SnapAxis | null {
  // Ortho (F8) holds square; Shift alone holds his Shift snap angle; neither, a segment near square still locks.
  const angleRad = lockToAxis({
    from,
    cursor,
    axisDeg: ortho ? orthoBaseDeg(axisDeg) : axisDeg ?? 0,
    stepDeg: ortho ? stepDeg : polarLock ? 45 : 90,
    lockDeg: ortho ? null : axisDeg !== null ? TRACE_LOCK_DEG : SQUARE_LOCK_DEG,
  });
  return angleRad === null ? null : { from, angleRad };
}

/**
 * Degrees off the building axis a traced edge may lean and still lock: wider
 * than the page's 5, because a school seen from above is nearly all square.
 */
export const TRACE_LOCK_DEG = 8;

/**
 * Trace (trace.ts): the Polygon tool drawing a building's outline over a photo.
 * It draws in black; with no building axis yet, its first edge sets one.
 */
let traceMode = false;

export const TRACE_STROKE: StrokeStyle = { weightIn: 0.03, dash: [], color: "#000000" };

export function setTraceMode(on: boolean, sheetAxis: number | null = null): void {
  traceMode = on;
  traceStartAxis = sheetAxis;
}

/** The Sheet's axis when Trace started, for the first prompt before the pointer moves. */
let traceStartAxis: number | null = null;

/** Trace arms Polygon through the dock; the dock's click then turns Trace on, not off, so the panel paints for Trace. */
let traceArming: { readonly axis: number | null } | null = null;

export function armTraceOnNextTool(axis: number | null): void {
  traceArming = { axis };
}

/** A dock click: the plain tool, unless Trace is arming it. */
export function takeTraceArming(): void {
  const arming = traceArming;
  traceArming = null;
  setTraceMode(arming !== null, arming?.axis ?? null);
}

export function isTraceMode(): boolean {
  return traceMode;
}

/**
 * Line up (two-point match): Polyline's clicks read as a corner on the picked
 * outline, the same corner on the photo, a second corner, and its spot. Four
 * clicks make one `matchPoints` commit; nothing is drawn.
 */
let matchPick: readonly PickItem[] | null = null;

export function setMatchMode(items: readonly PickItem[] | null): void {
  matchPick = items && items.length > 0 ? items : null;
}

export function isMatchMode(): boolean {
  return matchPick !== null;
}

const MATCH_PROMPTS = [
  "Line up: set a corner of the outline",
  "Set the same corner on the photo",
  "Set a second corner of the outline, far from the first",
  "Set that corner on the photo",
];

/** The axis the live session squares to: one its first edge just set, else the Sheet's. */
function liveAxis(live: DrawSession | null, sheet: Sheet): number | null {
  return live?.traceAxisDeg ?? sheetAxisDeg(sheet);
}

/**
 * The turn a Rectangle draws at: the building's traced axis while Snap is on,
 * so a room box on a turned plan lies square to its walls; upright with Snap
 * off (F3), as a line is freed from the axis.
 */
export function rectangleTurnNow(live: DrawSession | null = session): number {
  return snapping ? rectangleTurnOf(live?.sheetAxis ?? undefined) : 0;
}

/** Trace's prompt in the command bar, step by step. */
export function traceHint(pending: number): string {
  const axisKnown = (session?.sheetAxis ?? traceStartAxis) != null || session?.traceAxisDeg != null;
  if (pending === 0) {
    return axisKnown ? "Trace: set a corner of the building" : "Trace: set a corner at one end of the building's longest side";
  }
  if (pending === 1 && !axisKnown) {
    return "Set the other end of that side. The rest of the outline squares to it";
  }
  return pending < 3 ? "Set the next corner" : "Set the next corner, or the first corner to close";
}

/** The cursor dropped onto the axis line. */
export function onAxis(axis: SnapAxis, cursor: Point): Point {
  const dx = Math.cos(axis.angleRad);
  const dy = Math.sin(axis.angleRad);
  const t = (cursor.xIn - axis.from.xIn) * dx + (cursor.yIn - axis.from.yIn) * dy;
  return { xIn: axis.from.xIn + dx * t, yIn: axis.from.yIn + dy * t };
}

/** The tools that draw straight segments from point to point: polar guides and Shift's lock start from their last point. */
const SEGMENT_TOOLS: ReadonlySet<string> = new Set(["line", "divider", "matchline", "wall", "arrow", "polyline", "polygon", "pathway"]);

export function resolveDrawPoint(input: {
  cursor: Point;
  sheet: Sheet;
  devices: readonly Device[];
  zoom: number;
  shift: boolean;
  /** The pointer drawing it. With none (a key let go), a mouse. */
  press?: SquarePress;
}): { point: Point; snap: SnapHit | null } {
  const live = session;
  const from = live?.points[live.points.length - 1] ?? null;
  const segmentTool = SEGMENT_TOOLS.has(live?.tool ?? "") || threePointSide(live);
  // Axis first: Shift locks to 15° steps; without it, a segment within 5° of
  // square locks square. Only snaps on that axis count, so a room stays square.
  // Tracing with no building axis yet, the first edge is free: it sets the axis.
  if (live) {
    live.sheetAxis = sheetAxisDeg(input.sheet);
    live.square = null;
  }
  const axisDeg = liveAxis(live, input.sheet);
  const ortho = orthoNow(input.shift);
  const freeFirstEdge = traceMode && live?.tool === "polygon" && axisDeg === null && !ortho;
  if (traceMode) {
    warmEdgeField(input.sheet);
  }
  // Line up's clicks hop between the outline and the photo: no squaring between them.
  // A sliding tangent start has no fixed corner to square from.
  const sliding = Boolean(live?.tangentStart && live.points.length === 1);
  // With Snap off and Ortho off nothing pulls: a line 3 degrees off square draws as drawn (broken-feel audit,
  // 2026-11-12: the near-square lock had no way out). Ortho and Shift still hold square.
  const axis = segmentTool && from && !freeFirstEdge && !matchPick && !sliding && (ortho || snapping) ? segmentAxis(from, input.cursor, ortho, axisDeg, heldStepDeg()) : null;
  // A Pathway point pressed on a Device lands on its middle, and the route serves it.
  const device = live?.tool === "pathway" ? deviceUnder(input.sheet, input.devices, input.cursor) : null;
  if (live && device) {
    noteSnap(null, false);
    dropTrack();
    live.cursor = device;
    live.shift = input.shift;
    live.snap = { kind: "center", point: device, distance: distance(device, input.cursor) };
    return { point: device, snap: live.snap };
  }
  // Drafting prefers drawn geometry; a Wall never bends toward a Device.
  const deviceSnap = live?.tool === "wall" || live?.tool === "divider" ? "none" : "last";
  // A single snap typed or picked for this point counts even with running snaps off (snap-override.ts).
  const snap = snapping || snapOverride()
    ? snapPoint({
        cursor: input.cursor,
        sheet: input.sheet,
        devices: input.devices,
        from,
        zoom: input.zoom,
        // AutoCAD: an object snap wins over Ortho, anywhere it is.
        axis: ortho ? null : axis,
        deviceSnap,
        deferTangent: !from && TANGENT_TOOLS.has(live?.tool ?? ""),
      })
    : null;
  // Object snap tracking (F11) and polar tracking (F10), after the snaps: tracking-ui.ts.
  const trackBase = segmentTool && !freeFirstEdge && !sliding ? from : null;
  if (segmentTool && live && live.points.length >= 2) noteLastLine(live.points[live.points.length - 2]!, live.points[live.points.length - 1]!);
  noteSnap(snap, snapping && !matchPick, { cursor: input.cursor, sheet: input.sheet, devices: input.devices, zoom: input.zoom, base: trackBase, deviceSnap });
  const guided =
    snap || matchPick || (ortho && axis)
      ? null
      : trackPoint({
          cursor: input.cursor,
          sheet: input.sheet,
          devices: input.devices,
          zoom: input.zoom,
          // Polar guides run from the last point of a segment tool only, the way Shift's steps do.
          base: trackBase,
          axis,
          deviceSnap,
          snapOn: snapping,
          baseDeg: axisDeg,
        });
  let point = snap?.point ?? input.cursor;
  let hit = snap;
  // Off-axis, the corners already placed in this run still pull like endpoints, before any guide.
  const aperture = apertureInches(input.zoom);
  const corner = !snap && !axis && snapping && live && live.points.length >= 2 ? live.points.slice(0, -1).find((p) => distance(p, input.cursor) <= aperture) : undefined;
  if (corner) {
    point = corner;
    hit = { kind: "endpoint", point: corner, distance: distance(corner, input.cursor) };
  } else if (guided) {
    point = guided.point;
  } else if (!snap && axis) {
    point = onAxis(axis, input.cursor);
    // AutoCAD's object tracking: line up square with a corner already placed,
    // so the last Wall of a room comes back to the first corner exactly.
    const track = snapping ? trackOnAxis(axis, live?.points ?? [], input.cursor, input.zoom) : null;
    if (track) {
      point = track;
      // Landing on a corner of this run (closing the room) is an endpoint.
      const corner = (live?.points ?? []).some((p) => samePoint(p, track, 1e-6));
      hit = { kind: corner ? "endpoint" : "perpendicular", point: track, distance: distance(track, input.cursor) };
    } else if (!traceMode && lockedStep(input.cursor)) {
      // Steps along guides: the locked segment is measured as a polar guide, so its length steps too.
      point = lockedStep(input.cursor)!;
    } else if (traceMode && snapping) {
      // Trace: the corner lands on the photo's edge across this side, still on the axis.
      warmEdgeField(input.sheet);
      const edge = edgeSnap(input.sheet, point, axis.angleRad, apertureInches(input.zoom));
      if (edge) {
        point = edge;
        hit = { kind: "nearest", point: edge, distance: distance(edge, input.cursor) };
      }
    }
  }
  if (live && sliding && snapping) {
    const onCircle = () => snapPoint({ cursor: input.cursor, sheet: input.sheet, devices: [], zoom: input.zoom, deferTangent: true, deviceSnap: "none" });
    const settled = settleTangentLine(live.tangentStart!, point, hit, onCircle);
    if (settled) {
      live.points[0] = settled.first;
      point = settled.point;
      hit = settled.hit;
    }
  }
  // Survey's Shift on a Rectangle or an Ellipse: a true square or circle.
  if (input.shift && from && live && squaresWithShift(live)) {
    point = squareBoxEnd(from, point);
    hit = null;
  }
  // Near enough to a square or circle, it settles on one, and lets go as the drag goes on (KAL-1061).
  // A point already on our work (a snap, a guide) stays there.
  else if (!hit && !guided && from && live && snapping && !input.press?.free && drawsBox(live)) {
    const settled = settleDrawnSquare(from, point, live.tool === "rectangle" ? rectangleTurnNow(live) : 0, input.zoom, input.press?.coarse ?? false);
    point = settled.point;
    live.square = settled.square;
  }
  // A Plot pull (a corner of this run, the photo's edge) took the point off the guide.
  const shown = lastTrack();
  if (shown && !samePoint(shown.point, point, 1e-9)) dropTrack();
  if (live) {
    live.cursor = point;
    live.shift = input.shift;
    live.snap = hit;
  }
  return { point, snap: hit };
}

/** The tools drawn as a box from corner to corner that Shift holds square, as in Survey. */
function squaresWithShift(live: DrawSession): boolean {
  return drawsBox(live) && !(live.tool === "rectangle" && rectangleTurnNow(live));
}

/** A Rectangle, an Ellipse or a Cloud with its first corner set and its far one under the pointer. */
function drawsBox(live: DrawSession): boolean {
  if (live.points.length !== 1) return false;
  if (live.tool === "circle") return live.circle === "box";
  return live.tool === "cloud" || (live.tool === "rectangle" && !rectangleByThree(live.tool));
}

/** The middle of the Device glyph under the pointer on this Sheet, if any. */
function deviceUnder(sheet: Sheet, devices: readonly Device[], cursor: Point): Point | null {
  for (let i = devices.length - 1; i >= 0; i -= 1) {
    const device = devices[i]!;
    const at = device.placement;
    if (at.kind !== "placed" || at.sheetId !== sheet.id || isDeviceHidden(sheet.layerStates, device)) continue;
    if (Math.abs(cursor.xIn - at.xIn) <= at.widthIn / 2 && Math.abs(cursor.yIn - at.yIn) <= at.heightIn / 2) return { xIn: at.xIn, yIn: at.yIn };
  }
  return null;
}

/**
 * The point on the axis square with one of `points` (the foot of the
 * perpendicular from it), when that is within the snap aperture of the cursor.
 */
function trackOnAxis(axis: SnapAxis, points: readonly Point[], cursor: Point, zoom: number): Point | null {
  const aperture = apertureInches(zoom);
  let best: Point | null = null;
  let bestDistance = Infinity;
  for (const corner of points.slice(0, -1)) {
    const foot = onAxis(axis, corner);
    const d = distance(foot, cursor);
    if (d <= aperture && d < bestDistance && distance(foot, axis.from) >= MIN_SEGMENT_IN) {
      best = foot;
      bestDistance = d;
    }
  }
  return best;
}

export function addDrawPoint(point: Point): DrawCommit | "pending" | "close-polygon" | null {
  if (!session) {
    return null;
  }
  if (TANGENT_TOOLS.has(session.tool) && session.points.length <= 1) {
    // The first click may be a deferred tangent; the second has settled it already.
    session.tangentStart = session.points.length === 0 ? tangentStartOf(session.snap, point) : null;
  }
  const last = session.points[session.points.length - 1];
  // Line up may click the same spot twice: a corner already where it belongs.
  if (last && samePoint(last, point) && !matchPick) {
    return "pending";
  }
  if (session.tool === "wall" && session.points.length >= 3 && samePoint(session.points[0]!, point, 1e-6)) {
    // Back on the first corner closes the room, the way Polygon closes.
    session.points = [...session.points, point];
    return finishDraw() ?? "pending";
  }
  if (session.tool === "spline" && session.points.length >= 3 && samePoint(session.points[0]!, point, 0.12)) {
    // Back on the first point: AutoCAD's Close, a spline smooth all the way round.
    return finishDraw(true) ?? "pending";
  }
  // A 3-point Rectangle needs a height: a third click on the side's own line waits.
  if (rectangleByThree(session.tool) && session.points.length === 2 && Math.abs(signedHeight(session.points[0]!, session.points[1]!, point)) < MIN_SEGMENT_IN) {
    return "pending";
  }
  if (session.tool === "polygon" && session.points.length >= 3 && samePoint(session.points[0]!, point, 0.12)) {
    const commit = finishDraw();
    return commit ?? "pending";
  }
  if (session.tool === "pathway" && pathwayDraft.shape === "arc" && last) {
    // AutoCAD's PLINE Arc: a point it passes through, then its end.
    if (!session.arcThrough) {
      session.arcThrough = point;
      session.cursor = point;
      return "pending";
    }
    const arc = arcRoute(last, session.arcThrough, point);
    session.arcThrough = null;
    session.points = [...session.points, ...arc.slice(1)];
    session.cursor = point;
    return "pending";
  }
  if (session.tool === "polyline" && !matchPick) session.bulges = session.points.length === 0 ? [0] : [...placedBulges(session).slice(0, -1), polylineBulgeTo(session, point), 0];
  session.points = [...session.points, point];
  session.cursor = point;
  if (matchPick && session.tool === "polyline" && session.points.length >= 4) {
    return finishDraw();
  }
  if (traceMode && session.tool === "polygon" && session.points.length === 2 && session.sheetAxis == null && session.traceAxisDeg == null) {
    session.traceAxisDeg = axisFromEdge(session.points[0]!, point);
  }
  if (session.points.length >= neededPoints(session) && session.tool !== "polyline" && (session.tool !== "polygon" || regularNow(session))) {
    return finishDraw();
  }
  return "pending";
}

/** Survey's finish ticks (polyDraft.js): a Polygon's first and last points, a Polyline's last point. */
export function finishSpots(live: DrawSession | null): Point[] {
  if (!live || matchPick || regularNow(live)) return [];
  const first = live.points[0];
  const last = live.points[live.points.length - 1];
  if (live.tool === "polygon" && live.points.length >= 3) return [first!, last!];
  return live.tool === "polyline" && live.points.length >= 2 ? [last!] : [];
}

/** The tick's drawn radius on screen, which is also how close a press must land. */
export const FINISH_TICK_PX = 9.5;

function finishTicksSvg(live: DrawSession, zoom: number): string {
  const s = screenFloor(zoom, 1);
  return finishSpots(live)
    .map((point) => {
      const x = point.xIn * PX_PER_IN;
      const y = point.yIn * PX_PER_IN;
      return `<g ${sized({ x, y }, zoom)}><g class="finish-tick" transform="translate(${x} ${y}) scale(${s})"><circle r="${FINISH_TICK_PX}" /><path d="M-4.6 0.4 L-1.4 3.6 L4.8 -3.8" /></g></g>`;
    })
    .join("");
}

/** True while a mark is on its way: a point is down, or a drag is drawing it out. */
export function isDrafting(live: DrawSession | null = session): boolean {
  return Boolean(live && (live.points.length > 0 || live.drag));
}

export function finishDraw(closeSpline = false): DrawCommit | null {
  if (!session) {
    return null;
  }
  const pts = session.points;
  const stroke = session.stroke;
  const tool = session.tool;
  // The line just finished: a new one started at its end measures relative polar angles from it.
  if (SEGMENT_TOOLS.has(tool) && pts.length >= 2) noteLastLine(pts[pts.length - 2]!, pts[pts.length - 1]!);
  if (tool === "divider" && pts[0] && pts[1]) {
    const commit = { type: "drawZoneDivider" as const, a: pts[0], b: pts[1] };
    resetDrawSession();
    return commit;
  }
  if (tool === "matchline" && pts[0] && pts[1]) {
    const commit = { type: "drawMatchLine" as const, a: pts[0], b: pts[1] };
    resetDrawSession();
    return commit;
  }
  if (tool === "line" && pts[0] && pts[1]) {
    // A Line given a head is an Arrow (line-ends.ts).
    const heads = headsFor("line");
    const commit = heads.start || heads.end ? { type: "drawArrow" as const, a: pts[0], b: pts[1], stroke, heads } : { type: "drawLine" as const, a: pts[0], b: pts[1], stroke };
    resetDrawSession();
    return commit;
  }
  if (tool === "wall" && pts.length >= 2) {
    const closed = pts.length >= 4 && samePoint(pts[0]!, pts[pts.length - 1]!, 1e-6);
    // Null thickness is the default for the Sheet's scale; main.ts knows the Sheet.
    const commit = { type: "drawWalls" as const, points: closed ? pts.slice(0, -1) : pts, closed, thicknessIn: wallDraft.thicknessIn };
    resetDrawSession();
    return commit;
  }
  if (tool === "arrow" && pts[0] && pts[1]) {
    const commit = { type: "drawArrow" as const, a: pts[0], b: pts[1], stroke, heads: headsFor("arrow") };
    resetDrawSession();
    return commit;
  }
  if (tool === "pathway" && pts.length >= 2) {
    // A hand-drawn route is fit and smoothed (Takeoff's fitCurve) before it is kept.
    const commit = { type: "drawPathway" as const, points: pathwayDraft.shape === "freehand" ? freehandRoute(pts) : pts };
    resetDrawSession();
    return commit;
  }
  if (tool === "polyline" && matchPick) {
    const items = matchPick;
    matchPick = null;
    resetDrawSession();
    return pts.length >= 4 ? { type: "matchPoints" as const, items, from: [pts[0]!, pts[2]!], to: [pts[1]!, pts[3]!] } : null;
  }
  if (polylineBends(tool) && pts.length >= 3) {
    const commit = { type: "drawSpline" as const, points: pts, method: "fit" as const, knots: "chord" as const, closed: false, stroke };
    resetDrawSession();
    return commit;
  }
  if (tool === "polyline" && pts.length >= 2) {
    const bulges = placedBulges(session);
    const commit = { type: "drawPolyline" as const, points: pts, stroke, ...(bulges.some((b) => b !== 0) ? { bulges } : {}) };
    resetDrawSession();
    return commit;
  }
  if (tool === "spline" && pts.length >= 2) {
    const commit = { type: "drawSpline" as const, points: pts, method: splineDraft.method, knots: splineDraft.knots, closed: closeSpline && pts.length >= 3, stroke };
    resetDrawSession();
    return commit;
  }
  if (regularNow(session) && pts.length >= 2) {
    const fit = polygonDraft.by === "circumscribed" ? "circumscribed" : "inscribed";
    const commit = { type: "drawPolygon" as const, points: regularPolygonPoints(pts[0]!, pts[1]!, polygonDraft.sides, fit), stroke };
    resetDrawSession();
    return commit;
  }
  if (rectangleByThree(tool)) {
    // Done with only the side placed draws nothing: the box has no height yet.
    if (pts.length < 3) return null;
    const box = threePointRectangle(pts[0]!, pts[1]!, pts[2]!);
    const turnDeg = rectangleTurnOf(box.sideDeg);
    const commit = { type: "drawRectangle" as const, a: box.a, b: box.b, stroke, ...(turnDeg ? { turnDeg } : {}) };
    resetDrawSession();
    return commit;
  }
  if (tool === "polygon" && pts.length >= 3) {
    const axis = traceMode ? session.traceAxisDeg : null;
    const commit = traceMode
      ? { type: "drawPolygon" as const, points: pts, stroke: TRACE_STROKE, ...(axis != null ? { traceAxisDeg: axis } : {}) }
      : { type: "drawPolygon" as const, points: pts, stroke };
    resetDrawSession();
    return commit;
  }
  if (tool === "rectangle" && pts[0] && pts[1]) {
    const turnDeg = rectangleTurnNow(session);
    const commit = { type: "drawRectangle" as const, a: pts[0], b: pts[1], stroke, ...(turnDeg ? { turnDeg } : {}) };
    resetDrawSession();
    return commit;
  }
  if (tool === "circle" && pts.length >= neededPoints(session)) {
    const commit = { type: "drawCircle" as const, construction: session.circle, points: pts, stroke };
    resetDrawSession();
    return commit;
  }
  if (tool === "arc" && pts.length >= 3) {
    const commit = { type: "drawArc" as const, construction: session.arc, points: pts, stroke };
    resetDrawSession();
    return commit;
  }
  // A Pen or Freehand with no stroke yet has nothing to finish: Done then just
  // leaves the tool, as it does for every other tool. Committing the empty
  // stroke raised "Pen needs a stroke" and kept the tool armed.
  if ((tool === "pen" || tool === "highlighter" || tool === "freehand") && pts.length < 2) {
    resetDrawSession();
    return null;
  }
  if (tool === "pen" || tool === "highlighter") {
    const shape = session.inkShape;
    const band = !shape && tool === "highlighter" ? planWordBand(session.sheetId, pts) : null;
    const commit = shape
      ? inkShapeCommit(shape, stroke)
      : band
        ? { type: "drawPen" as const, points: [band.a, band.b], stroke: { ...stroke, weightIn: band.weightIn } }
        : { type: "drawPen" as const, ...inkedStroke(tool, pts, stroke, lastZoom), stroke };
    resetDrawSession();
    return commit;
  }
  if (tool === "freehand") {
    const commit = { type: "drawFreehand" as const, points: pts, stroke };
    resetDrawSession();
    return commit;
  }
  if (tool === "cloud" && pts[0] && pts[1]) {
    const commit = { type: "drawCloud" as const, a: pts[0], b: pts[1], stroke };
    resetDrawSession();
    return commit;
  }
  if (tool === "text" && pts[0] && pts[1]) {
    const commit = { type: "drawText" as const, a: pts[0], b: pts[1], stroke };
    resetDrawSession();
    return commit;
  }
  if (tool === "view" && pts[0] && pts[1]) {
    const commit = { type: "drawView" as const, a: pts[0], b: pts[1] };
    resetDrawSession();
    return commit;
  }
  if (tool === "callout" && pts[0] && pts[1]) {
    const commit = { type: "drawCallout" as const, tip: pts[0], ...calloutBoxAt(pts[0], pts[1]), stroke, ...calloutHeadNow() };
    resetDrawSession();
    return commit;
  }
  return null;
}

/**
 * Drag-out drawing, spec 4.4. Version 1 made Line and Arrow click-click, so a
 * natural drag left a stray segment (AUDIT SH-4) and a double click drew a
 * zero-length line (SH-5). This is the same session, driven by one gesture.
 *
 * The caller binds pointermove, pointerup and pointercancel to `window` and
 * filters on `pointerId`, so the drag survives leaving the paper and the
 * viewport. Click-click still works: it is the path that never opens a drag.
 */
export function isDragOutTool(tool: DeskTool): tool is DragOutTool {
  // Wall is not one: Rayon's Wall keeps going, corner after corner, like Polyline.
  return tool === "line" || tool === "divider" || tool === "matchline" || tool === "arrow" || tool === "rectangle" || tool === "view" || tool === "cloud" || tool === "text" || tool === "callout" || tool === "circle";
}

/**
 * True when the armed tool is drawn by one drag, so `bindDrawGestures` owns the
 * gesture and version 1's click-per-point path must stand down. A three-point
 * Circle still needs three clicks, and so do Polyline, Polygon and Arc.
 */
export function drawsByDragOut(tool: DeskTool, circle: CircleConstruction = "radius"): boolean {
  return isDragOutTool(tool) && !(tool === "circle" && circle === "3point") && !rectangleByThree(tool);
}

export function currentDragOut(): { pointerId: number; start: Point; current: Point } | null {
  const drag = session?.drag;
  return drag ? { pointerId: drag.pointerId, start: drag.start, current: drag.current } : null;
}

export function beginDragOut(input: { pointerId: number; point: Point }): boolean {
  if (!session || !isDragOutTool(session.tool) || neededPoints(session) !== 2) {
    return false;
  }
  // A click already left the first point waiting (Rayon's click, click): this
  // press is the second point, so the span runs from the waiting point.
  const waiting = session.points.length === 1 ? session.points[0]! : null;
  const start = waiting ?? input.point;
  // A first press that snapped Tangent starts a sliding tangent (draw-tangent.ts); the second keeps it.
  if (!waiting && TANGENT_TOOLS.has(session.tool)) session.tangentStart = tangentStartOf(session.snap, input.point);
  session.drag = { pointerId: input.pointerId, start, current: input.point };
  session.points = [start];
  session.cursor = input.point;
  return true;
}

/** True when a click has set the first point (or, for a three-point Circle or Rectangle, two) and the last is still to come. */
export function hasWaitingPoint(): boolean {
  return Boolean(session && !session.drag && session.points.length >= 1 && session.points.length < neededPoints(session) && isDragOutTool(session.tool));
}

export function updateDragOut(input: { pointerId: number; point: Point }): boolean {
  const drag = session?.drag;
  if (!session || !drag || drag.pointerId !== input.pointerId) {
    return false;
  }
  drag.current = input.point;
  session.cursor = input.point;
  return true;
}

/** Spec 4.4.4 -- a canceled gesture never commits. */
export function cancelDragOut(): boolean {
  if (!session || (!session.drag && session.points.length === 0)) {
    return false;
  }
  session.drag = null;
  session.points = [];
  session.cursor = null;
  session.snap = null;
  session.square = null;
  // The polar guide from the dropped start stayed painted until the pointer moved.
  clearTracking();
  dropTrack();
  return true;
}

/**
 * Spec 4.4.3 and 4.4.6. The session's drag is nulled synchronously and first,
 * or a queued pointer event re-enters past the guard and commits twice. Below
 * the gate this returns null and leaves the tool armed: silence, not a
 * complaint.
 */
export function commitDragOut(input: { pointerId: number; point: Point; zoom: number }): DrawCommit | null {
  const live = session;
  const drag = live?.drag ?? null;
  if (!live || !drag || drag.pointerId !== input.pointerId) {
    return null;
  }
  live.drag = null;
  if (!isDragOutTool(live.tool)) {
    return null;
  }
  const passes = dragOutPassesGate({ tool: live.tool, zoom: input.zoom, start: drag.start, current: input.point });
  if (!passes) {
    // Rayon draws by click, click: a press with no drag sets the first point and
    // waits, so the next click, or a typed distance, finishes the span.
    live.points = [drag.start];
    live.cursor = input.point;
    return null;
  }
  // A sliding tangent start has settled on the Circle as the pointer moved.
  const first = live.tangentStart ? (live.points[0] ?? drag.start) : drag.start;
  live.points = [first, input.point];
  live.cursor = input.point;
  return finishDraw();
}

/**
 * A run tool's draft with enough points to stand alone (a Polyline's two, a
 * Polygon's three), finished as Enter would finish it. AutoCAD keeps what LINE
 * or PLINE has placed when the command ends by any road, so Esc, a change of
 * tool and a change of Sheet all call this. Null when nothing stands yet.
 */
export function finishStandingRun(): DrawCommit | null {
  const live = session;
  const tool: string = live?.tool ?? "";
  const least = tool === "polygon" ? 3 : tool === "polyline" || tool === "wall" || tool === "pathway" || tool === "spline" ? 2 : Infinity;
  if (!live || live.drag || isMatchMode() || streamsNow(tool) || live.points.length < least) {
    return null;
  }
  return finishDraw();
}

/** A new construction for the armed tool (Rectangle by 3 points, a regular Polygon): what was placed goes, the tool stays armed. */
export function clearDrawPoints(): void {
  if (session) {
    session.points = [];
    session.cursor = null;
    session.snap = null;
    session.drag = null;
  }
  dropTrack();
  clearTracking();
}

export function cancelDraw(): boolean {
  if (!session || session.points.length === 0) {
    resetDrawSession();
    return false;
  }
  // The points go; the tool stays armed with an empty draft, so the next press
  // starts a new one. Putting the tool down is the next Esc's job.
  const { sheetId, tool, circle, arc, stroke } = session;
  resetDrawSession();
  dropTrack();
  session = { sheetId, tool, points: [], cursor: null, shift: false, snap: null, circle, arc, stroke, drag: null };
  return true;
}

export function shapeMidpoint(shape: Shape): Point | null {
  const geom = shape.geom;
  if (geom.kind !== "line" && geom.kind !== "arrow") {
    return null;
  }
  if (geom.mid) {
    return geom.mid;
  }
  return { xIn: (geom.a.xIn + geom.b.xIn) / 2, yIn: (geom.a.yIn + geom.b.yIn) / 2 };
}

export function lineEndpoints(shape: Shape): { a: Point; b: Point } | null {
  if (shape.geom.kind !== "line" && shape.geom.kind !== "arrow") {
    return null;
  }
  return { a: shape.geom.a, b: shape.geom.b };
}

export function appendStreamPoint(point: InkSample): void {
  if (!session || (session.tool !== "pen" && session.tool !== "highlighter" && session.tool !== "freehand" && !(session.tool === "pathway" && pathwayDraft.shape === "freehand"))) {
    return;
  }
  // Dragging on after the stroke became a shape sizes and turns it.
  if (session.inkHeld) {
    session.inkShape = dragInkShape(session.inkHeld.shape, session.inkHeld.grab, point);
    session.cursor = point;
    return;
  }
  const last = session.points[session.points.length - 1];
  if (last && samePoint(last, point, 0.02)) {
    session.cursor = point;
    return;
  }
  session.points = [...session.points, point];
  session.cursor = point;
}

/**
 * Hold to shape (ink-shape.ts): the Pen rested, so a stroke that reads as a
 * shape becomes it. True when it did, so the desk draws it again.
 */
export function holdPenStroke(zoom: number): boolean {
  if (!session || (session.tool !== "pen" && session.tool !== "highlighter") || session.inkShape || session.points.length < 2) return false;
  const shape = inkShape(session.points, zoom);
  if (!shape) return false;
  session.inkShape = shape;
  session.inkHeld = { shape, grab: session.cursor ?? session.points[session.points.length - 1]! };
  return true;
}

/** A Highlighter stroke over the plan's own words, as the clean band over them (word-highlight.ts); null when it isn't. */
function planWordBand(sheetId: string, points: readonly Point[]): WordBand | null {
  if (!lastSheet || lastSheet.id !== sheetId) return null;
  const words = planTextNow(lastSheet);
  return words && words.length > 0 ? wordHighlight(points, words) : null;
}

/** The held Pen stroke kept as the Annotation it became, in the Pen's own stroke. */
function inkShapeCommit(shape: InkShape, stroke: StrokeStyle): DrawCommit {
  const mark = inkMark(shape);
  if (mark.kind === "line") return { type: "drawLine", a: mark.a, b: mark.b, stroke };
  if (mark.kind === "arrow") return { type: "drawArrow", a: mark.a, b: mark.b, stroke, heads: headsFor("arrow") };
  if (mark.kind === "polygon") return { type: "drawPolygon", points: mark.points, stroke, sketched: true };
  if (mark.kind === "circle") return { type: "drawCircle", construction: "radius", points: [mark.center, mark.rim], stroke, sketched: true };
  const turn = mark.turnDeg ? { turnDeg: mark.turnDeg } : {};
  if (mark.kind === "ellipse") return { type: "drawCircle", construction: "box", points: [mark.a, mark.b], stroke, ...turn, sketched: true };
  return { type: "drawRectangle", a: mark.a, b: mark.b, stroke, ...turn, sketched: true };
}

export { geomSegments, DEFAULT_WEIGHT_IN };

function isCoarse(): boolean {
  return typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
}

/**
 * The invisible grab pad under each vertex, end and ghost grip, in screen px: 44 on
 * a finger, 20 on a mouse, shrunk to the gap between the two nearest grips so
 * the nearer grip always wins and the pads never swallow the Shape's own body
 * (Survey handleHitPad `neighborSpacingPageUnits`).
 */
function gripPadPx(handles: readonly Handle[], zoom: number): number {
  // Survey's mouse pad is the grabber plus 4 px a side and 20 at least (handleHitPad; rules section 7).
  const want = isCoarse() ? 44 : 20;
  const grips = handles.filter((handle) => !KIT_SHAPES.has(handle.shape));
  let gap = Infinity;
  for (let i = 0; i < grips.length; i += 1) {
    for (let j = i + 1; j < grips.length; j += 1) {
      const d = Math.hypot(grips[i]!.xIn - grips[j]!.xIn, grips[i]!.yIn - grips[j]!.yIn) * 96 * Math.max(zoom, 0.04);
      if (d > 0 && d < gap) gap = d;
    }
  }
  // Leave a stretch of bare stroke between neighboring pads for a press on the body.
  return Math.max(HANDLE_PX, Math.min(want, gap * 0.6));
}
