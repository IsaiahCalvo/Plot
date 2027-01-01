import { applyAction, type PlotDocument } from "./model.ts";
import { floorPlanTitle, parseFloor } from "./floor-label.ts";
import { allSheets, drawingNumber, type Sheet } from "./sheet.ts";
import type { PlaceUnderlayInput } from "./underlay.ts";

/**
 * A PDF brought in with more than one of its pages (KAL-1067): each picked
 * page becomes a Page of its own. The first goes on the empty plan Page he is
 * on, the rest on new Pages after it, named as the PDF names them.
 */

export type PageIn = PlaceUnderlayInput & {
  /** The PDF's own name for the page: its bookmark, its label or its sheet number. Empty when it has none. */
  readonly title: string;
};

const FLOOR_WORDS = /\b(?:(?:sub-?basement|basement|cellar|roof|mezzanine)\b|(?:\w+)\s+(?:floor|level)\b|(?:floor|level)\s+\w+)/i;

/** The floor a page's name says ("E-102 Second Floor Power Plan"), or null. */
export function floorInTitle(title: string): number | null {
  const said = FLOOR_WORDS.exec(title.replace(/[-_]/g, " "))?.[0];
  return said ? parseFloor(said) : null;
}

const isDefaultTitle = (sheet: Sheet): boolean => (sheet.titleBlock.drawingTitle || sheet.name) === floorPlanTitle(sheet.buildingFloor);

/** The job with these pages on it, and the ids of the Pages they went on. */
export function putPagesIn(document: PlotDocument, sheetId: string, pages: readonly PageIn[], now?: Date): { document: PlotDocument; sheetIds: string[] } {
  const letter = document.sections.find((section) => section.sheets.some((sheet) => sheet.id === sheetId))?.letter;
  if (!letter) throw new Error("Open a floor plan Page first.");
  let next = document;
  const run = (action: Parameters<typeof applyAction>[0]["action"]): void => { next = applyAction({ document: next, action, ...(now ? { now } : {}) }); };
  const sheetIds = pages.map(({ title, ...source }, index) => {
    let id = sheetId;
    if (index > 0) {
      const had = new Set(allSheets(next).map((sheet) => sheet.id));
      run({ type: "createSheet", section: letter, name: title || `Page ${source.page ?? index + 1}`, buildingFloor: floorInTitle(title) ?? 1 });
      id = allSheets(next).find((sheet) => !had.has(sheet.id))!.id;
    }
    run({ type: "placeUnderlay", sheetId: id, ...source });
    const at = allSheets(next).find((sheet) => sheet.id === id)!;
    if (index === 0 && title && isDefaultTitle(at)) run({ type: "editTitleBlockField", sheetId: id, edit: { field: "drawingTitle", value: title } });
    // Placed at a standard scale: locked, as one plan placed at its scale is, so a wheel tick can't leave it at 1" = 22'-5 3/8".
    if (source.placeAt && at.viewport.drawingScale && at.viewLocked !== true) run({ type: "setViewLocked", sheetId: id, on: true });
    return id;
  });
  return { document: next, sheetIds };
}

/** "B01 to B21" for the toast. */
export function pagesInWords(sheetIds: readonly string[]): string {
  const first = drawingNumber(sheetIds[0] ?? "");
  return sheetIds.length > 1 ? `${sheetIds.length} pages, ${first} to ${drawingNumber(sheetIds.at(-1)!)}` : `1 page, ${first}`;
}
