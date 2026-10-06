import type { Sheet } from "./sheet.ts";
import { TITLE_STRIP_DEPTH_IN, viewportBoxInches, VIEWPORT_LEFT_IN, VIEWPORT_MARGIN_IN } from "./sheet.ts";
import { PAGE_DRAWING_SCALE } from "./paper-tokens.ts";
import { panelJob, type PanelHost } from "./panel-layout/index.ts";
import { panelPageDrawing, panelPages, panelPageTitle, type PanelPage } from "./panel-layout/pages.ts";
import { contentHash, type GeneratedColumn } from "./typical-drawing.ts";
import { drawingNumber } from "./sheet.ts";
import { EDC_ARCH_D_TEMPLATE } from "./template.ts";

/**
 * Section H, panel layouts (wall-fields-and-racks decision 2): detail Sheets
 * Plot lays out from the job's ACP Devices and doors, like the typicals' L
 * and O Sheets. The first Sheets carry the Board Schedule, then one Sheet
 * per Panel Type. Each Sheet's drawing is one generated item in Viewport
 * inches, so the desk and the Issue PDF paint it with the typicals' code.
 */

export const PANEL_SECTION = "H";
export const PANEL_SECTION_TITLE = "Panel Layouts";

/** The drawing area's height, in inches on the 11x17 sheet: a panel page is laid out at 11x17 size (`PAGE_DRAWING_SCALE`). */
const PAGE_H = (EDC_ARCH_D_TEMPLATE.paper.heightIn - VIEWPORT_MARGIN_IN * 2) / PAGE_DRAWING_SCALE;
const PAGE_W = (EDC_ARCH_D_TEMPLATE.paper.widthIn - TITLE_STRIP_DEPTH_IN - VIEWPORT_LEFT_IN) / PAGE_DRAWING_SCALE;

export type PanelSheetHost = Omit<PanelHost, "sections"> & { readonly sections: readonly { readonly letter: string; readonly sheets: readonly Sheet[] }[] };

export function panelLayoutPages(host: PanelSheetHost, sheetOf: (typicalId: string) => string | null): PanelPage[] {
  return panelPages(panelJob(host), sheetOf, PAGE_H, PAGE_W);
}

/** What a panel page shows, as its key: "panelType:<ACP id>" or "boardSchedule:1" (detail-sheets.ts wants these). */
export function panelPageKey(page: PanelPage): string {
  return page.kind === "type" ? `panelType:${page.type.builds[0]?.panel.device.id ?? page.type.letter}` : `boardSchedule:${page.index + 1}`;
}

/**
 * Which of the recipe's pages a Sheet is: by its key, so a page he detached
 * (slice 13) does not shift the pages after it; by its place among the
 * Section's detail Sheets for an old page with no mark.
 */
function pageIndexOf(pages: readonly PanelPage[], sheets: readonly Sheet[], sheet: Sheet): number {
  const key = sheet.generated?.key;
  const byKey = key ? pages.findIndex((page) => panelPageKey(page) === key) : -1;
  return byKey >= 0 ? byKey : sheets.filter((one) => one.kind === "detail").findIndex((one) => one.id === sheet.id);
}

export function panelSheetTitles(host: PanelSheetHost, sheetOf: (typicalId: string) => string | null): string[] {
  return panelLayoutPages(host, sheetOf).map(panelPageTitle);
}

const cache = new WeakMap<Sheet, { key: unknown[]; column: GeneratedColumn | null }>();

/** The generated drawing for one panel Sheet, laid out in 11x17 inches (place it at `PAGE_DRAWING_SCALE`), or null when this Sheet is not one. */
export function panelSheetColumn(host: PanelSheetHost, sheet: Sheet, sheetOf: (typicalId: string) => string | null): GeneratedColumn | null {
  const section = host.sections.find((item) => item.sheets.some((one) => one.id === sheet.id));
  if (section?.letter !== PANEL_SECTION || sheet.kind !== "detail") return null;
  const key = [host.devices, host.typicals, host.sections, host.stencil, host.overrides];
  const hit = cache.get(sheet);
  if (hit && hit.key.every((item, index) => item === key[index])) return hit.column;
  const pages = panelLayoutPages(host, sheetOf);
  const page = pages[pageIndexOf(pages, section.sheets, sheet)];
  const box = viewportBoxInches(sheet);
  const column = page ? makeColumn(host, page, box.w / PAGE_DRAWING_SCALE, box.h / PAGE_DRAWING_SCALE, sheetOf) : null;
  cache.set(sheet, { key, column });
  return column;
}

function makeColumn(host: PanelSheetHost, page: PanelPage, w: number, h: number, sheetOf: (typicalId: string) => string | null): GeneratedColumn {
  const drawing = panelPageDrawing(panelJob(host), page, w, h, sheetOf);
  return { drawing, box: { x: 0, y: 0, w, h }, hash: contentHash(JSON.stringify(drawing.prims)) };
}

/** "H02": the Sheet a Panel Type prints on. */
export function panelTypeSheet(host: PanelSheetHost, letter: string, sheetOf: (typicalId: string) => string | null): string | null {
  const pages = panelLayoutPages(host, sheetOf);
  const index = pages.findIndex((page) => page.kind === "type" && page.type.letter === letter);
  const section = host.sections.find((item) => item.letter === PANEL_SECTION);
  const page = pages[index];
  const sheet = (page && section?.sheets.find((one) => one.kind === "detail" && one.generated?.key === panelPageKey(page))) ?? section?.sheets.filter((one) => one.kind === "detail")[index];
  return sheet ? drawingNumber(sheet.id) : null;
}
