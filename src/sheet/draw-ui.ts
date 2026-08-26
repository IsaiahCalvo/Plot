import type { Device } from "../document/device.ts";
import { constrainSegmentTo15, samePoint, type Point } from "../document/geom.ts";
import { isLayerHidden } from "../document/layers.ts";
import type { PlotSelection, Sheet } from "../document/model.ts";
import { selectionItems } from "../document/select.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { snapPoint, type SnapHit } from "../document/snap.ts";
import { calloutAnchor, DEFAULT_ARROW_IN, DEFAULT_WEIGHT_IN, defaultStroke, geomSegments } from "../document/shapes.ts";
import { arcFromConstruction, circleFromConstruction, type ArcConstruction, type CircleConstruction, type Shape, type StrokeStyle } from "../document/shapes.ts";
import { cloudOutline } from "../document/cloud.ts";
import { PX_PER_IN } from "./camera.ts";

export type DrawTool =
  | "line"
  | "arrow"
  | "polyline"
  | "polygon"
  | "rectangle"
  | "circle"
  | "arc"
  | "pen"
  | "freehand"
  | "cloud"
  | "text"
  | "callout";
export type DeskTool = "select" | "erase" | "trim" | DrawTool;

export const DRAW_TOOLS: readonly DrawTool[] = [
  "line",
  "arrow",
  "polyline",
  "polygon",
  "rectangle",
  "circle",
  "arc",
  "pen",
  "freehand",
  "cloud",
  "text",
  "callout",
];

export const STREAM_TOOLS: readonly DrawTool[] = ["pen", "freehand"];
export const CLICK_DRAW_TOOLS: readonly DrawTool[] = [
  "line",
  "arrow",
  "polyline",
  "polygon",
  "rectangle",
  "circle",
  "arc",
  "cloud",
  "text",
  "callout",
];

export type DrawCommit =
  | { readonly type: "drawLine"; readonly a: Point; readonly b: Point; readonly stroke: StrokeStyle }
  | { readonly type: "drawArrow"; readonly a: Point; readonly b: Point; readonly stroke: StrokeStyle }
  | { readonly type: "drawPolyline"; readonly points: readonly Point[]; readonly stroke: StrokeStyle }
  | { readonly type: "drawPolygon"; readonly points: readonly Point[]; readonly stroke: StrokeStyle }
  | { readonly type: "drawRectangle"; readonly a: Point; readonly b: Point; readonly stroke: StrokeStyle }
  | { readonly type: "drawCircle"; readonly construction: CircleConstruction; readonly points: readonly Point[]; readonly stroke: StrokeStyle }
  | { readonly type: "drawArc"; readonly construction: ArcConstruction; readonly points: readonly Point[]; readonly stroke: StrokeStyle }
  | { readonly type: "drawPen"; readonly points: readonly Point[]; readonly stroke: StrokeStyle }
  | { readonly type: "drawFreehand"; readonly points: readonly Point[]; readonly stroke: StrokeStyle }
  | { readonly type: "drawCloud"; readonly a: Point; readonly b: Point; readonly stroke: StrokeStyle }
  | { readonly type: "drawText"; readonly a: Point; readonly b: Point; readonly stroke: StrokeStyle; readonly text?: string }
  | { readonly type: "drawCallout"; readonly tip: Point; readonly a: Point; readonly b: Point; readonly stroke: StrokeStyle; readonly text?: string };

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
};

let session: DrawSession | null = null;

export function currentDrawSession(): DrawSession | null {
  return session;
}

export function resetDrawSession(): void {
  session = null;
}

export function isDrawTool(tool: string): tool is DrawTool {
  return (DRAW_TOOLS as readonly string[]).includes(tool);
}

export function isStreamTool(tool: string): tool is "pen" | "freehand" {
  return (STREAM_TOOLS as readonly string[]).includes(tool);
}

export function isClickDrawTool(tool: string): boolean {
  return (CLICK_DRAW_TOOLS as readonly string[]).includes(tool);
}

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const DRAW_LABEL: { readonly [Tool in DrawTool]: string } = {
  line: "Line",
  arrow: "Arrow",
  polyline: "Polyline",
  polygon: "Polygon",
  rectangle: "Rectangle",
  circle: "Circle",
  arc: "Arc",
  pen: "Pen",
  freehand: "Freehand",
  cloud: "Cloud",
  text: "Text",
  callout: "Callout",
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
      ? `<label class="draw-construct" data-draw-construct="circle">Circle
          <select data-circle-construction>
            ${(["radius", "diameter", "2point", "3point"] as const)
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
        ${btn("circle", "Circle")}
        ${btn("arc", "Arc")}
        ${btn("pen", "Pen", "P")}
        ${btn("freehand", "Freehand")}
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

export function drawHint(tool: DeskTool, pending: number): string {
  if (tool === "line") {
    return pending ? "Line · Click the other end · Shift 15° · Esc cancels" : "Line · Click two points · Shift locks 15° · Esc cancels";
  }
  if (tool === "arrow") {
    return pending ? "Arrow · Click the tip · Shift 15° · Esc cancels" : "Arrow · Click two points · Shift locks 15°";
  }
  if (tool === "polyline") {
    return pending
      ? "Polyline · Click next vertex · Enter or double-click finishes · Esc cancels"
      : "Polyline · Click vertices · Enter finishes · Esc cancels";
  }
  if (tool === "polygon") {
    return pending
      ? "Polygon · Click next vertex · Click first point or Enter to close · Esc cancels"
      : "Polygon · Closed polyline · Click vertices · Esc cancels";
  }
  if (tool === "rectangle") {
    return pending ? "Rectangle · Click the opposite corner · Esc cancels" : "Rectangle · Click two corners";
  }
  if (tool === "circle") {
    return pending ? "Circle · Click the next construction point · Esc cancels" : "Circle · Pick a construction, then click in the Viewport";
  }
  if (tool === "arc") {
    return pending ? "Arc · Click the next construction point · Esc cancels" : "Arc · 3-point or center/start/end";
  }
  if (tool === "pen") {
    return pending ? "Pen · Drag to ink · Release finishes · Esc cancels" : "Pen · Press and drag to ink · Esc cancels";
  }
  if (tool === "freehand") {
    return pending ? "Freehand · Drag · Release fits cubics · Esc cancels" : "Freehand · Press and drag · Release fits a curve";
  }
  if (tool === "cloud") {
    return pending ? "Cloud · Click the opposite corner · Esc cancels" : "Cloud · Click two corners for a revision cloud";
  }
  if (tool === "text") {
    return pending ? "Text · Click the opposite corner · Esc cancels" : "Text · Click two corners, then type · Not a Note";
  }
  if (tool === "callout") {
    return pending ? "Callout · Next click · Esc cancels" : "Callout · Tip, then the text box · Not a Note";
  }
  return "";
}

function screenFloor(zoom: number, screenPx: number): number {
  return screenPx / Math.max(zoom, 0.04);
}

function strokeAttrs(stroke: StrokeStyle, px: number, zoom: number): string {
  const dash = stroke.dash.map((item) => item * px).join(" ");
  const width = Math.max(stroke.weightIn * px, screenFloor(zoom, 1.35));
  return `fill="none" stroke="${escapeAttr(stroke.color)}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ""}`;
}

function arrowHead(from: Point, to: Point, sizeIn: number, px: number, color: string, zoom: number): string {
  const angle = Math.atan2(to.yIn - from.yIn, to.xIn - from.xIn);
  const size = Math.max(sizeIn * px, screenFloor(zoom, 10));
  const x = to.xIn * px;
  const y = to.yIn * px;
  const left = { x: x - Math.cos(angle - 0.4) * size, y: y - Math.sin(angle - 0.4) * size };
  const right = { x: x - Math.cos(angle + 0.4) * size, y: y - Math.sin(angle + 0.4) * size };
  return `<polygon class="shape-head" points="${x},${y} ${left.x},${left.y} ${right.x},${right.y}" fill="${escapeAttr(color)}" />`;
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

export function svgForShape(shape: Shape, px: number, selected: boolean, zoom = 1): string {
  const geom = shape.geom;
  const attrs = `${strokeAttrs(shape.stroke, px, zoom)} class="shape-stroke" data-paper-weight="${shape.stroke.weightIn}"`;
  const hit = `fill="none" stroke="transparent" stroke-width="${Math.max(screenFloor(zoom, 14), shape.stroke.weightIn * px + 12)}" stroke-linecap="round" stroke-linejoin="round"`;
  let visible = "";
  let extras = "";
  if (geom.kind === "line" || geom.kind === "arrow") {
    const pts = geom.mid ? [geom.a, geom.mid, geom.b] : [geom.a, geom.b];
    const d = pathFromPoints(pts, px, false);
    visible = `<path ${attrs} d="${d}" />`;
    extras = `<path ${hit} d="${d}" />`;
    if (geom.kind === "arrow") {
      const last = pts[pts.length - 2];
      if (last && geom.heads.end) {
        extras += arrowHead(last, geom.b, geom.heads.sizeIn, px, shape.stroke.color, zoom);
      }
      if (geom.heads.start) {
        const next = pts[1] ?? geom.b;
        extras += arrowHead(next, geom.a, geom.heads.sizeIn, px, shape.stroke.color, zoom);
      }
    }
    if (selected) {
      const mid = geom.mid ?? { xIn: (geom.a.xIn + geom.b.xIn) / 2, yIn: (geom.a.yIn + geom.b.yIn) / 2 };
      extras += `<circle class="bend-handle" data-bend-handle="${escapeAttr(shape.id)}" cx="${mid.xIn * px}" cy="${mid.yIn * px}" r="${Math.max(7, screenFloor(zoom, 7))}" />`;
    }
  } else if (geom.kind === "polyline") {
    const d = pathFromPoints(geom.points, px, geom.closed);
    visible = `<path ${attrs} d="${d}" />`;
    extras = `<path ${hit} d="${d}" />`;
  } else if (geom.kind === "rectangle") {
    const x = Math.min(geom.a.xIn, geom.b.xIn) * px;
    const y = Math.min(geom.a.yIn, geom.b.yIn) * px;
    const w = Math.abs(geom.b.xIn - geom.a.xIn) * px;
    const h = Math.abs(geom.b.yIn - geom.a.yIn) * px;
    visible = `<rect ${attrs} x="${x}" y="${y}" width="${w}" height="${h}" />`;
    extras = `<rect ${hit} x="${x}" y="${y}" width="${w}" height="${h}" />`;
  } else if (geom.kind === "circle") {
    visible = `<circle ${attrs} cx="${geom.cx * px}" cy="${geom.cy * px}" r="${geom.r * px}" />`;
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
    visible = `<path ${attrs} d="${d}" />`;
    extras = `<path ${hit} d="${d}" />`;
  } else if (geom.kind === "curve") {
    const d = cubicPath(geom.cubics, px);
    visible = `<path ${attrs} d="${d}" />`;
    extras = `<path ${hit} d="${d}" />`;
  } else if (geom.kind === "cloud") {
    const d = pathFromPoints(cloudOutline(geom.a, geom.b), px, true);
    visible = `<path ${attrs} d="${d}" />`;
    extras = `<path ${hit} d="${d}" />`;
  } else if (geom.kind === "text" || geom.kind === "callout") {
    const x = geom.origin.xIn * px;
    const y = geom.origin.yIn * px;
    const w = geom.widthIn * px;
    const h = geom.heightIn * px;
    visible = `<rect ${attrs} x="${x}" y="${y}" width="${w}" height="${h}" />`;
    extras = `<rect ${hit} x="${x}" y="${y}" width="${w}" height="${h}" />`;
    if (geom.kind === "callout") {
      const anchor = calloutAnchor(geom);
      const leader = `M${geom.tip.xIn * px} ${geom.tip.yIn * px} L${anchor.xIn * px} ${anchor.yIn * px}`;
      extras += `<path ${hit} d="${leader}" />`;
      extras += `<path ${attrs} d="${leader}" />`;
      extras += arrowHead(anchor, geom.tip, DEFAULT_ARROW_IN, px, shape.stroke.color, zoom);
    }
  }
  return `<g class="shape-mark ${selected ? "is-selected" : ""}" data-shape-id="${escapeAttr(shape.id)}">${extras}${visible}</g>`;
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

export function renderShapeLayerHtml(input: {
  sheet: Sheet;
  selection: PlotSelection;
  pxPerIn: number;
  zoom?: number;
}): string {
  const selected = new Set(
    selectionItems(input.selection)
      .filter((item) => item.kind === "shape")
      .map((item) => item.id),
  );
  const view = viewportBoxInches(input.sheet);
  const zoom = input.zoom ?? 1;
  const marks = input.sheet.shapes
    .filter((shape) => !isLayerHidden(input.sheet.layerStates, shape.layerId))
    .map((shape) => svgForShape(shape, input.pxPerIn, selected.has(shape.id), zoom))
    .join("");
  return `<svg class="shape-layer" data-shape-layer viewBox="0 0 ${view.w * input.pxPerIn} ${view.h * input.pxPerIn}" aria-hidden="true">${marks}</svg>`;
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
      return `<div class="shape-text ${selected.has(shape.id) ? "is-selected" : ""}" data-text-shape="${escapeAttr(shape.id)}" style="left:${geom.origin.xIn * input.pxPerIn}px;top:${geom.origin.yIn * input.pxPerIn}px;width:${geom.widthIn * input.pxPerIn}px;height:${geom.heightIn * input.pxPerIn}px"><div class="shape-text-body">${escapeHtml(geom.text)}</div></div>`;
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

function neededPoints(session: DrawSession): number {
  if (session.tool === "polyline" || session.tool === "polygon" || session.tool === "pen" || session.tool === "freehand") {
    return Number.POSITIVE_INFINITY;
  }
  if (session.tool === "circle") {
    return session.circle === "3point" ? 3 : 2;
  }
  if (session.tool === "arc" || session.tool === "callout") {
    return 3;
  }
  return 2;
}

function previewPoints(session: DrawSession): Point[] {
  if (!session.cursor) {
    return session.points;
  }
  const last = session.points[session.points.length - 1];
  const next =
    last && (session.tool === "line" || session.tool === "arrow" || session.tool === "polyline" || session.tool === "polygon")
      ? constrainSegmentTo15(last, session.cursor, session.shift)
      : session.cursor;
  return [...session.points, next];
}

export function paintDrawOverlay(overlay: SVGSVGElement, sheet: Sheet, live: DrawSession | null, zoom = 1): void {
  const view = viewportBoxInches(sheet);
  overlay.setAttribute("viewBox", `0 0 ${view.w * PX_PER_IN} ${view.h * PX_PER_IN}`);
  overlay.replaceChildren();
  if (!live) {
    return;
  }
  const pts = previewPoints(live);
  const stroke = defaultStroke(live.stroke);
  if (pts.length >= 2) {
    const draft: Shape = {
      id: "draft",
      layerId: "layer-shapes",
      stroke,
      geom:
        live.tool === "rectangle" || live.tool === "cloud" || live.tool === "text"
          ? live.tool === "cloud"
            ? { kind: "cloud", a: pts[0]!, b: pts[1]! }
            : live.tool === "text"
              ? { kind: "text", origin: { xIn: Math.min(pts[0]!.xIn, pts[1]!.xIn), yIn: Math.min(pts[0]!.yIn, pts[1]!.yIn) }, widthIn: Math.abs(pts[1]!.xIn - pts[0]!.xIn) || 0.4, heightIn: Math.abs(pts[1]!.yIn - pts[0]!.yIn) || 0.3, text: "" }
              : { kind: "rectangle", a: pts[0]!, b: pts[1]! }
          : live.tool === "callout" && pts.length >= 2
            ? {
                kind: "callout",
                tip: pts[0]!,
                origin: {
                  xIn: Math.min(pts[1]!.xIn, (pts[2] ?? pts[1]!).xIn),
                  yIn: Math.min(pts[1]!.yIn, (pts[2] ?? pts[1]!).yIn),
                },
                widthIn: Math.abs((pts[2] ?? { xIn: pts[1]!.xIn + 2.4, yIn: pts[1]!.yIn }).xIn - pts[1]!.xIn) || 2.4,
                heightIn: Math.abs((pts[2] ?? { xIn: pts[1]!.xIn, yIn: pts[1]!.yIn + 0.85 }).yIn - pts[1]!.yIn) || 0.85,
                text: "",
              }
          : live.tool === "pen"
            ? { kind: "pen", points: pts }
            : live.tool === "freehand"
              ? { kind: "polyline", points: pts, closed: false }
          : live.tool === "circle" && pts.length >= neededPoints(live)
            ? circlePreview(live, pts)
            : live.tool === "arc" && pts.length >= 3
              ? arcPreview(live, pts)
              : live.tool === "polygon"
                ? { kind: "polyline", points: pts, closed: pts.length >= 3 }
                : live.tool === "arrow"
                  ? { kind: "arrow", a: pts[0]!, b: pts[pts.length - 1]!, mid: null, heads: { start: false, end: true, sizeIn: DEFAULT_ARROW_IN } }
                  : { kind: "polyline", points: pts, closed: false },
    };
    overlay.insertAdjacentHTML("beforeend", svgForShape(draft, PX_PER_IN, false, zoom));
  } else if (pts.length === 1) {
    overlay.insertAdjacentHTML(
      "beforeend",
      `<circle class="draw-start" cx="${pts[0]!.xIn * PX_PER_IN}" cy="${pts[0]!.yIn * PX_PER_IN}" r="${Math.max(4, 6 / Math.max(zoom, 0.04))}" />`,
    );
  }
  if (live.snap) {
    const x = live.snap.point.xIn * PX_PER_IN;
    const y = live.snap.point.yIn * PX_PER_IN;
    const size = Math.max(12, 14 / Math.max(zoom, 0.04));
    overlay.insertAdjacentHTML(
      "beforeend",
      `<g class="snap-mark" data-snap-kind="${live.snap.kind}">
        <rect x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}" transform="rotate(45 ${x} ${y})" />
        <text x="${x + size}" y="${y - size / 2}" font-size="${Math.max(11, 12 / Math.max(zoom, 0.04))}">${snapLabel(live.snap.kind)}</text>
      </g>`,
    );
  }
}

function circlePreview(live: DrawSession, pts: Point[]): Shape["geom"] {
  try {
    return circleFromConstruction(live.circle, pts);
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

function snapLabel(kind: SnapHit["kind"]): string {
  if (kind === "endpoint") {
    return "END";
  }
  if (kind === "midpoint") {
    return "MID";
  }
  if (kind === "center") {
    return "CEN";
  }
  if (kind === "intersection") {
    return "INT";
  }
  if (kind === "perpendicular") {
    return "PER";
  }
  return "NEA";
}

export function ensureDrawSession(input: {
  sheetId: string;
  tool: DrawTool;
  circle: CircleConstruction;
  arc: ArcConstruction;
  stroke: StrokeStyle;
}): DrawSession {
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
      stroke: input.stroke,
    };
  } else {
    session.circle = input.circle;
    session.arc = input.arc;
    session.stroke = input.stroke;
  }
  return session;
}

export function resolveDrawPoint(input: {
  cursor: Point;
  sheet: Sheet;
  devices: readonly Device[];
  zoom: number;
  shift: boolean;
}): { point: Point; snap: SnapHit | null } {
  const live = session;
  const from = live?.points[live.points.length - 1] ?? null;
  const snap = snapPoint({ cursor: input.cursor, sheet: input.sheet, devices: input.devices, from, zoom: input.zoom });
  let point = snap?.point ?? input.cursor;
  if (from && (live?.tool === "line" || live?.tool === "arrow" || live?.tool === "polyline" || live?.tool === "polygon")) {
    point = constrainSegmentTo15(from, point, input.shift);
  }
  if (live) {
    live.cursor = point;
    live.shift = input.shift;
    live.snap = snap;
  }
  return { point, snap };
}

export function addDrawPoint(point: Point): DrawCommit | "pending" | "close-polygon" | null {
  if (!session) {
    return null;
  }
  const last = session.points[session.points.length - 1];
  if (last && samePoint(last, point)) {
    if (session.tool === "line" || session.tool === "arrow" || session.tool === "rectangle") {
      session.points = [...session.points, point];
      return finishDraw();
    }
    return "pending";
  }
  if (session.tool === "polygon" && session.points.length >= 3 && samePoint(session.points[0]!, point, 0.12)) {
    const commit = finishDraw();
    return commit ?? "pending";
  }
  session.points = [...session.points, point];
  session.cursor = point;
  if (session.points.length >= neededPoints(session) && session.tool !== "polyline" && session.tool !== "polygon") {
    return finishDraw();
  }
  return "pending";
}

export function finishDraw(): DrawCommit | null {
  if (!session) {
    return null;
  }
  const pts = session.points;
  const stroke = session.stroke;
  const tool = session.tool;
  if (tool === "line" && pts[0] && pts[1]) {
    const commit = { type: "drawLine" as const, a: pts[0], b: pts[1], stroke };
    resetDrawSession();
    return commit;
  }
  if (tool === "arrow" && pts[0] && pts[1]) {
    const commit = { type: "drawArrow" as const, a: pts[0], b: pts[1], stroke };
    resetDrawSession();
    return commit;
  }
  if (tool === "polyline" && pts.length >= 2) {
    const commit = { type: "drawPolyline" as const, points: pts, stroke };
    resetDrawSession();
    return commit;
  }
  if (tool === "polygon" && pts.length >= 3) {
    const commit = { type: "drawPolygon" as const, points: pts, stroke };
    resetDrawSession();
    return commit;
  }
  if (tool === "rectangle" && pts[0] && pts[1]) {
    const commit = { type: "drawRectangle" as const, a: pts[0], b: pts[1], stroke };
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
  if (tool === "pen") {
    const commit = { type: "drawPen" as const, points: pts, stroke };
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
  if (tool === "callout" && pts[0] && pts[1] && pts[2]) {
    const commit = { type: "drawCallout" as const, tip: pts[0], a: pts[1], b: pts[2], stroke };
    resetDrawSession();
    return commit;
  }
  return null;
}

export function cancelDraw(): boolean {
  if (!session || session.points.length === 0) {
    resetDrawSession();
    return false;
  }
  resetDrawSession();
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

export function appendStreamPoint(point: Point): void {
  if (!session || (session.tool !== "pen" && session.tool !== "freehand")) {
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

export { geomSegments, DEFAULT_WEIGHT_IN };
