import { abbreviationsFor, cablesInSet, coverFacts, drawingList, labeling, legendSymbols, typicalIndex, type FrontHost } from "./front-data.ts";
import type { FrontItem } from "./front-layout-kit.ts";
import { coverItems } from "./front-layout-cover.ts";
import { drawingListItems } from "./front-layout-list.ts";
import { legendItems, type LegendInput } from "./front-layout-legend.ts";
import { frontOf } from "./front-matter.ts";
import { isFrontSheet } from "./front-sheets.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";

/**
 * Every item one front Sheet draws in its Viewport, in Viewport inches. The
 * desk (front-sheet-view.ts) and the Issue (print-front.ts) both call this.
 */

function legendInput(host: FrontHost): LegendInput {
  return {
    symbols: legendSymbols(host),
    abbreviations: abbreviationsFor(host),
    labeling: labeling(host),
    cables: cablesInSet(host),
    typicals: typicalIndex(host),
  };
}

export function frontItems(host: FrontHost, sheet: Sheet): FrontItem[] {
  if (!isFrontSheet(sheet)) return [];
  const box = viewportBoxInches(sheet);
  const pad = 0.4;
  const w = box.w - pad * 2;
  const h = box.h - pad * 2;
  const shift = (items: FrontItem[]): FrontItem[] => items.map((item) => moved(item, pad));
  switch (sheet.kind) {
    case "cover":
      return coverItems(coverFacts(host), box.w, box.h);
    case "drawingList":
      return shift(drawingListItems(drawingList(host), 0, w, h));
    case "legend": {
      if (!frontOf(host).combineLegendAndList) return shift(legendItems(legendInput(host), 0, w, h));
      // A small job: the list on the left, the Legend on the right (Rock Center SE-T-A02).
      const listW = Math.min(w * 0.36, 11.5);
      return shift([...drawingListItems(drawingList(host), 0, listW, h), ...legendItems(legendInput(host), listW + 0.8, w - listW - 0.8, h)]);
    }
    default:
      return [];
  }
}

function moved(item: FrontItem, d: number): FrontItem {
  switch (item.kind) {
    case "rule":
      return { ...item, x1: item.x1 + d, y1: item.y1 + d, x2: item.x2 + d, y2: item.y2 + d };
    case "circle":
      return { ...item, cx: item.cx + d, cy: item.cy + d };
    case "figure":
      return { ...item, cx: item.cx + d, cy: item.cy + d };
    default:
      return { ...item, x: item.x + d, y: item.y + d };
  }
}
