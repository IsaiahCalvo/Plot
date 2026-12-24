import { DIMENSION_WEIGHT_IN, type DimensionGeom } from "../document/dimension.ts";
import { polygonAreaIn2, polygonCentroid, runLengthIn } from "../document/dimension-format.ts";
import type { Point } from "../document/geom.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { annotate, annotateModes, type AnnotateTool } from "./annotate-state.ts";
import { PX_PER_IN } from "./camera.ts";
import { crossSvg, pillSvg, px, segmentPillsSvg, snapGlyphSvg } from "./canvas-feedback.ts";
import { dimensionBodySvg, linkSquaresSvg, sheetScale } from "./dimension-svg.ts";
import { draftDimension } from "./dimension-draft.ts";
import { kindOverlaySvg } from "./dimension-kinds.ts";
import { anglePoints, angleSvg, angleText, areaRunText, pickedLinesSvg, piecesSvg, quickReading, quickSvg, readArea, readLength } from "./measure-overlay.ts";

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
  if (annotateModes.kind !== "length") {
    parts.push(kindOverlaySvg(zoom));
    if (draft) {
      parts.push(dimensionBodySvg({ geom: draft, color: "#131313", weightIn: DIMENSION_WEIGHT_IN, scale, zoom, dashedExtensions: true, cls: "annot-draft" }));
    }
    return parts.join("");
  }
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

/**
 * The number Measure shows now: the run so far plus the leg to the cursor, the closed area or the
 * Area run's total, the angle, or Quick's width and height.
 */
export function measureReadout(sheet: Sheet): { text: string; points: Point[]; area: boolean; angle?: boolean } | null {
  const mode = annotateModes.measure;
  if (mode === "quick") {
    const quick = quickReading(sheet);
    return quick?.text ? { text: quick.text, points: [], area: false } : null;
  }
  if (mode === "angle") {
    const got = anglePoints();
    const text = angleText();
    return got && text ? { text, points: [got.v, got.a, got.b], area: false, angle: true } : null;
  }
  if (annotate.done) {
    const pts = annotate.done.points;
    if (annotate.done.kind === "area") {
      return { text: areaRunText(sheet, null) ?? readArea(sheet, polygonAreaIn2(pts)), points: pts, area: true };
    }
    return { text: readLength(sheet, runLengthIn(pts)), points: pts, area: false };
  }
  const live = annotate.cursor ? [...annotate.points, annotate.cursor] : annotate.points;
  if (mode === "area") {
    const run = areaRunText(sheet, live.length >= 3 && annotate.points.length > 0 ? live : null);
    if (annotate.points.length === 0) {
      const last = annotate.pieces[annotate.pieces.length - 1];
      return last ? { text: run ?? readArea(sheet, polygonAreaIn2(last.points)), points: [...last.points], area: true } : null;
    }
    return live.length >= 3 ? { text: run ?? readArea(sheet, polygonAreaIn2(live)), points: live, area: true } : null;
  }
  if (annotate.points.length === 0) {
    return null;
  }
  // A perimeter counts the side back to the first point from the third point on.
  const round = mode === "perimeter" && live.length >= 3 ? [...live, live[0]!] : live;
  return { text: `Total ${readLength(sheet, runLengthIn(round))}`, points: live, area: false };
}

function measureSvg(sheet: Sheet, zoom: number): string {
  const mode = annotateModes.measure;
  if (mode === "quick") {
    const quick = quickReading(sheet);
    return quick ? quickSvg(sheet, zoom, quick.sides) : "";
  }
  if (mode === "angle") {
    const got = anglePoints();
    const text = angleText();
    const parts = [pickedLinesSvg(zoom)];
    if (got && text) {
      parts.push(angleSvg(zoom, got, text));
    } else if (annotate.points[0] && annotate.cursor) {
      parts.push(`<path class="annot-run" stroke-width="${n(px(1.5, zoom))}" d="${path([annotate.points[0], annotate.cursor], false)}" />`);
    }
    for (const point of annotate.done ? [] : annotate.points) {
      parts.push(crossSvg(point, zoom));
    }
    return parts.join("");
  }
  const parts: string[] = [];
  const read = measureReadout(sheet);
  const area = mode === "area";
  const run = area && annotate.pieces.length > 0;
  const live = annotate.done ? annotate.done.points : annotate.cursor ? [...annotate.points, annotate.cursor] : annotate.points;
  if (area) {
    parts.push(piecesSvg(sheet, zoom));
  }
  // An Area run paints its finished pieces itself; the outline being drawn is the only live one.
  const drawLive = annotate.done ? !run : live.length >= 2 && annotate.points.length > 0;
  if (drawLive && live.length >= 2) {
    const cls = area ? (annotateModes.areaSign === "subtract" && !annotate.done ? "annot-area is-subtract" : "annot-area") : "annot-run";
    const dash = cls.includes("is-subtract") ? ` stroke-dasharray="${n(px(5, zoom))} ${n(px(3, zoom))}"` : "";
    parts.push(`<path class="${cls}" stroke-width="${n(px(1.5, zoom))}"${dash} d="${path(live, (area || (mode === "perimeter" && !annotate.done)) && live.length >= 3)}" />`);
  }
  for (const point of annotate.done ? (annotate.done.kind === "area" ? [] : annotate.done.points) : annotate.points) {
    parts.push(crossSvg(point, zoom));
  }
  // The pill names this outline; with a run going, each piece wears its own pill and the bar holds the total.
  const pillShown = read && !(run && (annotate.done || annotate.points.length === 0));
  if (read && pillShown) {
    const anchor = read.area ? polygonCentroid(read.points) : read.points[read.points.length - 1]!;
    const lift = read.area ? 0 : px(18, zoom);
    const text = run ? readArea(sheet, polygonAreaIn2(read.points)) : read.text.replace(/^Total /, "");
    parts.push(pillSvg({ x: anchor.xIn * PX_PER_IN, y: anchor.yIn * PX_PER_IN - lift }, text, 0, zoom));
  }
  return parts.join("");
}

/** Paint the overlay for an annotate tool. `zoom` is screen px per paper px. */
export function paintAnnotateOverlay(overlay: SVGSVGElement, sheet: Sheet, tool: AnnotateTool, zoom: number): void {
  const view = viewportBoxInches(sheet);
  overlay.setAttribute("viewBox", `0 0 ${view.w * PX_PER_IN} ${view.h * PX_PER_IN}`);
  overlay.innerHTML = annotateOverlayMarkup(sheet, tool, zoom);
}

/** The marks themselves, in the run's own inches times PX_PER_IN: plan inches, or paper inches for a run on the paper. */
export function annotateOverlayMarkup(sheet: Sheet, tool: AnnotateTool, zoom: number): string {
  const body = tool === "dimension" ? dimensionSvg(sheet, zoom) : measureSvg(sheet, zoom);
  const snap = annotate.snap ? crossSvg(annotate.snap.point, zoom, 15) + snapGlyphSvg(annotate.snap, zoom) : "";
  return body + snap;
}

