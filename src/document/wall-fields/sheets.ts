import { PAGE_DRAWING_SCALE } from "../paper-tokens.ts";
import { makeDetailSheet } from "../detail-sheets.ts";
import { handWorkOf, refreshPage, type PageWant } from "../recipes/generated.ts";
import { reconcilePages } from "../recipes/reconcile.ts";
import { drawingNumber, titleSourceSheet, type Sheet } from "../sheet.ts";
import { existingWallColumn, wallFieldPlan, wallFieldSet, type WallColumn, type WallEntry } from "./columns.ts";
import type { WallFieldHost } from "./closets.ts";
import { ownersNetworkOffWall } from "./owners-network-drawn.ts";
import { boldWidthIn } from "../print-text.ts";
import { printedWeights, wallFieldItems, WALL_MAX_SCALE, WALL_TITLE_PT } from "./layout.ts";
import { PAGE_PAD_IN } from "../set-schedules/layout.ts";
import { isScheduleAlone } from "../schedule-placement.ts";
import type { DetailItem } from "../detail-layout.ts";
import { contentHash } from "../typical-drawing.ts";
import { artGeneration } from "../typical-gen/art.ts";
import { jobKey, sameJob } from "../job-key.ts";
import { elevatorBoxesOf, elevatorClosetId } from "../panel-layout/elevator-boxes.ts";
import { describeEnclosure, ENCLOSURE_KINDS, enclosureRows, enclosureScheduleDrawing, type EnclosureRow, type TypeOf } from "../gear-model/enclosure-schedule.ts";
import { accessBoxes, type AccessBox } from "../gear-model/access.ts";
import { panelOffCloset } from "../panel-at-door.ts";
import { panelJob, panelTypeOf, type PanelHost } from "../panel-layout/index.ts";
import { boardRideColumn, boardRideOf, panelTypeSheets, type PanelSheetHost } from "../panel-sheets.ts";
import { handEnclosureRows, withHandRows } from "../hand-gear-feed.ts";
import { deviceField, NO_HOME_CLOSET } from "../device.ts";
import { isRemoved, isExisting } from "../device-status.ts";
import { isPanelDevice } from "../panel-layout/doors.ts";
import { floorLabel } from "../floor-label.ts";
import { ENCLOSURE_LEAD, wallLeadAsking, wallLeadFits, enclosureRiders, patchingHostKey, patchingSettling, scheduleSheetBox, setScheduleSheetItems, wallReserveAsking, wallRideYIn, withRiders } from "../set-schedules/sheets.ts";

/**
 * Section G lays itself out from the job, the way the detail Sections do
 * (decisions 2, 3 and 8): one closet to a Sheet, its wall layout and its
 * rack elevation side by side, scale None, the drawings as large as the
 * Sheet allows (Schneider gives one wall half an 11 x 17 sheet). The Sheets are Plot's detail
 * Sheets in Section G, so they cannot be deleted or moved by hand and they
 * keep his title block edits by id. Any edit to the Devices, their Typicals
 * or cables, or a closet setting draws them again in the same step.
 */

export const WALL_FIELD_SECTION = "G";
export const WALL_FIELD_TITLE = "Wall Layouts and Rack Elevations";
/** Most columns a G Sheet holds: one closet's wall layout and rack elevation. */
export const WALL_FIELD_COLUMNS = 2;

/** Most existing walls on one G Sheet: each is a column of tables about a third of the Sheet wide. */
export const EXISTING_WALL_COLUMNS = 3;

/** Most boxes on a wall that still shares its Sheet with another closet's wall. */
export const LIGHT_WALL_ITEMS = 4;

/**
 * Columns on a G Sheet two bare closets share: each one's wall layout and rack elevation. Watchung Hills
 * printed ten Sheets of one rack on a bare wall, each half blank (print read 2026-11-10), where SE-011 sets
 * two or three walls to a sheet. Four such columns print their labels at 4.9 pt, by Schneider's 5.04 pt body.
 */
export const LIGHT_PAIR_COLUMNS = 4;
/** Most boxes on the wall of a closet that shares so: the rack alone. A wall of two to four boxes is wider, and four columns took its words to 4.4 pt. */
export const LIGHT_PAIR_WALL_ITEMS = 1;

type Groupable = { readonly id: string; readonly gear?: { readonly wall: readonly unknown[] } };

const closetOf = (id: string): string => id.slice(0, id.lastIndexOf(":"));

/**
 * Entries grouped a Sheet each, in the set's order: one closet's wall layout and rack
 * elevation side by side. A closet with one light drawing (a wall of a few boxes and no rack)
 * shares its Sheet with the next such closet: four schools with one amplifier each printed
 * four near-empty pages (Hazlet walk, 2026-11-09), where SE-011 puts two or three walls on a Sheet.
 */
export function wallPageGroups<T extends Groupable>(entries: readonly T[]): T[][] {
  const count = new Map<string, number>();
  for (const e of entries) count.set(closetOf(e.id), (count.get(closetOf(e.id)) ?? 0) + 1);
  const light = (e: T): boolean => count.get(closetOf(e.id)) === 1 && e.gear !== undefined && e.gear.wall.length <= LIGHT_WALL_ITEMS;
  // An existing wall's page is a column of tables with no drawing: three share a Sheet, where one each left
  // three sheets two thirds blank (look pass 3: Hillsdale G02 to G04, CPC G02 and G03).
  const existing = (e: T): boolean => e.id.endsWith(":existing");
  const pages: T[][] = [];
  let last = "";
  let sharing = false;
  // A closet that is a rack on a bare wall, and its elevation, fills half a Sheet: the next such closet sets beside it.
  const lightPair = (e: T): boolean => count.get(closetOf(e.id)) === 2 && e.gear !== undefined && e.gear.wall.length <= LIGHT_PAIR_WALL_ITEMS && !existing(e);
  let pairs = false;
  for (const e of entries) {
    const closet = closetOf(e.id);
    const page = pages.at(-1);
    // It joins a Sheet of light one-column closets too (a pole enclosure beside an existing wall), not a full wall or a wall and its rack:
    // Englewood's second existing wall printed alone on G03 beside a G02 with room.
    if (page && existing(e) && page.every((one) => existing(one) || light(one)) && page.length < EXISTING_WALL_COLUMNS) page.push(e);
    else if (page && closet === last && page.length < (pairs ? LIGHT_PAIR_COLUMNS : WALL_FIELD_COLUMNS)) page.push(e);
    else if (page && pairs && lightPair(e) && page.length + 2 <= LIGHT_PAIR_COLUMNS) page.push(e);
    else if (page && sharing && light(e) && page.length < WALL_FIELD_COLUMNS) page.push(e);
    else {
      pages.push([e]);
      sharing = light(e);
      pairs = lightPair(e);
    }
    last = closet;
  }
  return pages;
}

type SectionLike = { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] };

export function isWallFieldSheet(sheet: Pick<Sheet, "kind" | "id">): boolean {
  return sheet.kind === "detail" && /^G\d+$/.test(sheet.id);
}

export const ENCLOSURE_TITLE = "Enclosure Schedule";

/**
 * A page of closets nobody surveyed draws no wall and no rack, only what to fit there: titled "Wall Layouts and
 * Rack Elevations" it promised drawings the Sheet does not hold (look pass 11: Noor Add-on, River Edge, Mountainside G01).
 */
export const EXISTING_WALLS_TITLE = "Closet Equipment, Existing Conditions";

/**
 * A page whose every closet he set to the owner's network (`closet wall --network others`), so fixes 96 leaves the
 * owner's rack off and the page draws only the plywood, trough, enclosures and supplies. Schneider titles those pages
 * "Security Wallfield Layouts", no rack on them (Project Galaxy SE-006 Package 1, drawing list SEC-G01-P1 and
 * SEC-G02-P1; blind test set 6 job 02 round 3 gap 5: G02 and G03 kept "Wall Layouts and Rack Elevations").
 * Any page of walls that draws no rack takes it too (KAL-612 fixes 159, owner OK 2026-12-02): Drinq Linq's camera closet
 * hangs its switch on the wall by a shelf recorder, and G01 still read "Wall Layouts and Rack Elevations" (blind test
 * set 2 job 04 round 4 gap 3). A page of pole or outdoor enclosures alone keeps WALL_FIELD_TITLE.
 */
export const WALLS_ONLY_TITLE = "Wall Layouts";

/** Each wall page's title: pages of one title count among themselves (drawn with a rack, walls only, unsurveyed closets). */
function wallTitles(groups: readonly (readonly WallEntry[])[], host: WallFieldHost): string[] {
  const ownersOnly = (group: readonly WallEntry[]): boolean => group.every((entry) => entry.kind === "wall" && ownersNetworkOffWall(host, entry.gear));
  const noRack = (group: readonly WallEntry[]): boolean => group.some((entry) => entry.kind === "wall") && !group.some((entry) => entry.kind === "rack");
  const words = groups.map((group) => (group.every((entry) => entry.kind === "existing") ? EXISTING_WALLS_TITLE : ownersOnly(group) || noRack(group) ? WALLS_ONLY_TITLE : WALL_FIELD_TITLE));
  const total = (which: string): number => words.filter((one) => one === which).length;
  const at = new Map<string, number>();
  return words.map((which) => {
    const n = (at.get(which) ?? 0) + 1;
    at.set(which, n);
    return total(which) > 1 ? `${which} ${n} of ${total(which)}` : which;
  });
}

/** Panel Type and its H Sheet for a panel tag, from Section H. */
function typeOfHost(host: unknown): TypeOf {
  const job = panelJob(host as PanelHost);
  const sheetOf = panelTypeSheets(host as PanelSheetHost, () => null);
  return (tag) => {
    const type = panelTypeOf(job, tag);
    return type ? { letter: type.letter, sheet: sheetOf(type.letter) ?? "" } : null;
  };
}

/** The Enclosure Schedule's rows (SEC-G01). */
export function enclosureScheduleRows(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly SectionLike[] }): EnclosureRow[] {
  // His hand layouts' enclosures list too (hand-gear-feed.ts), each after its closet's rows.
  const plan = wallFieldPlan(host);
  const typeOf = typeOfHost(host);
  return [...withHandRows(enclosureRows(plan.gear, typeOf, layoutSheetOf(host, plan.entries)), handEnclosureRows(host)), ...looseRows(host, typeOf), ...atDoorRows(host, typeOf), ...elevatorRoomRows(host, typeOf)];
}

/**
 * An elevator controller he hung in a room that is no closet (`panel set --elevator-room "EMR 38-04"`): no wall layout
 * draws it, so G01 lists it at that room, as Schneider's 550 Madison lists ACP-ELEV-38-01 in its EMR (elevator-boxes.ts).
 */
function elevatorRoomBoxes(host: Omit<WallFieldHost, "sections"> & { readonly sections?: readonly SectionLike[] }) {
  return panelJob((host.sections ? host : { ...host, sections: [] }) as unknown as PanelHost).builds
    .filter((build) => build.elevators?.length && build.elevatorRoom && elevatorClosetId(host as never, build, null) === null)
    .flatMap((build) => elevatorBoxesOf(build).map((box) => ({ build, box })));
}

function elevatorRoomRows(host: Omit<WallFieldHost, "sections"> & { readonly sections?: readonly SectionLike[] }, typeOf: TypeOf): EnclosureRow[] {
  return elevatorRoomBoxes(host).map(({ build, box }) => {
    const type = typeOf(build.panel.tag);
    return { floor: floorLabel(build.panel.device.buildingFloor), location: box.room, name: box.tag, description: "Elevator Controller Enclosure", partNumber: box.product.model, panelType: type?.letter ?? "", drawing: type?.sheet ?? "", notes: `In the elevator machine room, on ${build.panel.tag}. No wall layout` };
  });
}

/** How many rows the Enclosure Schedule has, without asking which Sheet each Panel Type prints on (panel-sheets.ts asks this to place Section H's pages). */
export function enclosureScheduleRowCount(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly SectionLike[] }): number {
  const plan = wallFieldPlan(host);
  return withHandRows(enclosureRows(plan.gear, () => null, layoutSheetOf(host, plan.entries)), handEnclosureRows(host)).length + loosePanels(host).length + atDoorBoxes(host).length + elevatorRoomBoxes(host).length;
}

/**
 * The boxes of a controller that hangs at its door (an AC12, panel-at-door.ts) and the lock supply built with it:
 * on no closet wall, so the wall gear never listed them (St Leos G01 had no row for ACP-1-01 to -03 or LPS-1-03).
 */
function atDoorBoxes(host: Omit<WallFieldHost, "sections"> & { readonly sections?: readonly SectionLike[] }): { device: (typeof host.devices)[number]; box: AccessBox }[] {
  const loose = new Set(loosePanels(host).map((device) => device.id));
  return panelJob((host.sections ? host : { ...host, sections: [] }) as unknown as PanelHost)
    .builds.filter((build) => panelOffCloset(host, build.panel.device) && !loose.has(build.panel.device.id))
    .flatMap((build) => accessBoxes(build, false).filter((box) => ENCLOSURE_KINDS.has(box.equipment.kind)).map((box) => ({ device: build.panel.device, box })));
}

/** Each one's row, at the door its panel's Location names. */
function atDoorRows(host: Omit<WallFieldHost, "sections"> & { readonly sections?: readonly SectionLike[] }, typeOf: TypeOf): EnclosureRow[] {
  return atDoorBoxes(host).map(({ device, box }) => {
    const type = box.panelTag ? typeOf(box.panelTag) : null;
    return { floor: floorLabel(device.buildingFloor), location: deviceField(device, "location").trim() || "At the door", name: box.tag, description: describeEnclosure(box.equipment as never), partNumber: box.equipment.partNumber, panelType: type?.letter ?? "", drawing: type?.sheet ?? "", notes: "At the door" };
  });
}

/** Panels he hung outside every closet (`--closet none`, River Edge gap 6): no wall layout shows them. */
function loosePanels(host: Pick<WallFieldHost, "devices" | "stencil">) {
  return host.devices.filter((device) => device.homeClosetId === NO_HOME_CLOSET && !isRemoved(device) && isPanelDevice(host.stencil, device));
}

/** Each one's row, at the room its Location names: G01 lists every access enclosure, in a closet or not. */
function looseRows(host: Pick<WallFieldHost, "devices" | "stencil">, typeOf: TypeOf): EnclosureRow[] {
  return loosePanels(host).map((device) => {
    const type = typeOf(device.name);
    const notes = [isExisting(device) ? "Existing panel, field verify" : "", "In no closet, field verify"].filter(Boolean).join(". ");
    return { floor: floorLabel(device.buildingFloor), location: deviceField(device, "location").trim() || "Field", name: device.name, description: "Access Control Enclosure", partNumber: "", panelType: type?.letter ?? "", drawing: type?.sheet ?? "", notes };
  });
}

/** The G Sheet that draws a closet's layout ("G02"), by closet key, for a pole or outdoor enclosure's row. */
function layoutSheetOf(host: { readonly sections: readonly SectionLike[] } & Omit<WallFieldHost, "sections">, entries: readonly { readonly id: string }[]): (closetKey: string) => string {
  const section = host.sections.find((s) => s.letter === WALL_FIELD_SECTION);
  const sheets = (section?.sheets ?? []).filter((sheet) => isWallFieldSheet(sheet) && !isEnclosureScheduleSheet(host as never, sheet));
  const map = new Map<string, string>();
  const ride = wallRide(host);
  const riding = ride ? ride.entries[0]!.id : null;
  const lead = (section?.sheets ?? []).find((sheet) => isWallFieldSheet(sheet) && isEnclosureScheduleSheet(host as never, sheet));
  let at = 0;
  for (const page of wallPageGroups(entries)) {
    // The page that rides the Enclosure Schedule's Sheet is drawn there (`wallRide`).
    const sheet = page[0]!.id === riding ? lead : sheets[at++];
    if (sheet) for (const e of page) { const key = e.id.slice(0, e.id.lastIndexOf(":")); if (!map.has(key)) map.set(key, drawingNumber(sheet.id)); }
  }
  return (closetKey) => map.get(closetKey) ?? "";
}

/**
 * Does Section G open with the Enclosure Schedule's Sheet? Once any closet has an enclosure; or, with none to
 * list, when that Sheet saves the job's lone Sheet of unsurveyed walls (`wallLeads`).
 */
function hasSchedule(host: WallFieldHost): boolean {
  return hasEnclosure(host) || wallLeads(host as WallHost);
}

/**
 * A job with no enclosure whose one Sheet of unsurveyed walls can print at the foot of Section G's first
 * schedule Sheet (set-schedules/sheets.ts, `wallLeadFits`): G then opens with the Enclosure Schedule's Sheet
 * with no table of its own, the schedules riding from its top.
 */
export function wallLeads(host: WallHost): boolean {
  if (!Array.isArray((host as { sections?: unknown }).sections) || wallLeadAsking()) return false;
  const known = leadMemo.get(host);
  if (known !== undefined) return known;
  const leads = !hasEnclosure(host) && wallLeadFits(host as unknown as Parameters<typeof wallLeadFits>[0]);
  leadMemo.set(host, leads);
  return leads;
}

const leadMemo = new WeakMap<object, boolean>();

/** Has any closet an enclosure to list? */
function hasEnclosure(host: WallFieldHost): boolean {
  return wallFieldPlan(host).gear.some((g) => !!g.closet.enclosure || g.wall.some((i) => i.panelTag !== undefined || i.kind === "alarmPanel" || i.kind === "lensHead")) || handEnclosureRows(host as Parameters<typeof handEnclosureRows>[0]).length > 0 || loosePanels(host).length > 0;
}

/** Does the set print the Enclosure Schedule? G opens with it once a closet has an enclosure and a wall to draw. */
export function enclosureScheduleInSet(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly SectionLike[] }): boolean {
  return hasSchedule(host) && wallFieldPlan(host).entries.length > 0;
}

/** The G Sheet's title when the short G schedules sit under the Enclosure Schedule (set-schedules/sheets.ts). */
export const SHARED_G_TITLE = "Schedules";

/** That Sheet's title when the unsurveyed walls print at its foot (`wallRide`): the Drawing List names them, as a last page names its riders (look pass 9). */
export const SHARED_G_WALL_TITLE = "Schedules and Wall Layouts";

type RiderHost = Parameters<typeof enclosureRiders>[0];

/** A title Plot wrote on a G Sheet before pages carried their mark. */
const legacyTitle = (title: string): boolean => title === ENCLOSURE_TITLE || title === SHARED_G_TITLE || title === SHARED_G_WALL_TITLE || title.startsWith(WALL_FIELD_TITLE) || title.startsWith(EXISTING_WALLS_TITLE);

type WallHost = Omit<WallFieldHost, "sections"> & { readonly sections: readonly SectionLike[] };

/** The unsurveyed walls that print on the Enclosure Schedule's Sheet, and how far down it they start, in Viewport inches. */
export type WallRide = { readonly entries: readonly WallEntry[]; readonly columns: readonly WallColumn[]; readonly y: number };

/** From the riding wall's title baseline to its words. */
const WALL_RIDE_TITLE_IN = 0.28;
/** Between two riding walls side by side. */
const WALL_RIDE_BETWEEN_IN = 0.6;

/** The unsurveyed walls' own-Sheet mark (schedule-placement.ts, `isScheduleAlone`): `plot schedule sheets <job> walls --own-sheet|--share`. */
export const WALL_SHARE = "walls";

const rideMemo = new WeakMap<object, { ride: WallRide | null }>();
const wantMemo = new WeakMap<object, { want: WallRideWant | null }>();
let askingRide = false;

/** The unsurveyed walls that could print on the Enclosure Schedule's Sheet, and the height they take there, in Viewport inches. */
export type WallRideWant = { readonly entries: readonly WallEntry[]; readonly columns: readonly WallColumn[]; readonly tall: number };

/**
 * The set's one Sheet of unsurveyed walls, when it may print on the Enclosure Schedule's Sheet: it fits the
 * Sheet's width at full size, its own page holds none of his notes, no lock and is not detached, and he has
 * not given it its own Sheet (the page card's "Existing walls on this Sheet", `WALL_SHARE`). Whether it does
 * is the schedules' to say (set-schedules/sheets.ts, `wallReserveIn`).
 */
export function wallRideWant(host: WallHost): WallRideWant | null {
  const known = wantMemo.get(host);
  if (known) return known.want;
  const want = wallRideWantNow(host);
  wantMemo.set(host, { want });
  return want;
}

function wallRideWantNow(host: WallHost): WallRideWant | null {
  const pages = wallPageGroups(wallFieldPlan(host).entries).filter((page) => page.every((entry) => entry.kind === "existing"));
  const marks = host as { schedulesOff?: readonly string[] };
  if (pages.length !== 1 || isScheduleAlone(marks, WALL_SHARE) || isScheduleAlone(marks, ENCLOSURE_LEAD)) return null;
  const entries = pages[0]!;
  const key = `wall:${closetOf(entries[0]!.id)}`;
  const section = host.sections.find((item) => item.letter === WALL_FIELD_SECTION);
  const own = section?.sheets.find((sheet) => sheet.generated?.key === key);
  if (own && (handWorkOf(own) !== null || own.generated?.state === "locked")) return null;
  if (section?.sheets.some((sheet) => sheet.detachedFrom?.key === key)) return null;
  // Alone, its tables run across (columns.ts, `stackAcross`); two or three stand side by side.
  const columns = entries.map(existingWallColumn).map((column) => (entries.length === 1 && column.beside ? { ...column, column: column.beside } : column));
  const wide = columns.reduce((sum, column) => sum + rideWidthIn(column), 0) + WALL_RIDE_BETWEEN_IN * (columns.length - 1);
  if (wide > scheduleSheetBox().w - PAGE_PAD_IN * 2) return null;
  return { entries, columns, tall: WALL_RIDE_TITLE_IN + Math.max(...columns.map((column) => column.column.box.h)) * WALL_MAX_SCALE };
}

/**
 * The set's one Sheet of unsurveyed walls, when it prints on the Enclosure Schedule's Sheet in place of a
 * Sheet of its own: right under that table, the schedules after it. Alone it left a Sheet four fifths blank
 * on seven jobs (look pass 5: River Edge G02, Calvary G02), where Schneider gathers a small package's short
 * tables on one sheet (Galaxy fitout P1, "ACS Schedules").
 */
export function wallRide(host: WallHost): WallRide | null {
  // The Enclosure Schedule's rows ask which Sheet draws each closet, and its height is what the ride asks: one at a time.
  if (askingRide || wallReserveAsking()) return null;
  const known = rideMemo.get(host);
  if (known) return known.ride;
  askingRide = true;
  try {
    const want = hasSchedule(host) ? wallRideWant(host) : null;
    const y = want ? wallRideYIn(host as unknown as Parameters<typeof wallRideYIn>[0]) : null;
    const ride = want && y !== null ? { entries: want.entries, columns: want.columns, y } : null;
    rideMemo.set(host, { ride });
    return ride;
  } finally {
    askingRide = false;
  }
}

/** Could the set's unsurveyed walls ride at all: one Sheet of them, and an Enclosure Schedule to ride? What the page card's switch asks. */
export function wallRideOffered(host: WallHost): boolean {
  return hasSchedule(host) && wallPageGroups(wallFieldPlan(host).entries).filter((page) => page.every((entry) => entry.kind === "existing")).length === 1;
}

/** The riding walls as the Enclosure Schedule's Sheet paints them: each a bold title over its words and tables, from the left edge the schedules keep. */
function wallRideItems(ride: WallRide): DetailItem[] {
  const items: DetailItem[] = [];
  let x = PAGE_PAD_IN;
  for (const column of ride.columns) {
    items.push({ kind: "text", x, y: ride.y, text: column.title, sizePt: WALL_TITLE_PT, bold: true, anchor: "start" });
    items.push({ kind: "generated", x, y: ride.y + WALL_RIDE_TITLE_IN, scale: WALL_MAX_SCALE, column: printedWeights(column.column, WALL_MAX_SCALE), typicalId: column.id });
    x += rideWidthIn(column) + WALL_RIDE_BETWEEN_IN;
  }
  return items;
}

/** The room one riding wall takes across the Sheet: its tables, or its title when that is longer (Hazlet's three school names ran into each other). */
function rideWidthIn(column: WallColumn): number {
  return Math.max(column.column.box.w * WALL_MAX_SCALE, boldWidthIn(column.title, WALL_TITLE_PT));
}

/** The wall pages Section G prints, a Sheet each: every page but the one that rides the Enclosure Schedule's Sheet (`wallRide`). */
function wallPagesOf(host: WallHost): WallEntry[][] {
  const pages = wallPageGroups(wallFieldPlan(host).entries);
  const ride = wallRide(host);
  return ride ? pages.filter((page) => page[0]!.id !== ride.entries[0]!.id) : pages;
}

/** Section G's pages by what they show: the Enclosure Schedule, then one page per closet ("wall:<closet id>"). */
export function wallFieldWants(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly SectionLike[] }): PageWant[] {
  // Asked inside the ride's own question the answer is another (`wallRide`), so only the plain answer is kept.
  if (askingRide || wallReserveAsking() || wallLeadAsking() || patchingSettling()) return wallFieldWantsNow(host);
  const key = [artGeneration(), ...jobKey(host)];
  if (wantsKept && sameJob(wantsKept.key, key)) return wantsKept.wants;
  const wants = wallFieldWantsNow(host);
  wantsKept = { key, wants };
  return wants;
}

/**
 * Section G's pages for the job as it stands (job-key.ts). Each paint of a wall page asks which page it is, and
 * the answer read the Enclosure Schedule and every panel page: 80 ms of each arrow nudge of a box on Cape May
 * PD's G02 (hand walk 2026-11-10). Where a box sits changes no page, and the job key leaves that out.
 */
let wantsKept: { key: readonly unknown[]; wants: PageWant[] } | null = null;

function wallFieldWantsNow(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly SectionLike[] }): PageWant[] {
  const groups = wallPagesOf(host);
  const withSchedule = hasSchedule(host) && wallFieldPlan(host).entries.length > 0;
  const titles = wallTitles(groups, host as unknown as WallFieldHost);
  const seen = new Map<string, number>();
  const walls = groups.map((group, index): PageWant => {
    const closet = group[0]!.id.slice(0, group[0]!.id.lastIndexOf(":"));
    const n = (seen.get(closet) ?? 0) + 1;
    seen.set(closet, n);
    return { recipe: "wallLayout", key: `wall:${closet}${n > 1 ? `#${n}` : ""}`, title: titles[index]! };
  });
  if (!withSchedule) return walls;
  // With the Cable Schedule and the other short G schedules under it, the Sheet is named for them all.
  const shared = enclosureRiders(host as unknown as RiderHost).length > 0 || boardRideOf(host as unknown as PanelSheetHost) !== null || patchingHostKey(host as unknown as RiderHost) === ENCLOSURE_LEAD || wallRide(host) !== null;
  return [{ recipe: "enclosureSchedule", key: "enclosure", title: wallRide(host) !== null ? SHARED_G_WALL_TITLE : shared ? SHARED_G_TITLE : ENCLOSURE_TITLE }, ...walls];
}

/** True for a wall page whose closet now prints on another closet's Sheet (`wallPageGroups`): its own page has nothing left to show. */
export function wallRidesElsewhere(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly SectionLike[] }, sheet: Pick<Sheet, "generated">): boolean {
  const mark = sheet.generated;
  if (mark?.recipe !== "wallLayout" || !mark.key.startsWith("wall:")) return false;
  const closetId = mark.key.slice("wall:".length).replace(/#\d+$/, "");
  const key = wallPageKeyOf(host, closetId);
  return key !== null && key !== mark.key;
}

export function withWallFieldSheets<S extends SectionLike>(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly S[]; readonly project: { readonly name: string } }): readonly S[] {
  const wants = wallFieldWants(host);
  let changed = false;
  const sections = host.sections.map((section): S => {
    if (section.letter !== WALL_FIELD_SECTION) return section;
    if (wants.length === 0 && !section.sheets.some(isWallFieldSheet)) return section;
    const titleFrom = titleSourceSheet(host as unknown as Parameters<typeof titleSourceSheet>[0])?.titleBlock;
    const sheets = reconcilePages(section, {
      wants,
      owns: isWallFieldSheet,
      ridesElsewhere: (sheet) => wallRidesElsewhere(host, sheet),
      make: (want, id, existing) => {
        const page = existing ? refreshPage(existing, id, want, legacyTitle) : { ...makeDetailSheet(id, want.title, host.project.name, titleFrom), generated: want };
        return want.recipe === "enclosureSchedule" ? withRiders(page, enclosureRiders(host as unknown as RiderHost), patchingHostKey(host as unknown as RiderHost) === ENCLOSURE_LEAD, wallRide(host) !== null) : page;
      },
    });
    if (!sheets) return section;
    changed = true;
    return { ...section, title: wants.length ? section.title || WALL_FIELD_TITLE : section.title === WALL_FIELD_TITLE ? "" : section.title, sheets } as unknown as S;
  });
  return changed ? sections : host.sections;
}

/**
 * Which closet page a G Sheet is, counting from 0 after the Enclosure
 * Schedule: by its key ("wall:<closet id>"), so a page he detached (slice 13)
 * does not shift the pages after it; an old page with no mark by its place.
 * -1 for the Enclosure Schedule or a page Plot no longer wants.
 */
/**
 * The key of the G page that draws a closet ("wall:<closet id>"), or null when none does. A closet that shares
 * another's Sheet (a light wall, a rack on a bare wall) has no page under its own key: a note's
 * {sheet:wall:<closet>} then points at the Sheet it prints on.
 */
export function wallPageKeyOf(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly SectionLike[] }, closetId: string): string | null {
  const at = wallPagesOf(host).findIndex((group) => group.some((entry) => closetOf(entry.id) === closetId));
  return at < 0 ? null : (wallFieldWants(host).filter((want) => want.recipe === "wallLayout")[at]?.key ?? null);
}

/** A page index held for the frames of a box drag (wallPageHeld). */
let heldPage: { sheetId: string; index: number } | null = null;

/**
 * Which wall page a Sheet is, worked out once and held while `run` draws it again and again. A box
 * dragged on a wall layout changes no page's number, and asking on each frame read every schedule
 * in the set: 27 ms a frame with 46 Devices (drag audit, 2026-11-09).
 */
export function wallPageHeld<T>(sheet: Sheet, index: number, run: () => T): T {
  const was = heldPage;
  heldPage = { sheetId: sheet.id, index };
  try {
    return run();
  } finally {
    heldPage = was;
  }
}

/** Which of the wall layout pages a Sheet is, from 0; -1 when it is none. */
export function wallPageIndexOf(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly SectionLike[] }, sheet: Sheet): number {
  return wallPageIndex(host, sheet);
}

function wallPageIndex(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly SectionLike[] }, sheet: Sheet): number {
  if (heldPage?.sheetId === sheet.id) return heldPage.index;
  if (!isWallFieldSheet(sheet)) return -1;
  if (sheet.generated) {
    if (sheet.generated.recipe !== "wallLayout") return -1;
    return wallFieldWants(host).filter((want) => want.recipe === "wallLayout").findIndex((want) => want.key === sheet.generated!.key);
  }
  const section = host.sections.find((item) => item.letter === WALL_FIELD_SECTION);
  const index = section?.sheets.filter(isWallFieldSheet).findIndex((one) => one.id === sheet.id) ?? -1;
  return hasSchedule(host) ? index - 1 : index;
}

/** The columns one G Sheet prints, left to right. */
export function wallColumnsOnSheet(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly SectionLike[] }, sheet: Sheet): readonly WallColumn[] {
  const index = wallPageIndex(host, sheet);
  if (index < 0) return isEnclosureScheduleSheet(host, sheet) ? (wallRide(host)?.columns ?? []) : [];
  // Grouped by the plan's entries, which know how full each wall is, then drawn.
  const ids = new Set((wallPagesOf(host)[index] ?? []).map((entry) => entry.id));
  return wallFieldSet(host).columns.filter((column) => ids.has(column.id));
}

/**
 * The closets one G Sheet shows, without drawing it: the page card and `plot
 * page` ask this, and on the test site they can ask before the drawing art
 * has landed (typical-gen/art.ts), when drawing a column would throw.
 */
export function wallClosetKeysOnSheet(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly SectionLike[] }, sheet: Sheet): string[] {
  const index = wallPageIndex(host, sheet);
  if (index < 0 && !isEnclosureScheduleSheet(host, sheet)) return [];
  const entries = index < 0 ? (wallRide(host)?.entries ?? []) : (wallPagesOf(host)[index] ?? []);
  return [...new Set(entries.map((entry) => entry.gear.closet.key))];
}

/** Is this G Sheet the Enclosure Schedule? */
export function isEnclosureScheduleSheet(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly SectionLike[] }, sheet: Sheet): boolean {
  if (!isWallFieldSheet(sheet) || !hasSchedule(host)) return false;
  if (sheet.generated) return sheet.generated.recipe === "enclosureSchedule";
  const section = host.sections.find((item) => item.letter === WALL_FIELD_SECTION);
  return section?.sheets.filter(isWallFieldSheet)[0]?.id === sheet.id;
}

/** What a G Sheet paints, in Viewport inches: the Enclosure Schedule, or its closets' columns. */
export function wallSheetItems(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly SectionLike[] }, sheet: Sheet, w: number, h: number): DetailItem[] {
  if (isEnclosureScheduleSheet(host, sheet)) {
    // Laid out at 11x17 size and placed scaled up, so its sizes are Schneider's as written (2026-10-04).
    const k = PAGE_DRAWING_SCALE;
    const rows = enclosureScheduleRows(host);
    const drawing = enclosureScheduleDrawing(rows, w / k, h / k);
    // The short G schedules under it, each as the set schedule it is (set-schedules/sheets.ts).
    const under = setScheduleSheetItems(host as unknown as Parameters<typeof setScheduleSheetItems>[0], sheet);
    // The Board Schedule's tables right under it when they share this Sheet (panel-sheets.ts, Columbia SEC-I02).
    const board = boardRideColumn(host as unknown as PanelSheetHost);
    return [
      // No enclosure to list: no empty table, the schedules lead the Sheet (`wallLeads`).
      ...(rows.length > 0 ? [{ kind: "generated" as const, x: 0, y: 0, scale: k, typicalId: "", column: { drawing, box: { x: 0, y: 0, w: w / k, h: h / k }, hash: contentHash(JSON.stringify(drawing.prims)) } }] : []),
      ...(board ? [{ kind: "generated" as const, x: 0, y: 0, scale: k, typicalId: "", column: { drawing: board.drawing, box: board.box, hash: board.hash } }] : []),
      ...(under.length > 0 ? [{ kind: "schedule" as const, items: under }] : []),
      ...(wallRide(host) ? wallRideItems(wallRide(host)!) : []),
    ];
  }
  return wallFieldItems(wallColumnsOnSheet(host, sheet), w, h);
}
