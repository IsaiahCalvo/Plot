import type { PlotDocument, Sheet } from "../document/model.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import type { DiagramItem } from "../document/system-page/diagram-layout.ts";
import type { DiagramHost } from "../document/system-page/diagram-model.ts";
import { diagramItemsForSheet, isSystemDiagramSheet } from "../document/system-page/diagram-sheets.ts";
import { artGeneration } from "../document/typical-gen/art.ts";
import { figureSvg } from "./figures.ts";
import { ensurePaperFontsOnScreen } from "./paper-fonts-screen.ts";

/**
 * The System Diagram Sheet on the desk: the same items the Issue prints
 * (system-page/diagram-layout.ts), as one SVG in Viewport inches. It shares
 * the front Sheets' paper styles (desk.css `.front-sheet`).
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const r = (value: number): string => String(Math.round(value * 1000) / 1000);

function itemSvg(item: DiagramItem): string {
  switch (item.kind) {
    case "line":
      return `<line class="fs-rule" x1="${r(item.x1)}" y1="${r(item.y1)}" x2="${r(item.x2)}" y2="${r(item.y2)}" stroke-width="${r(item.widthPt / 72)}"${item.dash ? ` stroke-dasharray="${r(item.dash[0])} ${r(item.dash[1])}"` : ""}/>`;
    case "box":
      return `<rect class="fs-rule" x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}" stroke-width="${r(item.widthPt / 72)}"/>`;
    case "ring":
      return `<polygon class="fs-ring" points="${item.points.map((point) => `${r(point.x)},${r(point.y)}`).join(" ")}" stroke-width="${r(item.widthPt / 72)}" style="fill:${esc(item.fill)}"/>`;
    case "figure": {
      const half = item.size / 2;
      return figureSvg(item.figure, `x="${r(item.cx - half)}" y="${r(item.cy - half)}" width="${r(item.size)}" height="${r(item.size)}"`, item.style);
    }
    case "text":
      return `<text class="fs-text${item.bold ? " is-bold" : ""}" x="${r(item.x)}" y="${r(item.y)}" font-size="${r(item.sizePt / 72)}" text-anchor="${item.anchor}">${esc(item.text)}</text>`;
  }
}

const cache = new WeakMap<Sheet, { key: unknown[]; svg: string }>();

export function renderSystemDiagramSheetSvg(input: { document: PlotDocument; sheet: Sheet }): string {
  if (!isSystemDiagramSheet(input.sheet)) return "";
  const items = diagramItemsForSheet(input.document as unknown as DiagramHost, input.sheet);
  const key = [items, artGeneration()];
  const hit = cache.get(input.sheet);
  if (hit && hit.key.every((item, index) => item === key[index])) return hit.svg;
  ensurePaperFontsOnScreen();
  const box = viewportBoxInches(input.sheet);
  const svg = `<svg class="front-sheet system-diagram" data-system-diagram viewBox="0 0 ${r(box.w)} ${r(box.h)}" width="100%" height="100%" preserveAspectRatio="none" aria-label="${esc(input.sheet.titleBlock.drawingTitle || input.sheet.name)}">
      <rect class="fs-paper" x="0" y="0" width="${r(box.w)}" height="${r(box.h)}"/>
      ${items.map(itemSvg).join("")}
    </svg>`;
  cache.set(input.sheet, { key, svg });
  return svg;
}
