import type { PlotDocument } from "./model.ts";
import { buildPatchingScheduleOn, isPatchingSheet, patchingLinesOf, PATCHING_KEY_PREFIX, PATCHING_SECTION, PATCHING_TITLE, patchingSheetIndex } from "./patching.ts";
import { numberSections } from "./recipes/reconcile.ts";
import { isScheduleAlone, isScheduleOff, parseSchedulesOff, parseTableViews, withScheduleAlone, withScheduleKept, withScheduleOff, withTableView, type TableView } from "./schedule-placement.ts";
import { SET_SCHEDULE_INFO, SET_SCHEDULE_KINDS, isSetScheduleKind } from "./set-schedules/index.ts";
import { withDetailSheets } from "./detail-sheets.ts";
import { WALL_SHARE, withWallFieldSheets } from "./wall-fields/sheets.ts";
import { BOARD_SHARE } from "./panel-sheets.ts";
import { ENCLOSURE_LEAD, patchingRide, settlingPatching, setScheduleRowCount, setSchedulesInSet, setSchedulesOnSheets, withSetScheduleSheets } from "./set-schedules/sheets.ts";
import { applyRenumber } from "./sheet-actions.ts";
import type { Sheet } from "./sheet.ts";
import { customIdOf, customSpec, customTableOf, isCustomKind } from "./tables/custom.ts";

/**
 * The steps that place a schedule (slice 12): put it in the set or take it
 * off, and save what it prints. Every printed schedule ("camera", "access",
 * "cable", ..., "patching") goes through these, from the desk's Print control
 * and from `plot schedule sheets|columns`.
 */

export class ScheduleActionError extends Error {
  readonly name = "ScheduleActionError";
}

/** The printed schedules: the nine set schedules, the Camera Schedule and the Patching Schedule. */
export const PRINTED_SCHEDULES: readonly string[] = [...SET_SCHEDULE_KINDS, "patching"];

export function printedTitle(kind: string): string {
  if (kind === "patching") return PATCHING_TITLE;
  if (isCustomKind(kind)) return customSpec(kind).title;
  if (kind === BOARD_SHARE) return "Board Schedule";
  if (kind === WALL_SHARE) return "Existing Wall Layout";
  return isSetScheduleKind(kind) ? SET_SCHEDULE_INFO[kind].title : kind;
}

function patchingSections(document: PlotDocument, on: boolean): PlotDocument["sections"] {
  return buildPatchingScheduleOn({
    sections: document.sections,
    devices: document.devices,
    stencil: document.stencil,
    projectName: document.project.name,
    closets: document.closets,
    closetFloorRules: document.closetFloorRules,
    riser: document.riser,
  }, on) as PlotDocument["sections"];
}

/**
 * Put a schedule in the set (its Sheets appear now, even with no row yet) or
 * take it off (its Sheets go; one with his notes stays as a plain Sheet).
 */
export function scheduleInSetOn(document: PlotDocument, kind: string, on: boolean): PlotDocument {
  if (isCustomKind(kind)) return customInSetOn(document, kind, on);
  if (kind !== "patching" && !isSetScheduleKind(kind)) throw new ScheduleActionError(`Plot has no printed schedule called "${kind}".`);
  const placed = withScheduleOff(document.schedulesOff, kind, !on);
  const empty = on && kind !== "patching" && setScheduleRowCount(document, kind) === 0;
  const next: PlotDocument = { ...document, schedulesOff: empty ? withScheduleKept(placed, kind, true) : placed };
  if (kind === "patching") return { ...next, sections: patchingSections(next, on) };
  const kinds = setSchedulesInSet(next);
  if (on) kinds.add(kind);
  else kinds.delete(kind);
  return { ...next, sections: withSetScheduleSheets(next, kinds) as PlotDocument["sections"] };
}

/**
 * Give a short schedule its own Sheet, or let it share one again with its Section's other short
 * schedules (set-schedules/sheets.ts). The Sheets lay out again in the same step.
 */
export function scheduleAloneOn(document: PlotDocument, kind: string, alone: boolean): PlotDocument {
  if (kind === BOARD_SHARE) {
    // The Board Schedule shares the Enclosure Schedule's Sheet or keeps H01 (panel-sheets.ts): G, H and the short G schedules all follow.
    if (isScheduleAlone(document, kind) === alone) return document;
    const marked: PlotDocument = { ...document, schedulesOff: withScheduleAlone(document.schedulesOff, kind, alone) };
    return withBoardPages(marked);
  }
  if (kind === WALL_SHARE) {
    // The unsurveyed walls ride the Enclosure Schedule's Sheet or keep their own (wall-fields/sheets.ts, `wallRide`).
    if (isScheduleAlone(document, kind) === alone) return document;
    return withBoardPages({ ...document, schedulesOff: withScheduleAlone(document.schedulesOff, kind, alone) });
  }
  if (kind === "patching") {
    // The Patching Schedule rides a Section G schedule Sheet or keeps D01 (set-schedules/sheets.ts, `patchingRide`).
    if (isScheduleAlone(document, kind) === alone) return document;
    const marked: PlotDocument = { ...document, schedulesOff: withScheduleAlone(document.schedulesOff, kind, alone) };
    const ride = patchingRide(marked);
    const on = !isScheduleOff(marked, kind) && ride === null && (patchingLinesOf(marked).length > 0 || marked.sections.some((section) => section.sheets.some(isPatchingSheet)));
    return settlingPatching(ride?.key ?? null, () => withBoardPages({ ...marked, sections: patchingSections(marked, on) }));
  }
  if (!isSetScheduleKind(kind)) throw new ScheduleActionError(`Only a set schedule, the Board Schedule or the existing walls share a Page. Plot has: ${SET_SCHEDULE_KINDS.join(", ")}, ${BOARD_SHARE}, ${WALL_SHARE}.`);
  if (isScheduleAlone(document, kind) === alone) return document;
  // A schedule that rode Section G's Sheet from another Section changes that Sheet's name too (wall-fields/sheets.ts).
  return withBoardPages({ ...document, schedulesOff: withScheduleAlone(document.schedulesOff, kind, alone) });
}

/**
 * The Patching Schedule's ride moved between the Sheets `hosts` name (null: its own Sheets): only the Sheets
 * that carried or carry it are named and marked again, the Enclosure Schedule's by Section G, a set schedule's
 * by the set schedules.
 */
export function withPatchingHost(document: PlotDocument, hosts: readonly (string | null)[]): PlotDocument {
  const keys = hosts.filter((key): key is string => key !== null);
  let next = document;
  const lays = [...(keys.includes(ENCLOSURE_LEAD) ? [withWallFieldSheets] : []), ...(keys.some((key) => key !== ENCLOSURE_LEAD) ? [withSetScheduleSheets] : [])];
  for (const lay of lays) {
    const sections = (lay as (host: PlotDocument) => readonly unknown[])(next);
    if (sections !== next.sections) next = { ...next, sections: sections as PlotDocument["sections"] };
  }
  return next;
}

/** Sections G and H and the set schedules laid out again, after the Board Schedule moved between G's Sheet and its own. */
export function withBoardPages(document: PlotDocument): PlotDocument {
  let next = document;
  for (const lay of [withDetailSheets, withWallFieldSheets, withSetScheduleSheets] as const) {
    const sections = (lay as (host: PlotDocument) => readonly unknown[])(next);
    if (sections !== next.sections) next = { ...next, sections: sections as PlotDocument["sections"] };
  }
  return next;
}

/** Save what a schedule prints (columns, order, sort); null puts Plot's back. Its Sheets lay out again. */
export function tableViewOn(document: PlotDocument, kind: string, view: TableView | null): PlotDocument {
  if (kind === "patching") {
    // Its pages keep their rows: only what each one prints changes (patching-print.ts).
    const tableViews = withTableView(document.tableViews, kind, view);
    const { tableViews: _old, ...rest } = document;
    return { ...rest, ...(tableViews ? { tableViews } : {}) };
  }
  if (isCustomKind(kind)) {
    const found = customTableOf(document, customIdOf(kind));
    if (!found) throw new ScheduleActionError("That table is gone. It may have been deleted with its Page.");
    if (view?.sort && found.table.merges?.length) throw new ScheduleActionError("You can't sort a table with merged cells. Unmerge them first.");
    const tableViews = withTableView(document.tableViews, kind, view);
    const { tableViews: _old, ...rest } = document;
    // Its later pages follow in the same step (tables/custom-pages.ts).
    return { ...rest, ...(tableViews ? { tableViews } : {}) };
  }
  if (!isSetScheduleKind(kind)) throw new ScheduleActionError(`Plot has no printed schedule called "${kind}".`);
  const tableViews = withTableView(document.tableViews, kind, view);
  const { tableViews: _old, ...rest } = document;
  const next: PlotDocument = { ...rest, ...(tableViews ? { tableViews } : {}) };
  const sections = withSetScheduleSheets(next);
  return sections === next.sections ? next : { ...next, sections: sections as PlotDocument["sections"] };
}

/** Plot's words on an old Patching page: its name or a stock title. A title he typed is his. */
function patchingTitleOurs(sheet: Sheet): boolean {
  const title = sheet.titleBlock.drawingTitle;
  return title === sheet.name || new RegExp(`^${PATCHING_TITLE}( \\d+ of \\d+)?$`).test(title);
}

/**
 * Old Patching Sheets (PS1, PS2) open as the Patching Schedule's pages in
 * Section D with normal numbers (D01, D02 after his own Sheets), with the
 * same rows, notes and title block. The issues follow the new numbers, as
 * Renumber carries them, so each page keeps its Drawing List marks.
 */
function renumberOldPatching(document: PlotDocument): PlotDocument {
  const section = document.sections.find((item) => item.letter === PATCHING_SECTION);
  if (!section || !section.sheets.some((sheet) => isPatchingSheet(sheet) && !sheet.generated)) return document;
  const old = section.sheets.filter((sheet) => isPatchingSheet(sheet) && !sheet.generated);
  const count = old.length;
  const marked = section.sheets.map((sheet) => {
    if (!old.includes(sheet)) return sheet;
    const index = patchingSheetIndex(sheet.id) ?? 0;
    const title = patchingTitleOurs(sheet) ? sheet.titleBlock.drawingTitle : count === 1 ? PATCHING_TITLE : `${PATCHING_TITLE} ${index + 1} of ${count}`;
    return { ...sheet, generated: { recipe: "schedule", key: `${PATCHING_KEY_PREFIX}${index + 1}`, title } };
  });
  const numbered = numberSections([{ ...section, sheets: marked }])[0]!;
  const ids = new Map<string, string>();
  for (const sheet of numbered.sheets) {
    const was = marked.find((item) => item.generated?.key === sheet.generated?.key && old.some((one) => one.id === item.id));
    if (was && sheet.generated?.key.startsWith(PATCHING_KEY_PREFIX) && was.id !== sheet.id) ids.set(was.id, sheet.id);
  }
  const sections = document.sections.map((item) => (item === section ? { ...section, sheets: marked } : item));
  const renamed = applyRenumber({ ...document, sections }, ids);
  const byNumber = (sheet: Sheet): number => Number(/\d+$/.exec(sheet.id)?.[0] ?? 0);
  return { ...renamed, sections: renamed.sections.map((item) => (item.letter === PATCHING_SECTION ? { ...item, sheets: [...item.sheets].sort((a, b) => byNumber(a) - byNumber(b)) } : item)) };
}

/**
 * A PLT from before slice 12 opens unchanged: a schedule it had not put on
 * Sheets though it has rows is marked off the set, so opening adds no page;
 * a schedule with no row yet stays automatic and appears with its first row.
 */
function legacyOff(document: PlotDocument): string[] {
  const onSheets = setSchedulesOnSheets(document.sections);
  const off = SET_SCHEDULE_KINDS.filter((kind) => !onSheets.has(kind) && setScheduleRowCount(document, kind) > 0) as string[];
  const patchingOn = document.sections.some((section) => section.sheets.some(isPatchingSheet));
  if (!patchingOn && patchingLinesOf(document).length > 0) off.push("patching");
  return off.sort();
}

/** The slice 12 parts of a PLT as it opens: views, schedules off, and old Patching Sheets renumbered. */
export function openSchedules(document: PlotDocument, raw: Record<string, unknown>): PlotDocument {
  const tableViews = parseTableViews(raw.tableViews);
  const saved = parseSchedulesOff(raw.schedulesOff);
  const withViews: PlotDocument = { ...document, ...(tableViews ? { tableViews } : {}) };
  const schedulesOff = saved ?? legacyOff(withViews);
  return renumberOldPatching({ ...withViews, schedulesOff });
}

/**
 * A custom table goes off the set as its Sheet does (slice 19's draft): its
 * Sheets stay in the job, out of the Drawing List and Issue; its later pages follow.
 */
function customInSetOn(document: PlotDocument, kind: string, on: boolean): PlotDocument {
  const owner = customTableOf(document, customIdOf(kind));
  if (!owner) throw new ScheduleActionError("That table is gone. It may have been deleted with its Page.");
  if ((owner.sheet.inSet !== false) === on) return document;
  const { inSet: _was, ...rest } = owner.sheet;
  const sheet: Sheet = on ? rest : { ...rest, inSet: false };
  return { ...document, sections: document.sections.map((section) => (section.sheets.includes(owner.sheet) ? { ...section, sheets: section.sheets.map((item) => (item === owner.sheet ? sheet : item)) } : section)) };
}

/** True when this printed schedule is in the set: not taken off. It prints once it has a row. */
export function scheduleInSet(document: PlotDocument, kind: string): boolean {
  if (isCustomKind(kind)) return customTableOf(document, customIdOf(kind))?.sheet.inSet !== false;
  return (kind === "patching" || isSetScheduleKind(kind)) && !isScheduleOff(document, kind);
}
