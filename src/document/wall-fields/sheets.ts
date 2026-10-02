import { detailIds, makeDetailSheet, sameSheet, takenNumbers } from "../detail-sheets.ts";
import { titleSourceSheet, type Sheet } from "../sheet.ts";
import { wallFieldPlan, wallFieldSet, type WallColumn } from "./columns.ts";
import type { WallFieldHost } from "./closets.ts";

/**
 * Section G lays itself out from the job, the way the detail Sections do
 * (decisions 2, 3 and 8): one wall layout and one rack elevation per closet,
 * four to a Sheet, side by side, scale None. The Sheets are Plot's detail
 * Sheets in Section G, so they cannot be deleted or moved by hand and they
 * keep his title block edits by id. Any edit to the Devices, their Typicals
 * or cables, or a closet setting draws them again in the same step.
 */

export const WALL_FIELD_SECTION = "G";
export const WALL_FIELD_TITLE = "Wall Layouts and Rack Elevations";
export const WALL_FIELD_COLUMNS = 4;

type SectionLike = { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] };

export function isWallFieldSheet(sheet: Pick<Sheet, "kind" | "id">): boolean {
  return sheet.kind === "detail" && /^G\d+$/.test(sheet.id);
}

function title(index: number, count: number): string {
  return count > 1 ? `${WALL_FIELD_TITLE} ${index + 1} of ${count}` : WALL_FIELD_TITLE;
}

export function withWallFieldSheets<S extends SectionLike>(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly S[]; readonly project: { readonly name: string } }): readonly S[] {
  const count = Math.ceil(wallFieldPlan(host).entries.length / WALL_FIELD_COLUMNS);
  let changed = false;
  const sections = host.sections.map((section): S => {
    if (section.letter !== WALL_FIELD_SECTION) return section;
    const old = section.sheets.filter(isWallFieldSheet);
    if (count === 0 && old.length === 0) return section;
    const plain = section.sheets.filter((sheet) => !isWallFieldSheet(sheet));
    const ids = detailIds(section.letter, count, takenNumbers(section));
    const byId = new Map(old.map((sheet) => [sheet.id, sheet]));
    const titleFrom = titleSourceSheet(host as unknown as Parameters<typeof titleSourceSheet>[0])?.titleBlock;
    const made = ids.map((id, index) => makeDetailSheet(id, title(index, count), host.project.name, byId.get(id), titleFrom));
    if (made.length === old.length && made.every((sheet, index) => sameSheet(sheet, old[index]!))) return section;
    changed = true;
    return { ...section, title: count ? section.title || WALL_FIELD_TITLE : section.title === WALL_FIELD_TITLE ? "" : section.title, sheets: [...plain, ...made.map((sheet, index) => (old[index] && sameSheet(sheet, old[index]!) ? old[index]! : sheet))] } as unknown as S;
  });
  return changed ? sections : host.sections;
}

/** The columns one G Sheet prints, left to right. */
export function wallColumnsOnSheet(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly SectionLike[] }, sheet: Sheet): readonly WallColumn[] {
  if (!isWallFieldSheet(sheet)) return [];
  const section = host.sections.find((item) => item.letter === WALL_FIELD_SECTION);
  const index = section?.sheets.filter(isWallFieldSheet).findIndex((one) => one.id === sheet.id) ?? -1;
  if (index < 0) return [];
  return wallFieldSet(host).columns.slice(index * WALL_FIELD_COLUMNS, (index + 1) * WALL_FIELD_COLUMNS);
}
