import type { Device } from "../document/device.ts";
import { constrainSegmentTo15, samePoint, type Point } from "../document/geom.ts";
import { isLayerHidden } from "../document/layers.ts";
import type { PlotSelection, Sheet } from "../document/model.ts";
import { selectionItems } from "../document/select.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { snapPoint, type SnapHit } from "../document/snap.ts";
import {
  arcFromConstruction,
  circleFromConstruction,
  DEFAULT_ARROW_IN,
  DEFAULT_WEIGHT_IN,
  defaultStroke,
  geomSegments,
  type ArcConstruction,
  type CircleConstruction,
  type Shape,
  type StrokeStyle,
} from "../document/shapes.ts";
import { PX_PER_IN } from "./camera.ts";

export type DrawTool = "line" | "arrow" | "polyline" | "polygon" | "rectangle" | "circle" | "arc";
export type DeskTool = "select" | "erase" | DrawTool;

export const DRAW_TOOLS: readonly DrawTool[] = [
  "line",
  "arrow",
  "polyline",
  "polygon",
  "rectangle",
  "circle",
  "arc",
];

export type DrawCommit =
  | { readonly type: "drawLine"; readonly a: Point; readonly b: Point; readonly stroke: StrokeStyle }
  | { readonly type: "drawArrow"; readonly a: Point; readonly b: Point; readonly stroke: StrokeStyle }
  | { readonly type: "drawPolyline"; readonly points: readonly Point[]; readonly stroke: StrokeStyle }
  | { readonly type: "drawPolygon"; readonly points: readonly Point[]; readonly stroke: StrokeStyle }
  | { readonly type: "drawRectangle"; readonly a: Point; readonly b: Point; readonly stroke: StrokeStyle }
  | { readonly type: "drawCircle"; readonly construction: CircleConstruction; readonly points: readonly Point[]; readonly stroke: StrokeStyle }
  | { readonly type: "drawArc"; readonly construction: ArcConstruction; readonly points: readonly Point[]; readonly stroke: StrokeStyle };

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

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function renderDrawToolsHtml(input: {
  tool: DeskTool;
  circle: CircleConstruction;
  arc: ArcConstruction;
  stroke: StrokeStyle;
}): string {
  const btn = (tool: DeskTool, label: string, key?: string) =>
    `<button type="button" class="${input.tool === tool ? "" : "secondary"}" data-desk-tool="${tool}" aria-pressed="${input.tool === tool ? "true" : "false"}">${label}${key ? ` <kbd>${key}</kbd>` : ""}</button>`;
  const constructions =
    input.tool === "circle"
      ? `<div class="draw-construct" data-draw-construct="circle">
          ${(["radius", "diameter", "2point", "3point"] as const)
            .map(
              (item) =>
                `<button type="button" class="${input.circle === item ? "" : "secondary"}" data-circle-construction="${item}" aria-pressed="${input.circle === item ? "true" : "false"}">${circleLabel(item)}</button>`,
            )
            .join("")}
        </div>`
      : input.tool === "arc"
        ? `<div class="draw-construct" data-draw-construct="arc">
            ${(["3point", "cse"] as const)
              .map(
                (item) =>
                  `<button type="button" class="${input.arc === item ? "" : "secondary"}" data-arc-construction="${item}" aria-pressed="${input.arc === item ? "true" : "false"}">${item === "cse" ? "Center / start / end" : "3-point"}</button>`,
              )
              .join("")}
          </div>`
        : "";
  const drawActive = isDrawTool(input.tool);
  return `
    <div class="draw-tools" data-draw-tools>
      ${btn("line", "Line", "L")}
      ${btn("arrow", "Arrow", "A")}
      ${btn("polyline", "Polyline")}
      ${btn("polygon", "Polygon")}
      ${btn("rectangle", "Rectangle")}
      ${btn("circle", "Circle")}
      ${btn("arc", "Arc")}
    </div>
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
    ${constructions}`;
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
  } else {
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
  }
  return `<g class="shape-mark ${selected ? "is-selected" : ""}" data-shape-id="${escapeAttr(shape.id)}">${extras}${visible}</g>`;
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

export function renderDrawOverlayHtml(): string {
  return `<svg class="draw-overlay" data-draw-overlay viewBox="0 0 1 1" aria-hidden="true"></svg>`;
}

function neededPoints(session: DrawSession): number {
  if (session.tool === "polyline" || session.tool === "polygon") {
    return Number.POSITIVE_INFINITY;
  }
  if (session.tool === "circle") {
    return session.circle === "3point" ? 3 : 2;
  }
  if (session.tool === "arc") {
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
        live.tool === "rectangle"
          ? { kind: "rectangle", a: pts[0]!, b: pts[1]! }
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

export { geomSegments, DEFAULT_WEIGHT_IN };
