import { floorLabel, parseFloor, sheetFloorLabel } from "./floor-label.ts";
import { hasFloorAreas } from "./floor-areas.ts";
import { previewAction, type PlotAction, type PlotDocument } from "./model.ts";
import { allSheets, drawingNumber, type Sheet } from "./sheet.ts";
import type { PagePlace } from "./walk-record.ts";
import type { WalkChange } from "./walk-resend.ts";

/**
 * A page's Building, Wing and Floor, typed in Walkthru after the job first took the walk (KAL-1055). They came with a
 * new page only, so a place filled in later never reached Plot, its tags or its schedules.
 */

const FIELDS = ["building", "wing", "floor"] as const;
type Field = (typeof FIELDS)[number];
const TITLE: Readonly<Record<Field, string>> = { building: "Building", wing: "Wing", floor: "Floor" };
const clean = (value: unknown): string => (typeof value === "string" || typeof value === "number" ? String(value).trim().replace(/\s+/g, " ") : "");

export function placeOf(page: { readonly building?: unknown; readonly wing?: unknown; readonly floor?: unknown }): PagePlace {
  return Object.fromEntries(FIELDS.flatMap((field) => (clean(page[field]) ? [[field, clean(page[field])]] : [])));
}

/**
 * The Floor a Sheet shares with other apps. A new page that came with none stands on floor 1, which nobody said, so
 * nothing is said of it until someone gives it another.
 */
export function sharedFloor(document: Pick<PlotDocument, "walks">, sheet: Sheet): string | undefined {
  const key = sheet.suitePage;
  const noneSaid = key && sheet.buildingFloor === 1 && !sheet.importedFloorLabel && !hasFloorAreas(sheet)
    && document.walks?.some((walk) => walk.places?.[key]) && !document.walks.some((walk) => walk.places?.[key]?.floor);
  return noneSaid ? undefined : sheetFloorLabel(sheet);
}

/** The walk's floor words as a Sheet says them: "2" for "2", "Level 2" for "Level 2". A new page with none is on floor 1. */
function floorHere(words: string): { readonly code: number | null; readonly own?: string; readonly shown: string } {
  if (!words) return { code: 1, shown: floorLabel(1) };
  const code = parseFloor(words);
  const plain = code === null ? "" : floorLabel(code);
  const own = code === null || (/[a-z]/i.test(words) && words.toLowerCase() !== plain.toLowerCase()) ? words : undefined;
  return { code, ...(own ? { own } : {}), shown: own ?? plain };
}

export function placeChanges(input: {
  document: PlotDocument;
  /** The walk's pages this job had already: the Sheet, and the place the walk says now. */
  pages: readonly { readonly key: string; readonly sheetId: string; readonly place: PagePlace }[];
  sent: ReadonlyMap<string, PagePlace>;
  /** A building's name as this job writes it: a long one is cut. */
  short: (building: string) => string;
  ticks: Readonly<Record<string, boolean>>;
  older?: boolean;
}): { changes: WalkChange[]; actions: PlotAction[]; document: PlotDocument } {
  const changes: WalkChange[] = [];
  const actions: PlotAction[] = [];
  let document = input.document;
  const step = (action: PlotAction) => {
    document = previewAction({ document, action });
    actions.push(action);
  };
  const shown = (field: Field, words: string): string => (field === "floor" ? floorHere(words).shown : field === "building" && words ? input.short(words) : words);
  const onSheet = (sheet: Sheet, field: Field): string => (field === "floor" ? sheetFloorLabel(sheet) : clean(sheet[field]));

  for (const page of input.pages) {
    const sheet = allSheets(document).find((one) => one.id === page.sheetId);
    if (!sheet) continue;
    const was = input.sent.get(page.key);
    for (const field of FIELDS) {
      const words = page.place[field] ?? "";
      const before = was?.[field] ?? "";
      // The same as the last time is no change, and a floor taken off leaves the Sheet the one it has.
      if (was ? words === before : !words) continue;
      if (field === "floor" && (!words || hasFloorAreas(sheet))) continue;
      const here = onSheet(sheet, field);
      const to = shown(field, words);
      if (here.toLowerCase() === to.toLowerCase()) continue;
      const untouched = here === shown(field, before);
      const why = input.older ? "This file is older than the last one." : untouched ? undefined : was ? "You changed this here." : "Plot can't tell if you changed this here.";
      const id = `${field}:${page.key}`;
      const ticked = input.ticks[id] ?? !why;
      const number = drawingNumber(sheet.id);
      const said = (value: string) => (value ? `"${value}"` : "blank");
      changes.push({ id, kind: field, tag: number, words: `${number} ${TITLE[field]}: ${said(here)} to ${said(to)}`, ticked, ...(why ? { why } : {}) });
      if (!ticked) continue;
      if (field === "building") step({ type: "setSheetBuilding", sheetId: sheet.id, building: to });
      else if (field === "wing") step({ type: "setSuiteFields", sheetId: sheet.id, wing: to });
      else {
        const { code, own } = floorHere(words);
        if (code !== null) step({ type: "setSheetBuildingFloor", sheetId: sheet.id, buildingFloor: code });
        if (own) step({ type: "setSuiteFields", sheetId: sheet.id, importedFloorLabel: own });
      }
    }
  }
  return { changes, actions, document };
}
