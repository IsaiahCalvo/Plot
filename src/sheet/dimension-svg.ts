import { dimensionEndMarks, dimensionLayout, dimensionTextWidthIn, type DimensionGeom, type DimensionLink } from "../document/dimension.ts";
import { haloAttrs } from "./halo.ts";
import { formatDimensionLength } from "../document/dimension-format.ts";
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
  return formatDimensionLength(dimensionLayout(geom).lengthIn, scale, geom.roundIn);
}

/** The strokes, ends and text of one Dimension as SVG, in the shape layer's px units. */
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
  const layout = dimensionLayout(geom);
  const width = Math.max(input.weightIn * PX_PER_IN, screen(1, input.zoom));
  const stroke = `fill="none" stroke="${esc(color)}" stroke-width="${n(width)}" stroke-linecap="butt"`;
  const extDash = input.dashedExtensions ? ` stroke-dasharray="${n(screen(2, input.zoom))} ${n(screen(3, input.zoom))}"` : "";
  const cls = `class="shape-stroke ${input.cls ?? ""}"`;
  const parts: string[] = [`<path ${cls} ${stroke} d="M${at(layout.lineA)} L${at(layout.lineB)}" />`];
  for (const ext of [layout.extA, layout.extB]) {
    if (ext) {
      parts.push(`<path ${cls} ${stroke}${extDash} d="M${at(ext[0])} L${at(ext[1])}" />`);
    }
  }
  for (const mark of dimensionEndMarks(layout, geom.ends)) {
    if (mark.kind === "arrow") {
      parts.push(`<path class="shape-head" fill="${esc(color)}" d="M${at(mark.points[0])} L${at(mark.points[1])} L${at(mark.points[2])} Z" />`);
    } else if (mark.kind === "dot") {
      parts.push(`<circle class="shape-head" fill="${esc(color)}" cx="${n(mark.at.xIn * PX_PER_IN)}" cy="${n(mark.at.yIn * PX_PER_IN)}" r="${n(mark.r * PX_PER_IN)}" />`);
    } else {
      parts.push(`<path ${cls} fill="none" stroke="${esc(color)}" stroke-width="${n(width * 2)}" d="M${at(mark.from)} L${at(mark.to)}" />`);
    }
  }
  const text = dimensionText(geom, input.scale);
  // On screen the label never drops under 9 px, as CAD viewers do; the PDF
  // keeps the paper-true size (print-dimensions.ts).
  const tx = layout.textAt.xIn * PX_PER_IN;
  const ty = layout.textAt.yIn * PX_PER_IN;
  parts.push(
    `<text class="dim-text" x="${n(tx)}" y="${n(ty)}" font-family="${DIMENSION_FONT}" font-size="${n(Math.max(layout.textSizeIn * PX_PER_IN, screen(9, input.zoom)))}" text-anchor="middle" fill="${esc(color)}" ${haloAttrs(Math.max(layout.textSizeIn * PX_PER_IN, screen(9, input.zoom)))} transform="rotate(${n(layout.textDeg)} ${n(tx)} ${n(ty)})">${esc(text)}</text>`,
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
  const layout = dimensionLayout(geom);
  const hitW = screen(12, input.zoom);
  const text = dimensionText(geom, scale);
  const half = (dimensionTextWidthIn(text, geom.textPt) / 2) * PX_PER_IN;
  const tall = layout.textSizeIn * PX_PER_IN;
  const tx = layout.textAt.xIn * PX_PER_IN;
  const ty = layout.textAt.yIn * PX_PER_IN;
  const segs = [`M${at(layout.lineA)} L${at(layout.lineB)}`, ...[layout.extA, layout.extB].filter(Boolean).map((e) => `M${at(e![0])} L${at(e![1])}`)];
  const hit =
    `<path fill="none" stroke="transparent" stroke-width="${n(hitW)}" d="${segs.join(" ")}" />` +
    `<rect fill="transparent" x="${n(tx - half)}" y="${n(ty - tall)}" width="${n(half * 2)}" height="${n(tall * 1.2)}" transform="rotate(${n(layout.textDeg)} ${n(tx)} ${n(ty)})" />`;
  const body = dimensionBodySvg({ geom, color: shape.stroke.color, weightIn: shape.stroke.weightIn, scale, zoom: input.zoom });
  const links = input.selected ? linkSquaresSvg([{ point: geom.a, link: geom.aLink }, { point: geom.b, link: geom.bLink }], input.zoom) : "";
  return `<g class="shape-mark dimension-mark ${input.selected ? "is-selected" : ""}" data-shape-id="${esc(shape.id)}">${hit}${body}${links}</g>`;
}
