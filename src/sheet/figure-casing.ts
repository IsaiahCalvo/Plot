import { FIGURE_BOX, figureElements } from "../document/print-figures.ts";
import type { SymbolKey, SymbolStyle } from "../document/plan-symbols.ts";
import type { FigSegment } from "../document/print-svg-path.ts";

/**
 * A Device glyph's white casing over a Color or Photo Underlay, as plain SVG
 * strokes laid under the glyph: every shape of the symbol in paper white, its
 * outline grown `casingIn` each side, round at the ends and corners. It is the
 * same casing the issued PDF prints (print-figures.ts `figureOperators`).
 *
 * The desk used to make it with four stacked CSS `drop-shadow` filters on
 * every glyph. A filter is drawn again on every tile and every zoom step, so a
 * job with 50 Devices over an aerial spent 14 times as long on each screen
 * tile while panning as the same job in Faded, which has no casing (Plot
 * smoothness pass, Nov 24). Strokes cost what the glyph itself costs.
 */
const cache = new Map<string, string>();

function pathData(segments: readonly FigSegment[]): string {
  const r = (v: number): string => String(Math.round(v * 1000) / 1000);
  return segments
    .map((seg) => (seg.kind === "Z" ? "Z" : seg.kind === "C" ? `C${r(seg.c1.x)} ${r(seg.c1.y)} ${r(seg.c2.x)} ${r(seg.c2.y)} ${r(seg.to.x)} ${r(seg.to.y)}` : `${seg.kind}${r(seg.to.x)} ${r(seg.to.y)}`))
    .join("");
}

/** The casing's shapes in the symbol's 24-unit box: each grown by `grow` units in all (half each side). */
export function figureCasingBody(key: SymbolKey, style: SymbolStyle, turnDeg: number, grow: number): string {
  const id = `${style}|${key}|${turnDeg}|${grow.toFixed(3)}`;
  const hit = cache.get(id);
  if (hit !== undefined) return hit;
  const body = figureElements(key, style, turnDeg)
    .filter(({ paint }) => paint.fill || paint.stroke)
    .map(({ segments, paint }) => `<path d="${pathData(segments)}" fill="${paint.fill ? "currentColor" : "none"}" stroke-width="${Math.round(((paint.stroke ? paint.width : 0) + grow) * 1000) / 1000}"/>`)
    .join("");
  cache.set(id, body);
  return body;
}

/**
 * The casing SVG for a glyph `widthIn` by `heightIn` on paper. `extra` is the
 * glyph's own attributes (its turn), so the casing turns with it.
 */
export function figureCasingSvg(key: SymbolKey, style: SymbolStyle, turnDeg: number, widthIn: number, heightIn: number, casingIn: number, extra = ""): string {
  const side = Math.min(widthIn, heightIn);
  if (!(side > 0) || !(casingIn > 0)) return "";
  // `figureOperators`: the casing grows `casingIn` each side, in the 24-unit box the glyph is drawn in.
  const grow = (casingIn * 2 * FIGURE_BOX) / side;
  return `<svg class="figure-case" viewBox="0 0 ${FIGURE_BOX} ${FIGURE_BOX}" overflow="visible" aria-hidden="true" ${extra}>${figureCasingBody(key, style, turnDeg, grow)}</svg>`;
}
