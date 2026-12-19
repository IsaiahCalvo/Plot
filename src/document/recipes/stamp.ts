import type { PlotDocument } from "../model.ts";
import type { Sheet } from "../sheet.ts";
import { detailWants, isDetailSheet } from "../detail-sheets.ts";
import { isRiserSheet, riserWants, RISER_SECTION } from "../riser/riser-sheets.ts";
import { isWallFieldSheet, wallFieldWants, WALL_FIELD_SECTION } from "../wall-fields/sheets.ts";
import { setScheduleKindOfSheet, setSchedulesOnSheets, setScheduleWants } from "../set-schedules/sheets.ts";
import { SET_SCHEDULE_INFO, SET_SCHEDULE_KINDS } from "../set-schedules/index.ts";
import type { RiserHost } from "../riser/riser-model.ts";
import type { PageWant } from "./generated.ts";
import { sheetNumber } from "./reconcile.ts";

/**
 * A PLT from before slice 7 has no marks on its pages. It was saved laid out,
 * so each page shows what its place says: the first wall page the first
 * closet, the second Door Details page the second. Opening it marks every page
 * with that key, and nothing else changes: same numbers, titles and drawings.
 * A title Plot wrote is marked as Plot's; one he typed is marked as his.
 */

/** Plot's own words on an unmarked page: its name, or a recipe title ("Door Details 2 of 3", "Security Systems Riser"). */
function plotWrote(sheet: Sheet, want: PageWant): boolean {
  const title = sheet.titleBlock.drawingTitle;
  if (title === sheet.name) return true;
  if (/ (Details|Schedule|Riser|Elevations|Materials)( \d+ of \d+)?$/.test(title)) return true;
  return title.startsWith(want.title.replace(/ \d+ of \d+$/, ""));
}

function mark(sheets: readonly Sheet[], wants: readonly PageWant[], marks: Map<Sheet, Sheet>): void {
  const unmarked = sheets.filter((sheet) => !sheet.generated).sort((a, b) => sheetNumber(a.id) - sheetNumber(b.id));
  unmarked.forEach((sheet, index) => {
    const want = wants[index];
    if (!want) return;
    const title = plotWrote(sheet, want) ? sheet.titleBlock.drawingTitle : want.title;
    marks.set(sheet, { ...sheet, generated: { recipe: want.recipe, key: want.key, title } });
  });
}

/** The Sections with every unmarked generated page marked by its place. The same array when every page has its mark. */
export function stampPageKeys(document: PlotDocument): PlotDocument["sections"] {
  const all = document.sections.flatMap((section) => section.sheets);
  const unmarked = (test: (sheet: Sheet) => boolean) => all.some((sheet) => test(sheet) && !sheet.generated);
  if (!unmarked((sheet) => isRiserSheet(sheet) || isDetailSheet(sheet) || setScheduleKindOfSheet(sheet) !== null)) return document.sections;
  const marks = new Map<Sheet, Sheet>();
  const on = setSchedulesOnSheets(document.sections);
  const details = detailWants(document);
  for (const section of document.sections) {
    const kinds = SET_SCHEDULE_KINDS.filter((kind) => on.has(kind) && SET_SCHEDULE_INFO[kind].section === section.letter);
    for (const kind of kinds) mark(section.sheets.filter((sheet) => setScheduleKindOfSheet(sheet) === kind), setScheduleWants(document, [kind]), marks);
    if (section.letter === RISER_SECTION) mark(section.sheets.filter(isRiserSheet), riserWants(document as unknown as RiserHost), marks);
    if (section.letter === WALL_FIELD_SECTION) mark(section.sheets.filter(isWallFieldSheet), wallFieldWants(document), marks);
    else mark(section.sheets.filter(isDetailSheet), details.get(section.letter)?.wants ?? [], marks);
  }
  if (marks.size === 0) return document.sections;
  return document.sections.map((section) => (section.sheets.some((sheet) => marks.has(sheet)) ? { ...section, sheets: section.sheets.map((sheet) => marks.get(sheet) ?? sheet) } : section));
}
