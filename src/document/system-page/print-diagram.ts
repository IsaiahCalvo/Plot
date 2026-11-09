import type { PdfPageBuilder } from "../pdf-write.ts";
import { figureOperators } from "../print-figures.ts";
import { boldWidthIn, regularWidthIn } from "../print-text.ts";
import { viewportBoxInches, type Sheet } from "../sheet.ts";
import type { DiagramHost } from "./diagram-model.ts";
import { diagramItemsForSheet, isSystemDiagramSheet } from "./diagram-sheets.ts";

/**
 * The System Diagram Sheet in the issued PDF: the items the desk paints, in the
 * same inches and pen widths. Each node's marks are one marked item, so Detach
 * hands him a node (symbol, name and line) as one group (recipes/ops-marks.ts).
 */

const INK = "#111111";

export function drawDiagramSheet(page: PdfPageBuilder, host: DiagramHost, sheet: Sheet): void {
  if (!isSystemDiagramSheet(sheet)) return;
  const view = viewportBoxInches(sheet);
  let group: string | null = null;
  const enter = (next: string | null): void => {
    if (next === group) return;
    if (group !== null) page.raw("EMC");
    if (next !== null) page.raw("/PlotItem BMC");
    group = next;
  };
  for (const item of diagramItemsForSheet(host, sheet)) {
    enter(item.group);
    switch (item.kind) {
      case "line":
        page.save();
        if (item.dash) page.dashIn(item.dash);
        page.strokeRgb(INK).lineWidthIn(item.widthPt / 72).lineIn(view.x + item.x1, view.y + item.y1, view.x + item.x2, view.y + item.y2);
        page.restore();
        break;
      case "box":
        page.strokeRgb(INK).lineWidthIn(item.widthPt / 72).rectIn(view.x + item.x, view.y + item.y, item.w, item.h, "s");
        break;
      case "ring":
        page.fillRgb(item.fill).strokeRgb(INK).lineWidthIn(item.widthPt / 72).ringsIn([item.points.map((point) => ({ xIn: view.x + point.x, yIn: view.y + point.y }))], "b*");
        break;
      case "figure":
        page.raw(figureOperators(item.figure, view.x + item.cx, view.y + item.cy, item.size, item.size, "own", 0, item.style));
        break;
      case "text": {
        const width = item.bold ? boldWidthIn(item.text, item.sizePt) : regularWidthIn(item.text, item.sizePt);
        const x = item.anchor === "middle" ? item.x - width / 2 : item.x;
        page.textIn({ xIn: view.x + x, yIn: view.y + item.y, text: item.text, sizePt: item.sizePt, font: item.bold ? "F2" : "F1", color: INK });
        break;
      }
    }
  }
  enter(null);
}
