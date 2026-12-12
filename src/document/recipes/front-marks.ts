import type { Sheet } from "../sheet.ts";
import { COMBINED_TITLE, FRONT_TITLES, isFrontSheet } from "../front-sheets.ts";

/**
 * The cover, Legend and Drawing List carry a recipe and key like every page
 * Plot draws (slice 13 leftovers), so they lock, compare and detach: "cover",
 * "legend", and "drawingList" for the first Drawing List Sheet,
 * "drawingList:2" on for the ones it runs on to. A lock stays with the page.
 * The title is the one Plot writes there, so a title he typed still reads as his.
 */

type SectionLike = { readonly sheets: readonly Sheet[] };

function plotTitle(sheet: Sheet, page: number, combine: boolean): string {
  if (sheet.kind === "legend") return combine ? COMBINED_TITLE : FRONT_TITLES.legend;
  if (sheet.kind === "drawingList") return page > 1 ? `${FRONT_TITLES.drawingList} (continued)` : FRONT_TITLES.drawingList;
  return FRONT_TITLES.cover;
}

/** The Sections with each front page marked; the same array when every mark is already right. */
export function markFrontPages<S extends SectionLike>(sections: readonly S[], combine: boolean): S[] {
  let list = 0;
  let touched = false;
  const out = sections.map((section) => {
    let mine = false;
    const sheets = section.sheets.map((sheet) => {
      // A detached Drawing List page still counts: the pages after it keep their part of the list.
      if (sheet.detachedFrom?.recipe === "drawingList" && !isFrontSheet(sheet)) list += 1;
      if (!isFrontSheet(sheet)) return sheet;
      const page = sheet.kind === "drawingList" ? (list += 1) : 1;
      const key = sheet.kind === "drawingList" && page > 1 ? `drawingList:${page}` : sheet.kind;
      const mark = sheet.generated;
      const ours = plotTitle(sheet, page, combine);
      // Plot retitled it (the Legend once the list moves on to it): the mark follows.
      const retitled = mark && sheet.titleBlock.drawingTitle === ours && mark.title !== ours;
      if (mark && mark.recipe === sheet.kind && mark.key === key && !retitled) return sheet;
      // An old page's title is Plot's when it reads as Plot writes it; else it is his.
      const title = retitled ? ours : mark?.title ?? (sheet.titleBlock.drawingTitle.trim() === "" || sheet.titleBlock.drawingTitle === ours || sheet.titleBlock.drawingTitle === sheet.name ? sheet.titleBlock.drawingTitle : ours);
      mine = true;
      return { ...sheet, generated: { recipe: sheet.kind, key, title, ...(mark?.state === "locked" && mark.lock ? { state: mark.state, lock: mark.lock } : {}) } };
    });
    if (!mine) return section;
    touched = true;
    return { ...section, sheets } as S;
  });
  return touched ? out : (sections as S[]);
}
