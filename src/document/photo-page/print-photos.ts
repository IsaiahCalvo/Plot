import type { PdfPageBuilder } from "../pdf-write.ts";
import { drawFrontItems } from "../print-front.ts";
import { viewportBoxInches, type Sheet } from "../sheet.ts";
import { isPhotoSheet, photoItemsForSheet, type PhotoHost } from "./photo-sheets.ts";

/** A photo Sheet in the issued PDF: the items the desk paints, in the same inches. */
export function drawPhotoSheet(page: PdfPageBuilder, host: PhotoHost, sheet: Sheet): void {
  if (!isPhotoSheet(sheet)) return;
  drawFrontItems(page, photoItemsForSheet(host, sheet), viewportBoxInches(sheet));
}
