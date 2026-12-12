import type { PdfPageBuilder } from "./pdf-write.ts";
import { layoutSchedule, schedulePageItems, TABLE_RULE_IN, type ScheduleItem } from "./set-schedules/layout.ts";
import { sheetTableAsSet } from "./sheet-table-cells.ts";
import type { PlotDocument } from "./model.ts";
import { customPageOf, type CustomHost } from "./tables/custom.ts";
import { setScheduleKindOfSheet, setScheduleSheetItems } from "./set-schedules/sheets.ts";
import type { SetScheduleHost } from "./set-schedules/table.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";

/**
 * A schedule Sheet in the issued PDF: the items the desk paints
 * (set-schedules/layout.ts), in the same inches, so screen and paper agree.
 * Headers and the title in Helvetica-Bold, rows in Arial Narrow.
 */

const INK = "#111111";

/** The PDF fonts have no "−" (U+2212), which prints as "?": the hyphen stands in on paper. */
function pdfSafe(text: string): string {
  return text.replace(/\u2212/g, "-");
}

export function drawSetScheduleSheet(page: PdfPageBuilder, document: SetScheduleHost, sheet: Sheet): void {
  if (!setScheduleKindOfSheet(sheet)) return;
  drawScheduleItems(page, sheet, setScheduleSheetItems(document, sheet));
}

/** A custom table's page (slice 17), in the same schedule style. */
export function drawCustomTableSheet(page: PdfPageBuilder, document: CustomHost, sheet: Sheet): void {
  const at = customPageOf(document, sheet);
  if (at) drawScheduleItems(page, sheet, schedulePageItems(at.layout, at.page, at.title));
}

function drawScheduleItems(page: PdfPageBuilder, sheet: Sheet, items: readonly ScheduleItem[]): void {
  const view = viewportBoxInches(sheet);
  page.fillRgb("#ffffff").rectIn(view.x, view.y, view.w, view.h, "f");
  drawScheduleItemsIn(page, view, items);
}

/** Schedule items on a page something else already drew on: the short schedules under G's Enclosure Schedule (print-details.ts). */
export function drawScheduleItemsIn(page: PdfPageBuilder, view: { readonly x: number; readonly y: number }, items: readonly ScheduleItem[]): void {
  for (const item of items) {
    if (item.kind === "fill") {
      page.fillRgb(item.color).rectIn(view.x + item.x, view.y + item.y, item.w, item.h, "f");
    } else if (item.kind === "rule") {
      page.strokeRgb(INK).lineWidthIn(TABLE_RULE_IN).lineIn(view.x + item.x1, view.y + item.y1, view.x + item.x2, view.y + item.y2);
    } else if (item.text) {
      // `screenTail` ("(auto)") is the desk's alone.
      page.textIn({ xIn: view.x + item.x, yIn: view.y + item.y, text: pdfSafe(item.text), sizePt: item.sizePt, font: item.bold ? "F2" : "ArialNarrow", color: INK });
    }
  }
}

/**
 * A schedule put on a Page with Put on sheet (sheet-table.ts), in its box, in the
 * set's table style (#641: the desk showed it and Issue left it out). The desk
 * scrolls a long one; paper shows the rows that fit the box, as the desk opens.
 */
export function drawPlacedSheetTable(page: PdfPageBuilder, document: PlotDocument, sheet: Sheet): void {
  const box = sheet.sheetTable;
  if (!box) return;
  const layout = layoutSchedule(sheetTableAsSet(box.kind, document), { w: box.widthIn, h: box.heightIn });
  page.save();
  page.fillRgb("#ffffff").rectIn(box.xIn, box.yIn, box.widthIn, box.heightIn, "f");
  page.rectIn(box.xIn, box.yIn, box.widthIn, box.heightIn, "W n");
  drawScheduleItemsIn(page, { x: box.xIn, y: box.yIn }, schedulePageItems(layout, 0));
  page.restore();
}
