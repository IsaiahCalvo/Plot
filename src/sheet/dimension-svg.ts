import { DEFAULT_DIMENSION_STYLE, dimensionTextWidthIn, type DimensionGeom, type DimensionLink } from "../document/dimension.ts";
import { dimensionFigure, dimensionLabel, type DimensionArc } from "../document/dimension-figure.ts";
import { haloAttrs } from "./halo.ts";
import type { Point } from "../document/geom.ts";
import { pageScaleOf } from "../document/scale.ts";
import type { Sheet } from "../document/sheet.ts";
import type { Shape } from "../document/shapes.ts";
import { PX_PER_IN } from "./camera.ts";
import { px as screen } from "./canvas-feedback.ts";

/**
 * A Dimension on screen, painted from the same `dimensionLayout` the PDF reads,
 * so what prints is what he placed. Paper weights and paper text sizes, so the
 * camera scales it like the rest of the paper; only the link squares and the
 * hit target are screen-sized, like Rayon's.
 */

export const DIMENSION_FONT = "Arial, Helvetica, sans-serif";

function n(value: number): string {
  return Number.isFinite(value) ? String(Math.round(value * 1000) / 1000) : "0";
}

function at(point: Point): string {
  return `${n(point.xIn * PX_PER_IN)} ${n(point.yIn * PX_PER_IN)}`;
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** Paper inches per real inch for this Sheet, or null with no Drawing Scale. */
export function sheetScale(sheet: Sheet): number | null {
  const underlay = sheet.viewport.underlay;
  return underlay ? (pageScaleOf(underlay)?.paperInPerWorldIn ?? null) : null;
}

export function dimensionText(geom: DimensionGeom, scale: number | null): string {
  return dimensionLabel(geom, scale);
}

/** An arc as an SVG path; the page's y runs down, so a growing angle is SVG's sweep 1. */
function arcPath(arc: DimensionArc): string {
  const p0 = { xIn: arc.c.xIn + Math.cos(arc.startRad) * arc.r, yIn: arc.c.yIn + Math.sin(arc.startRad) * arc.r };
  const end = arc.startRad + arc.sweepRad;
  const p1 = { xIn: arc.c.xIn + Math.cos(end) * arc.r, yIn: arc.c.yIn + Math.sin(end) * arc.r };
  const r = n(arc.r * PX_PER_IN);
  if (arc.sweepRad >= Math.PI * 2 - 1e-6) {
    const mid = { xIn: 2 * arc.c.xIn - p0.xIn, yIn: 2 * arc.c.yIn - p0.yIn };
    return `M${at(p0)} A${r} ${r} 0 1 1 ${at(mid)} A${r} ${r} 0 1 1 ${at(p0)}`;
  }
  return `M${at(p0)} A${r} ${r} 0 ${arc.sweepRad > Math.PI ? 1 : 0} 1 ${at(p1)}`;
}

/** The strokes, ends and text of one Dimension as SVG, in the shape layer's px units. */
/**
 * The label's size on screen. Paper-true when that reads; zoomed out it never
 * drops under a floor, as CAD viewers do, and the floor grows with the Text
 * size picked (9 px at 8 pt, 7 px at least), so 6 pt and 14 pt still read
 * apart. With one 9 px floor every pick looked the same until zoomed in
 * (control sweep 6). The PDF keeps the paper-true size (print-dimensions.ts).
 */
export function dimensionLabelSize(textPt: number, zoom: number): number {
  const floorPx = Math.max(7, (9 * textPt) / DEFAULT_DIMENSION_STYLE.textPt);
  return Math.max((textPt / 72) * PX_PER_IN, screen(floorPx, zoom));
}

export function dimensionBodySvg(input: {
  geom: DimensionGeom;
  color: string;
  weightIn: number;
  scale: number | null;
  zoom: number;
  dashedExtensions?: boolean;
  cls?: string;
}): string {
  const { geom, color } = input;
  const text = dimensionText(geom, input.scale);
  const fig = dimensionFigure(geom, text);
  const width = Math.max(input.weightIn * PX_PER_IN, screen(1, input.zoom));
  const stroke = `fill="none" stroke="${esc(color)}" stroke-width="${n(width)}" stroke-linecap="butt"`;
  const extDash = input.dashedExtensions ? ` stroke-dasharray="${n(screen(2, input.zoom))} ${n(screen(3, input.zoom))}"` : "";
  const cls = `class="shape-stroke ${input.cls ?? ""}"`;
  const parts: string[] = fig.lines.map(([p, q]) => `<path ${cls} ${stroke} d="M${at(p)} L${at(q)}" />`);
  for (const arc of fig.arcs) {
    parts.push(`<path ${cls} ${stroke} d="${arcPath(arc)}" />`);
  }
  for (const ext of fig.ext) {
    parts.push(`<path ${cls} ${stroke}${extDash} d="M${at(ext[0])} L${at(ext[1])}" />`);
  }
  for (const mark of fig.marks) {
    if (mark.kind === "arrow") {
      parts.push(`<path class="shape-head" fill="${esc(color)}" d="M${at(mark.points[0])} L${at(mark.points[1])} L${at(mark.points[2])} Z" />`);
    } else if (mark.kind === "dot") {
      parts.push(`<circle class="shape-head" fill="${esc(color)}" cx="${n(mark.at.xIn * PX_PER_IN)}" cy="${n(mark.at.yIn * PX_PER_IN)}" r="${n(mark.r * PX_PER_IN)}" />`);
    } else {
      parts.push(`<path ${cls} fill="none" stroke="${esc(color)}" stroke-width="${n(width * 2)}" d="M${at(mark.from)} L${at(mark.to)}" />`);
    }
  }
  const tx = fig.textAt.xIn * PX_PER_IN;
  const ty = fig.textAt.yIn * PX_PER_IN;
  const size = dimensionLabelSize(geom.textPt, input.zoom);
  parts.push(
    `<text class="dim-text" x="${n(tx)}" y="${n(ty)}" font-family="${DIMENSION_FONT}" font-size="${n(size)}" text-anchor="${fig.textAnchor ?? "middle"}" fill="${esc(color)}" ${haloAttrs(size)} transform="rotate(${n(fig.textDeg)} ${n(tx)} ${n(ty)})">${esc(text)}</text>`,
  );
  return parts.join("");
}

/** Rayon's small purple squares on the ends that are tied to something. */
export function linkSquaresSvg(points: readonly { point: Point; link: DimensionLink | null }[], zoom: number): string {
  const size = screen(7, zoom);
  const w = screen(1.25, zoom);
  return points
    .filter((item) => item.link)
    .map(
      ({ point }) =>
        `<rect class="dim-link" x="${n(point.xIn * PX_PER_IN - size / 2)}" y="${n(point.yIn * PX_PER_IN - size / 2)}" width="${n(size)}" height="${n(size)}" stroke-width="${n(w)}" />`,
    )
    .join("");
}

/** One saved Dimension in the shape layer: its marks, a fat hit target, and link squares when picked. */
export function svgForDimension(input: { shape: Shape; sheet: Sheet; selected: boolean; zoom: number }): string {
  const { shape } = input;
  if (shape.geom.kind !== "dimension") {
    return "";
  }
  const geom = shape.geom;
  const scale = sheetScale(input.sheet);
  const hitW = screen(12, input.zoom);
  const text = dimensionText(geom, scale);
  const fig = dimensionFigure(geom, text);
  // The hit box is the label as drawn, so a label shown at its screen floor is as easy to click.
  const tall = dimensionLabelSize(geom.textPt, input.zoom);
  const half = (dimensionTextWidthIn(text, 72) / 2) * tall;
  // The box sits where the words do: off a leader they start or end at its point.
  const shift = fig.textAnchor === "start" ? half : fig.textAnchor === "end" ? -half : 0;
  const tx = fig.textAt.xIn * PX_PER_IN + shift;
  const ty = fig.textAt.yIn * PX_PER_IN;
  const segs = [...fig.lines, ...fig.ext].map(([p, q]) => `M${at(p)} L${at(q)}`).concat(fig.arcs.map(arcPath));
  const hit =
    `<path fill="none" stroke="transparent" stroke-width="${n(hitW)}" d="${segs.join(" ")}" />` +
    `<rect fill="transparent" x="${n(tx - half)}" y="${n(ty - tall)}" width="${n(half * 2)}" height="${n(tall * 1.2)}" transform="rotate(${n(fig.textDeg)} ${n(tx)} ${n(ty)})" />`;
  const body = dimensionBodySvg({ geom, color: shape.stroke.color, weightIn: shape.stroke.weightIn, scale, zoom: input.zoom });
  const links = input.selected ? linkSquaresSvg([{ point: geom.a, link: geom.aLink }, { point: geom.b, link: geom.bLink }], input.zoom) : "";
  return `<g class="shape-mark dimension-mark ${input.selected ? "is-selected" : ""}" data-shape-id="${esc(shape.id)}">${hit}${body}${links}</g>`;
}
