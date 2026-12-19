import "../styles/match-lines.css";
import { MATCH_LINE_TEXT_PT, matchLineLabels, matchLineText } from "../document/match-lines.ts";
import { boldWidthIn } from "../document/print-text.ts";
import type { Shape } from "../document/shapes.ts";
import { allSheets, type PlotLike } from "../document/sheet.ts";
import { haloAttrs } from "./halo.ts";

/**
 * A match line on the desk: the heavy dashed line at its paper weight, and
 * its labels from the same `matchLineLabels` the PDF prints
 * (print-match-lines.ts). A label naming a Sheet is a link: a click on it
 * opens that Sheet (match-line-panel.ts binds it).
 */

/** The Project's Sheet ids at the last paint, so a label knows its target still exists. */
let known: ReadonlySet<string> = new Set();

/** The desk calls this on each paint, before the Shapes are drawn. */
export function noteProjectSheets(document: PlotLike | null | undefined): void {
  if (!document) return;
  known = new Set(allSheets(document).map((sheet) => sheet.id));
}

export function matchTargetExists(sheetId: string | null): boolean {
  return Boolean(sheetId && known.has(sheetId));
}

function n(value: number): string {
  return Number.isFinite(value) ? String(Math.round(value * 1000) / 1000) : "0";
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/**
 * The per-Shape parts `svgForShape` wraps. `attrs` is the stroke as every
 * Shape paints it (weight, dash, color); `hit` is the fat transparent target.
 */
export function matchLineShapeParts(shape: Shape, px: number, attrs: string, hit: string): { visible: string; extras: string } {
  const geom = shape.geom;
  if (geom.kind !== "matchline") return { visible: "", extras: "" };
  const d = `M${n(geom.a.xIn * px)} ${n(geom.a.yIn * px)} L${n(geom.b.xIn * px)} ${n(geom.b.yIn * px)}`;
  const live = matchTargetExists(geom.targetSheetId);
  const text = matchLineText(geom.targetSheetId, matchTargetExists);
  const size = (MATCH_LINE_TEXT_PT / 72) * px;
  const width = boldWidthIn(text, MATCH_LINE_TEXT_PT) * px;
  const goto = live ? ` data-match-goto="${esc(geom.targetSheetId!)}"` : "";
  const labels = matchLineLabels(geom, text)
    .map((label) => {
      const x = label.at.xIn * px;
      const y = label.at.yIn * px;
      const turn = `transform="rotate(${n(label.angleDeg)} ${n(x)} ${n(y)})"`;
      // The hit box covers the words from cap height to just under the baseline.
      const box = `<rect class="match-line-hit" x="${n(x - width / 2)}" y="${n(y - size * 0.85)}" width="${n(width)}" height="${n(size * 1.1)}" ${turn} />`;
      const words = `<text class="match-line-text" x="${n(x)}" y="${n(y)}" font-size="${n(size)}" fill="${esc(shape.stroke.color)}" ${haloAttrs(size)} ${turn}>${esc(label.text)}</text>`;
      return `<g class="match-line-label${live ? " is-link" : ""}"${goto}>${box}${words}</g>`;
    })
    .join("");
  return {
    extras: `<path ${hit} d="${d}" />`,
    visible: `<path ${attrs} d="${d}" />${labels}`,
  };
}
