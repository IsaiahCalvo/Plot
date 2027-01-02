import type { FrontHost } from "./front-data.ts";
import { frontItems } from "./front-layout.ts";
import type { FrontItem } from "./front-layout-kit.ts";
import { isFrontSheet } from "./front-sheets.ts";
import { imageFromBytes, PT_PER_IN, ARCH_D_HEIGHT_IN, type PdfPageBuilder } from "./pdf-write.ts";
import { decodeUnderlayBytes } from "./underlay.ts";
import { drawCustomSymbol } from "./custom-symbol.ts";
import { figureOperators } from "./print-figures.ts";
import { printedPicture } from "./print-title-block.ts";
import { logoOperators } from "./print-logo.ts";
import { boldWidthIn, regularWidthIn } from "./print-text.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";

/**
 * A front Sheet in the issued PDF: the items the desk paints (front-layout.ts),
 * in the same inches. Hints are screen-only and never print.
 */

const INK = "#111111";
/** Schneider's 0.75 pt grid on ANSI B, scaled to Arch D. */
const GRID = 0.022;

export function drawFrontSheet(page: PdfPageBuilder, host: FrontHost, sheet: Sheet): void {
  if (!isFrontSheet(sheet)) return;
  drawFrontItems(page, frontItems(host, sheet), viewportBoxInches(sheet));
}

/** Front items at `view`'s corner: a front Sheet's own, or a plan's legend box (plan-legend.ts). */
export function drawFrontItems(page: PdfPageBuilder, items: readonly FrontItem[], view: { readonly x: number; readonly y: number }): void {
  for (const item of items) {
    switch (item.kind) {
      case "rule":
        page.strokeRgb(INK).lineWidthIn(item.weight).lineIn(view.x + item.x1, view.y + item.y1, view.x + item.x2, view.y + item.y2);
        break;
      case "box":
        page.strokeRgb(INK).lineWidthIn(GRID).rectIn(view.x + item.x, view.y + item.y, item.w, item.h, "s");
        break;
      case "circle":
        page.strokeRgb(INK).lineWidthIn(GRID).circleIn(view.x + item.cx, view.y + item.cy, item.r, "s");
        break;
      case "ring":
        if (item.fill) {
          page.save().fillAlpha(item.fill.alpha).fillRgb(item.fill.color).ringsIn([item.points.map((point) => ({ xIn: view.x + point.x, yIn: view.y + point.y }))], "f");
          page.restore();
        }
        page.strokeRgb(INK).lineWidthIn(item.weight).ringsIn([item.points.map((point) => ({ xIn: view.x + point.x, yIn: view.y + point.y }))], "s");
        break;
      case "figure":
        if (item.customArt) {
          drawCustomSymbol(page, item.customArt, view.x + item.cx, view.y + item.cy, item.size, item.size);
          break;
        }
        // Marked one item, so Detach groups a symbol's strokes (recipes/ops-marks.ts); viewers ignore the mark.
        page.raw(`/PlotItem BMC\n${figureOperators(item.figure, view.x + item.cx, view.y + item.cy, item.size, item.size, "own", 0, item.style, item.look ?? {})}\nEMC`);
        break;
      case "logo": {
        // The logo's paths are y-down; flip the page once around them.
        const box = { x: (view.x + item.x) * PT_PER_IN, y: (view.y + item.y) * PT_PER_IN, w: item.w * PT_PER_IN, h: item.h * PT_PER_IN };
        page.raw(`/PlotItem BMC q 1 0 0 -1 0 ${ARCH_D_HEIGHT_IN * PT_PER_IN} cm\n${logoOperators(box)}\nQ EMC`);
        break;
      }
      case "picture": {
        const image = item.mark ? printedPicture(item.image) : imageFromBytes({ mimeType: item.image.mimeType, bytes: decodeUnderlayBytes(item.image.bytesBase64) });
        if (image) page.imageIn({ xIn: view.x + item.x, yIn: view.y + item.y, wIn: item.w, hIn: item.h, widthPx: image.width, heightPx: image.height, bytes: image.bytes, filter: image.filter, colorSpace: image.colorSpace, ...(image.alpha ? { alpha: image.alpha } : {}), ...(item.turn ? { turn: item.turn } : {}), ...(item.mark ? { smooth: true } : {}) });
        break;
      }
      case "hint":
      case "slot":
        break;
      case "text": {
        const width = item.bold ? boldWidthIn(item.text, item.sizePt) : regularWidthIn(item.text, item.sizePt);
        const x = item.anchor === "middle" ? item.x - width / 2 : item.anchor === "end" ? item.x - width : item.x;
        page.textIn({ xIn: view.x + x, yIn: view.y + item.y, text: item.text, sizePt: item.sizePt, font: item.bold ? "F2" : "F1", color: INK });
        break;
      }
    }
  }
}
