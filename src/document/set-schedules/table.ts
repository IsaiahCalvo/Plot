import type { CellMerge } from "../tables/custom-merges.ts";
import type { BomItemField } from "../bom-items.ts";
import { isWork } from "../device-status.ts";
import { floorLabel, floorText as floorWords, isPlainFloor } from "../floor-label.ts";
import { gearClosetName, type WallFieldHost } from "../wall-fields/closets.ts";
import { panelJob, type PanelHost } from "../panel-layout/index.ts";
import { doorIndexOf } from "../panel-layout/door-index.ts";
import type { LinkLists } from "../links/types.ts";
import type { CableType } from "../cable-types.ts";
import { findCableType } from "../cable-types.ts";
import { cableSpecText, type CableSpec } from "../device-links.ts";
import { deviceField, findBlock, findCategory, poeMasterStation, type Device, type Stencil } from "../device.ts";
import { typicalSheetOf } from "../detail-sheets.ts";
import { probe } from "./device-reads.ts";
import type { Sheet } from "../sheet.ts";
import { drawingNumber } from "../sheet.ts";
import { typicalCode, type Typical } from "../typicals.ts";
import type { CableSpec as WiringCable } from "../typical-gen/types.ts";
import { deviceTypical } from "../view-cone-resolve.ts";
import type { RiserData } from "../closets.ts";
import { zoneRoomsOf } from "../auto-location.ts";
import { closetText, homeClosetOf, panelsInCloset } from "./where.ts";
import { ownClosetOf } from "../links/closets.ts";
import { rs485OnRiser, subpanelController } from "../riser/riser-rs485.ts";
import { sirenOutputModule } from "../systems/intrusion-points.ts";

/**
 * The shared shape of the set's schedules (door hardware and access, camera,
 * cable, AV and paging, device count). Each one is built fresh from the model
 * every time it is shown, printed or exported, so a row can never drift from
 * the Device, Typical, cable or patch facts it reads.
 */

export type SetScheduleHost = LinkLists & {
  /** The riser's main Closet, so a Device with no closet rule still finds its home (closets.ts). */
  readonly riser?: RiserData;
  readonly stencil: Stencil;
  readonly devices: readonly Device[];
  readonly typicals: readonly Typical[];
  readonly cableTypes: readonly CableType[];
  readonly sections: readonly { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] }[];
};

/**
 * What typing in a column changes, through the model: a Device field, its
 * cable or Typical, a Patching field, or the run's own cable tag. Absent:
 * the column is read off the model and takes no typing.
 */
export type SetCellEdit =
  | { readonly kind: "field"; readonly field: "tag" | "location" | "description" | "door" | "panel" | "model" | "mountHeight" | "fireRelease" | "surface" | "ceilingType" | "wallType" | "zone" | "tap" | "alarmDelay" | "alarmArea" | "channel24" | "channel5" | "channel6" | "txPower" | "antenna" | "uplink" }
  | { readonly kind: "link"; readonly field: "cable" | "typical" }
  | { readonly kind: "patch"; readonly field: "ip" }
  | { readonly kind: "runLabel" }
  /** The run's own length, typed in feet (the Cable Schedule's Length); a row with no run writes its Device's Cable length. */
  | { readonly kind: "runLength" }
  /** A Cable Type's own fact (the Legend's Cable Types table, slice 15). */
  | { readonly kind: "cableType"; readonly field: "code" | "description" | "application" | "installation" | "maker" | "partNumber" }
  /** A custom table's own cell (tables/custom.ts): typing writes the table itself. */
  | { readonly kind: "custom" }
  /** A door's board letter or port on its panel (the Termination Schedule): a panel hand change (slice 11). */
  | { readonly kind: "panelPort"; readonly field: "board" | "port" }
  /** A loose item's own cell on the Bill of Materials (bom-items.ts). */
  | { readonly kind: "bomItem"; readonly field: BomItemField }
  /** Plot Nightly's Labor table (labor/table.ts): a rate's hours or dollars each, or its crew's dollars an hour, for this job. */
  | { readonly kind: "labor"; readonly field: "each" | "rate" };

export type SetColumn = {
  readonly key: string;
  readonly header: string;
  /** Share of the printed width; the cells wrap inside it. */
  readonly weight: number;
  readonly edit?: SetCellEdit;
  /** Short codes (Point Name, Floor, Cable, Typical) print centered, as Schneider's do. */
  readonly align?: "center";
  /** A cell of " / "-joined items prints one item per line. */
  readonly stack?: true;
  /** Keeps every cell on one line, when that prints fewer lines in all and takes no more than a quarter of the page. */
  readonly oneLine?: true;
};

export type SetRow = {
  /** The Devices this row reads; picking the row finds the first on the plan. */
  readonly deviceIds: readonly string[];
  readonly cells: readonly string[];
  /** The model-linking run a cable row stands for, so its tag can be typed. */
  readonly runId?: string;
  /** Columns this row cannot take typing in, though the column can (a composite part's tag). */
  readonly locked?: readonly string[];
  /** What the row's white cells write when it is not a Device: a loose item's row key, "bom-item:bi1". */
  readonly target?: string;
  /** The Building a row of no Device prints in the Building column: a backbone's closets' (building-column.ts). */
  readonly building?: string;
};

export type SetGroup = {
  /** "Floor 2", "Cables to the Access Control Panel". Blank: no heading row. */
  readonly heading: string;
  readonly rows: readonly SetRow[];
};

export type SetTable = {
  readonly title: string;
  readonly columns: readonly SetColumn[];
  readonly groups: readonly SetGroup[];
  /** A last bold row, like a count total. */
  readonly total?: readonly string[];
  /** Leading columns printed once per run of equal cells, as Schneider merges Termination Location. */
  readonly mergedColumns?: number;
  /** A flat device list (cameras, intercoms): Schneider prints these at 9 pt, so they grow to it when their words fit across. */
  readonly deviceList?: true;
  /** A custom table's merged cells: rows count across every group's rows, columns by place (tables/custom-merges.ts). */
  readonly merges?: readonly CellMerge[];
};

/** The heading over a table's own sums (the Clock Schedule's faces, mounts and drops). Those lines are no Blocks. */
export const TOTALS_HEADING = "Totals";

export function rowCount(table: SetTable): number {
  return table.groups.reduce((sum, group) => sum + (group.heading === TOTALS_HEADING ? 0 : group.rows.length), 0);
}

/** Header row first, then each group's heading (when it has one) and rows, then the total. */
export function tableRows(table: SetTable): string[][] {
  const out: string[][] = [table.columns.map((column) => column.header)];
  for (const group of table.groups) {
    if (group.heading && table.groups.length > 1) out.push([group.heading, ...table.columns.slice(1).map(() => "")]);
    for (const row of group.rows) out.push([...row.cells]);
  }
  if (table.total) out.push([...table.total]);
  return out;
}

export function blockOf(host: Pick<SetScheduleHost, "stencil">, device: Device) {
  return findBlock(host.stencil, device.blockId);
}

export function categoryIdOf(host: Pick<SetScheduleHost, "stencil">, device: Device): string {
  return blockOf(host, device)?.categoryId ?? "";
}

export function categoryNameOf(host: Pick<SetScheduleHost, "stencil">, device: Device): string {
  const id = categoryIdOf(host, device);
  return (id && findCategory(host.stencil, id)?.name) || blockOf(host, device)?.name || "";
}

export function typicalOf(host: SetScheduleHost, device: Device): Typical | null {
  return deviceTypical(host, device);
}

/** The Typical a schedule row points the installer to: a DSC siren landed on an HSM2204 output module points to the module's detail (I24) rather than the main-panel Bell detail (I22). */
function scheduleTypicalOf(host: SetScheduleHost, device: Device): Typical | null {
  const module = sirenOutputModule(host, device);
  return (module ? typicalOf(host, module) : null) ?? typicalOf(host, device);
}

export function typicalText(host: SetScheduleHost, device: Device): string {
  if (device.typical?.kind === "tbd") return "TBD";
  const typical = scheduleTypicalOf(host, device);
  return typical ? typicalCode(typical) : "";
}

/** The cable the bubble shows: his choice, else his Typical's default. */
export function bubbleCable(host: SetScheduleHost, device: Device): CableSpec {
  if (device.cable) return device.cable;
  const own = typicalOf(host, device)?.defaultCable;
  if (own) return own;
  // A panel on the plan runs its own network cable to the closet switch, as its wall box counts a drop
  // (St Leos gap 2: only a typed A1 put it on the Cable Schedule and the BOM). An existing panel's is there.
  const acp = blockOf(host, device)?.figure === "acp" && isWork(device);
  // A subpanel enclosure holds MR52s only: they talk to their controller over RS-485, never the network (Linden,
  // job 173 gap 3: the new Trove1 read "Not landed" for an A1 it has no use for). Between two closets the riser
  // carries that RS-485; elsewhere it is the subpanel's own G1 run to its controller.
  const head = acp ? subpanelController(host as never, device) : null;
  if (head) {
    const g1 = host.cableTypes.find((type) => type.code.toUpperCase() === "G1");
    return g1 && !rs485OnRiser(host as never, device, head) ? { kind: "list", items: [{ cableTypeId: g1.id, count: 1 }] } : { kind: "blank" };
  }
  // An intercom master station on PoE (Aiphone IX-MV7-W) runs its own network cable to the closet switch, where
  // Verkada's Wi-Fi iPad runs none (EDC's OWNCS SEC-K01 p.8; blind test 2 job 09 bug B1).
  const station = blockOf(host, device)?.categoryId === "desk-stations" && isWork(device) && poeMasterStation(deviceField(device, "model"));
  const network = acp || station ? host.cableTypes.find((type) => type.code.toUpperCase() === "A1") : undefined;
  return network ? { kind: "list", items: [{ cableTypeId: network.id, count: 1 }] } : { kind: "blank" };
}

/**
 * The Cable cell on a schedule: "A1, L2, L3", spaced as the Cable Tag column beside it (UI audit 15).
 * The plan's bubble and the riser keep Schneider's "L,D1".
 */
export function bubbleCableText(host: SetScheduleHost, device: Device): string {
  return cableSpecText(bubbleCable(host, device), host.cableTypes).split(",").join(", ");
}

export function sheetOf(device: Device): string {
  return device.placement.kind === "placed" ? drawingNumber(device.placement.sheetId) : "Unplaced";
}

/** The room each placed Device's Zone names, built once per model state. */
const zoneCache = new WeakMap<readonly Device[], { sections: unknown; rooms: Record<string, string> }>();

/**
 * The Device's Location: what he typed, else the Zone it sits in. The issued
 * set also fills a blank one from the plan PDF's room labels (main.ts).
 */
/**
 * A typed location that names a closet ("MDF 120", "MDF-120", "mdf (120)")
 * prints as the Termination Location column prints that closet, "MDF (120)",
 * so one row never names one room two ways (Schneider fidelity audit).
 */
export function closetWords(typed: string, host: object): string {
  const closets = (host as Partial<LinkLists>).closets ?? [];
  const squash = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  const want = squash(typed);
  for (const closet of closets) {
    const room = closet.room.trim();
    if (!room || !want) continue;
    // "MDF 120", "IDF 210" for IDF 2 in 210, or the closet's bare name, "IDF 2".
    const kind = closet.name.replace(/\s*\d+$/, "");
    if ([`${closet.name}${room}`, `${kind}${room}`, closet.name].some((words) => want === squash(words))) return closetText(closet);
  }
  return typed;
}

export function locationOf(device: Device, host?: Pick<SetScheduleHost, "devices" | "sections">): string {
  // An ACP or switch in one of the job's closets prints the closet: "MDF (120)", as H01 and G01 do.
  const gear = host && "stencil" in host ? gearClosetName(host as unknown as WallFieldHost, device) : null;
  if (gear) return gear;
  const typed = deviceField(device, "location");
  if (typed && host) return closetWords(typed, host);
  if (typed || !host) return typed;
  let hit = zoneCache.get(host.devices);
  if (!hit || hit.sections !== host.sections) {
    hit = { sections: host.sections, rooms: zoneRoomsOf(host as Parameters<typeof zoneRoomsOf>[0]) };
    zoneCache.set(host.devices, hit);
  }
  return hit.rooms[device.id] ?? buildingAsLocation(device, host);
}

/** The Device's room alone: typed or its Zone's, with no building standing in. Blank when the job names none. */
export function roomOf(device: Device, host: Pick<SetScheduleHost, "devices" | "sections">): string {
  const said = locationOf(device, host);
  return said && said === buildingAsLocation(device, host) && !deviceField(device, "location") ? "" : said;
}

/**
 * With no room to print, a job of several buildings prints the Device's building ("Beers Street School"):
 * Hazlet's four schools share one Clock Schedule, and a blank cell did not say which school a clock is in
 * (Hazlet walk T2; made by Claude, Isaiah may overrule). A one-building job stays blank.
 */
function buildingAsLocation(device: Device, host: Pick<SetScheduleHost, "devices" | "sections">): string {
  const at = device.placement;
  if (at.kind !== "placed") return "";
  const sheets = host.sections.flatMap((section) => section.sheets);
  const names = new Set(sheets.filter((sheet) => sheet.kind === "plan").map((sheet) => (sheet.building ?? "").trim().toLowerCase()).filter(Boolean));
  if (names.size < 2) return "";
  return (sheets.find((sheet) => sheet.id === at.sheetId)?.building ?? "").trim();
}

export function floorText(floor: number): string {
  return floorWords(floor);
}

/** Devices in floor, then tag order: the order Schneider's schedules read. */
export function byFloorThenTag(a: Device, b: Device): number {
  return a.buildingFloor - b.buildingFloor || a.seriesId.localeCompare(b.seriesId) || a.sequence - b.sequence || a.name.localeCompare(b.name);
}

export function groupByFloor(devices: readonly Device[], row: (device: Device) => SetRow | SetRow[]): SetGroup[] {
  const floors = new Map<number, SetRow[]>();
  for (const device of [...devices].sort(byFloorThenTag)) {
    const list = floors.get(device.buildingFloor) ?? [];
    const made = row(device);
    list.push(...(Array.isArray(made) ? made : [made]));
    floors.set(device.buildingFloor, list);
  }
  return [...floors.entries()].sort((a, b) => a[0] - b[0]).map(([floor, rows]) => ({ heading: floorText(floor), rows }));
}

function pad(value: number, width: number): string {
  return String(value).padStart(width, "0");
}

/**
 * A cable's printed tag from its Typical's label rule: "CR-D-xx-yy" on the
 * door D-2-07 reads CR-D-02-07. The first run of placeholder letters is the
 * floor and the last is the Device's number; one run alone is the number.
 */
export function cableTag(rule: string, device: Pick<Device, "buildingFloor" | "sequence">): string {
  const runs = [...rule.matchAll(/([a-z])\1+/g)];
  if (runs.length === 0) return rule;
  let out = rule;
  const last = runs[runs.length - 1]!;
  const swap = (run: RegExpMatchArray, value: number, floor = false): void => {
    const at = run.index ?? 0;
    // A floor below grade prints P1, never "-1" (bughunt 18). A floor that is not a plain one prints as its tag
    // does: the Ground Floor "G", never "P0.25" (blind test set 8, job 02 bug B1: CR-D-P0.25-05), the Lower Level
    // "LL", a mezzanine "M1", the roof "R".
    const text = floor && !isPlainFloor(value) ? floorLabel(value) : value < 0 ? `P${-value}` : pad(value, run[0].length);
    out = out.slice(0, at) + text + out.slice(at + run[0].length);
  };
  // Right to left, so each swap keeps the earlier runs where they were.
  swap(last, device.sequence);
  if (runs.length > 1) swap(runs[0]!, device.buildingFloor, true);
  return out;
}

/** The cables a Device's Typical runs home: its wiring's cables that leave the box. */
export function homeRuns(typical: Typical | null): WiringCable[] {
  const cables = typical?.wiring?.cables ?? [];
  // A run drawn for the far Device is that Device's own row (a Purvis rack's noise sensor pair, KAL-612 fixes 178).
  return cables.filter((cable) => !cable.inBox && !cable.inRack && !cable.from && !cable.fieldRun);
}

export function cableTypeOf(host: Pick<SetScheduleHost, "cableTypes">, code: string): CableType | undefined {
  const wanted = code.trim().toUpperCase();
  return host.cableTypes.find((type) => type.code.toUpperCase() === wanted);
}

export function cableCodesOf(host: SetScheduleHost, spec: CableSpec): string[] {
  if (spec.kind !== "list") return [];
  return spec.items.flatMap((item) => Array.from({ length: item.count }, () => findCableType(host.cableTypes, item.cableTypeId)?.code ?? "?"));
}

/** "Red: NO, Black: COM": where each conductor lands at the home end. */
export function homeTerminalsText(cable: WiringCable): string {
  const map = cable.homeTerminals ?? {};
  return Object.entries(map)
    .map(([color, terminal]) => `${color}: ${terminal}`)
    .join(", ");
}

/** "To Access Control Panel" reads "Access Control Panel". */
export function homeText(home: string | undefined): string {
  return (home ?? "").replace(/^to\s+/i, "").trim();
}

export function joinTags(tags: readonly string[]): string {
  return tags.filter(Boolean).join(", ");
}

/** The job's ACP Devices, found once per model state: every door asks, and a job of 3,000 Devices was read through for each. */
const acpCache = new WeakMap<readonly Device[], { stencil: SetScheduleHost["stencil"]; acps: readonly Device[] }>();
function acpsOf(host: SetScheduleHost): readonly Device[] {
  const hit = acpCache.get(host.devices);
  if (hit && hit.stencil === host.stencil) return hit.acps;
  const acps = host.devices.filter((item) => categoryIdOf(host, item) === "acp");
  acpCache.set(host.devices, { stencil: host.stencil, acps });
  return acps;
}

/**
 * The access control panel a door terminates in: the one its cable lands on
 * or its Panel field names (the panel layouts), then an ACP in the door's
 * closet, then an ACP Device on the same floor, the nearest one on the same
 * Sheet when there are several. Null when none of those finds one, which the
 * sync check reports.
 */
export function panelFor(host: SetScheduleHost, device: Device): Device | null {
  // Integration: a door lands where the panel layouts land it (panel-layout/doors.ts:
  // its landed cable, then its Panel field), so Section I and Section H agree.
  // Plot's own guess counts too, on any floor: H02 drew a third-floor door on the MDF's panel while
  // I01 and the Cable Schedule said it ended at a panel in its own closet that was not there (bughunt 13).
  const at = doorIndexOf(panelJob(host as unknown as PanelHost));
  const door = at.doorOf.get(device.id);
  const build = door ? at.buildOfDoor.get(door.id) : undefined;
  if (door && build) return build.panel.device;
  // A gateway (M1, M2) is no door of its own in the job's door list: find it among the panels' landings,
  // so its cable lands on the panel its Panel field names, as Section H draws it (Avon, Nov 9 audit).
  const landed = at.buildOf.get(device.id);
  if (landed) return landed.panel.device;
  const kept = door ? at.keptOfDoor.get(door.id) : undefined;
  if (kept) return kept.panel.device;
  // A wireless lock lands on the panel its gateway lands on, never the nearest ACP (Hillsdale GGW, gap 9).
  const radio = at.radioOf.get(device.id);
  if (radio) return radio.panel.device;
  // A lock on a gateway that is its own controller (PIM400-1501) has no panel.
  if (at.onOwnGateway.has(device.id)) return null;
  // Next, a panel in the door's own closet (the closet and panel model): the
  // ACP whose equipment record sits in the room the door's cables run to.
  const closet = homeClosetOf(host, device);
  const inCloset = closet ? panelsInCloset(host, closet, acpsOf(host)) : [];
  const onFloor = inCloset.filter((item) => item.buildingFloor === device.buildingFloor);
  if (inCloset.length > 0) return onFloor[0] ?? inCloset[0]!;
  // A panel that takes only its own closet's doors is no guess for a door in another closet: Issue asks for a panel there (KAL-1008).
  const own = ownClosetOf(host, device);
  const panels = acpsOf(host).filter((item) => item.buildingFloor === device.buildingFloor && (own === null || !item.closetDoors));
  if (panels.length <= 1) return panels[0] ?? null;
  const here = device.placement;
  if (here.kind !== "placed") return panels[0]!;
  let best: Device = panels[0]!;
  let bestD = Number.POSITIVE_INFINITY;
  for (const panel of panels) {
    const there = panel.placement;
    const d = there.kind === "placed" && there.sheetId === here.sheetId ? Math.hypot(there.xIn - here.xIn, there.yIn - here.yIn) : Number.POSITIVE_INFINITY - 1;
    if (d < bestD) {
      bestD = d;
      best = panel;
    }
  }
  return best;
}

/** "A1(L01)": the Typical's code and the detail Sheet it prints on, as Schneider writes "A1(SEC-L01)". */
export function typicalDetailText(host: SetScheduleHost, device: Device): string {
  const code = typicalText(host, device);
  const typical = scheduleTypicalOf(host, device);
  // The detail Sheet comes from how every detail is paged: noted as its answer, not as each Typical's drawing read.
  const sheet = typical ? probe(`detailSheet:${typical.id}`, host, (job) => typicalSheetOf(job, typical.id)) : null;
  return sheet ? `${code}(${sheet})` : code;
}
