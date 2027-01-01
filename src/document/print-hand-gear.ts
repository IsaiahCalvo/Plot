import type { PdfPageBuilder } from "./pdf-write.ts";
import { drawGeneratedColumn } from "./print-typical-gen.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import { handSheetItem } from "./hand-gear-draw.ts";

/** A layout he draws himself, in the issued PDF: the same drawing the desk paints (BUILD-PLAN slice 18). */
export function drawHandLayoutSheet(page: PdfPageBuilder, sheet: Sheet): void {
  const view = viewportBoxInches(sheet);
  const item = handSheetItem(sheet, view);
  if (item) drawGeneratedColumn(page, item, view);
}
