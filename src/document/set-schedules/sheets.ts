import { handWorkOf, refreshPage, type PageWant } from "../recipes/generated.ts";
import { reconcilePages } from "../recipes/reconcile.ts";
import { emptyTitleBlock, emptyViewport, sheetTemplateOf, titleSourceSheet, viewportBoxInches, withSetWideTitle, type Sheet, type TitleBlock } from "../sheet.ts";
import { EDC_ARCH_D_TEMPLATE } from "../template.ts";
import { SET_SCHEDULE_INFO, SET_SCHEDULE_KINDS, isSetScheduleKind, rowCount, setScheduleOf, type SetScheduleKind } from "./index.ts";
import { applyTableView, isScheduleAlone, isScheduleKept, isScheduleOff, type TableViews } from "../schedule-placement.ts";
import { layoutSchedule, PAGE_PAD_IN, schedulePageItems, shiftItems, type ScheduleItem, type ScheduleLayout } from "./layout.ts";
import { PAGE_DRAWING_SCALE, sheetIn } from "../paper-tokens.ts";
import { enclosureScheduleHeightIn11 } from "../gear-model/enclosure-schedule.ts";
import { enclosureScheduleInSet, enclosureScheduleRows, WALL_FIELD_SECTION, wallRideWant } from "../wall-fields/sheets.ts";
import type { SetScheduleHost, SetTable } from "./table.ts";
import { boardRideOf, type PanelSheetHost } from "../panel-sheets.ts";
import { many } from "../tables/spec.ts";
import { avScheduleTitle, INTERCOM_SCHEDULE_TITLE } from "./av.ts";
import { isPatchingSheet, patchingInSet, patchingLinesOf, PATCHING_TITLE, type PatchingRowsHost } from "../patching.ts";
import { patchingFillInNote, patchingPrintCell, patchingPrintedColumns } from "../patching-print.ts";

/**
 * The set's schedule Sheets (Schneider's I point schedules, N camera
 * schedules, K intercom and paging, and the cable and material lists in G
 * beside Schneider's enclosure schedule). A schedule the job needs appears in
 * its Section once its first row exists, as risers do (slice 12), until he
 * takes it off the set; every edit lays its Sheets out again, a new Sheet
 * when the rows run over, one fewer when they shrink. A Sheet Plot made keeps
 * his title block edits by its id. Each Sheet names its schedule in its
 * `sheetTable`, so the PLT reads back the same with no new field.
 *
 * Short schedules of one Section share a Sheet (2026-11-09), as Schneider's
 * small packages stack theirs down one sheet (Columbia SEC-I02: Enclosure,
 * ACS Board, Power Supply and Power Distribution; N01: the storage table
 * under the Camera Schedule; Galaxy fitout "ACS Schedules"). The first is the
 * Sheet's own schedule and the ones under it ride in its `sheetTable.also`.
 * A schedule that needs two pages, one he gave its own Sheet, and one whose
 * Sheet holds his notes keep their own Sheets.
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
  storage: "Camera Schedules",
  av: "Intercom and Paging Schedules",
  cable: "Schedules",
  bom: "Schedules",
  clocks: "Clock Schedules",
  stations: "Intercom and Paging Schedules",
  amps: "Intercom and Paging Schedules",
  zones: "Intercom and Paging Schedules",
  lens: "LENS Schedules",
  intrusion: "Intrusion Alarm",
  demo: "Schedules",
  rf: "Schedules",
  wifi: "Schedules",
};

export function isSetScheduleSheet(sheet: Pick<Sheet, "kind" | "sheetTable">): boolean {
  return sheet.kind === "schedule" && isSetScheduleKind(sheet.sheetTable?.kind);
}

/** The schedules that ride on this Sheet under its own, top to bottom. */
export function setScheduleRiders(sheet: Pick<Sheet, "alsoSchedules">): SetScheduleKind[] {
  return (sheet.alsoSchedules ?? []).filter(isSetScheduleKind);
}

/** Every schedule this Sheet prints: its own, then the ones that share it. */
export function setScheduleKindsOnSheet(sheet: Pick<Sheet, "kind" | "sheetTable" | "alsoSchedules">): SetScheduleKind[] {
  const kind = setScheduleKindOfSheet(sheet);
  return [...(kind ? [kind] : []), ...setScheduleRiders(sheet)];
}

/** The Sheets a schedule prints on: its own pages, or the Sheet it shares. */
export function setScheduleSheetsOf<S extends Pick<Sheet, "kind" | "sheetTable" | "alsoSchedules">>(sheets: readonly S[], kind: SetScheduleKind): S[] {
  return sheets.filter((sheet) => setScheduleKindsOnSheet(sheet).includes(kind));
}

export function setScheduleKindOfSheet(sheet: Pick<Sheet, "kind" | "sheetTable">): SetScheduleKind | null {
  const kind = sheet.sheetTable?.kind;
  return sheet.kind === "schedule" && isSetScheduleKind(kind) ? kind : null;
}

/** A blank Arch D Sheet's Viewport: every schedule Sheet has the same one. */
export function scheduleSheetBox(): { w: number; h: number } {
  return pageBox();
}

function pageBox(): { w: number; h: number } {
  const box = viewportBoxInches({ template: sheetTemplateOf(EDC_ARCH_D_TEMPLATE) } as Sheet);
  return { w: box.w, h: box.h };
}

/**
 * Laid out once per table: setScheduleOf hands back the same table while
 * nothing the schedule reads has changed (device-reads.ts), so a pan, a Shape
 * drawn or another schedule's Device edit reuses the last layout.
 */
const layoutCache = new Map<SetScheduleKind, { table: SetTable; view: string; layout: ScheduleLayout }>();

function viewOf(host: SetScheduleHost, kind: SetScheduleKind) {
  return (host as { readonly tableViews?: TableViews }).tableViews?.[kind];
}

function tableOf(host: SetScheduleHost, kind: SetScheduleKind): SetTable {
  return setScheduleOf(host, kind);
}

/** The table as its Pages print it: the job's print columns, order and sort applied (schedule-placement.ts). */
export function printedTableOf(host: SetScheduleHost, kind: SetScheduleKind): SetTable {
  return applyTableView(tableOf(host, kind), viewOf(host, kind));
}

export function setScheduleLayout(host: SetScheduleHost, kind: SetScheduleKind): ScheduleLayout {
  const table = tableOf(host, kind);
  const view = JSON.stringify(viewOf(host, kind) ?? null);
  const hit = layoutCache.get(kind);
  if (hit && hit.table === table && hit.view === view) return hit.layout;
  const info = SET_SCHEDULE_INFO[kind];
  // The job's print columns, order and sort (schedule-placement.ts): paper only; the grid and Excel keep every column.
  const layout = layoutSchedule(applyTableView(table, viewOf(host, kind)), pageBox(), `No ${many(info.unit)} yet.`);
  layoutCache.set(kind, { table, view, layout });
  return layout;
}

/** How many rows a schedule has now: its first row is what puts it in the set. */
export function setScheduleRowCount(host: SetScheduleHost, kind: SetScheduleKind): number {
  return rowCount(tableOf(host, kind));
}

/**
 * The schedules that print (slice 12): each one the job needs (it has a row)
 * and he has not taken off the set. A schedule already on Sheets stays while
 * it is empty ("No cameras yet."), as Put on Sheets left it.
 */
export function setSchedulesInSet(host: ScheduleSheetHost & { readonly sections: readonly SectionLike[] }): Set<SetScheduleKind> {
  // Asked many times in one step, each with new Section arrays that say the same: answered once for a job and the
  // schedules its Sheets carry (a fresh Set each time, so a caller may change its own). A schedule has a row or
  // not by the job's Devices, cables and parts, never by a Sheet.
  const reads = jobReads(host);
  const gone = detachedRiders(host.sections);
  const sheets = `${[...setSchedulesOnSheets(host.sections)].sort().join(",")}|${[...gone].sort().join(",")}`;
  const hit = inSetCache.find((one) => one.sheets === sheets && one.reads.length === reads.length && one.reads.every((value, index) => value === reads[index]));
  if (hit) return new Set(hit.on);
  const on = setSchedulesInSetNow(host);
  // A short schedule that rode a page he detached is in his Shapes now: no page of its own, no ride on another (issue 843).
  for (const kind of gone) on.delete(kind);
  inSetCache.unshift({ reads, sheets, on });
  if (inSetCache.length > 4) inSetCache.pop();
  return new Set(on);
}

const inSetCache: { reads: readonly unknown[]; sheets: string; on: ReadonlySet<SetScheduleKind> }[] = [];

function setSchedulesInSetNow(host: ScheduleSheetHost & { readonly sections: readonly SectionLike[] }): Set<SetScheduleKind> {
  const onSheets = setSchedulesOnSheets(host.sections);
  const on = new Set<SetScheduleKind>();
  const table = host as unknown as SetScheduleHost;
  // No Device, no row: a new job's every edit before its first Device asks nothing more.
  // A job of backbone fiber only still buys its fiber: its closets' backbones go on the Cable Schedule and the Bill
  // of Materials (Linde Alpha, hub job 109 gap 1: the two N1 runs were bought nowhere).
  const closets = (host as { closets?: readonly unknown[] }).closets ?? [];
  const backbone = host.devices.length === 0 && closets.length > 1;
  if (host.devices.length === 0 && !backbone) {
    if (!isScheduleOff(host, "rf") && rowCount(tableOf(table, "rf")) > 0) on.add("rf");
    for (const kind of onSheets) if (!isScheduleOff(host, kind)) on.add(kind);
    return on;
  }
  for (const kind of backbone ? (["cable", "bom", "rf"] as const) : SET_SCHEDULE_KINDS) {
    if (isScheduleOff(host, kind)) continue;
    // Storage and Bandwidth is his to put in (Schedules pane, or plot schedule sheets <job> storage): only a recorder job prints one.
    if (kind === "storage" && !onSheets.has(kind)) continue;
    // A placed page whose last row went stays only if he put it in by hand while empty (Calvary gap 13).
    if (rowCount(tableOf(table, kind)) > 0 || (onSheets.has(kind) && isScheduleKept(host, kind))) on.add(kind);
  }
  return on;
}

/** The short schedules that rode a page he detached (recipes/detach.ts): their words are his Shapes on that page. */
export function detachedRiders(sections: readonly SectionLike[]): Set<SetScheduleKind> {
  const gone = new Set<SetScheduleKind>();
  for (const section of sections) for (const sheet of section.sheets) for (const kind of sheet.detachedFrom?.riders ?? []) if (isSetScheduleKind(kind)) gone.add(kind);
  return gone;
}

/** The kinds he has put on Sheets: any Sheet of that kind in the set, or one it shares. */
export function setSchedulesOnSheets(sections: readonly SectionLike[]): Set<SetScheduleKind> {
  const on = new Set<SetScheduleKind>();
  for (const section of sections) for (const sheet of section.sheets) for (const kind of setScheduleKindsOnSheet(sheet)) on.add(kind);
  return on;
}

/** Section G's Enclosure Schedule as the first table of a shared Sheet: it is no set schedule, but the short G schedules ride under it. */
export const ENCLOSURE_LEAD = "enclosure";

type EnclosureHost = Parameters<typeof enclosureScheduleInSet>[0];

/** How far down G01 the Enclosure Schedule reaches, in Viewport inches. */
function enclosureBlockHeightIn(host: EnclosureHost): number {
  // The Board Schedule's tables sit right under it when they share its Sheet (panel-sheets.ts): the G schedules follow those.
  const board = boardRideOf(host as unknown as PanelSheetHost);
  // No enclosure to list: the Sheet is led by nothing, and the schedules start at its top (`wallLeadFits`).
  if (!board && enclosureScheduleRows(host).length === 0) return 0;
  return (board ? board.bottom : enclosureScheduleHeightIn11(enclosureScheduleRows(host).length)) * PAGE_DRAWING_SCALE;
}

/** The short G schedules that ride under the Enclosure Schedule on its Sheet, top to bottom. */
export function enclosureRiders(host: ScheduleSheetHost & { readonly sections: readonly SectionLike[] }): SetScheduleKind[] {
  const section = host.sections.find((item) => item.letter === WALL_FIELD_SECTION);
  if (!section) return [];
  return sharedSchedules(host, section, kindsOf(setSchedulesInSet(host), WALL_FIELD_SECTION)).get(ENCLOSURE_LEAD) ?? [];
}

/**
 * From one table's last rule to the next table's title band: 9 pt on 11x17, which puts the next
 * title 15 pt under the table above, as Schneider's stacked schedules sit (Columbia SEC-I02
 * measures 14 to 18 pt from a table's foot to the next title row; Galaxy fitout P1 9 to 20 pt).
 */
export const SHARE_GAP_IN = sheetIn(9);

/** How far down its Sheet a one-page schedule reaches, title and all. */
function blockHeightIn(layout: ScheduleLayout): number {
  return pageHeightIn(layout, 0);
}

/** How far down its Sheet one page of a schedule reaches. */
function pageHeightIn(layout: ScheduleLayout, page: number): number {
  return layout.top + layout.header.h + (layout.pages[page]?.lines ?? []).reduce((sum, line) => sum + line.h, 0);
}

/**
 * The page of a schedule that takes the short schedules under it, from 0: its only page, or the last page of
 * a long one. A parts list's second page stood a third full while a one-row Intercom Schedule took K01 and
 * the Patching Schedule D01 (look pass 5: Davion, Fort Lee, Cape May Community Center). Schneider's stacked
 * schedules follow the table above wherever it ends (Columbia SEC-I02).
 */
function hostPageOf(layout: ScheduleLayout): number {
  return Math.max(0, layout.pages.length - 1);
}

/** One schedule a Sheet prints: which page of it, and how far down the Viewport it starts. */
export type ScheduleBlock = { readonly kind: SetScheduleKind; readonly page: number; readonly y: number; readonly layout: ScheduleLayout };

/** What a schedule Sheet prints, top to bottom: its own schedule's page, then the short schedules that share it. */
export function setScheduleBlocks(host: SetScheduleHost, sheet: Sheet): ScheduleBlock[] {
  const kind = setScheduleKindOfSheet(sheet);
  const blocks: ScheduleBlock[] = [];
  let bottom: number;
  if (kind) {
    const layout = setScheduleLayout(host, kind);
    const page = Math.max(0, setSchedulePageOf(host.sections as readonly SectionLike[], sheet));
    blocks.push({ kind, page, y: 0, layout });
    if (page !== hostPageOf(layout)) return blocks;
    bottom = pageHeightIn(layout, page);
  } else {
    // G's Enclosure Schedule leads its Sheet (wall-fields/sheets.ts); the short G schedules sit under it.
    if (setScheduleRiders(sheet).length === 0) return blocks;
    bottom = enclosureBlockHeightIn(host as unknown as EnclosureHost);
  }
  for (const rider of setScheduleRiders(sheet)) {
    const riding = setScheduleLayout(host, rider);
    // Under no table at all (a Sheet led by no Enclosure Schedule) the first one starts at the top.
    const y = bottom > 0 ? bottom + SHARE_GAP_IN : 0;
    blocks.push({ kind: rider, page: 0, y, layout: riding });
    bottom = y + blockHeightIn(riding);
  }
  return blocks;
}

/** Everything a schedule Sheet prints, in Viewport inches: each of its schedules under the one above. */
export function setScheduleSheetItems(host: SetScheduleHost, sheet: Sheet): ScheduleItem[] {
  return [...setScheduleBlocks(host, sheet).flatMap((block) => shiftItems(schedulePageItems(block.layout, block.page), block.y)), ...patchingRideItems(host, sheet)];
}

type ShareHost = ScheduleSheetHost & { readonly sections: readonly SectionLike[] };
type ShareKey = SetScheduleKind | typeof ENCLOSURE_LEAD;
/** One Sheet that takes schedules: its first table, how far down it is full, and (when it holds his notes or a lock) the only schedules it keeps. */
type ShareSheet = {
  kind: ShareKey;
  bottom: number;
  closed: readonly SetScheduleKind[] | null;
  patching?: boolean;
  /** Room kept at the Sheet's foot for the unsurveyed walls (`wallReserveIn`), counted in `bottom`: the tables sit this much higher than `bottom` says. */
  foot?: number;
};

function shareRoom(): number {
  return pageBox().h - PAGE_PAD_IN;
}

/** A Sheet that carried the Patching Schedule when it was last laid out: one with his notes or a lock keeps it (`patchingRide`). */
function marksPatching(sheet: Pick<Sheet, "alsoSchedules"> | undefined): boolean {
  return (sheet?.alsoSchedules ?? []).includes(PATCHING_MARK);
}

let settled: { readonly key: string | null } | null = null;

/**
 * Lay Sheets out with the Patching Schedule riding the Sheet `key` names (null: none). Outside this, the
 * reconcilers read the Sheet already marked as carrying it. A step asks once as Section G and the set
 * schedules lay out (model.ts, `ridingAhead`), and checks the answer at its end (`patchingRideInStep`).
 */
export function settlingPatching<T>(key: string | null, lay: () => T): T {
  const was = settled;
  settled = { key };
  try {
    return lay();
  } finally {
    settled = was;
  }
}

/** True inside `settlingPatching`: the Sheets are being laid out for a ride the job does not show yet, so an answer is not one to keep. */
export function patchingSettling(): boolean {
  return settled !== null;
}

/** The Sheet that carries the Patching Schedule, for the code that names and marks Sheets. */
export function patchingHostKey(host: ShareHost): string | null {
  return settled ? settled.key : patchingMarkedKey(host.sections);
}

/** The Sheet marked as carrying the Patching Schedule, by its first table; null when none is. */
export function patchingMarkedKey(sections: readonly SectionLike[]): string | null {
  return patchingMarkedKeys(sections)[0] ?? null;
}

/** Every Sheet marked as carrying the Patching Schedule: one, but for a step caught half way (model.ts, `patchingRideSettled`). */
export function patchingMarkedKeys(sections: readonly SectionLike[]): string[] {
  return sections.flatMap((section) => section.sheets.flatMap((sheet) => {
    if (!marksPatching(sheet)) return [];
    const key = sheet.generated?.recipe === "enclosureSchedule" ? ENCLOSURE_LEAD : setScheduleKindOfSheet(sheet);
    return key ? [key] : [];
  }));
}

/** One Section's schedules packed in its own order: who rides under whom, and every Sheet that takes schedules. */
function packSection(host: ShareHost, section: SectionLike, kinds: readonly SetScheduleKind[], leadAlone = false, wall?: number | null, emptyLead = false): { shared: Map<ShareKey, SetScheduleKind[]>; sheets: ShareSheet[] } {
  const out = new Map<ShareKey, SetScheduleKind[]>();
  const sheets: ShareSheet[] = [];
  const table = host as unknown as SetScheduleHost;
  const room = shareRoom();
  const detached = new Set(section.sheets.flatMap((sheet) => (sheet.detachedFrom ? [sheet.detachedFrom.key.split(":")[1]] : [])));
  let open: ShareSheet | null = null;
  // Section G opens with the Enclosure Schedule (Schneider's SEC-I02 leads with it): the short schedules sit under it.
  if (section.letter === WALL_FIELD_SECTION && (kinds.length > 0 || leadAlone) && (emptyLead || enclosureScheduleInSet(host as unknown as EnclosureHost))) {
    const own = section.sheets.find((sheet) => sheet.generated?.recipe === "enclosureSchedule");
    const held = own !== undefined && (handWorkOf(own) !== null || own.generated?.state === "locked");
    // The lone Sheet of unsurveyed walls prints at this Sheet's foot when that saves a Sheet (`wallReserveIn`): the schedules leave it the room.
    const foot = (wall === undefined ? wallReserveIn(host) : wall) ?? 0;
    const bottom = (emptyLead ? 0 : enclosureBlockHeightIn(host as unknown as EnclosureHost)) + foot;
    const isDetached = section.sheets.some((sheet) => sheet.detachedFrom?.recipe === "enclosureSchedule");
    if (!isScheduleAlone(host, ENCLOSURE_LEAD) && !isDetached && bottom <= room) {
      open = { kind: ENCLOSURE_LEAD, bottom, closed: held ? setScheduleRiders(own!) : null, patching: marksPatching(own), foot };
      sheets.push(open);
    }
  }
  for (const kind of kinds) {
    const own = section.sheets.filter((sheet) => setScheduleKindOfSheet(sheet) === kind);
    const layout = setScheduleLayout(table, kind);
    const held = own.some((sheet) => handWorkOf(sheet) !== null || sheet.generated?.state === "locked");
    const rides = !isScheduleAlone(host, kind) && !detached.has(kind) && layout.pages.length === 1 && rowCount(tableOf(table, kind)) > 0;
    if (!rides) {
      open = null;
      // A long schedule's last page takes the short ones that follow, unless he gave it its own Sheets. One he holds
      // (his notes or a lock) takes no new schedule and keeps the ones it has: locking the pages that went out
      // must not send a rider back to a Sheet of its own.
      if (layout.pages.length > 1 && !isScheduleAlone(host, kind) && !detached.has(kind)) {
        open = { kind, bottom: pageHeightIn(layout, hostPageOf(layout)), closed: held ? own.flatMap((sheet) => setScheduleRiders(sheet)) : null, patching: own.some(marksPatching) };
        sheets.push(open);
      }
      continue;
    }
    // Under a lead with no table of its own the first schedule starts at the top, as on a Sheet of its own.
    const y: number = open ? (open.kind === ENCLOSURE_LEAD && open.bottom - (open.foot ?? 0) <= 0 ? open.bottom : open.bottom + SHARE_GAP_IN) : 0;
    const fits = open !== null && y + blockHeightIn(layout) <= room;
    // A Sheet with his notes or a lock takes no new schedule (it might land on his notes); the ones it has stay. One with its own held Sheet stays there.
    const taken: boolean = open !== null && (open.closed === null || open.closed.includes(kind));
    if (open && fits && taken && !held) {
      out.set(open.kind, [...(out.get(open.kind) ?? []), kind]);
      open.bottom = y + blockHeightIn(layout);
      continue;
    }
    open = { kind, bottom: blockHeightIn(layout), closed: held ? own.flatMap((sheet) => setScheduleRiders(sheet)) : null, patching: own.some(marksPatching) };
    sheets.push(open);
  }
  return { shared: out, sheets };
}

function kindsOf(on: ReadonlySet<SetScheduleKind>, letter: string): SetScheduleKind[] {
  return SET_SCHEDULE_KINDS.filter((kind) => on.has(kind) && SET_SCHEDULE_INFO[kind].section === letter);
}

/**
 * The guests: when a Section's short schedules fit one Sheet between them
 * (a one-row Camera Schedule on N01), they ride a Section G schedule Sheet with room instead, as
 * Galaxy fitout P1's "ACS Schedules" gathers the point, board and enclosure tables on one sheet.
 * By the G Sheet each rides. A guest that fits nowhere keeps its own Sheet: it never opens a new one in G.
 */
export function guestSchedules(host: ShareHost, on: ReadonlySet<SetScheduleKind> = setSchedulesInSet(host)): Map<ShareKey, SetScheduleKind[]> {
  return placeGuests(host, on).guests;
}

/** A Section's last schedule Sheet under this share of the page is a few short tables alone: they ride a G Sheet with room. */
const TAIL_GUEST_SHARE = 0.4;

/** The guests by the G Sheet each rides, and Section G's schedule Sheets as full as the guests leave them. */
function placeGuests(host: ShareHost, on: ReadonlySet<SetScheduleKind>): { guests: Map<ShareKey, SetScheduleKind[]>; sheets: ShareSheet[] } {
  // One step asks many times, each with new Section arrays that say the same (`jobReads`, `rideSheetsKey`).
  const reads = jobReads(host);
  const sheets = `${[...on].join(",")}#${rideSheetsKey(host)}`;
  const hit = guestCache.find((one) => one.sheets === sheets && one.reads.length === reads.length && one.reads.every((value, index) => value === reads[index]));
  if (hit) return hit.placed;
  const placed = placeGuestsWith(host, on);
  guestCache.unshift({ reads, sheets, placed });
  if (guestCache.length > 4) guestCache.pop();
  return placed;
}

const guestCache: { reads: readonly unknown[]; sheets: string; placed: { guests: Map<ShareKey, SetScheduleKind[]>; sheets: ShareSheet[] } }[] = [];

/** Every part of the job but the Sheets (read by `rideSheetsKey`) and what he is looking at: any of it may size a table. */
function jobReads(host: object): unknown[] {
  const all = host as Record<string, unknown>;
  return Object.keys(all).filter((key) => !RIDE_BLIND.has(key)).sort().flatMap((key) => [key, all[key]]);
}

/**
 * An Intercom Schedule keeps its own Sheet in K, ahead of the intercom details there, as SE-011's K01 "Intercom System"
 * table comes before its K details (p76) and Rock Center prints K01A on its own. Harrison (KAL-612 blind test set 8 job 03,
 * round 3) printed its five stations as a guest under G01 "Schedules", which the Drawing List never names, so the set read
 * as having none. Only when K holds a detail Sheet: a job with no intercom details (the sample school) keeps the guest.
 */
function ownsIntercomPage(host: ShareHost, section: SectionLike, kinds: readonly SetScheduleKind[]): boolean {
  if (section.letter !== SET_SCHEDULE_INFO.av.section || !kinds.includes("av")) return false;
  if (!section.sheets.some((sheet) => sheet.kind === "detail")) return false;
  return avScheduleTitle(host as unknown as SetScheduleHost) === INTERCOM_SCHEDULE_TITLE;
}

/** `wall`: the room the unsurveyed walls take under the Enclosure Schedule; left out, `wallReserveIn` says. `homeless` counts the guests that found no room. */
function placeGuestsWith(host: ShareHost, on: ReadonlySet<SetScheduleKind>, wall?: number | null, emptyLead = false): { guests: Map<ShareKey, SetScheduleKind[]>; sheets: ShareSheet[]; homeless: number } {
  const guests = new Map<ShareKey, SetScheduleKind[]>();
  const home = host.sections.find((section) => section.letter === WALL_FIELD_SECTION);
  if (!home) return { guests, sheets: [], homeless: 0 };
  // Each group is one Section's whole Sheet of schedules, kept together and in order.
  const groups = host.sections.flatMap((section): SetScheduleKind[][] => {
    if (section.letter === WALL_FIELD_SECTION) return [];
    const kinds = kindsOf(on, section.letter);
    if (kinds.length === 0) return [];
    const packed = packSection(host, section, kinds);
    const only = packed.sheets[0];
    // Its own Sheet with his notes or a lock stays where it is.
    if (!only || packed.sheets.some((sheet) => sheet.closed !== null)) return [];
    if (ownsIntercomPage(host, section, kinds)) return [];
    if (packed.sheets.length === 1) {
      const group = [only.kind as SetScheduleKind, ...(packed.shared.get(only.kind) ?? [])];
      return group.length === kinds.length ? [group] : [];
    }
    // A Section with more schedule Sheets: the short schedules left over on its last Sheet ride too, when they
    // leave most of it blank. Kent Place's nine-row Amplifier Schedule sat alone on K03 (look pass 8).
    const tail = packed.sheets.at(-1)!;
    const short = setScheduleLayout(host as unknown as SetScheduleHost, tail.kind as SetScheduleKind).pages.length === 1;
    return short && tail.bottom < shareRoom() * TAIL_GUEST_SHARE ? [[tail.kind as SetScheduleKind, ...(packed.shared.get(tail.kind) ?? [])]] : [];
  });
  const packed = packSection(host, home, kindsOf(on, WALL_FIELD_SECTION), true, wall, emptyLead);
  const sheets = packed.sheets;
  // Each Sheet as full as its own riders leave it.
  if (groups.length === 0) return { guests, sheets, homeless: 0 };
  const room = shareRoom();
  const table = host as unknown as SetScheduleHost;
  let homeless = 0;
  for (const group of groups) {
    const height = group.reduce((sum, kind) => sum + SHARE_GAP_IN + blockHeightIn(setScheduleLayout(table, kind)), 0);
    const sheet = sheets.find((item) => (item.closed === null || group.every((kind) => item.closed!.includes(kind))) && item.bottom + height <= room);
    if (!sheet) {
      homeless += 1;
      continue;
    }
    guests.set(sheet.kind, [...(guests.get(sheet.kind) ?? []), ...group]);
    sheet.bottom += height;
  }
  return { guests, sheets, homeless };
}

const leadCache: { reads: readonly unknown[]; sheets: string; fits: boolean }[] = [];
let askingLead = false;

/** True while `wallLeadFits` works its answer out: what it asks on the way is told the job has no such Sheet. */
export function wallLeadAsking(): boolean {
  return askingLead;
}

/**
 * A job with no enclosure to list has no Enclosure Schedule, so its one Sheet of unsurveyed walls had nothing to
 * ride and stood alone, four fifths blank (Hazlet G01, Maria Varisco G01, Noor Add-on G01). True when Section G's
 * first schedule Sheet can take those walls at its foot instead: the schedules pack as they do today, the walls
 * fit under them, and the set prints on one Sheet fewer. Then G opens with a Sheet led by no table, the schedules
 * ride it from the top and the walls print at its foot (wall-fields/sheets.ts, `wallLeads`). Any other job keeps
 * the Sheets it has.
 */
export function wallLeadFits(host: ShareHost): boolean {
  if (askingLead) return false;
  const reads = jobReads(host);
  const sheets = rideSheetsKey(host);
  const hit = leadCache.find((one) => one.sheets === sheets && one.reads.length === reads.length && one.reads.every((value, index) => value === reads[index]));
  if (hit) return hit.fits;
  askingLead = true;
  try {
    const fits = wallLeadFitsNow(host);
    leadCache.unshift({ reads, sheets, fits });
    if (leadCache.length > 4) leadCache.pop();
    return fits;
  } finally {
    askingLead = false;
  }
}

function wallLeadFitsNow(host: ShareHost): boolean {
  const want = wallRideWant(host as unknown as Parameters<typeof wallRideWant>[0]);
  const home = host.sections.find((section) => section.letter === WALL_FIELD_SECTION);
  if (!want || !home || isScheduleAlone(host, ENCLOSURE_LEAD)) return false;
  // A Sheet he detached or holds from an Enclosure Schedule the job once had stays as it is.
  if (home.sheets.some((sheet) => sheet.generated?.recipe === "enclosureSchedule" && (handWorkOf(sheet) !== null || sheet.generated.state === "locked")) || home.sheets.some((sheet) => sheet.detachedFrom?.recipe === "enclosureSchedule")) return false;
  const on = setSchedulesInSet(host);
  const today = placeGuestsWith(host, on, null);
  const led = placeGuestsWith(host, on, null, true);
  const lead = led.sheets.find((sheet) => sheet.kind === ENCLOSURE_LEAD);
  // Some schedule must ride it, and no schedule may need a Sheet it does not take today.
  if (!lead || lead.bottom <= 0 || led.sheets.length + led.homeless > today.sheets.length + today.homeless) return false;
  // Room for the Patching Schedule too, should it ride this Sheet.
  const wish = patchingWish(host as PatchingRideHost);
  return lead.bottom + (wish ? SHARE_GAP_IN + wish.height : 0) + WALL_RIDE_GAP_IN + want.tall <= shareRoom();
}

/** In a Sheet's `alsoSchedules`: the unsurveyed walls print here, under the Enclosure Schedule (wall-fields/sheets.ts, `wallRide`). */
export const WALL_MARK = "walls";

/** From the last table's foot on the Enclosure Schedule's Sheet to the riding wall's title. */
const WALL_RIDE_GAP_IN = 0.6;

const reserveCache: { reads: readonly unknown[]; sheets: string; reserve: number | null }[] = [];
let askingReserve = false;

/**
 * The room the schedules leave at the foot of the Enclosure Schedule's Sheet for the set's one Sheet of
 * unsurveyed walls, in Viewport inches; null when the walls keep their own Sheet. Such a page is words and a
 * few short tables: alone it left a Sheet four fifths blank on seven jobs (look passes 5 and 8), where
 * Schneider gathers a small package's short tables on one sheet (Galaxy fitout P1, "ACS Schedules").
 * 0 when the walls fit under everything already there. Else the schedules make room when the set then prints
 * on fewer Sheets, counting the schedules and the Patching Schedule that pushes off: moving a blank from one
 * Sheet to another is no gain. A Sheet with his notes or a lock keeps what it had.
 */
/** True while `wallReserveIn` is working its answer out: what it asks on the way gets no for an answer, which is not to be kept. */
export function wallReserveAsking(): boolean {
  return askingReserve;
}

export function wallReserveIn(host: ShareHost): number | null {
  // The Enclosure Schedule's rows ask which Sheet draws each closet, which asks this: one at a time.
  if (askingReserve) return null;
  const reads = jobReads(host);
  const sheets = rideSheetsKey(host);
  const hit = reserveCache.find((one) => one.sheets === sheets && one.reads.length === reads.length && one.reads.every((value, index) => value === reads[index]));
  if (hit) return hit.reserve;
  askingReserve = true;
  try {
    const reserve = wallReserveNow(host);
    reserveCache.unshift({ reads, sheets, reserve });
    if (reserveCache.length > 4) reserveCache.pop();
    return reserve;
  } finally {
    askingReserve = false;
  }
}

function wallReserveNow(host: ShareHost): number | null {
  const want = wallRideWant(host as unknown as Parameters<typeof wallRideWant>[0]);
  const home = host.sections.find((section) => section.letter === WALL_FIELD_SECTION);
  if (!want || !home || !enclosureScheduleInSet(host as unknown as EnclosureHost)) return null;
  const need = WALL_RIDE_GAP_IN + want.tall;
  const own = home.sheets.find((sheet) => sheet.generated?.recipe === "enclosureSchedule");
  // Held, it keeps the walls it had, under the tables it had.
  if (own && (handWorkOf(own) !== null || own.generated?.state === "locked")) return (own.alsoSchedules ?? []).includes(WALL_MARK) ? 0 : null;
  if (isScheduleAlone(host, ENCLOSURE_LEAD) || home.sheets.some((sheet) => sheet.detachedFrom?.recipe === "enclosureSchedule")) return null;
  const room = shareRoom();
  const on = setSchedulesInSet(host);
  const wish = patchingWish(host as PatchingRideHost);
  // Room under everything already on the Sheet: nothing moves.
  const plain = placeGuestsWith(host, on, null);
  const lead = plain.sheets.find((sheet) => sheet.kind === ENCLOSURE_LEAD);
  if (!lead) return null;
  const rides = wish ? patchingPick(wish, plain.sheets) : null;
  if (lead.bottom + (rides === lead ? SHARE_GAP_IN + wish!.height : 0) + need <= room) return 0;
  if (enclosureBlockHeightIn(host as unknown as EnclosureHost) + need > room) return null;
  const count = (wall: number | null, placed = placeGuestsWith(host, on, wall)): number =>
    placed.sheets.length + placed.homeless + (wish && !patchingPick(wish, placed.sheets) ? 1 : 0) + (wall === null ? 1 : 0);
  return count(need) < count(null, plain) ? need : null;
}

/** How far down the Enclosure Schedule's Sheet the riding walls' title sits, under every table there, in Viewport inches; null when they keep their own Sheet. */
export function wallRideYIn(host: ShareHost): number | null {
  if (wallReserveIn(host) === null) return null;
  const lead = placeGuests(host, setSchedulesInSet(host)).sheets.find((sheet) => sheet.kind === ENCLOSURE_LEAD);
  if (!lead) return null;
  const ride = patchingRide(host);
  const tables = ride?.key === ENCLOSURE_LEAD ? ride.y + blockHeightIn(ride.layout) + (ride.note ? PATCHING_NOTE_IN : 0) : lead.bottom - (lead.foot ?? 0);
  return tables + WALL_RIDE_GAP_IN;
}

/** The Patching Schedule's own-Sheet mark (schedule-placement.ts, `isScheduleAlone`). */
export const PATCHING_SHARE = "patching";
/** In a Sheet's `alsoSchedules`: the Patching Schedule rides here. No set schedule, so `setScheduleRiders` leaves it out. */
const PATCHING_MARK = "patching";

/** The Patching Schedule on a Section G schedule Sheet: which Sheet (by its first table), how far down it starts, and its table. */
export type PatchingRide = { readonly key: ShareKey; readonly y: number; readonly layout: ScheduleLayout; readonly note: string | null };

/** Most printed lines of a Patching Schedule that rides: past this it is a worksheet with a Sheet of its own. */
const PATCHING_RIDE_LINES = 14;

type PatchingRideHost = ShareHost & PatchingRowsHost;

/** The Patching Schedule as a set schedule's table: the columns the job prints, a heading per closet. */
function patchingRideTable(host: PatchingRideHost): { table: SetTable; note: string | null } {
  const lines = patchingLinesOf(host);
  const printed = patchingPrintedColumns(host);
  const groups: { heading: string; rows: { deviceIds: string[]; cells: string[] }[] }[] = [];
  for (const line of lines) {
    if (line.kind === "band" || groups.length === 0) groups.push({ heading: line.kind === "band" ? line.heading : "", rows: [] });
    if (line.kind === "row") groups.at(-1)!.rows.push({ deviceIds: line.row.deviceId ? [line.row.deviceId] : [], cells: printed.map((column) => patchingPrintCell(line.row, column.key, host)) });
  }
  const rows = lines.flatMap((line) => (line.kind === "row" ? [line.row] : []));
  return {
    table: { title: PATCHING_TITLE, columns: printed.map((column) => ({ key: column.key, header: column.header, weight: column.weight })), groups },
    note: patchingFillInNote(rows, printed, host),
  };
}

/** The last few answers, by what the ride reads: one step asks many times, each with new Section arrays that say the same. */
const rideCache: { reads: readonly unknown[]; sheets: string; ride: PatchingRide | null }[] = [];

const RIDE_BLIND: ReadonlySet<string> = new Set(["sections", "project", "selection", "scheduleView", "lastOpenSheetId", "viewportViews"]);

/**
 * What of the Sheets a table's place reads: each Sheet he holds (his notes, a lock) by what it shows and what
 * rides it, each page he detached, and the Board and Patching Schedules' own Sheets (`boardRide`, the back room
 * in `patchingRideNow`). Not a free page, its number or what rides it: those are the answer. They change at the
 * end of nearly every step, and asking again then builds every schedule's table over (9 ms a step on a 32 reader job).
 */
function rideSheetsKey(host: ShareHost): string {
  return host.sections
    .map((section) => `${section.letter}[${section.sheets.flatMap((sheet) => {
      const held = handWorkOf(sheet) !== null || sheet.generated?.state === "locked";
      const own = sheet.generated?.recipe === "boardSchedule" || isPatchingSheet(sheet);
      if (!held && !own && !sheet.detachedFrom) return [];
      return [`${sheet.kind}:${sheet.generated?.recipe ?? ""}:${sheet.generated?.key ?? ""}:${held ? `h${(sheet.alsoSchedules ?? []).join(",")}` : ""}:${sheet.detachedFrom?.recipe ?? ""}:${sheet.detachedFrom?.key ?? ""}:${sheet.sheetTable?.kind ?? ""}`];
    }).join("|")}]`)
    .join("");
}

/**
 * Does the Patching Schedule print on a Section G schedule Sheet in place of D01? A ten door job's
 * Patching Schedule was one row alone on a Sheet (Elm Street walk and look pass 4, Nov 9: nine jobs),
 * where Schneider's small packages gather their short tables on one sheet (Galaxy fitout P1,
 * "ACS Schedules"). It rides when it is short (`PATCHING_RIDE_LINES`), fits under the tables of a G
 * schedule Sheet that takes more, and he has not asked for its own Sheet
 * (`plot schedule sheets <job> patching --own-sheet`). A Patching Sheet with his notes, a typed
 * title or a lock stays. It is filled in from the Schedules pane either way.
 */
export function patchingRide(host: ShareHost): PatchingRide | null {
  const reads = jobReads(host);
  const sheets = rideSheetsKey(host);
  const hit = rideCache.find((one) => one.sheets === sheets && one.reads.length === reads.length && one.reads.every((value, index) => value === reads[index]));
  if (hit) return hit.ride;
  const ride = patchingRideNow(host as PatchingRideHost);
  rideCache.unshift({ reads, sheets, ride });
  if (rideCache.length > 4) rideCache.pop();
  return ride;
}

/** The riding table laid out, kept while the Devices and closets it reads stand: the Sheets change many times in one step. */
let laidRide: { reads: readonly unknown[]; laid: { layout: ScheduleLayout; note: string | null } | null } | null = null;

function patchingRideLayout(host: PatchingRideHost): { layout: ScheduleLayout; note: string | null } | null {
  const all = host as unknown as Record<string, unknown>;
  const reads = ["devices", "stencil", "tableViews", "closets", "closetFloorRules", "riser"].map((key) => all[key]);
  if (laidRide && laidRide.reads.every((value, index) => value === reads[index])) return laidRide.laid;
  const count = patchingLinesOf(host).length;
  let laid: { layout: ScheduleLayout; note: string | null } | null = null;
  if (count > 0 && count <= PATCHING_RIDE_LINES) {
    const { table, note } = patchingRideTable(host);
    const layout = layoutSchedule(table, pageBox());
    if (layout.pages.length === 1) laid = { layout, note };
  }
  laidRide = { reads, laid };
  return laid;
}

/** Could the Patching Schedule ride: short enough, and not given its own Sheet? Cheap, with no look at the Sheets' room. */
export function patchingMayRide(host: ShareHost): boolean {
  return !isScheduleAlone(host, PATCHING_SHARE) && patchingRideLayout(host as PatchingRideHost) !== null;
}

/** The Patching Schedule as it would ride, before a look at the Sheets' room: its table, its height, and whether it has a Sheet of its own now. */
type PatchingWish = { readonly layout: ScheduleLayout; readonly note: string | null; readonly height: number; readonly own: boolean };

function patchingWish(host: PatchingRideHost): PatchingWish | null {
  if (isScheduleAlone(host, PATCHING_SHARE) || !patchingInSet(host as Parameters<typeof patchingInSet>[0])) return null;
  const own = host.sections.flatMap((section) => section.sheets.filter(isPatchingSheet));
  if (own.some((sheet) => handWorkOf(sheet) !== null || sheet.generated?.state === "locked")) return null;
  if (host.sections.some((section) => section.sheets.some((sheet) => sheet.detachedFrom?.key.startsWith("schedule:patching:")))) return null;
  const laid = patchingRideLayout(host);
  if (!laid) return null;
  return { layout: laid.layout, note: laid.note, height: blockHeightIn(laid.layout) + (laid.note ? PATCHING_NOTE_IN : 0), own: own.length > 0 };
}

/** The Sheet the Patching Schedule rides, of these; null when none has the room. */
function patchingPick(wish: PatchingWish, sheets: readonly ShareSheet[]): ShareSheet | null {
  // Once it has its own Sheet it comes back only to a Sheet with room to spare: a job whose tables grow and
  // shrink by a row with each edit would else gain and lose D01 on every one (a 16 door build flipped 50 times).
  const takes = (room: number) => sheets.find((item) => (item.closed === null || item.patching === true) && item.bottom + SHARE_GAP_IN + wish.height <= room);
  if (wish.own && !takes(shareRoom() - PATCHING_BACK_ROOM_IN)) return null;
  // Which Sheet it rides is by plain room, with or without its own Sheet: the job opens to the Sheets it was saved with.
  return takes(shareRoom()) ?? null;
}

function patchingRideNow(host: PatchingRideHost): PatchingRide | null {
  const wish = patchingWish(host);
  if (!wish) return null;
  const sheet = patchingPick(wish, placeGuests(host, setSchedulesInSet(host)).sheets);
  // Above the room the Sheet keeps at its foot for the unsurveyed walls (`wallReserveIn`).
  return sheet ? { key: sheet.kind, y: sheet.bottom - (sheet.foot ?? 0) + SHARE_GAP_IN, layout: wish.layout, note: wish.note } : null;
}

/**
 * Clear paper a Sheet must keep, in Viewport inches, before a Patching Schedule with its own Sheet rides it
 * again: three table rows. It was 3 in, and a job saved with D01 then kept it though the table fit with two
 * inches to spare (Noor and Noor Add-on, look pass 8): what a set prints must not turn on the Sheets it had.
 */
const PATCHING_BACK_ROOM_IN = 1;

/** Room the fill-in line takes under the riding Patching Schedule. */
const PATCHING_NOTE_IN = sheetIn(11);

/** The Sheet's place among the Sheets that take schedules: its own schedule's first page, or G's Enclosure Schedule. */
function shareKeyOf(host: SetScheduleHost, sheet: Sheet): ShareKey | null {
  if (sheet.generated?.recipe === "enclosureSchedule") return ENCLOSURE_LEAD;
  const kind = setScheduleKindOfSheet(sheet);
  return kind && setSchedulePageOf(host.sections as readonly SectionLike[], sheet) === hostPageOf(setScheduleLayout(host, kind)) ? kind : null;
}

/** True when this Sheet carries the riding Patching Schedule. */
export function carriesPatching(host: SetScheduleHost, sheet: Sheet): boolean {
  const ride = patchingRide(host as unknown as ShareHost);
  return ride !== null && shareKeyOf(host, sheet) === ride.key;
}

function patchingRideItems(host: SetScheduleHost, sheet: Sheet): ScheduleItem[] {
  if (!carriesPatching(host, sheet)) return [];
  const ride = patchingRide(host as unknown as ShareHost)!;
  const items = shiftItems(schedulePageItems(ride.layout, 0), ride.y);
  if (!ride.note) return items;
  const foot = ride.y + blockHeightIn(ride.layout);
  return [...items, { kind: "text", x: PAGE_PAD_IN, y: foot + PATCHING_NOTE_IN * 0.8, text: ride.note, sizePt: ride.layout.typePt, bold: false }];
}

/**
 * Which schedules of one Section share a Sheet: each Sheet's own schedule and the ones that ride
 * under it, in the Section's order. A schedule joins the Sheet above while it fits; one that keeps
 * its own Sheet (two pages or more, no rows, his choice, his notes, a locked or detached page)
 * starts the next Sheet afresh, so the set still reads in order. Section G's Sheets also carry the
 * guests (`guestSchedules`), under their own schedules; a guest has no Sheet in its own Section.
 */
export function sharedSchedules(host: ShareHost, section: SectionLike, kinds: readonly SetScheduleKind[], on?: ReadonlySet<SetScheduleKind>): Map<ShareKey, SetScheduleKind[]> {
  const guests = guestSchedules(host, on);
  const away = new Set([...guests.values()].flat());
  if (section.letter !== WALL_FIELD_SECTION) return packSection(host, section, kinds.filter((kind) => !away.has(kind))).shared;
  const shared = packSection(host, section, kinds, away.size > 0).shared;
  for (const [key, riding] of guests) shared.set(key, [...(shared.get(key) ?? []), ...riding]);
  return shared;
}

/** The schedules that ride a Section G Sheet in place of a Sheet of their own Section. */
export function guestScheduleKinds(host: ShareHost, on?: ReadonlySet<SetScheduleKind>): Set<SetScheduleKind> {
  return new Set([...guestSchedules(host, on).values()].flat());
}

/** The title a schedule's Sheets print: the K schedule says "Intercom Schedule" when it holds only intercoms. */
function baseTitleOf(host: SetScheduleHost, kind: SetScheduleKind): string {
  return kind === "av" ? avScheduleTitle(host) : SET_SCHEDULE_INFO[kind].title;
}

/** Titles Plot gave before the suite words (KAL-592): a job saved then still has them, and they are still Plot's. */
const OLD_TITLES: { readonly [Kind in SetScheduleKind]?: string } = { bom: "Device Count and Bill of Materials", lens: "LENS Device Schedule" };

/** True when a schedule Sheet's title is one Plot gave it, so a new count or kind of rows may change it. */
function plotTitled(kind: SetScheduleKind, title: string): boolean {
  const old = OLD_TITLES[kind];
  return title === SECTION_TITLES[kind] || title.startsWith(SET_SCHEDULE_INFO[kind].title) || (old !== undefined && title.startsWith(old)) || (kind === "av" && title.startsWith(INTERCOM_SCHEDULE_TITLE));
}

/** What a long schedule's last page is named for, after its own name, when more than one table rides under it. */
const SHARED_TAIL = " and other Schedules";

function titleOf(host: SetScheduleHost, kind: SetScheduleKind, index: number, count: number): string {
  const base = baseTitleOf(host, kind);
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

/** The Sheet with these schedules riding under its own; the same Sheet when they already do. */
export function withRiders(sheet: Sheet, kinds: readonly SetScheduleKind[], patching = false, walls = false): Sheet {
  const riders: string[] = [...kinds, ...(patching ? [PATCHING_MARK] : []), ...(walls ? [WALL_MARK] : [])];
  const now = sheet.alsoSchedules ?? [];
  if (now.length === riders.length && now.every((kind, index) => kind === riders[index])) return sheet;
  const { alsoSchedules: _was, ...rest } = sheet;
  if (riders.length === 0) return rest;
  // The key sits where parseSheet puts it (after sheetTable), so a saved job reads back to the very same bytes and a
  // command-line undo finds the revision it saved (bughunt 16, after hub job 109's backbone schedules).
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(rest)) {
    out[key] = value;
    if (key === "sheetTable") out.alsoSchedules = riders;
  }
  if (!("alsoSchedules" in out)) out.alsoSchedules = riders;
  return out as unknown as Sheet;
}

/** The schedule pages these kinds want, by what they show: "schedule:cable:2" is the Cable Schedule's second page. */
export function setScheduleWants(host: SetScheduleHost, kinds: readonly SetScheduleKind[], shared: ReadonlyMap<string, readonly SetScheduleKind[]> = new Map()): PageWant[] {
  const riding = new Set([...shared.values()].flat());
  // The Sheet the Patching Schedule rides is named for both tables too.
  const patching = patchingHostKey(host as unknown as ShareHost);
  const pagesOf = (kind: SetScheduleKind) => Math.max(1, setScheduleLayout(host, kind).pages.length);
  // Two Sheets named "Schedules" can't be told apart on the Drawing List: each is then named for its own first table.
  const namedAlike = kinds.filter((kind) => !riding.has(kind) && (shared.has(kind) || patching === kind) && SECTION_TITLES[kind] === SECTION_TITLES.cable && pagesOf(kind) === 1).length + (shared.has(ENCLOSURE_LEAD) ? 1 : 0) > 1;
  return kinds.flatMap((kind) => {
    // A schedule that shares another's Sheet has no page of its own; the Sheet they share is named for them all.
    if (riding.has(kind)) return [];
    const count = pagesOf(kind);
    if (count === 1 && (shared.has(kind) || patching === kind) && !(namedAlike && SECTION_TITLES[kind] === SECTION_TITLES.cable)) return [{ recipe: "schedule", key: `schedule:${kind}:1`, title: SECTION_TITLES[kind] }];
    // A long schedule keeps its own name on every page. Its last page names what rides under it too, so the
    // Drawing List says where that table is: Watchung's Bill of Materials sat on "Cable Schedule 2 of 2" and
    // Saddle River's Patching Schedule on G03, named nowhere (look pass 8).
    const also = [...(shared.get(kind) ?? []).map((rider) => baseTitleOf(host, rider)), ...(patching === kind ? [PATCHING_TITLE] : [])];
    const tail = also.length === 0 ? "" : also.length === 1 ? `, ${also[0]}` : SHARED_TAIL;
    const last = hostPageOf(setScheduleLayout(host, kind));
    return Array.from({ length: count }, (_, index): PageWant => ({ recipe: "schedule", key: `schedule:${kind}:${index + 1}`, title: `${titleOf(host, kind, index, count)}${index === last ? tail : ""}` }));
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
  const away = guestScheduleKinds(host, on);
  const sections = host.sections.map((section): S => {
    // A guest rides a Section G Sheet: its own Section asks for no page of it.
    const kinds = kindsOf(on, section.letter).filter((kind) => !away.has(kind));
    const leads = section.letter === WALL_FIELD_SECTION && away.size > 0;
    if (kinds.length === 0 && !leads && !section.sheets.some((sheet) => isSetScheduleSheet(sheet) || setScheduleRiders(sheet).length > 0)) return section;
    // One numbering rule (recipes/reconcile.ts): in G the schedules come after the Enclosure Schedule and every
    // wall layout, so a closet added later still takes a wall number before the Cable Schedule; in I, K and N they
    // come before the detail Sheets, as SE-011's K01 does.
    const shared = sharedSchedules(host, section, kinds, on);
    const patching = patchingHostKey(host);
    const wants = setScheduleWants(host, kinds, shared);
    const titleFrom = titleSourceSheet(host)?.titleBlock;
    const sheets = reconcilePages(section, {
      wants,
      owns: isSetScheduleSheet,
      make: (want, id, existing) => {
        const kind = want.key.split(":")[1] as SetScheduleKind;
        const page = !existing || setScheduleKindOfSheet(existing) !== kind ? { ...makeSheet(kind, id, want.title, host.project.name, titleFrom), generated: want } : refreshPage(existing, id, want, (title) => plotTitled(kind, title));
        const hosts = want.key.endsWith(`:${hostPageOf(setScheduleLayout(host, kind)) + 1}`);
        return withRiders(page, hosts ? (shared.get(kind) ?? []) : [], hosts && patching === kind);
      },
    });
    // The Enclosure Schedule's Sheet carries the schedules under it, and says so in its title (wall-fields/sheets.ts).
    const lead = shared.get(ENCLOSURE_LEAD) ?? [];
    const led = (sheets ?? section.sheets).map((sheet) => (sheet.generated?.recipe === "enclosureSchedule" ? withRiders(sheet, lead, patching === ENCLOSURE_LEAD, wallReserveIn(host as unknown as ShareHost) !== null) : sheet));
    const next = led.every((sheet, index) => sheet === (sheets ?? section.sheets)[index]) ? sheets : led;
    if (!next) return section;
    changed = true;
    // A Section whose last schedule Sheet goes (its table rides a G Sheet again) gives back the title Plot gave it, so
    // a page that came and went over many edits leaves the job as the edits worked at once do (quick-edit-late-pages).
    const emptied = next.length === 0 && section.sheets.length > 0;
    const given = SET_SCHEDULE_KINDS.some((kind) => SET_SCHEDULE_INFO[kind].section === section.letter && SECTION_TITLES[kind] === section.title);
    const title = emptied && given ? "" : section.title || (kinds[0] ? SECTION_TITLES[kinds[0]] : "");
    return { ...section, title, sheets: next } as unknown as S;
  });
  return changed ? sections : host.sections;
}

/** Which page of its schedule this Sheet prints, counted inside its own kind. */
export function setSchedulePageOf(sections: readonly SectionLike[], sheet: Sheet): number {
  const kind = setScheduleKindOfSheet(sheet);
  if (!kind) return -1;
  // By its key ("schedule:cable:2"), so a page he detached does not shift the pages after it.
  const keyed = sheet.generated ? /^schedule:[^:]+:(\d+)$/.exec(sheet.generated.key) : null;
  if (keyed) return Number(keyed[1]) - 1;
  const same = sections.flatMap((section) => section.sheets).filter((item) => setScheduleKindOfSheet(item) === kind);
  return same.findIndex((item) => item.id === sheet.id);
}
