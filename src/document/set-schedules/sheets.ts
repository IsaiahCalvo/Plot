import { refreshPage, type PageWant } from "../recipes/generated.ts";
import { reconcilePages } from "../recipes/reconcile.ts";
import { emptyTitleBlock, emptyViewport, sheetTemplateOf, titleSourceSheet, viewportBoxInches, withSetWideTitle, type Sheet, type TitleBlock } from "../sheet.ts";
import { EDC_ARCH_D_TEMPLATE } from "../template.ts";
import { SET_SCHEDULE_INFO, SET_SCHEDULE_KINDS, isSetScheduleKind, rowCount, setScheduleOf, type SetScheduleKind } from "./index.ts";
import { applyTableView, isScheduleOff, type TableViews } from "../schedule-placement.ts";
import { layoutSchedule, type ScheduleLayout } from "./layout.ts";
import type { SetScheduleHost } from "./table.ts";

/**
 * The set's schedule Sheets (Schneider's I point schedules, N camera
 * schedules, K intercom and paging, and the cable and material lists in G
 * beside Schneider's enclosure schedule). A schedule the job needs appears in
 * its Section once its first row exists, as risers do (slice 12), until he
 * takes it off the set; every edit lays its Sheets out again, a new Sheet
 * when the rows run over, one fewer when they shrink. A Sheet Plot made keeps
 * his title block edits by its id. Each Sheet names its schedule in its
 * `sheetTable`, so the PLT reads back the same with no new field.
 */

type SectionLike = { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] };

export type ScheduleSheetHost = Omit<SetScheduleHost, "sections"> & {
  readonly project: { readonly name: string };
  /** Schedules he took off the set (schedule-placement.ts). */
  readonly schedulesOff?: readonly string[];
  /** What each schedule prints, per job. */
  readonly tableViews?: TableViews;
};

/** What a Section is called when a schedule is the first thing put in it. */
const SECTION_TITLES: { readonly [Kind in SetScheduleKind]: string } = {
  access: "Access Control Schedules",
  camera: "Camera Schedules",
  av: "Intercom and Paging Schedules",
  cable: "Schedules",
  bom: "Schedules",
  clocks: "Clock Schedules",
  stations: "Intercom and Paging Schedules",
  amps: "Intercom and Paging Schedules",
  zones: "Intercom and Paging Schedules",
  lens: "LENS Schedules",
};

export function isSetScheduleSheet(sheet: Pick<Sheet, "kind" | "sheetTable">): boolean {
  return sheet.kind === "schedule" && isSetScheduleKind(sheet.sheetTable?.kind);
}

export function setScheduleKindOfSheet(sheet: Pick<Sheet, "kind" | "sheetTable">): SetScheduleKind | null {
  const kind = sheet.sheetTable?.kind;
  return sheet.kind === "schedule" && isSetScheduleKind(kind) ? kind : null;
}

/** A blank Arch D Sheet's Viewport: every schedule Sheet has the same one. */
function pageBox(): { w: number; h: number } {
  const box = viewportBoxInches({ template: sheetTemplateOf(EDC_ARCH_D_TEMPLATE) } as Sheet);
  return { w: box.w, h: box.h };
}

/**
 * Laid out once per model state: an edit that leaves the Devices, Typicals,
 * cables and Sheets alone (a pan, a Shape drawn) reuses the last layout.
 */
const layoutCache = new Map<SetScheduleKind, { key: readonly unknown[]; rows: number; layout: ScheduleLayout }>();

function viewOf(host: SetScheduleHost, kind: SetScheduleKind) {
  return (host as { readonly tableViews?: TableViews }).tableViews?.[kind];
}

function cacheKey(host: SetScheduleHost, kind: SetScheduleKind): readonly unknown[] {
  const sheets = host.sections.map((section) => section.sheets.map((sheet) => `${sheet.id}:${sheet.kind}:${sheet.buildingFloor}`).join(",")).join("|");
  // Closets and drawn Pathways move a row's closet, length and route.
  const pathways = host.sections.flatMap((section) => section.sheets.map((sheet) => sheet.pathways));
  return [host.devices, host.typicals, host.cableTypes, host.stencil, sheets, host.cableRuns, host.equipment, host.closets, host.closetFloorRules, host.riser, JSON.stringify(viewOf(host, kind) ?? null), ...pathways];
}

function laidOut(host: SetScheduleHost, kind: SetScheduleKind): { rows: number; layout: ScheduleLayout } {
  const key = cacheKey(host, kind);
  const hit = layoutCache.get(kind);
  if (hit && hit.key.length === key.length && hit.key.every((part, index) => part === key[index])) return hit;
  const info = SET_SCHEDULE_INFO[kind];
  const table = setScheduleOf(host, kind);
  // The job's print columns, order and sort (schedule-placement.ts): paper only; the grid and Excel keep every column.
  const layout = layoutSchedule(applyTableView(table, viewOf(host, kind)), pageBox(), `No ${info.unit}s yet.`);
  const entry = { key, rows: rowCount(table), layout };
  layoutCache.set(kind, entry);
  return entry;
}

export function setScheduleLayout(host: SetScheduleHost, kind: SetScheduleKind): ScheduleLayout {
  return laidOut(host, kind).layout;
}

/** How many rows a schedule has now: its first row is what puts it in the set. */
export function setScheduleRowCount(host: SetScheduleHost, kind: SetScheduleKind): number {
  return laidOut(host, kind).rows;
}

/**
 * The schedules that print (slice 12): each one the job needs (it has a row)
 * and he has not taken off the set. A schedule already on Sheets stays while
 * it is empty ("No cameras yet."), as Put on Sheets left it.
 */
export function setSchedulesInSet(host: ScheduleSheetHost & { readonly sections: readonly SectionLike[] }): Set<SetScheduleKind> {
  const onSheets = setSchedulesOnSheets(host.sections);
  const on = new Set<SetScheduleKind>();
  for (const kind of SET_SCHEDULE_KINDS) {
    if (isScheduleOff(host, kind)) continue;
    if (onSheets.has(kind) || setScheduleRowCount(host as unknown as SetScheduleHost, kind) > 0) on.add(kind);
  }
  return on;
}

/** The kinds he has put on Sheets: any Sheet of that kind in the set. */
export function setSchedulesOnSheets(sections: readonly SectionLike[]): Set<SetScheduleKind> {
  const on = new Set<SetScheduleKind>();
  for (const section of sections) for (const sheet of section.sheets) {
    const kind = setScheduleKindOfSheet(sheet);
    if (kind) on.add(kind);
  }
  return on;
}

function titleOf(kind: SetScheduleKind, index: number, count: number): string {
  const base = SET_SCHEDULE_INFO[kind].title;
  return count > 1 ? `${base} ${index + 1} of ${count}` : base;
}

function makeSheet(kind: SetScheduleKind, id: string, name: string, projectName: string, titleFrom?: TitleBlock): Sheet {
  const box = pageBox();
  const table = { kind, xIn: 0, yIn: 0, widthIn: box.w, heightIn: box.h };
  return {
    id,
    name,
    kind: "schedule",
    template: sheetTemplateOf(EDC_ARCH_D_TEMPLATE),
    // The set's site, address and Systems Description, as every new Sheet takes them (CLI-E2E).
    titleBlock: withSetWideTitle(emptyTitleBlock({ projectName, drawingTitle: name, template: EDC_ARCH_D_TEMPLATE }), titleFrom),
    viewport: emptyViewport(),
    buildingFloor: 1,
    notes: null,
    sheetTable: table,
    views: [],
    markers: [],
    shapes: [],
    layerStates: [],
  };
}

/** The schedule pages these kinds want, by what they show: "schedule:cable:2" is the Cable Schedule's second page. */
export function setScheduleWants(host: SetScheduleHost, kinds: readonly SetScheduleKind[]): PageWant[] {
  return kinds.flatMap((kind) => {
    const count = Math.max(1, setScheduleLayout(host, kind).pages.length);
    return Array.from({ length: count }, (_, index): PageWant => ({ recipe: "schedule", key: `schedule:${kind}:${index + 1}`, title: titleOf(kind, index, count) }));
  });
}

/**
 * The Sections with each schedule's Sheets laid out again, for the kinds in
 * `on`. Ids take the Section's lowest free numbers after his own Sheets, so a
 * schedule comes before the detail Sheets that share its letter, as SE-011's
 * K01 does. The same array comes back when nothing changed.
 */
export function withSetScheduleSheets<S extends SectionLike>(host: ScheduleSheetHost & { readonly sections: readonly S[] }, on = setSchedulesInSet(host)): readonly S[] {
  if (on.size === 0 && !host.sections.some((section) => section.sheets.some(isSetScheduleSheet))) return host.sections;
  let changed = false;
  const sections = host.sections.map((section): S => {
    const kinds = SET_SCHEDULE_KINDS.filter((kind) => on.has(kind) && SET_SCHEDULE_INFO[kind].section === section.letter);
    if (kinds.length === 0 && !section.sheets.some(isSetScheduleSheet)) return section;
    // One numbering rule (recipes/reconcile.ts): in G the schedules come after the Enclosure Schedule and every
    // wall layout, so a closet added later still takes a wall number before the Cable Schedule; in I, K and N they
    // come before the detail Sheets, as SE-011's K01 does.
    const wants = setScheduleWants(host, kinds);
    const titleFrom = titleSourceSheet(host)?.titleBlock;
    const sheets = reconcilePages(section, {
      wants,
      owns: isSetScheduleSheet,
      make: (want, id, existing) => {
        const kind = want.key.split(":")[1] as SetScheduleKind;
        if (!existing || setScheduleKindOfSheet(existing) !== kind) return { ...makeSheet(kind, id, want.title, host.project.name, titleFrom), generated: want };
        return refreshPage(existing, id, want, (title) => title.startsWith(SET_SCHEDULE_INFO[kind].title));
      },
    });
    if (!sheets) return section;
    changed = true;
    const title = section.title || (kinds[0] ? SECTION_TITLES[kinds[0]] : "");
    return { ...section, title, sheets } as unknown as S;
  });
  return changed ? sections : host.sections;
}

/** Which page of its schedule this Sheet prints, counted inside its own kind. */
export function setSchedulePageOf(sections: readonly SectionLike[], sheet: Sheet): number {
  const kind = setScheduleKindOfSheet(sheet);
  if (!kind) return -1;
  const same = sections.flatMap((section) => section.sheets).filter((item) => setScheduleKindOfSheet(item) === kind);
  return same.findIndex((item) => item.id === sheet.id);
}
