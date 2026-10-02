import type { PlotDocument, Sheet } from "../document/model.ts";
import type { RiserItem, RiserTrace } from "../document/riser/riser-items.ts";
import { isRiserSheet, riserItemsForSheet } from "../document/riser/riser-sheets.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { rememberRiserDocument } from "./riser-trace.ts";

/**
 * A riser Sheet on the desk: the same items the Issue prints, as one SVG in
 * Viewport inches. A line or label that stands for cables carries its trace,
 * so hovering it says which Devices or which backbone it came from, and a
 * click on it selects those Devices.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const r = (value: number): string => String(Math.round(value * 1000) / 1000);

function traceAttrs(trace: RiserTrace | undefined): string {
  if (!trace) return "";
  if (trace.kind === "group") return ` data-riser-group="${esc(trace.key)}"`;
  if (trace.kind === "backbone") return ` data-riser-backbone="${esc(trace.id)}"`;
  return ` data-riser-closet="${esc(trace.id)}"`;
}

function itemSvg(item: RiserItem): string {
  const attrs = traceAttrs(item.trace);
  switch (item.kind) {
    case "line":
      return `<line class="rs-line${item.weight === "heavy" ? " is-heavy" : ""}"${attrs} x1="${r(item.x1)}" y1="${r(item.y1)}" x2="${r(item.x2)}" y2="${r(item.y2)}"/>`;
    case "box":
      return `<rect class="rs-box${item.dashed ? " is-dashed" : ""}"${attrs} x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}"/>`;
    case "tick":
      return `<ellipse class="rs-tick"${attrs} cx="${r(item.cx)}" cy="${r(item.cy)}" rx="0.045" ry="0.07"/>`;
    case "text":
      return `<text class="rs-text${item.bold ? " is-bold" : ""}"${attrs} x="${r(item.x)}" y="${r(item.y)}" font-size="${r(item.sizePt / 72)}" text-anchor="${item.anchor}">${esc(item.text)}</text>`;
  }
}

export function renderRiserSheetSvg(input: { document: PlotDocument; sheet: Sheet }): string {
  if (!isRiserSheet(input.sheet)) return "";
  rememberRiserDocument(input.document);
  const box = viewportBoxInches(input.sheet);
  const items = riserItemsForSheet(input.document, input.sheet);
  const empty = items.length === 0
    ? `<text class="rs-text" x="${r(box.w / 2)}" y="${r(box.h / 2)}" font-size="0.2" text-anchor="middle">Add a second closet in the Closets panel to draw the riser.</text>`
    : "";
  return `<svg class="riser-sheet" viewBox="0 0 ${r(box.w)} ${r(box.h)}" width="100%" height="100%" preserveAspectRatio="none" aria-label="${esc(input.sheet.titleBlock.drawingTitle || input.sheet.name)}">
      <rect class="ds-paper" x="0" y="0" width="${r(box.w)}" height="${r(box.h)}"/>
      ${items.map(itemSvg).join("")}${empty}
    </svg>`;
}
