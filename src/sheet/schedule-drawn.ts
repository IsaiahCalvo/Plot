import type { PlotDocument, Sheet } from "../document/model.ts";
import { isOpenScheduleKind, type OpenScheduleKind } from "../document/schedule.ts";
import { isCellHit, type CellHit } from "../document/panel-layout/draw-kit.ts";
import type { DrawingHit } from "../document/typical-gen/geometry.ts";
import { PAGE_DRAWING_SCALE } from "../document/paper-tokens.ts";
import { typicalSheetOf } from "../document/detail-sheets.ts";
import { panelSheetColumn } from "../document/panel-sheets.ts";
import { isEnclosureScheduleSheet, wallSheetItems } from "../document/wall-fields/sheets.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { tableData } from "../document/tables/index.ts";
import { artReady } from "../document/typical-gen/art.ts";
import type { PrintedRow } from "./schedule-cell.ts";

/**
 * The rows of the tables a G or H Page draws as a picture (G01's Enclosure
 * Schedule and the Board Schedule under it, an H Page's Termination Schedule,
 * Power Budget and Battery Standby), as printed rows in Viewport inches: a
 * double-click on a cell there types in it or says where its words come from,
 * as on a schedule Page (Isaiah, 2026-11-16: it slid a table up from below).
 * The drawing carries each row's cells on its hits (draw-kit.ts, `CellHit`).
 */

/** One drawn row on the Sheet: its grid row, its Devices, and its box in Viewport inches. */
export type DrawnRow = {
  readonly hit: CellHit;
  readonly kind: OpenScheduleKind | "";
  readonly rowKey: string;
  readonly deviceIds: readonly string[];
  /** Its number in its grid (1 up); 0 when no grid holds it. */
  readonly n: number;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly k: number;
};

/** A drawing's row hits, placed on the Sheet at `x`, `y` and scale `k`, each with its grid row. */
export function placeCellHits(doc: PlotDocument, hits: readonly DrawingHit[], x: number, y: number, k: number): DrawnRow[] {
  return hits.filter(isCellHit).map((hit) => {
    const kind = isOpenScheduleKind(hit.cells.kind) ? hit.cells.kind : "";
    const rows = kind ? tableData(doc, kind).rows : [];
    // The Enclosure Schedule prints the grid's rows in order: its rows are found by place.
    const byPlace = hit.cells.row !== undefined ? rows[hit.cells.row] : undefined;
    const rowKey = hit.cells.key || byPlace?.key || "";
    const at = rowKey ? rows.findIndex((row) => row.key === rowKey) : -1;
    const deviceIds = hit.cells.devices.length > 0 ? hit.cells.devices : byPlace ? byPlace.refs : [];
    return { hit, kind, rowKey: at >= 0 ? rowKey : "", deviceIds, n: at + 1, x: x + hit.x * k, y: y + hit.y * k, w: hit.w * k, h: hit.h * k, k };
  });
}

/** Every drawn row a G or H Sheet shows; none on any other Sheet, or while the drawing art loads. */
function drawnRowsNow(doc: PlotDocument, sheet: Sheet): DrawnRow[] {
  if (!artReady()) return [];
  if (isEnclosureScheduleSheet(doc, sheet)) {
    const box = viewportBoxInches(sheet);
    return wallSheetItems(doc, sheet, box.w, box.h).flatMap((item) => (item.kind === "generated" ? placeCellHits(doc, item.column.drawing.hits ?? [], item.x, item.y, item.scale) : []));
  }
  const panel = panelSheetColumn(doc, sheet, (id) => typicalSheetOf(doc, id));
  return panel ? placeCellHits(doc, panel.drawing.hits ?? [], 0, 0, PAGE_DRAWING_SCALE) : [];
}

/** One read per model state and Sheet: a double-click, Enter and Tab each ask. */
const cache = new WeakMap<PlotDocument, Map<string, DrawnRow[]>>();

export function drawnRows(doc: PlotDocument, sheet: Sheet): DrawnRow[] {
  // Not kept while the art loads: the rows come once it lands.
  if (!artReady()) return [];
  let bySheet = cache.get(doc);
  if (!bySheet) cache.set(doc, (bySheet = new Map()));
  const key = sheet.id ?? "";
  let rows = bySheet.get(key);
  if (!rows) bySheet.set(key, (rows = drawnRowsNow(doc, sheet)));
  return rows;
}

/** The drawn rows as printed rows, for schedule-cell.ts. */
export function drawnPrintedRows(doc: PlotDocument, sheet: Sheet): PrintedRow[] {
  return drawnRows(doc, sheet).map(({ hit, kind, rowKey, deviceIds, x, y, h, k }) => {
    const cells = hit.cells;
    return {
      kind,
      rowKey,
      deviceIds,
      cells: cells.texts,
      columns: cells.heads.map((header, index) => ({ key: cells.keys[index] ?? "", header, weight: 1 })),
      lefts: cells.lefts.map((left) => x + (left - hit.x) * k),
      widths: cells.widths.map((width) => width * k),
      y,
      h,
      typePt: cells.typePt * k,
      ...(cells.why ? { why: cells.why } : {}),
    };
  });
}
