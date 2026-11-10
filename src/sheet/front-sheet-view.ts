import type { PlotDocument, Sheet } from "../document/model.ts";
import { artGeneration } from "../document/typical-gen/art.ts";
import { frontItems } from "../document/front-layout.ts";
import { COVER_PICTURE_FIELD } from "../document/front-layout-cover.ts";
import type { FrontItem } from "../document/front-layout-kit.ts";
import { isFrontSheet } from "../document/front-sheets.ts";
import { EDC_LOGO_SVG } from "../document/print-logo-svg.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { figureSvg } from "./figures.ts";
import { coverFieldOf, legendBlockOf, legendLists, type LegendLists } from "../document/page-sources.ts";
import { ensurePaperFontsOnScreen } from "./paper-fonts-screen.ts";

/**
 * A front Sheet on the desk (cover, Legend, Drawing List): the same items the
 * Issue prints (front-layout.ts), as one SVG in Viewport inches. Hints show
 * only here, in the muted ink, to say what fills an empty part.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const r = (value: number): string => String(Math.round(value * 1000) / 1000);
const LOGO_HREF = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(EDC_LOGO_SVG)}`;

const flipAttr = (key: string | undefined): string => (key ? ` data-flip-key="${esc(key)}"` : "");

/** One item as SVG in Viewport inches; a plan's legend box draws with it too (desk.ts). */
export function frontItemSvg(item: FrontItem): string {
  switch (item.kind) {
    case "rule":
      return `<line class="fs-rule" x1="${r(item.x1)}" y1="${r(item.y1)}" x2="${r(item.x2)}" y2="${r(item.y2)}" stroke-width="${r(item.weight)}"/>`;
    case "box":
      return `<rect class="fs-box" x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}"/>`;
    case "circle":
      return `<circle class="fs-box" cx="${r(item.cx)}" cy="${r(item.cy)}" r="${r(item.r)}"/>`;
    case "ring":
      return `<polygon class="fs-ring" points="${item.points.map((point) => `${r(point.x)},${r(point.y)}`).join(" ")}" stroke-width="${r(item.weight)}"${item.fill ? ` style="fill:${esc(item.fill.color)};fill-opacity:${item.fill.alpha}"` : ""}/>`;
    case "figure": {
      const half = item.size / 2;
      // The slide's key goes on a group around the symbol: Chrome does not move a
      // nested <svg> by a transform, so the symbols sat still while their names
      // slid, then jumped home at the end (paint-slots.ts captureRowMoves).
      const symbol = figureSvg(item.figure, `x="${r(item.cx - half)}" y="${r(item.cy - half)}" width="${r(item.size)}" height="${r(item.size)}"`, item.style);
      // A status look, as the plan draws that Device (draw.css).
      const look = item.look ? ` class="fs-look${item.look.dashed ? " is-dashed" : ""}"` : "";
      return item.flip || look ? `<g${flipAttr(item.flip)}${look}>${symbol}</g>` : symbol;
    }
    case "logo":
      return `<image x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}" href="${LOGO_HREF}"/>`;
    case "picture":
      return `<image x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}" preserveAspectRatio="none" href="data:${item.image.mimeType};base64,${item.image.bytesBase64}"/>`;
    case "hint":
      return `<text class="fs-hint" x="${r(item.x)}" y="${r(item.y)}" font-size="${r(item.sizePt / 72)}"${item.anchor === "middle" ? ` text-anchor="middle"` : ""}>${esc(item.text)}</text>`;
    case "slot":
      // Screen only: the dashed place a missing part goes. The whole box opens its field on a double-click.
      return `<rect class="fs-slot" x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}" rx="0.12"/><rect class="ds-hit" stroke-width="0" data-open-field="${esc(item.field)}" x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}" fill="transparent" pointer-events="all"><title>${esc(`${item.tip}: double-click, or drop a PNG or JPEG here`)}</title></rect>`;
    case "text":
      return `<text class="fs-text${item.bold ? " is-bold" : ""}"${flipAttr(item.flip)} x="${r(item.x)}" y="${r(item.y)}" font-size="${r(item.sizePt / 72)}" text-anchor="${item.anchor}">${esc(item.text)}</text>`;
  }
}

/**
 * A hit over each cover line that comes from a field, and over each Legend
 * symbol row: a double-click opens that field or row (desk.ts). The width is
 * an estimate from the letters; the hit only has to cover the words.
 */
function frontHits(doc: PlotDocument, sheet: Sheet, items: readonly FrontItem[]): string {
  if (sheet.kind !== "cover" && sheet.kind !== "legend") return "";
  const taken = new Set<string>();
  let lists: LegendLists | null = null;
  return items
    .map((item) => {
      if (item.kind === "hint" && item.field && sheet.kind === "cover") {
        // A hint that names a field opens it, as the printed line will once it is typed.
        const size = item.sizePt / 72;
        const w = item.text.length * size * 0.5 + 0.2;
        const left = item.anchor === "middle" ? item.x - w / 2 : item.x;
        return `<rect class="ds-hit" stroke-width="0" data-open-field="${esc(item.field)}" x="${r(left)}" y="${r(item.y - size * 1.05)}" width="${r(w)}" height="${r(size * 1.45)}" fill="transparent" pointer-events="all"><title>${esc("Double-click to add it")}</title></rect>`;
      }
      if (item.kind === "picture" && sheet.kind === "cover") {
        // The picture itself: a double-click picks another, a right-click offers Remove.
        return `<rect class="ds-hit" stroke-width="0" data-open-field="${COVER_PICTURE_FIELD}" x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}" fill="transparent" pointer-events="all"><title>Site picture: double-click to replace it</title></rect>`;
      }
      if (item.kind !== "text") return "";
      const size = item.sizePt / 72;
      const w = item.text.length * size * 0.56 + 0.1;
      const left = item.anchor === "middle" ? item.x - w / 2 : item.anchor === "end" ? item.x - w : item.x;
      const box = (x: number, width: number, attr: string, tip: string): string =>
        `<rect class="ds-hit" stroke-width="0" ${attr} x="${r(x)}" y="${r(item.y - size * 1.05)}" width="${r(width)}" height="${r(size * 1.45)}" fill="transparent" pointer-events="all"><title>${esc(tip)}</title></rect>`;
      if (sheet.kind === "cover") {
        const field = coverFieldOf(doc, sheet, item.text);
        return field ? box(left - 0.05, w, `data-open-field="${esc(field)}"`, `${item.text}: double-click to change it`) : "";
      }
      lists ??= legendLists(doc);
      const blockId = legendBlockOf(doc, item.text, taken, lists);
      if (!blockId) return "";
      taken.add(blockId);
      // The row's symbol sits to the left of its name.
      return box(left - 1.05, w + 1.05, `data-open-legend="${esc(blockId)}"`, `${item.text}: double-click to find it in the Legend list`);
    })
    .join("");
}

/** Cached per Sheet object and what it shows; the Legend reads every Device. */
const cache = new WeakMap<Sheet, { key: unknown[]; svg: string }>();

export function renderFrontSheetSvg(input: { document: PlotDocument; sheet: Sheet }): string {
  if (!isFrontSheet(input.sheet)) return "";
  const doc = input.document;
  const key = [doc.sections, doc.devices, doc.stencil, doc.typicals, doc.cableTypes, doc.front, doc.issues, doc.project.name, doc.tagStyle, doc.overrides, doc.lineSymbols, doc.symbolStyles, doc.layers, artGeneration()];
  const hit = cache.get(input.sheet);
  if (hit && hit.key.every((item, index) => item === key[index])) return hit.svg;
  ensurePaperFontsOnScreen();
  const box = viewportBoxInches(input.sheet);
  const items = frontItems(doc, input.sheet);
  const svg = `<svg class="front-sheet" data-front-sheet="${esc(input.sheet.kind)}" viewBox="0 0 ${r(box.w)} ${r(box.h)}" width="100%" height="100%" preserveAspectRatio="none" aria-label="${esc(input.sheet.titleBlock.drawingTitle || input.sheet.name)}">
      <rect class="fs-paper" x="0" y="0" width="${r(box.w)}" height="${r(box.h)}"/>
      ${items.map(frontItemSvg).join("")}
      ${frontHits(doc, input.sheet, items)}
    </svg>`;
  cache.set(input.sheet, { key, svg });
  return svg;
}
