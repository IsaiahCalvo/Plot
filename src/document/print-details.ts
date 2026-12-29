import { PAGE_DRAWING_SCALE } from "./paper-tokens.ts";
import type { JobHeights } from "./mounting-heights.ts";
import type { CableType } from "./cable-types.ts";
import { DETAIL_RULE_IN, detailItems, type DetailItem } from "./detail-layout.ts";
import { drawScheduleItemsIn } from "./print-set-schedule.ts";
import { detailColumnsOf, isDetailSheet, typicalSheetOf, typicalsOnDetailSheet, type DetailHost } from "./detail-sheets.ts";
import { panelSheetColumn, type PanelSheetHost } from "./panel-sheets.ts";
import type { Device } from "./device.ts";
import { imageFromBytes, type PdfPageBuilder } from "./pdf-write.ts";
import { boldWidthIn, regularWidthIn } from "./print-text.ts";
import { drawGeneratedColumn } from "./print-typical-gen.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import type { Typical } from "./typicals.ts";
import { decodeUnderlayBytes } from "./underlay.ts";
import { isWallFieldSheet, wallSheetItems } from "./wall-fields/sheets.ts";
import type { WallFieldHost } from "./wall-fields/closets.ts";

/**
 * A detail Sheet in the issued PDF: the items the desk paints
 * (detail-layout.ts), in the same inches, so screen and paper agree.
 */

export type DetailPrintHost = {
  readonly sections: readonly { readonly sheets: readonly Sheet[] }[];
  readonly devices: readonly Device[];
  readonly typicals?: readonly Typical[];
  readonly cableTypes?: readonly CableType[];
  readonly stencil?: DetailHost["stencil"];
  readonly mountingHeights?: JobHeights;
};

const INK = "#111111";

/** What a detail Sheet paints, in Viewport inches: a panel page's one drawing, a G page's, or the Typicals' columns. */
export function detailSheetPlacements(document: DetailPrintHost, sheet: Sheet): DetailItem[] {
  if (!isDetailSheet(sheet)) return [];
  const host = { ...document, typicals: document.typicals ?? [] } as unknown as DetailHost;
  const view = viewportBoxInches(sheet);
  const panel = host.stencil ? panelSheetColumn(host as unknown as PanelSheetHost, sheet, (id) => typicalSheetOf(host, id)) : null;
  if (panel) return [{ kind: "generated", x: 0, y: 0, scale: PAGE_DRAWING_SCALE, column: panel, typicalId: "" }];
  return isWallFieldSheet(sheet)
    ? wallSheetItems(document as unknown as WallFieldHost & { sections: DetailHost["sections"] }, sheet, view.w, view.h)
    : detailItems({
        typicals: typicalsOnDetailSheet(host, sheet),
        cableTypes: document.cableTypes ?? [],
        heights: document.mountingHeights,
        columns: detailColumnsOf(host, sheet),
        w: view.w,
        h: view.h,
      });
}

export function drawDetailSheet(page: PdfPageBuilder, document: DetailPrintHost, sheet: Sheet): void {
  if (!isDetailSheet(sheet)) return;
  const view = viewportBoxInches(sheet);
  const items = detailSheetPlacements(document, sheet);
  for (const item of items) {
    if (item.kind === "rule") {
      page.strokeRgb(INK).lineWidthIn(DETAIL_RULE_IN).lineIn(view.x + item.x1, view.y + item.y1, view.x + item.x2, view.y + item.y2);
    } else if (item.kind === "box") {
      page.save();
      if (item.dashed) page.dashIn([0.08, 0.06]);
      page.strokeRgb(item.dashed ? "#999999" : INK).lineWidthIn(0.01).rectIn(view.x + item.x, view.y + item.y, item.w, item.h, "s");
      page.restore();
    } else if (item.kind === "generated") {
      drawGeneratedColumn(page, item, view);
    } else if (item.kind === "schedule") {
      drawScheduleItemsIn(page, view, item.items);
    } else if (item.kind === "image") {
      const image = imageFromBytes({ mimeType: item.image.mimeType, bytes: decodeUnderlayBytes(item.image.bytesBase64) });
      if (image) {
        page.imageIn({ xIn: view.x + item.x, yIn: view.y + item.y, wIn: item.w, hIn: item.h, widthPx: image.width, heightPx: image.height, bytes: image.bytes, filter: image.filter, colorSpace: image.colorSpace, ...(image.alpha ? { alpha: image.alpha } : {}) });
      }
    } else {
      const width = item.bold ? boldWidthIn(item.text, item.sizePt) : regularWidthIn(item.text, item.sizePt);
      const x = item.anchor === "middle" ? item.x - width / 2 : item.x;
      page.textIn({ xIn: view.x + x, yIn: view.y + item.y, text: item.text, sizePt: item.sizePt, font: item.bold ? "F2" : "F1", color: INK });
    }
  }
}
