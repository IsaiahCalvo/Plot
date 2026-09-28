import { DIMENSION_WEIGHT_IN, type DimensionGeom } from "../document/dimension.ts";
import { formatArea, formatDimensionLength, polygonAreaIn2, polygonCentroid, runLengthIn } from "../document/dimension-format.ts";
import type { Point } from "../document/geom.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { annotate, annotateModes, type AnnotateTool } from "./annotate-state.ts";
import { PX_PER_IN } from "./camera.ts";
import { crossSvg, pillSvg, px, segmentPillsSvg, snapGlyphSvg } from "./canvas-feedback.ts";
import { dimensionBodySvg, linkSquaresSvg, sheetScale } from "./dimension-svg.ts";
import { draftDimension } from "./dimension-draft.ts";

/**
 * What the two annotate commands paint while they run, in the draw overlay:
 * Rayon §6 — the blue `+` on picked points, the violet snap glyph, a dimension
 * with dotted extension lines while it is placed, purple squares on tied ends,
 * and for Measure a blue run or a tinted outline with its pill. None of it is
 * saved; the overlay is cleared on the next command.
 */

function n(value: number): string {
  return Number.isFinite(value) ? String(Math.round(value * 1000) / 1000) : "0";
}

function path(points: readonly Point[], closed: boolean): string {
  const d = points.map((p, i) => `${i === 0 ? "M" : "L"}${n(p.xIn * PX_PER_IN)} ${n(p.yIn * PX_PER_IN)}`).join(" ");
  return closed ? `${d} Z` : d;
}

function dimensionSvg(sheet: Sheet, zoom: number): string {
  const parts: string[] = [];
  const scale = sheetScale(sheet);
  const draft: DimensionGeom | null = draftDimension(annotate.cursor);
  if (annotate.step === "end" && annotate.a && annotate.cursor && !annotate.chainLine) {
    parts.push(`<path class="annot-rubber" stroke-width="${n(px(1, zoom))}" d="${path([annotate.a, annotate.cursor], false)}" />`);
    parts.push(segmentPillsSvg(annotate.a, annotate.cursor, zoom, scale));
  }
  if (draft) {
    parts.push(dimensionBodySvg({ geom: draft, color: "#131313", weightIn: DIMENSION_WEIGHT_IN, scale, zoom, dashedExtensions: true, cls: "annot-draft" }));
    parts.push(linkSquaresSvg([{ point: draft.a, link: draft.aLink }, { point: draft.b, link: draft.bLink }], zoom));
  }
  if (annotate.a) {
    parts.push(crossSvg(annotate.a, zoom));
  }
  return parts.join("");
}

/** The number Measure shows now: the run so far plus the leg to the cursor, or the closed area. */
export function measureReadout(sheet: Sheet): { text: string; points: Point[]; area: boolean } | null {
  const scale = sheetScale(sheet);
  if (annotate.done) {
    const pts = annotate.done.points;
    return annotate.done.kind === "area"
      ? { text: formatArea(polygonAreaIn2(pts), scale), points: pts, area: true }
      : { text: formatDimensionLength(runLengthIn(pts), scale, 1 / 8), points: pts, area: false };
  }
  const live = annotate.cursor ? [...annotate.points, annotate.cursor] : annotate.points;
  if (annotate.points.length === 0) {
    return null;
  }
  if (annotateModes.measure === "area") {
    return live.length >= 3 ? { text: formatArea(polygonAreaIn2(live), scale), points: live, area: true } : null;
  }
  return { text: `Total ${formatDimensionLength(runLengthIn(live), scale, 1 / 8)}`, points: live, area: false };
}

function measureSvg(sheet: Sheet, zoom: number): string {
  const parts: string[] = [];
  const read = measureReadout(sheet);
  const live = annotate.done ? annotate.done.points : annotate.cursor ? [...annotate.points, annotate.cursor] : annotate.points;
  const area = annotate.done ? annotate.done.kind === "area" : annotateModes.measure === "area";
  if (live.length >= 2) {
    parts.push(`<path class="${area ? "annot-area" : "annot-run"}" stroke-width="${n(px(1.5, zoom))}" d="${path(live, area && live.length >= 3)}" />`);
  }
  for (const point of annotate.done ? (annotate.done.kind === "area" ? [] : annotate.done.points) : annotate.points) {
    parts.push(crossSvg(point, zoom));
  }
  if (read) {
    const anchor = read.area ? polygonCentroid(read.points) : read.points[read.points.length - 1]!;
    const lift = read.area ? 0 : px(18, zoom);
    parts.push(pillSvg({ x: anchor.xIn * PX_PER_IN, y: anchor.yIn * PX_PER_IN - lift }, read.text.replace(/^Total /, ""), 0, zoom));
  }
  return parts.join("");
}

/** Paint the overlay for an annotate tool. `zoom` is screen px per paper px. */
export function paintAnnotateOverlay(overlay: SVGSVGElement, sheet: Sheet, tool: AnnotateTool, zoom: number): void {
  const view = viewportBoxInches(sheet);
  overlay.setAttribute("viewBox", `0 0 ${view.w * PX_PER_IN} ${view.h * PX_PER_IN}`);
  const body = tool === "dimension" ? dimensionSvg(sheet, zoom) : measureSvg(sheet, zoom);
  const snap = annotate.snap ? crossSvg(annotate.snap.point, zoom, 15) + snapGlyphSvg(annotate.snap, zoom) : "";
  overlay.innerHTML = body + snap;
}

