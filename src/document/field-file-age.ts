import type { FieldPackage, FieldSuggestion } from "./field-changes.ts";
import { sheetOfPage } from "./field-changes.ts";
import type { PlotAction, PlotDocument } from "./model.ts";
import { allSheets } from "./sheet.ts";
import { mediaBySurvey } from "./walk-record.ts";

/**
 * An older file of field changes opened after a newer one (KAL-1055). Each Sheet keeps when the last file it took
 * changes from was made (`Sheet.fieldSentAt`). What an older file says of that Sheet is offered with no tick: it was
 * so once, and the field has changed it since.
 */
export type FieldFileAge = {
  /** Why some changes have no tick; blank when none of them is older. */
  readonly words: string;
  readonly older: (suggestion: FieldSuggestion) => boolean;
  /** What to add when changes are taken, so the job knows this file came. It goes first: a deleted Device can take its Sheet along. */
  readonly actions: readonly PlotAction[];
};

export function fieldFileAge(document: PlotDocument, pkg: FieldPackage, suggestions: readonly FieldSuggestion[]): FieldFileAge {
  const at = typeof pkg.exportedAt === "string" ? pkg.exportedAt.trim() : "";
  if (pkg.sourceApp !== "survey" || !Number.isFinite(Date.parse(at))) return { words: "", older: () => false, actions: [] };
  const sheets = allSheets(document);
  const newer = new Set(sheets.filter((sheet) => sheet.fieldSentAt && Date.parse(sheet.fieldSentAt) > Date.parse(at)).map((sheet) => sheet.id));
  const sheetOf = new Map(newer.size ? document.devices.flatMap((device) => (device.placement.kind === "placed" ? [[device.id, device.placement.sheetId] as const] : [])) : []);
  const older = (one: FieldSuggestion): boolean =>
    ("sheetId" in one && newer.has(one.sheetId)) || ("deviceId" in one && newer.has(sheetOf.get(one.deviceId) ?? ""));
  const count = newer.size ? suggestions.filter(older).length : 0;
  const came = new Set((pkg.pages ?? []).flatMap((page) => sheetOfPage(sheets, page, pkg.sourceApp)?.id ?? []));
  const media = mediaBySurvey(document, pkg.walkMedia);
  return {
    words: count === 0 ? ""
      : count === suggestions.length ? "This file is older than the last one this job took from Survey, so nothing is ticked."
        : "Some of these changes are older than the last ones this job took from Survey, so they aren't ticked.",
    older,
    actions: [
      ...[...came].filter((id) => !newer.has(id)).map((sheetId) => ({ type: "setSuiteFields", sheetId, fieldSentAt: at }) as const),
      ...media.walks.map((walk) => ({ type: "keepWalk", walk }) as const),
      ...media.off.map(({ suiteId, ids }) => ({ type: "keepJobItemData", key: suiteId, bySuite: true, takeOff: ids, byField: true }) as const),
    ],
  };
}
