import { placeFreeOverrides } from "./overrides.ts";
import type { Sheet } from "./sheet.ts";
import { TITLE_STRIP_DEPTH_IN, viewportBoxInches, VIEWPORT_LEFT_IN, VIEWPORT_MARGIN_IN } from "./sheet.ts";
import { PAGE_DRAWING_SCALE } from "./paper-tokens.ts";
import { panelJob, type PanelHost } from "./panel-layout/index.ts";
import { boardScheduleUnder, panelPageDrawing, panelPages, panelPageTitle, type PanelPage } from "./panel-layout/pages.ts";
import { handWorkOf } from "./recipes/generated.ts";
import { typicalSheetOf } from "./detail-sheets.ts";
import { isScheduleAlone } from "./schedule-placement.ts";
import { enclosureScheduleHeightIn11 } from "./gear-model/enclosure-schedule.ts";
import { enclosureScheduleInSet, enclosureScheduleRowCount, WALL_FIELD_SECTION } from "./wall-fields/sheets.ts";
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

/** Section H's pages. A Board Schedule that sits under the Enclosure Schedule on G's Sheet (`boardRide`) is no H page. */
export function panelLayoutPages(host: PanelSheetHost, sheetOf: (typicalId: string) => string | null): PanelPage[] {
  const pages = panelPages(panelJob(host), sheetOf, PAGE_H, PAGE_W);
  return boardRide(host, sheetOf, pages) || boardWentWithPage(host) ? pages.filter((page) => page.kind !== "schedule") : pages;
}

/** The Board Schedule sat on a page he detached: it stays there as his Shapes, so Section H does not print it again (as issue 843's riders). */
function boardWentWithPage(host: PanelSheetHost): boolean {
  if (isScheduleAlone(host as { readonly schedulesOff?: readonly string[] }, BOARD_SHARE)) return false;
  return host.sections.some((section) => section.sheets.some((sheet) => (sheet.detachedFrom?.riders ?? []).includes(BOARD_SHARE)));
}

/** The own-Sheet mark's name for the Board Schedule (schedule-placement.ts, `isScheduleAlone`). */
export const BOARD_SHARE = "board";

type SchedulePage = Extract<PanelPage, { kind: "schedule" }>;
/** The Board Schedule on the Enclosure Schedule's Sheet: its page, and where it starts and ends, in 11x17 inches. */
export type BoardRide = { readonly page: SchedulePage; readonly top: number; readonly bottom: number };

const held = (sheet: Sheet): boolean => handWorkOf(sheet) !== null || sheet.generated?.state === "locked";

/**
 * Does the Board Schedule print under the Enclosure Schedule on G's first Sheet? Schneider's small
 * packages set them so (Columbia SEC-I02: Enclosure Schedule, ACS Board Schedule, Power Supply and
 * Power Distribution down one sheet), and a new job's H01 was three short tables alone in a corner
 * (Oak Ridge walk, Nov 9, W4). It does when the set prints the Enclosure Schedule, the board tables
 * make one page, and both fit one Sheet. It keeps its own H Sheet when he asked for that
 * (`plot schedule sheets <job> board --own-sheet`), when its H Sheet holds his notes or a lock, or
 * when G's Sheet holds his notes and the tables are not on it yet.
 */
export function boardRide(host: PanelSheetHost, sheetOf: (typicalId: string) => string | null, all?: readonly PanelPage[]): BoardRide | null {
  const marks = host as { readonly schedulesOff?: readonly string[] };
  if (isScheduleAlone(marks, BOARD_SHARE) || isScheduleAlone(marks, "enclosure")) return null;
  const g = host.sections.find((item) => item.letter === WALL_FIELD_SECTION);
  const h = host.sections.find((item) => item.letter === PANEL_SECTION);
  if (g?.sheets.some((sheet) => sheet.detachedFrom?.recipe === "enclosureSchedule") || h?.sheets.some((sheet) => sheet.detachedFrom?.recipe === "boardSchedule")) return null;
  const own = h?.sheets.filter((sheet) => sheet.generated?.recipe === "boardSchedule") ?? [];
  if (own.some(held)) return null;
  const lead = g?.sheets.find((sheet) => sheet.generated?.recipe === "enclosureSchedule");
  if (lead && held(lead) && own.length > 0) return null;
  const wall = host as unknown as Parameters<typeof enclosureScheduleInSet>[0];
  if (!enclosureScheduleInSet(wall)) return null;
  const pages = (all ?? panelPages(panelJob(host), sheetOf, PAGE_H, PAGE_W)).filter((page): page is SchedulePage => page.kind === "schedule");
  if (pages.length !== 1) return null;
  const top = enclosureScheduleHeightIn11(enclosureScheduleRowCount(wall));
  const { bottom } = boardScheduleUnder(pages[0]!, PAGE_W, PAGE_H, top);
  if (bottom > PAGE_H - BOARD_FOOT_PAD_IN) return null;
  return { page: pages[0]!, top, bottom };
}

/** Clear paper kept under the last table of a shared Sheet, in 11x17 inches. */
const BOARD_FOOT_PAD_IN = 0.25;

/** `boardRide` with the job's own Typical Sheet numbers, as every page of the set reads them. */
export function boardRideOf(host: PanelSheetHost): BoardRide | null {
  return boardRide(host, (id) => typicalSheetOf(host as unknown as Parameters<typeof typicalSheetOf>[0], id));
}

/** The Board Schedule's drawing for the Enclosure Schedule's Sheet, laid out at 11x17 size, or null when it has its own Sheet. */
export function boardRideColumn(host: PanelSheetHost): (GeneratedColumn & { readonly bottom: number }) | null {
  const ride = boardRideOf(host);
  if (!ride) return null;
  const { drawing, bottom } = boardScheduleUnder(ride.page, PAGE_W, PAGE_H, ride.top);
  return { drawing, box: { x: 0, y: 0, w: PAGE_W, h: PAGE_H }, hash: contentHash(JSON.stringify(drawing.prims)), bottom };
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
  const key = [host.devices, host.typicals, host.sections, host.stencil, placeFreeOverrides(host.overrides)];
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
  return typeSheetIn(host, panelLayoutPages(host, sheetOf), letter);
}

/**
 * `panelTypeSheet` for many types of one job: Section H's pages are laid out once, on the first ask. The Enclosure
 * Schedule asks for each of its rows, and laying the pages out for each took a third of a second on 30 panels (2026-12-22).
 */
export function panelTypeSheets(host: PanelSheetHost, sheetOf: (typicalId: string) => string | null): (letter: string) => string | null {
  let pages: readonly PanelPage[] | null = null;
  return (letter) => typeSheetIn(host, (pages ??= panelLayoutPages(host, sheetOf)), letter);
}

function typeSheetIn(host: PanelSheetHost, pages: readonly PanelPage[], letter: string): string | null {
  const index = pages.findIndex((page) => page.kind === "type" && page.type.letter === letter);
  const section = host.sections.find((item) => item.letter === PANEL_SECTION);
  const page = pages[index];
  const sheet = (page && section?.sheets.find((one) => one.kind === "detail" && one.generated?.key === panelPageKey(page))) ?? section?.sheets.filter((one) => one.kind === "detail")[index];
  return sheet ? drawingNumber(sheet.id) : null;
}

/**
 * The Sheet the Tables pane's Board Schedule or Termination Schedule button opens: the Board Schedule's own H Sheet,
 * or G's Sheet when it sits under the Enclosure Schedule; the first Panel Type page for the terminations. Null for
 * any other table, or an old job whose pages carry no mark.
 */
export function panelTableSheet(host: PanelSheetHost, kind: string): Sheet | null {
  const find = (letter: string, recipe: string): Sheet | null => host.sections.find((item) => item.letter === letter)?.sheets.find((sheet) => sheet.generated?.recipe === recipe) ?? null;
  if (kind === "board") return find(PANEL_SECTION, "boardSchedule") ?? (boardRideOf(host) ? find(WALL_FIELD_SECTION, "enclosureSchedule") : null);
  if (kind === "termination") return find(PANEL_SECTION, "panelType");
  return null;
}
