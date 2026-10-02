import type { PlotDocument, Sheet } from "../document/model.ts";
import { detailColumnsOf, isDetailSheet, typicalSheetOf, typicalsOnDetailSheet } from "../document/detail-sheets.ts";
import { panelSheetColumn } from "../document/panel-sheets.ts";
import { detailItems, type DetailItem } from "../document/detail-layout.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { generatedColumnSvg } from "../document/typical-drawing-svg.ts";
import { ensurePaperFontsOnScreen } from "./paper-fonts-screen.ts";

/**
 * A detail Sheet on the desk: the same items the Issue prints
 * (detail-layout.ts), as one SVG in Viewport inches. The Typicals panel is
 * where they are edited; a double-click on a column opens its Typical there.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const r = (value: number): string => String(Math.round(value * 1000) / 1000);

function itemSvg(item: DetailItem): string {
  switch (item.kind) {
    case "rule":
      return `<line class="ds-rule" x1="${r(item.x1)}" y1="${r(item.y1)}" x2="${r(item.x2)}" y2="${r(item.y2)}"/>`;
    case "box":
      return `<rect class="ds-box${item.dashed ? " is-dashed" : ""}" x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}"/>`;
    case "image":
      return `<image data-typical-picture="${esc(item.typicalId)}" x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}" preserveAspectRatio="xMidYMin meet" href="data:${item.image.mimeType};base64,${item.image.bytesBase64}"/>`;
    case "generated":
      ensurePaperFontsOnScreen();
      return generatedColumnSvg(item);
    case "text":
      return `<text class="ds-text${item.bold ? " is-bold" : ""}" x="${r(item.x)}" y="${r(item.y)}" font-size="${r(item.sizePt / 72)}" text-anchor="${item.anchor}">${esc(item.text)}</text>`;
  }
}

/** Cached per Sheet object and Typicals list: a picture is a large string to rebuild on every paint. */
const cache = new WeakMap<Sheet, { key: unknown[]; svg: string }>();

export function renderDetailSheetSvg(input: { document: PlotDocument; sheet: Sheet }): string {
  if (!isDetailSheet(input.sheet)) return "";
  const key = [input.document.typicals, input.document.devices, input.document.cableTypes, input.document.sections, input.document.stencil];
  const hit = cache.get(input.sheet);
  if (hit && hit.key.every((item, index) => item === key[index])) return hit.svg;
  const box = viewportBoxInches(input.sheet);
  const panel = panelSheetColumn(input.document, input.sheet, (id) => typicalSheetOf(input.document, id));
  if (panel) {
    ensurePaperFontsOnScreen();
    const svg = `<svg class="detail-sheet is-panel" viewBox="0 0 ${r(box.w)} ${r(box.h)}" width="100%" height="100%" preserveAspectRatio="none" aria-label="${esc(input.sheet.titleBlock.drawingTitle || input.sheet.name)}">
      <rect class="ds-paper" x="0" y="0" width="${r(box.w)}" height="${r(box.h)}"/>
      ${generatedColumnSvg({ x: 0, y: 0, scale: 1, column: panel, typicalId: "" })}
    </svg>`;
    cache.set(input.sheet, { key, svg });
    return svg;
  }
  const typicals = typicalsOnDetailSheet(input.document, input.sheet);
  const items = detailItems({ typicals, cableTypes: input.document.cableTypes, columns: detailColumnsOf(input.document, input.sheet), w: box.w, h: box.h });
  const columns = detailColumnsOf(input.document, input.sheet);
  const colW = box.w / columns;
  // A transparent hit per column, so a double-click opens that Typical.
  const hits = typicals.map((typical, index) => `<rect class="ds-hit" data-open-typical="${esc(typical.id)}" x="${r(index * colW)}" y="0" width="${r(colW)}" height="${r(box.h)}"><title>${esc(`Open ${typical.family}${typical.number} in Typicals`)}</title></rect>`).join("");
  const svg = `<svg class="detail-sheet" viewBox="0 0 ${r(box.w)} ${r(box.h)}" width="100%" height="100%" preserveAspectRatio="none" aria-label="${esc(input.sheet.titleBlock.drawingTitle || input.sheet.name)}">
      <rect class="ds-paper" x="0" y="0" width="${r(box.w)}" height="${r(box.h)}"/>
      ${items.map(itemSvg).join("")}
      ${hits}
    </svg>`;
  cache.set(input.sheet, { key, svg });
  return svg;
}
