import type { PlotDocument, Sheet } from "../document/model.ts";
import type { RiserItem, RiserTrace } from "../document/riser/riser-items.ts";
import { isRiserSheet, riserItemsForSheet } from "../document/riser/riser-sheets.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { textRuns } from "../document/riser/print-riser.ts";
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

const sw = (pt: number): string => ` stroke-width="${r(pt / 72)}"`;

function pathD(item: Extract<RiserItem, { kind: "path" }>): string {
  return `M${r(item.x)} ${r(item.y)}${item.segments.map((seg) => (seg.kind === "L" ? `L${r(seg.x)} ${r(seg.y)}` : `C${r(seg.x1)} ${r(seg.y1)} ${r(seg.x2)} ${r(seg.y2)} ${r(seg.x)} ${r(seg.y)}`)).join("")}`;
}

function textSvg(item: Extract<RiserItem, { kind: "text" }>, attrs: string): string {
  const size = r(item.sizePt / 72);
  const cls = `rs-text${item.bold ? " is-bold" : ""}${item.italic ? " is-italic" : ""}`;
  const label = item.label ? ` data-riser-label="${esc(item.label)}"` : "";
  const body = textRuns(item)
    .map((run) => (run.rise > 0 ? `<tspan font-size="${r(run.sizePt / 72)}" dy="${r(-run.rise / 72)}">${esc(run.text)}</tspan><tspan dy="${r(run.rise / 72)}"></tspan>` : esc(run.text)))
    .join("");
  return `<text class="${cls}"${attrs}${label} x="${r(item.x)}" y="${r(item.y)}" font-size="${size}" text-anchor="${item.anchor}">${body}</text>`;
}

function itemSvg(item: RiserItem): string {
  const attrs = traceAttrs(item.trace);
  switch (item.kind) {
    case "line":
      return `<line class="rs-line"${attrs}${sw(item.widthPt)} x1="${r(item.x1)}" y1="${r(item.y1)}" x2="${r(item.x2)}" y2="${r(item.y2)}"/>`;
    case "path":
      return `<path class="rs-line"${attrs}${sw(item.widthPt)} d="${pathD(item)}"/>`;
    case "box":
      return `<rect class="rs-box"${attrs}${sw(item.widthPt)}${item.dash ? ` stroke-dasharray="${r(item.dash[0])} ${r(item.dash[1])}"` : ""} x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}"/>`;
    case "tick":
      return `<ellipse class="rs-tick"${attrs}${sw(item.widthPt)} cx="${r(item.cx)}" cy="${r(item.cy)}" rx="${r(item.rx)}" ry="${r(item.ry)}"/>`;
    case "text":
      return textSvg(item, attrs);
  }
}

/**
 * A hit under each closet box: a double-click there opens the closet's card
 * (desk.ts). Under the items, so a cable run's label on top still wins.
 */
function closetHits(items: readonly RiserItem[]): string {
  return items
    .map((item) => (item.kind === "box" && item.trace?.kind === "closet"
      ? `<rect class="rs-hit" stroke-width="0" data-open-closet="${esc(item.trace.id)}" x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}" fill="transparent" pointer-events="all" style="cursor:pointer"><title>Double-click to change this closet</title></rect>`
      : ""))
    .join("");
}

export function renderRiserSheetSvg(input: { document: PlotDocument; sheet: Sheet }): string {
  if (!isRiserSheet(input.sheet)) return "";
  rememberRiserDocument(input.document);
  const box = viewportBoxInches(input.sheet);
  const items = riserItemsForSheet(input.document, input.sheet);
  const empty = items.length === 0
    ? `<text class="rs-text" x="${r(box.w / 2)}" y="${r(box.h / 2)}" font-size="0.25" text-anchor="middle">Add a second closet in the Closets panel to draw the riser.</text>`
    : "";
  return `<svg class="riser-sheet" viewBox="0 0 ${r(box.w)} ${r(box.h)}" width="100%" height="100%" preserveAspectRatio="none" aria-label="${esc(input.sheet.titleBlock.drawingTitle || input.sheet.name)}">
      <rect class="ds-paper" x="0" y="0" width="${r(box.w)}" height="${r(box.h)}"/>
      ${closetHits(items)}
      ${items.map(itemSvg).join("")}${empty}
    </svg>`;
}
