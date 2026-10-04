import type { PdfPageBuilder } from "./pdf-write.ts";
import { SET_SCHEDULE_INFO } from "./set-schedules/index.ts";
import { schedulePageItems, TABLE_RULE_IN } from "./set-schedules/layout.ts";
import { setScheduleKindOfSheet, setScheduleLayout, setSchedulePageOf } from "./set-schedules/sheets.ts";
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
  const kind = setScheduleKindOfSheet(sheet);
  if (!kind) return;
  const view = viewportBoxInches(sheet);
  const layout = setScheduleLayout(document, kind);
  const index = Math.max(0, setSchedulePageOf(document.sections, sheet));
  page.fillRgb("#ffffff").rectIn(view.x, view.y, view.w, view.h, "f");
  for (const item of schedulePageItems(layout, index)) {
    if (item.kind === "fill") {
      page.fillRgb(item.color).rectIn(view.x + item.x, view.y + item.y, item.w, item.h, "f");
    } else if (item.kind === "rule") {
      page.strokeRgb(INK).lineWidthIn(TABLE_RULE_IN).lineIn(view.x + item.x1, view.y + item.y1, view.x + item.x2, view.y + item.y2);
    } else {
      page.textIn({ xIn: view.x + item.x, yIn: view.y + item.y, text: pdfSafe(item.text), sizePt: item.sizePt, font: item.bold ? "F2" : "ArialNarrow", color: INK });
    }
  }
}
