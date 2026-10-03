import { isDetailSheet } from "../detail-sheets.ts";
import { isWallFieldSheet } from "../wall-fields/sheets.ts";
import { drawingNumber, emptyTitleBlock, emptyViewport, sheetTemplateOf, titleSourceSheet, viewportBoxInches, withSetWideTitle, type Sheet, type TitleBlock } from "../sheet.ts";
import { EDC_ARCH_D_TEMPLATE } from "../template.ts";
import { SET_SCHEDULE_INFO, SET_SCHEDULE_KINDS, isSetScheduleKind, setScheduleOf, type SetScheduleKind } from "./index.ts";
import { layoutSchedule, type ScheduleLayout } from "./layout.ts";
import type { SetScheduleHost } from "./table.ts";

/**
 * The set's schedule Sheets (Schneider's I point schedules, N camera
 * schedules, K intercom and paging, and the cable and material lists in G
 * beside Schneider's enclosure schedule). Like the Patching Sheets, he puts a schedule on
 * Sheets once; after that every edit lays its Sheets out again, a new Sheet
 * when the rows run over, one fewer when they shrink. A Sheet Plot made keeps
 * his title block edits by its id. Each Sheet names its schedule in its
 * `sheetTable`, so the PLT reads back the same with no new field.
 */

type SectionLike = { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] };

export type ScheduleSheetHost = Omit<SetScheduleHost, "sections"> & { readonly project: { readonly name: string } };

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
const layoutCache = new Map<SetScheduleKind, { key: readonly unknown[]; layout: ScheduleLayout }>();

function cacheKey(host: SetScheduleHost): readonly unknown[] {
  const sheets = host.sections.map((section) => section.sheets.map((sheet) => `${sheet.id}:${sheet.kind}:${sheet.buildingFloor}`).join(",")).join("|");
  // Closets and drawn Pathways move a row's closet, length and route.
  const pathways = host.sections.flatMap((section) => section.sheets.map((sheet) => sheet.pathways));
  return [host.devices, host.typicals, host.cableTypes, host.stencil, sheets, host.cableRuns, host.equipment, host.closets, host.closetFloorRules, host.riser, ...pathways];
}

export function setScheduleLayout(host: SetScheduleHost, kind: SetScheduleKind): ScheduleLayout {
  const key = cacheKey(host);
  const hit = layoutCache.get(kind);
  if (hit && hit.key.length === key.length && hit.key.every((part, index) => part === key[index])) return hit.layout;
  const info = SET_SCHEDULE_INFO[kind];
  const layout = layoutSchedule(setScheduleOf(host, kind), pageBox(), `No ${info.unit}s yet.`);
  layoutCache.set(kind, { key, layout });
  return layout;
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

function makeSheet(kind: SetScheduleKind, id: string, name: string, projectName: string, existing?: Sheet, titleFrom?: TitleBlock): Sheet {
  const box = pageBox();
  const table = { kind, xIn: 0, yIn: 0, widthIn: box.w, heightIn: box.h };
  if (existing) {
    // A title Plot wrote follows the count; one he typed stays.
    const ours = existing.titleBlock.drawingTitle.startsWith(SET_SCHEDULE_INFO[kind].title);
    return { ...existing, name: ours ? name : existing.name, sheetTable: table, titleBlock: ours ? { ...existing.titleBlock, drawingTitle: name } : existing.titleBlock };
  }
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

function sameSheet(a: Sheet, b: Sheet): boolean {
  return a.id === b.id && a.name === b.name && a.titleBlock.drawingTitle === b.titleBlock.drawingTitle && a.sheetTable?.kind === b.sheetTable?.kind;
}

/**
 * The Sections with each schedule's Sheets laid out again, for the kinds in
 * `on`. Ids take the Section's lowest free numbers after his own Sheets, so a
 * schedule comes before the detail Sheets that share its letter, as SE-011's
 * K01 does. The same array comes back when nothing changed.
 */
export function withSetScheduleSheets<S extends SectionLike>(host: ScheduleSheetHost & { readonly sections: readonly S[] }, on = setSchedulesOnSheets(host.sections)): readonly S[] {
  if (on.size === 0) return host.sections;
  let changed = false;
  const sections = host.sections.map((section): S => {
    const kinds = SET_SCHEDULE_KINDS.filter((kind) => on.has(kind) && SET_SCHEDULE_INFO[kind].section === section.letter);
    const old = section.sheets.filter(isSetScheduleSheet);
    if (kinds.length === 0 && old.length === 0) return section;
    // Integration: Section G's wall fields (wall-fields/sheets.ts) keep their numbers, G01 first;
    // the cable schedule and BOM take the numbers after them, so adding a schedule never renumbers a wall field.
    const plain = section.sheets.filter((sheet) => !isSetScheduleSheet(sheet) && (!isDetailSheet(sheet) || isWallFieldSheet(sheet)));
    const details = section.sheets.filter((sheet) => isDetailSheet(sheet) && !isWallFieldSheet(sheet));
    const taken = new Set(plain.map((sheet) => drawingNumber(sheet.id)));
    const byId = new Map(old.map((sheet) => [sheet.id, sheet]));
    const made: Sheet[] = [];
    let n = 1;
    for (const kind of kinds) {
      const count = Math.max(1, setScheduleLayout(host, kind).pages.length);
      for (let index = 0; index < count; index += 1) {
        while (taken.has(drawingNumber(`${section.letter}${n}`))) n += 1;
        const id = `${section.letter}${n}`;
        taken.add(drawingNumber(id));
        const previous = byId.get(id);
        const keep = previous && setScheduleKindOfSheet(previous) === kind ? previous : undefined;
        made.push(makeSheet(kind, id, titleOf(kind, index, count), host.project.name, keep, titleSourceSheet(host)?.titleBlock));
      }
    }
    const same = made.length === old.length && made.every((sheet, index) => sameSheet(sheet, old[index]!));
    if (same) return section;
    changed = true;
    const title = section.title || (kinds[0] ? SECTION_TITLES[kinds[0]] : "");
    return { ...section, title, sheets: [...plain, ...made, ...details] } as unknown as S;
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
