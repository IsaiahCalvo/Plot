import "../styles/symbols.css";
import { screenPxToUserUnits } from "../document/drawing-geometry.ts";
import type { Point } from "../document/geom.ts";
import type { Shape } from "../document/shapes.ts";
import { parseSymbolPath, symbolCorners, symbolMapper, type SymbolGeom } from "../document/symbols.ts";
import type { LibrarySymbol, SymbolPart } from "../library/types.ts";

/**
 * Library symbols on screen: the same paths the issued PDF prints
 * (src/document/print-symbols.ts), mapped to paper inches here so the line
 * keeps its paper weight at any size or turn. Paper fills are the paper's
 * white; ink fills are the stroke color.
 */

function n(value: number): string {
  return Number.isFinite(value) ? String(Math.round(value * 1000) / 1000) : "0";
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** One part's `d`, carried through `map` and scaled to user units. */
export function mappedPath(d: string, map: (x: number, y: number) => Point, px: number): string {
  const out: string[] = [];
  for (const cmd of parseSymbolPath(d)) {
    if (cmd.c === "Z") {
      out.push("Z");
      continue;
    }
    const pts: string[] = [];
    for (let i = 0; i + 1 < cmd.p.length; i += 2) {
      const p = map(cmd.p[i]!, cmd.p[i + 1]!);
      pts.push(`${n(p.xIn * px)} ${n(p.yIn * px)}`);
    }
    out.push(`${cmd.c}${pts.join(" ")}`);
  }
  return out.join("");
}

function partSvg(part: SymbolPart, d: string, color: string, width: number): string {
  const fill = part.fill === "ink" ? esc(color) : part.fill === "paper" ? "#ffffff" : "none";
  const cls = part.fill === "ink" ? "symbol-line is-ink" : part.fill === "paper" ? "symbol-line is-paper" : "symbol-line";
  const stroke = part.stroke ? `stroke="${esc(color)}" stroke-width="${n(width)}"` : `stroke="none"`;
  return `<path class="${cls}" d="${d}" fill="${fill}" ${stroke} />`;
}

/** The per-Shape parts `svgForShape` wraps: the drawing, and its whole footprint as the hit target. */
export function symbolShapeParts(shape: Shape, px: number, zoom: number, selected: boolean): { visible: string; extras: string } {
  const geom = shape.geom as SymbolGeom;
  const map = symbolMapper(geom);
  const width = Math.max(shape.stroke.weightIn * px, screenPxToUserUnits(zoom, selected ? 1.4 : 0.9));
  const ink = geom.parts.map((part) => partSvg(part, mappedPath(part.d, map, px), shape.stroke.color, width)).join("");
  const ring = symbolCorners(geom).map((p) => `${n(p.xIn * px)} ${n(p.yIn * px)}`);
  const foot = `M${ring.join(" L")} Z`;
  return {
    extras: `<path class="symbol-hit" d="${foot}" fill="transparent" stroke="transparent" style="stroke-width:calc(6 * var(--screen-px, 1px))" />`,
    visible: `<g class="symbol-ink" data-symbol-id="${esc(geom.symbolId)}">${ink}</g>`,
  };
}

/** A library symbol's white casing over a Color Underlay: every part outlined `width` wide in white. */
export function symbolCasingSvg(shape: Shape, px: number, width: number): string {
  const geom = shape.geom as SymbolGeom;
  const map = symbolMapper(geom);
  const paths = geom.parts.map((part) => `<path d="${mappedPath(part.d, map, px)}" />`).join("");
  return `<g class="plan-casing-plain" fill="none" stroke="#fff" stroke-width="${n(width)}" stroke-linejoin="round" stroke-linecap="round">${paths}</g>`;
}

/**
 * A card or drag-ghost preview: the drawing fitted into a `box` x `box`
 * viewBox with a margin, lines held at one CSS pixel.
 */
export function symbolPreviewSvg(symbol: Pick<LibrarySymbol, "w" | "h" | "parts">, className = "symbol-preview", margin = 0.06): string {
  const pad = Math.max(symbol.w, symbol.h) * margin;
  const view = `${n(-pad)} ${n(-pad)} ${n(symbol.w + pad * 2)} ${n(symbol.h + pad * 2)}`;
  const paths = symbol.parts
    .map((part) => {
      const fill = part.fill === "ink" ? "currentColor" : part.fill === "paper" ? "#ffffff" : "none";
      const stroke = part.stroke ? `stroke="currentColor"` : `stroke="none"`;
      return `<path d="${part.d}" fill="${fill}" ${stroke} vector-effect="non-scaling-stroke" />`;
    })
    .join("");
  return `<svg class="${className}" viewBox="${view}" preserveAspectRatio="${margin === 0 ? "none" : "xMidYMid meet"}" aria-hidden="true">${paths}</svg>`;
}
