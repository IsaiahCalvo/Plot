import type { PdfPageBuilder } from "../pdf-write.ts";
import { viewportBoxInches, type Sheet } from "../sheet.ts";
import { textWidth } from "./riser-items.ts";
import type { RiserHost } from "./riser-model.ts";
import { isRiserSheet, riserItemsForSheet } from "./riser-sheets.ts";

/**
 * A riser Sheet in the issued PDF: the items the desk paints, in the same
 * inches, so screen and paper agree line for line.
 */

const INK = "#111111";

export function drawRiserSheet(page: PdfPageBuilder, document: RiserHost, sheet: Sheet): void {
  if (!isRiserSheet(sheet)) return;
  const view = viewportBoxInches(sheet);
  const x = (value: number): number => view.x + value;
  const y = (value: number): number => view.y + value;
  for (const item of riserItemsForSheet(document, sheet)) {
    if (item.kind === "line") {
      page.strokeRgb(INK).lineWidthIn(item.weight === "heavy" ? 0.025 : 0.012).lineIn(x(item.x1), y(item.y1), x(item.x2), y(item.y2));
    } else if (item.kind === "box") {
      page.save();
      if (item.dashed) page.dashIn([0.08, 0.06]);
      page.fillRgb("#ffffff").strokeRgb(INK).lineWidthIn(0.012).rectIn(x(item.x), y(item.y), item.w, item.h, "b");
      page.restore();
    } else if (item.kind === "tick") {
      // An ellipse drawn as a circle squashed to Schneider's tick: two arcs are enough at this size.
      page.fillRgb("#ffffff").strokeRgb(INK).lineWidthIn(0.012).circleIn(x(item.cx), y(item.cy), 0.05, "b");
    } else {
      const width = textWidth(item.text, item.sizePt, item.bold);
      const left = item.anchor === "middle" ? item.x - width / 2 : item.anchor === "end" ? item.x - width : item.x;
      page.textIn({ xIn: x(left), yIn: y(item.y), text: item.text, sizePt: item.sizePt, font: item.bold ? "F2" : "F1", color: INK });
    }
  }
}
