import type { PlotDocument, Sheet } from "../document/model.ts";
import type { RiserItem, RiserTrace } from "../document/riser/riser-items.ts";
import { isRiserSheet, riserItemsForSheet } from "../document/riser/riser-sheets.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { runsWidth, textRuns } from "../document/riser/print-riser.ts";
import { rememberRiserDocument, riserHitWidth } from "./riser-trace.ts";
import { pickMarkSvg, riserShapePick } from "./riser-shape-pick.ts";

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
  if (trace.kind === "backbone") return ` data-riser-backbone="${esc(trace.id)}"${trace.under ? ` data-riser-under="${esc(trace.under)}"` : ""}`;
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
  const floor = item.floor ? ` data-riser-floor="${esc(item.floor)}"` : "";
  // Chrome skips a dy on a tspan with no words, so the drop back to the line rides on the words that follow.
  let raised = 0;
  const body = textRuns(item)
    .map((run) => {
      const back = raised;
      raised = run.rise;
      if (run.rise > 0) return `<tspan font-size="${r(run.sizePt / 72)}" dy="${r((back - run.rise) / 72)}">${esc(run.text)}</tspan>`;
      return back > 0 && run.text ? `<tspan dy="${r(back / 72)}">${esc(run.text)}</tspan>` : esc(run.text);
    })
    .join("");
  return `<text class="${cls}"${attrs}${label}${floor} x="${r(item.x)}" y="${r(item.y)}" font-size="${size}" text-anchor="${item.anchor}">${body}</text>`;
}

/**
 * A line that stands for cables is a quarter point wide: at Fit it is a
 * third of a screen pixel, too thin to hover or click. draw.io draws an
 * unseen wider stroke under each edge for the pointer (maxGraph
 * `Shape.svgStrokeTolerance`, 8 px), so its lines pick from a few pixels off
 * (its width follows the zoom: riser-trace.ts riserHitWidth).
 * The hit carries the same trace, so it hovers, picks and drags as the line.
 */
function hitSvg(item: RiserItem, attrs: string): string {
  if (!attrs) return "";
  if (item.kind === "line") return `<line class="rs-hit-line"${attrs} x1="${r(item.x1)}" y1="${r(item.y1)}" x2="${r(item.x2)}" y2="${r(item.y2)}"/>`;
  if (item.kind === "path") return `<path class="rs-hit-line"${attrs} d="${pathD(item)}"/>`;
  return "";
}

const dashAttr = (dash: readonly [number, number] | undefined): string => (dash ? ` stroke-dasharray="${r(dash[0])} ${r(dash[1])}"` : "");

export function itemSvg(item: RiserItem): string {
  const attrs = traceAttrs(item.trace);
  switch (item.kind) {
    case "line":
      return `<line class="rs-line"${attrs}${sw(item.widthPt)}${dashAttr(item.dash)} x1="${r(item.x1)}" y1="${r(item.y1)}" x2="${r(item.x2)}" y2="${r(item.y2)}"/>${hitSvg(item, attrs)}`;
    case "path":
      return `<path class="rs-line"${attrs}${sw(item.widthPt)}${dashAttr(item.dash)} d="${pathD(item)}"/>${hitSvg(item, attrs)}`;
    case "box":
      return `<rect class="rs-box"${attrs}${sw(item.widthPt)}${item.dash ? ` stroke-dasharray="${r(item.dash[0])} ${r(item.dash[1])}"` : ""} x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}"/>`;
    case "tick":
      return `<ellipse class="rs-tick${item.dot ? " rs-dot" : ""}"${attrs}${sw(item.widthPt)} cx="${r(item.cx)}" cy="${r(item.cy)}" rx="${r(item.rx)}" ry="${r(item.ry)}"/>`;
    case "text":
      return textSvg(item, attrs);
  }
}

/**
 * A hit under each closet box: a double-click there opens the closet's card
 * (desk.ts). Under the items, so a cable run's label on top still wins. Its
 * tip is Plot's (riser-trace.ts describeTrace): an SVG title here showed the
 * browser's own box as well, with other words.
 */
function closetHits(items: readonly RiserItem[]): string {
  return items
    .map((item) => (item.kind === "box" && item.trace?.kind === "closet"
      ? `<rect class="rs-hit" stroke-width="0" data-open-closet="${esc(item.trace.id)}" x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}" fill="transparent" pointer-events="all" style="cursor:move"></rect>`
      : ""))
    .join("");
}

/** A label's text block in Viewport inches. */
export type LabelBox = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };

/** Room around the words, so the block is easy to grab and its outline clears the letters. */
const PAD_IN = 0.02;

/**
 * Each draggable label's whole text block, by group key. Visio and draw.io
 * pick a text block anywhere inside it, not only on a letter's ink, and show
 * the pick as a box around it (maxGraph `VertexHandler`).
 */
export function labelBoxes(items: readonly RiserItem[]): Map<string, LabelBox> {
  const out = new Map<string, { x0: number; y0: number; x1: number; y1: number }>();
  for (const item of items) {
    if (item.kind !== "text" || !item.label) continue;
    const w = runsWidth(textRuns(item), item.bold);
    const size = item.sizePt / 72;
    const x0 = item.anchor === "end" ? item.x - w : item.anchor === "middle" ? item.x - w / 2 : item.x;
    const was = out.get(item.label);
    const box = { x0: x0 - PAD_IN, y0: item.y - size * 0.8 - PAD_IN, x1: x0 + w + PAD_IN, y1: item.y + size * 0.25 + PAD_IN };
    out.set(item.label, was ? { x0: Math.min(was.x0, box.x0), y0: Math.min(was.y0, box.y0), x1: Math.max(was.x1, box.x1), y1: Math.max(was.y1, box.y1) } : box);
  }
  return new Map([...out].map(([key, b]) => [key, { x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 }]));
}

/** The grab box over one label: it carries the group's trace, so hover, click, drag and double-click treat it as the words. */
export function labelBoxSvg(key: string, box: LabelBox): string {
  return `<rect class="rs-label-box" data-riser-group="${esc(key)}" data-riser-label="${esc(key)}" x="${r(box.x)}" y="${r(box.y)}" width="${r(box.w)}" height="${r(box.h)}"/>`;
}

/** One group's lines, ticks and words, with its label's grab box on top: what a live drag redraws. */
export function riserGroupSvg(items: readonly RiserItem[], key: string): string {
  const own = items.filter((item) => item.trace?.kind === "group" && item.trace.key === key);
  const box = labelBoxes(own).get(key);
  return own.map(itemSvg).join("") + (box ? labelBoxSvg(key, box) : "");
}

/** The picked closet's outer box (its first box drawn), for its outline (riser-shape-pick.ts). */
function pickedCloset(items: readonly RiserItem[]): { x: number; y: number; w: number; h: number } | null {
  const at = riserShapePick();
  if (at?.kind !== "closet") return null;
  const box = items.find((item) => item.kind === "box" && item.trace?.kind === "closet" && item.trace.id === at.id);
  return box?.kind === "box" ? { x: box.x, y: box.y, w: box.w, h: box.h } : null;
}

export function renderRiserSheetSvg(input: { document: PlotDocument; sheet: Sheet }): string {
  if (!isRiserSheet(input.sheet)) return "";
  rememberRiserDocument(input.document);
  const box = viewportBoxInches(input.sheet);
  const items = riserItemsForSheet(input.document, input.sheet);
  const empty = items.length === 0
    ? `<text class="rs-text" x="${r(box.w / 2)}" y="${r(box.h / 2)}" font-size="0.25" text-anchor="middle">Add a second closet in the Closets panel to draw the riser.</text>`
    : "";
  return `<svg class="riser-sheet" data-riser-sheet="${esc(input.sheet.id)}" viewBox="0 0 ${r(box.w)} ${r(box.h)}" width="100%" height="100%" preserveAspectRatio="none" style="--rs-hit:${riserHitWidth()}" aria-label="${esc(input.sheet.titleBlock.drawingTitle || input.sheet.name)}">
      <rect class="ds-paper" x="0" y="0" width="${r(box.w)}" height="${r(box.h)}"/>
      ${closetHits(items)}
      ${items.map(itemSvg).join("")}${[...labelBoxes(items)].map(([key, one]) => labelBoxSvg(key, one)).join("")}${empty}${pickMarkSvg(pickedCloset(items))}
    </svg>`;
}
