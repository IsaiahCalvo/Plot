import { PAGE_DRAWING_SCALE } from "../paper-tokens.ts";
import { detailIds, makeDetailSheet, sameSheet, takenNumbers } from "../detail-sheets.ts";
import { titleSourceSheet, type Sheet } from "../sheet.ts";
import { wallFieldPlan, wallFieldSet, type WallColumn } from "./columns.ts";
import type { WallFieldHost } from "./closets.ts";
import { wallFieldItems } from "./layout.ts";
import type { DetailItem } from "../detail-layout.ts";
import { contentHash } from "../typical-drawing.ts";
import { enclosureRows, enclosureScheduleDrawing, type EnclosureRow, type TypeOf } from "../gear-model/enclosure-schedule.ts";
import { panelJob, panelTypeOf, type PanelHost } from "../panel-layout/index.ts";
import { panelTypeSheet, type PanelSheetHost } from "../panel-sheets.ts";

/**
 * Section G lays itself out from the job, the way the detail Sections do
 * (decisions 2, 3 and 8): one closet to a Sheet, its wall layout and its
 * rack elevation side by side, scale None, the drawings as large as the
 * Sheet allows (Schneider gives one wall half an 11 x 17 sheet). The Sheets are Plot's detail
 * Sheets in Section G, so they cannot be deleted or moved by hand and they
 * keep his title block edits by id. Any edit to the Devices, their Typicals
 * or cables, or a closet setting draws them again in the same step.
 */

export const WALL_FIELD_SECTION = "G";
export const WALL_FIELD_TITLE = "Wall Layouts and Rack Elevations";
/** Most columns a G Sheet holds: one closet's wall layout and rack elevation. */
export const WALL_FIELD_COLUMNS = 2;

/** Entries grouped a Sheet each: one closet's columns, in the set's order. */
export function wallPageGroups<T extends { readonly id: string }>(entries: readonly T[]): T[][] {
  const pages: T[][] = [];
  let last = "";
  for (const e of entries) {
    const closet = e.id.slice(0, e.id.lastIndexOf(":"));
    const page = pages.at(-1);
    if (page && closet === last && page.length < WALL_FIELD_COLUMNS) page.push(e);
    else pages.push([e]);
    last = closet;
  }
  return pages;
}

type SectionLike = { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] };

export function isWallFieldSheet(sheet: Pick<Sheet, "kind" | "id">): boolean {
  return sheet.kind === "detail" && /^G\d+$/.test(sheet.id);
}

export const ENCLOSURE_TITLE = "Enclosure Schedule";

function title(index: number, count: number, schedule: boolean): string {
  if (schedule && index === 0) return ENCLOSURE_TITLE;
  const at = index - (schedule ? 1 : 0);
  const walls = count - (schedule ? 1 : 0);
  return walls > 1 ? `${WALL_FIELD_TITLE} ${at + 1} of ${walls}` : WALL_FIELD_TITLE;
}

/** Panel Type and its H Sheet for a panel tag, from Section H. */
function typeOfHost(host: unknown): TypeOf {
  const job = panelJob(host as PanelHost);
  return (tag) => {
    const type = panelTypeOf(job, tag);
    return type ? { letter: type.letter, sheet: panelTypeSheet(host as PanelSheetHost, type.letter, () => null) ?? "" } : null;
  };
}

/** The Enclosure Schedule's rows (SEC-G01). */
export function enclosureScheduleRows(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly SectionLike[] }): EnclosureRow[] {
  return enclosureRows(wallFieldPlan(host).gear, typeOfHost(host));
}

/** Does Section G open with the Enclosure Schedule? Once any closet has an enclosure. */
function hasSchedule(host: WallFieldHost): boolean {
  return wallFieldPlan(host).gear.some((g) => g.wall.some((i) => i.panelTag !== undefined || i.kind === "alarmPanel" || i.kind === "lensHead"));
}

/** G Sheets in drawing-number order, so a wall Sheet added after the schedules still prints by its number. */
function byNumber(sheets: readonly Sheet[]): Sheet[] {
  const n = (sheet: Sheet) => Number(/\d+/.exec(sheet.id)?.[0] ?? 0);
  return [...sheets].sort((a, b) => n(a) - n(b));
}

export function withWallFieldSheets<S extends SectionLike>(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly S[]; readonly project: { readonly name: string } }): readonly S[] {
  const schedule = hasSchedule(host);
  const walls = wallPageGroups(wallFieldPlan(host).entries).length;
  const count = walls + (schedule && walls > 0 ? 1 : 0);
  let changed = false;
  const sections = host.sections.map((section): S => {
    if (section.letter !== WALL_FIELD_SECTION) return section;
    const old = section.sheets.filter(isWallFieldSheet);
    if (count === 0 && old.length === 0) return section;
    const plain = section.sheets.filter((sheet) => !isWallFieldSheet(sheet));
    const ids = detailIds(section.letter, count, takenNumbers(section));
    const byId = new Map(old.map((sheet) => [sheet.id, sheet]));
    const titleFrom = titleSourceSheet(host as unknown as Parameters<typeof titleSourceSheet>[0])?.titleBlock;
    const made = ids.map((id, index) => makeDetailSheet(id, title(index, count, schedule && walls > 0), host.project.name, byId.get(id), titleFrom));
    if (made.length === old.length && made.every((sheet, index) => sameSheet(sheet, old[index]!))) return section;
    changed = true;
    return { ...section, title: count ? section.title || WALL_FIELD_TITLE : section.title === WALL_FIELD_TITLE ? "" : section.title, sheets: byNumber([...plain, ...made.map((sheet, index) => (old[index] && sameSheet(sheet, old[index]!) ? old[index]! : sheet))]) } as unknown as S;
  });
  return changed ? sections : host.sections;
}

/** The columns one G Sheet prints, left to right. */
export function wallColumnsOnSheet(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly SectionLike[] }, sheet: Sheet): readonly WallColumn[] {
  if (!isWallFieldSheet(sheet)) return [];
  const section = host.sections.find((item) => item.letter === WALL_FIELD_SECTION);
  let index = section?.sheets.filter(isWallFieldSheet).findIndex((one) => one.id === sheet.id) ?? -1;
  if (hasSchedule(host)) index -= 1;
  if (index < 0) return [];
  return wallPageGroups(wallFieldSet(host).columns)[index] ?? [];
}

/** Is this G Sheet the Enclosure Schedule? */
export function isEnclosureScheduleSheet(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly SectionLike[] }, sheet: Sheet): boolean {
  if (!isWallFieldSheet(sheet) || !hasSchedule(host)) return false;
  const section = host.sections.find((item) => item.letter === WALL_FIELD_SECTION);
  return section?.sheets.filter(isWallFieldSheet)[0]?.id === sheet.id;
}

/** What a G Sheet paints, in Viewport inches: the Enclosure Schedule, or its closets' columns. */
export function wallSheetItems(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly SectionLike[] }, sheet: Sheet, w: number, h: number): DetailItem[] {
  if (isEnclosureScheduleSheet(host, sheet)) {
    // Laid out at 11x17 size and placed scaled up, so its sizes are Schneider's as written (2026-10-04).
    const k = PAGE_DRAWING_SCALE;
    const drawing = enclosureScheduleDrawing(enclosureScheduleRows(host), w / k, h / k);
    return [{ kind: "generated", x: 0, y: 0, scale: k, typicalId: "", column: { drawing, box: { x: 0, y: 0, w: w / k, h: h / k }, hash: contentHash(JSON.stringify(drawing.prims)) } }];
  }
  return wallFieldItems(wallColumnsOnSheet(host, sheet), w, h);
}
