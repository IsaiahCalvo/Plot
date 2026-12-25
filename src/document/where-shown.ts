import type { PlotDocument } from "./model.ts";
import type { Device } from "./device.ts";
import { drawingNumber, type Sheet } from "./sheet.ts";
import { closetLabel, closetLabelIn, closetPlanOf, findCloset } from "./closets.ts";
import { buildRiserModel } from "./riser/riser-model.ts";
import { isRiserSheet, riserItemsForSheet } from "./riser/riser-sheets.ts";
import { isDetailSheet, typicalSheetOf, typicalsOnDetailSheet } from "./detail-sheets.ts";
import { isEnclosureScheduleSheet, isWallFieldSheet, wallColumnsOnSheet } from "./wall-fields/sheets.ts";
import { wallFieldPlan } from "./wall-fields/columns.ts";
import type { GearItem } from "./wall-fields/gear.ts";
import { PANEL_SECTION, panelLayoutPages } from "./panel-sheets.ts";
import { panelJob } from "./panel-layout/index.ts";
import { portText } from "./panel-layout/build.ts";
import { scheduleRowHits } from "./page-sources.ts";
import { SET_SCHEDULE_INFO } from "./set-schedules/index.ts";
import { setScheduleKindOfSheet, setScheduleKindsOnSheet } from "./set-schedules/sheets.ts";
import { isPatchingSheet, patchingRowsOf, patchingSheetIndex, rowsOnPatchingSheet } from "./patching.ts";
import { devicesOnSchedule, isOpenScheduleKind, scheduleTitle, type OpenScheduleKind } from "./schedule.ts";
import { deviceTypical } from "./view-cone-resolve.ts";
import { typicalCode } from "./typicals.ts";

/**
 * Show on… (ux-architecture, slice 3): every page and table that shows one
 * model item, from one answer. The Device card lists these as links; each
 * page outlines what the selection holds by the `data-shows` word lists its
 * hits carry (riser groups by their key). One selection: whatever page you
 * pick it on, the pick is the Device itself (`document.selection`), so a
 * split pane or the desk outlines it the same way.
 */

/** A pointer to one model item: `device:<id>` (README "One selection"). */
export type Ref = string;

export type ShownKind = "plan" | "schedule" | "patching" | "riser" | "wall" | "panel" | "detail" | "table";

export type ShownPlace = {
  readonly kind: ShownKind;
  /** The page that shows it; null for a table with no Sheet of its own. */
  readonly sheetId: string | null;
  /** "B01"; blank for a table. */
  readonly number: string;
  /** The page's or table's name: "Access Control Point Schedule". */
  readonly title: string;
  /** Where on it: "row 6", "Board C, Reader 2". Blank for a plan. */
  readonly words: string;
  /** The grid this place opens in, when it is a table too. */
  readonly table?: OpenScheduleKind;
  /** The Devices the page outlines here (none when the page shows it only by type). */
  readonly deviceIds: readonly string[];
};

export function refOfDevice(id: string): Ref {
  return `device:${id}`;
}

/** The Device a Ref names, or null for any other kind of item. */
export function deviceIdOfRef(ref: Ref): string | null {
  return ref.startsWith("device:") && ref.length > 7 ? ref.slice(7) : null;
}

const allSheets = (doc: PlotDocument): Sheet[] => doc.sections.flatMap((section) => section.sheets);

const titleOf = (sheet: Sheet): string => sheet.titleBlock.drawingTitle || sheet.name;

/** "row 6", "rows 24 to 27", "rows 3 and 9". */
export function rowWords(rows: readonly number[]): string {
  const sorted = [...new Set(rows)].sort((a, b) => a - b);
  if (sorted.length === 0) return "";
  if (sorted.length === 1) return `row ${sorted[0]}`;
  const run = sorted.every((n, i) => i === 0 || n === sorted[i - 1]! + 1);
  if (run) return `rows ${sorted[0]} to ${sorted[sorted.length - 1]}`;
  if (sorted.length === 2) return `rows ${sorted[0]} and ${sorted[1]}`;
  return `${sorted.length} rows`;
}

/** Every box a closet's wall layout or rack draws, with the Devices it shows: its own Device and those that land on it. */
export function gearBoxes(doc: PlotDocument): Map<string, { readonly item: GearItem; readonly shows: readonly string[] }[]> {
  const out = new Map<string, { item: GearItem; shows: string[] }[]>();
  for (const gear of wallFieldPlan(doc).gear) {
    const items = [...gear.wall, ...(gear.rack ? [gear.rack.frame, ...gear.rack.items] : [])];
    const seen = new Set<string>();
    out.set(gear.closet.key, items.flatMap((item) => {
      if (seen.has(item.key)) return [];
      seen.add(item.key);
      const shows = [...new Set([...(item.deviceId ? [item.deviceId] : []), ...item.lands.map((landing) => landing.deviceId).filter(Boolean)])];
      return [{ item, shows }];
    }));
  }
  return out;
}

type Ctx = { readonly doc: PlotDocument; readonly device: Device; readonly id: string };

const pageOf = (kind: ShownKind, sheet: Sheet) => ({ kind, sheetId: sheet.id, number: drawingNumber(sheet.id), title: titleOf(sheet) });

/**
 * The riser model, the closet plan and each riser page's group keys, worked
 * out once per document and shared by every Device asked about it. A pick of
 * one group asks for each of its Devices, and building the model for each
 * took most of a 115 ms first pick (riser check, 2026-10-22). Documents are
 * never changed in place, so any edit makes a new document and a new entry.
 * The gear, panel, schedule and patching facts are kept the same way.
 */
const docFacts = new WeakMap<PlotDocument, Map<string, unknown>>();

/** One answer per document and key, shared by every Device asked about in it. */
function kept<T>(doc: PlotDocument, key: string, make: () => T): T {
  let facts = docFacts.get(doc);
  if (!facts) {
    facts = new Map();
    docFacts.set(doc, facts);
  }
  if (!facts.has(key)) facts.set(key, make());
  return facts.get(key) as T;
}

function riserPlaces(ctx: Ctx, sheet: Sheet): ShownPlace[] {
  const keys = kept(ctx.doc, `riser-keys ${sheet.id}`, () => new Set(riserItemsForSheet(ctx.doc, sheet).flatMap((item) => (item.trace?.kind === "group" ? [item.trace.key] : []))));
  const plan = kept(ctx.doc, "closet-plan", () => closetPlanOf(ctx.doc));
  return kept(ctx.doc, "riser-model", () => buildRiserModel(ctx.doc)).groups
    .filter((group) => keys.has(group.key) && group.deviceIds.includes(ctx.id))
    .map((group) => {
      const closet = findCloset(plan, group.closetId);
      // "To Card Readers (Typ. of 5):" reads "Card Readers" beside its closet.
      const head = group.head.replace(/:\s*$/, "").replace(/^To\s+/, "").replace(/\s*\(Typ\. of \d+\)/, "");
      return { ...pageOf("riser", sheet), words: closet ? `${closetLabelIn(closet, plan.closets)}, ${head}` : head, deviceIds: [ctx.id] };
    });
}

function wallPlaces(ctx: Ctx, sheet: Sheet): ShownPlace[] {
  const boxes = kept(ctx.doc, "gear-boxes", () => gearBoxes(ctx.doc));
  const all = kept(ctx.doc, "closet-plan", () => closetPlanOf(ctx.doc)).closets;
  const names = new Map(all.map((closet) => [closet.id, closetLabelIn(closet, all)]));
  const keys = kept(ctx.doc, `wall-keys ${sheet.id}`, () => [...new Set(wallColumnsOnSheet(ctx.doc, sheet).map((column) => column.closetKey))]);
  return keys.flatMap((key) => {
    const tags = [...new Set((boxes.get(key) ?? []).filter((box) => box.shows.includes(ctx.id)).map((box) => box.item.tag || box.item.label))];
    if (tags.length === 0) return [];
    const list = tags.length > 1 ? `${tags.slice(0, -1).join(", ")} and ${tags[tags.length - 1]}` : tags[0]!;
    // The closet's name only when the page holds more than one closet.
    return [{ ...pageOf("wall", sheet), words: keys.length > 1 ? `${names.get(key) ?? key}, ${list}` : list, deviceIds: [ctx.id] }];
  });
}

function panelPlaces(ctx: Ctx, sheets: readonly Sheet[]): ShownPlace[] {
  const pages = kept(ctx.doc, "panel-pages", () => panelLayoutPages(ctx.doc, (typicalId) => typicalSheetOf(ctx.doc, typicalId)));
  return pages.flatMap((page, index) => {
    const sheet = sheets[index];
    if (page.kind !== "type" || !sheet) return [];
    const first = page.type.builds[0]!.panel.tag;
    return page.type.builds.flatMap((build, nth) => {
      // The page draws the first panel of its type; the others are "typical of" it, so nothing of theirs is outlined.
      const drawn = nth === 0;
      const as = drawn ? "" : `, drawn as ${first}`;
      // The panel's tag only when the page stands for more than one panel.
      const who = page.type.builds.length > 1 ? `${build.panel.tag}, ` : "";
      const outline = drawn ? [ctx.id] : [];
      if (build.panel.device.id === ctx.id) {
        const boards = build.boards.length === 1 ? "its board" : `boards ${build.boards.map((board) => board.position).join(", ")}`;
        return [{ ...pageOf("panel", sheet), words: `${build.panel.tag}, ${boards}${as}`, deviceIds: outline }];
      }
      const landing = build.landings.find((one) => one.door.members.some((member) => member.id === ctx.id));
      if (landing) {
        const port = landing.board ? `${who ? "board" : "Board"} ${landing.board.position}, ${portText(landing)}` : `${who ? "no" : "No"} port left`;
        return [{ ...pageOf("panel", sheet), words: `${who}${port}${as}`, deviceIds: outline }];
      }
      const radio = build.wireless.find((one) => one.door.members.some((member) => member.id === ctx.id));
      return radio ? [{ ...pageOf("panel", sheet), words: `${build.panel.tag}, by radio through ${radio.gateway.name}`, deviceIds: [] }] : [];
    });
  });
}

function detailPlaces(ctx: Ctx, sheet: Sheet): ShownPlace[] {
  const typical = deviceTypical(ctx.doc, ctx.device);
  if (!typical || !typicalsOnDetailSheet(ctx.doc, sheet).some((one) => one.id === typical.id)) return [];
  const name = typical.subtitle || typical.title;
  return [{ ...pageOf("detail", sheet), words: name ? `${typicalCode(typical)}, ${name}` : typicalCode(typical), deviceIds: [ctx.id] }];
}

function schedulePlaces(ctx: Ctx, sheet: Sheet): ShownPlace[] {
  const hits = kept(ctx.doc, `schedule-rows ${sheet.id}`, () => scheduleRowHits(ctx.doc, sheet));
  // Each schedule the Sheet prints: its own, then the short ones that share it.
  return setScheduleKindsOnSheet(sheet).flatMap((kind): ShownPlace[] => {
    // The bill of materials counts a Device by its type; no row is its own.
    if (kind === "bom") return [];
    const rows = hits.filter((hit) => hit.kind === kind && hit.deviceIds.includes(ctx.id)).map((hit) => hit.row);
    if (rows.length === 0) return [];
    return [{ ...pageOf("schedule", sheet), title: SET_SCHEDULE_INFO[kind].title, words: rowWords(rows), ...(isOpenScheduleKind(kind) ? { table: kind } : {}), deviceIds: [ctx.id] }];
  });
}

function patchingPlaces(ctx: Ctx, sheet: Sheet): ShownPlace[] {
  const index = patchingSheetIndex(sheet.id);
  if (index === null || !kept(ctx.doc, `patching-rows ${index}`, () => rowsOnPatchingSheet(ctx.doc, index)).some((row) => row.deviceId === ctx.id)) return [];
  const row = kept(ctx.doc, "patching-all", () => patchingRowsOf(ctx.doc)).findIndex((one) => one.deviceId === ctx.id) + 1;
  return [{ ...pageOf("patching", sheet), title: "Patching Schedule", words: row > 0 ? `row ${row}` : "", table: "patching", deviceIds: [] }];
}

/** Tables that show it and print on no Sheet of their own: the Door and Camera grids, the Patching grid. */
function tablePlaces(ctx: Ctx, shown: readonly ShownPlace[]): ShownPlace[] {
  const has = new Set(shown.flatMap((place) => (place.table ? [place.table] : [])));
  const out: ShownPlace[] = [];
  for (const kind of ["camera", "door"] as const) {
    if (has.has(kind) || !kept(ctx.doc, `schedule-devices ${kind}`, () => devicesOnSchedule(ctx.doc, kind)).some((device) => device.id === ctx.id)) continue;
    out.push({ kind: "table", sheetId: null, number: "", title: scheduleTitle(kind), words: "", table: kind, deviceIds: [ctx.id] });
  }
  if (!has.has("patching") && kept(ctx.doc, "patching-all", () => patchingRowsOf(ctx.doc)).some((row) => row.deviceId === ctx.id)) {
    out.push({ kind: "table", sheetId: null, number: "", title: "Patching Schedule", words: "", table: "patching", deviceIds: [ctx.id] });
  }
  return out;
}

function placesOf(doc: PlotDocument, device: Device): ShownPlace[] {
  const ctx: Ctx = { doc, device, id: device.id };
  const panelSheets = doc.sections.find((section) => section.letter === PANEL_SECTION)?.sheets.filter((sheet) => sheet.kind === "detail") ?? [];
  const panel = panelPlaces(ctx, panelSheets);
  const out: ShownPlace[] = [];
  for (const sheet of allSheets(doc)) {
    if (sheet.kind === "plan" && device.placement.kind === "placed" && device.placement.sheetId === sheet.id) {
      out.push({ ...pageOf("plan", sheet), words: "", deviceIds: [device.id] });
    } else if (isRiserSheet(sheet)) {
      out.push(...riserPlaces(ctx, sheet));
    } else if (panelSheets.includes(sheet)) {
      out.push(...panel.filter((place) => place.sheetId === sheet.id));
    } else if (isWallFieldSheet(sheet)) {
      if (!isEnclosureScheduleSheet(doc, sheet)) out.push(...wallPlaces(ctx, sheet));
    } else if (isDetailSheet(sheet)) {
      out.push(...detailPlaces(ctx, sheet));
    } else if (isPatchingSheet(sheet)) {
      out.push(...patchingPlaces(ctx, sheet));
    } else if (setScheduleKindOfSheet(sheet)) {
      out.push(...schedulePlaces(ctx, sheet));
    }
  }
  return [...out, ...tablePlaces(ctx, out)];
}

/**
 * The answers for the Project as it was last asked, by Ref. A pick makes a new
 * document that differs only in its selection, and working every page out
 * again on each pick took 95 ms of a 250 ms stall (flash hunt, 2026-10-21).
 * Documents are never changed in place, so equal fields mean equal answers.
 */
let memo: { doc: PlotDocument; places: Map<Ref, ShownPlace[]> } | null = null;

function sameButSelection(a: PlotDocument, b: PlotDocument): boolean {
  if (a === b) return true;
  const keys = Object.keys(a) as (keyof PlotDocument)[];
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((key) => key === "selection" || a[key] === b[key]);
}

/** Every page and table that shows one item, in the set's order, tables last. Only Devices answer for now. */
export function whereShown(doc: PlotDocument, ref: Ref): ShownPlace[] {
  if (!memo || !sameButSelection(memo.doc, doc)) memo = { doc, places: new Map() };
  const known = memo.places.get(ref);
  if (known) return known;
  const id = deviceIdOfRef(ref);
  const device = id ? doc.devices.find((one) => one.id === id) : undefined;
  const places = device ? placesOf(memo.doc, device) : [];
  if (memo.places.size > 200) memo.places.clear();
  memo.places.set(ref, places);
  return places;
}

/**
 * The places several items share, merged: one link per page or table, with
 * every item it outlines. "rows 3 and 9" when two land on one schedule.
 */
export function whereShownAll(doc: PlotDocument, refs: readonly Ref[]): ShownPlace[] {
  if (refs.length === 1) return whereShown(doc, refs[0]!);
  const merged = new Map<string, { place: ShownPlace; ids: Set<string>; count: number }>();
  for (const ref of refs) {
    for (const place of whereShown(doc, ref)) {
      const key = `${place.kind}|${place.sheetId ?? ""}|${place.table ?? ""}`;
      const was = merged.get(key);
      if (was) {
        place.deviceIds.forEach((id) => was.ids.add(id));
        was.count += 1;
      } else {
        merged.set(key, { place, ids: new Set(place.deviceIds), count: 1 });
      }
    }
  }
  // Several items on one page: name the page, not one item's place on it.
  return [...merged.values()].map(({ place, ids, count }) => (count > 1 ? { ...place, words: place.kind === "plan" ? "" : `${count} of them`, deviceIds: [...ids] } : place));
}

const attrValue = (value: string): string => `"${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;

/**
 * The CSS selectors that find the picked Devices on every page Plot draws:
 * any spot whose `data-shows` names one, the riser groups they are in, and
 * the detail columns of their Typicals. The desk and every split pane
 * outline these, so one pick shows everywhere.
 */
const outlined = new WeakMap<PlotDocument, { ids: string; found: string[] }>();

export function outlineSelectors(doc: PlotDocument, deviceIds: readonly string[]): string[] {
  if (deviceIds.length === 0) return [];
  // Asked twice a paint for one job and pick (the pick's change and the card's paint): the riser model once.
  const ids = deviceIds.join(" ");
  const known = outlined.get(doc);
  if (known?.ids === ids) return [...known.found];
  const found = outlineSelectorsNow(doc, deviceIds);
  outlined.set(doc, { ids, found });
  return [...found];
}

function outlineSelectorsNow(doc: PlotDocument, deviceIds: readonly string[]): string[] {
  const want = new Set(deviceIds);
  const shows = deviceIds.map((id) => `[data-shows~=${attrValue(id)}]`);
  const groups = buildRiserModel(doc).groups.filter((group) => group.deviceIds.some((id) => want.has(id))).map((group) => `[data-riser-group=${attrValue(group.key)}]`);
  const typicals = new Set(doc.devices.filter((device) => want.has(device.id)).flatMap((device) => deviceTypical(doc, device)?.id ?? []));
  return [...shows, ...groups, ...[...typicals].map((id) => `[data-open-typical=${attrValue(id)}]`)];
}
