import { isBuildingFloor } from "./floor-label.ts";
import { drawingNumber } from "./sheet.ts";
import { deviceTagBuilding, devicesOfSeriesOnFloor, formatDeviceName, nextAcrossJob, nextSequence, requireSeries, withTagBuildings, type Device, type Series, type SheetBuildings, type Stencil } from "./device.ts";

/**
 * Visio's Number Shapes, for Plot's tags: pick Devices, choose an order, and
 * each Series on each floor takes its numbers again in that order. The
 * numbers the pick already holds are handed back out, so nothing outside the
 * pick changes; a pick that holds a whole Series on a floor closes its gaps
 * and starts at 01.
 */

export type RenumberOrder = "rows" | "columns" | "click";

/**
 * `across`: "job" sets each picked Series to run one series of numbers through the whole job with no floor in the
 * tag (SPK-001), and numbers the pick in the order given; "floor" sets it back to a run per floor (SPK-1-01).
 * Absent: the Series keeps its setting (KAL-692).
 */
export type RenumberAction = {
  readonly type: "renumberDevices";
  readonly deviceIds: readonly string[];
  readonly across?: "job" | "floor";
  /**
   * The Series the pick takes first: a Device moved to another Block keeps its old tag (setDeviceBlock), and
   * `device renumber --block` gives it the new Block's tags (Brigantine, blind test set 4 job 04 bug 6: 13 signs moved
   * to a Signboard Block kept ATS tags, and renumbering refused).
   */
  readonly toSeries?: string;
};

/** The Devices with these ids moved onto this Series, and the ids that changed Series. */
export function devicesOntoSeries(devices: readonly Device[], deviceIds: readonly string[], seriesId: string): { devices: Device[]; moved: Set<string> } {
  const ids = new Set(deviceIds);
  const moved = new Set(devices.filter((device) => ids.has(device.id) && device.seriesId !== seriesId).map((device) => device.id));
  return { devices: devices.map((device) => (moved.has(device.id) ? { ...device, seriesId } : device)), moved };
}

/** EDC's job-wide tags carry three digits: SPK-001 to SPK-024 (blind test 05), SPK-001 to SPK-012 (blind test 04). */
const JOB_WIDTH = 3;

/** The Series with its run set across the job or per floor. A Series already set that way is returned as it was. */
export function seriesAcross(series: Series, across: "job" | "floor"): Series {
  if ((across === "job") === (series.acrossJob === true)) return series;
  const { acrossJob: _was, ...rest } = series;
  if (across === "job") {
    const pieces = series.pieces.filter((piece) => piece.kind !== "floor").map((piece) => (piece.kind === "sequence" ? { ...piece, width: Math.max(piece.width, JOB_WIDTH) } : piece));
    return { ...rest, pieces, acrossJob: true };
  }
  const at = series.pieces.findIndex((piece) => piece.kind === "sequence");
  const pieces = series.pieces.map((piece) => (piece.kind === "sequence" ? { ...piece, width: 2 } : piece));
  pieces.splice(at < 0 ? pieces.length : at, 0, { kind: "floor" });
  return { ...rest, pieces };
}

/** The Stencil with the picked Devices' Series set across the job or per floor. */
export function stencilAcross(stencil: Stencil, devices: readonly Device[], deviceIds: readonly string[], across: "job" | "floor" | undefined): Stencil {
  if (!across) return stencil;
  const picked = new Set(deviceIds);
  const ids = new Set(devices.filter((device) => picked.has(device.id)).map((device) => device.seriesId));
  if (ids.size === 0) return stencil;
  return { ...stencil, series: stencil.series.map((series) => (ids.has(series.id) ? seriesAcross(series, across) : series)) };
}

type Spot = { readonly id: string; readonly xIn: number; readonly yIn: number };

/**
 * Reading order. Rows: top to bottom, and left to right along each row.
 * Columns: left to right, and top to bottom down each column. Two Devices
 * whose centers sit within `bandIn` of each other share a row (or column).
 */
export function orderByPosition(spots: readonly Spot[], order: "rows" | "columns", bandIn: number): string[] {
  const across = (spot: Spot): number => (order === "rows" ? spot.xIn : spot.yIn);
  const down = (spot: Spot): number => (order === "rows" ? spot.yIn : spot.xIn);
  const sorted = [...spots].sort((a, b) => down(a) - down(b) || across(a) - across(b));
  const bands: Spot[][] = [];
  let start = Number.NEGATIVE_INFINITY;
  for (const spot of sorted) {
    if (bands.length === 0 || down(spot) - start > bandIn) {
      bands.push([]);
      start = down(spot);
    }
    bands[bands.length - 1]!.push(spot);
  }
  return bands.flatMap((band) => band.sort((a, b) => across(a) - across(b) || down(a) - down(b)).map((spot) => spot.id));
}

/** What each Device will be called, for the preview and for the edit. */
/** Each plan Sheet's building floor, by Sheet id: a Device moved to another floor's Sheet takes that floor. */
export type SheetFloors = ReadonlyMap<string, number>;

export function sheetFloorsOf(sections: readonly { readonly sheets: readonly { readonly id: string; readonly kind: string; readonly buildingFloor: number; readonly floorAreas?: readonly unknown[] }[] }[]): SheetFloors {
  // A Sheet with floor areas (floor-areas.ts) holds several floors: each Device there keeps its own, which Plot keeps in step with its spot.
  return new Map(sections.flatMap((section) => section.sheets.filter((sheet) => sheet.kind === "plan" && !sheet.floorAreas?.length).map((sheet) => [sheet.id, sheet.buildingFloor] as const)));
}

/**
 * The floor a Device numbers on: its Sheet's floor when it sits on a plan Sheet of another floor (Move
 * to Sheet keeps the tag, bughunt 9), else its own.
 */
function floorOf(device: Device, sheetFloors: SheetFloors | undefined): number {
  const floor = device.placement.kind === "placed" ? sheetFloors?.get(device.placement.sheetId) : undefined;
  return floor !== undefined && isBuildingFloor(floor) ? floor : device.buildingFloor;
}

export function renumberPlan(input: {
  stencil: Stencil;
  devices: readonly Device[];
  deviceIds: readonly string[];
  sheetFloors?: SheetFloors;
  /** Each Sheet's building, when called outside an action (the desk's preview); an action sets it already. */
  sheetBuildings?: SheetBuildings;
}): Map<string, { sequence: number; name: string; buildingFloor: number }> {
  return input.sheetBuildings ? withTagBuildings(input.sheetBuildings, () => planNumbers(input)) : planNumbers(input);
}

function planNumbers(input: {
  stencil: Stencil;
  devices: readonly Device[];
  deviceIds: readonly string[];
  sheetFloors?: SheetFloors;
  moved?: ReadonlySet<string>;
}): Map<string, { sequence: number; name: string; buildingFloor: number }> {
  const byId = new Map(input.devices.map((device) => [device.id, device]));
  const picked = new Set(input.deviceIds);
  const groups = new Map<string, Device[]>();
  for (const id of picked) {
    const device = byId.get(id);
    if (!device) throw new Error("That Block is not in this Project");
    // Each building takes its numbers on its own (job 150 gap 3): Broad St's C-1 run starts at 01 too.
    // A Series across the job is one run (KAL-692).
    const key = requireSeries(input.stencil, device.seriesId).acrossJob ? device.seriesId : `${device.seriesId}\u0000${floorOf(device, input.sheetFloors)}\u0000${deviceTagBuilding(device)}`;
    groups.set(key, [...(groups.get(key) ?? []), device]);
  }
  const plan = new Map<string, { sequence: number; name: string; buildingFloor: number }>();
  for (const group of groups.values()) {
    const first = group[0]!;
    const floor = floorOf(first, input.sheetFloors);
    const series = requireSeries(input.stencil, first.seriesId);
    if (series.acrossJob) {
      jobRun(input.devices, series, group, input.sheetFloors, input.moved).forEach((value, id) => plan.set(id, value));
      continue;
    }
    const building = deviceTagBuilding(first);
    const all = input.devices.filter((device) => device.seriesId === series.id && floorOf(device, input.sheetFloors) === floor && (!building || deviceTagBuilding(device) === building));
    // Devices that left this floor still hold their old tags until picked for renumbering.
    const unpickedTags = new Set(devicesOfSeriesOnFloor(input.devices, series.id, floor, building)
      .filter((device) => !picked.has(device.id) && (!building || deviceTagBuilding(device) === building))
      .map((device) => device.name));
    const moved = input.moved ?? new Set<string>();
    const movers = group.filter((device) => device.buildingFloor !== floor || moved.has(device.id));
    const stays = group.filter((device) => device.buildingFloor === floor && !moved.has(device.id));
    let pool: number[];
    if (movers.length > 0) {
      // A Device moved here from another floor takes the next free tag, and every Device that stays keeps its own,
      // even when the pick holds the whole floor (#687, Grok's Dec 6 retest: the moved camera took C-3-01 and pushed
      // the others up). Renumber again once nothing has moved to put the floor in a new order.
      let next = nextSequence(input.devices.filter((device) => !moved.has(device.id)), first.seriesId, floor, series, undefined, building);
      pool = group.map((device) => (movers.includes(device) ? next++ : device.sequence));
    } else if (all.length === group.length && !group.some((_, index) => unpickedTags.has(formatDeviceName(series, floor, index + 1)))) {
      pool = group.map((_, index) => index + 1);
    } else {
      // Part of a floor: the picked Devices share the numbers they hold, in pick order.
      const own = stays.map((device) => device.sequence).sort((a, b) => a - b);
      pool = group.map((_, index) => own[index]!);
    }
    group.forEach((device, index) => {
      const sequence = pool[index]!;
      plan.set(device.id, { sequence, name: formatDeviceName(series, floor, sequence), buildingFloor: floor });
    });
  }
  return plan;
}

/** A Series across the job: the pick takes 1, 2, 3 … when it holds the whole Series, else the numbers it holds. */
function jobRun(devices: readonly Device[], series: Series, group: readonly Device[], sheetFloors: SheetFloors | undefined, moved?: ReadonlySet<string>): Map<string, { sequence: number; name: string; buildingFloor: number }> {
  const all = devices.filter((device) => device.seriesId === series.id);
  const stays = group.filter((device) => !moved?.has(device.id));
  const own = stays.map((device) => device.sequence).sort((a, b) => a - b);
  const hasMovers = stays.length < group.length;
  let next = hasMovers ? nextAcrossJob(devices.filter((device) => !moved?.has(device.id)), series, undefined) : 0;
  let stay = 0;
  const pool = !hasMovers && all.length === group.length
    ? group.map((_, index) => index + 1)
    : group.map((device) => moved?.has(device.id) ? next++ : own[stay++]!);
  const out = new Map<string, { sequence: number; name: string; buildingFloor: number }>();
  group.forEach((device, index) => {
    const floor = floorOf(device, sheetFloors);
    out.set(device.id, { sequence: pool[index]!, name: formatDeviceName(series, floor, pool[index]!), buildingFloor: floor });
  });
  return out;
}

export function renumberDevicesOn(input: {
  stencil: Stencil;
  devices: readonly Device[];
  deviceIds: readonly string[];
  sheetFloors?: SheetFloors;
  moved?: ReadonlySet<string>;
}): Device[] {
  if (input.deviceIds.length === 0) throw new Error("Pick the Blocks to renumber");
  const plan = renumberPlan(input);
  const next = input.devices.map((device) => {
    const hit = plan.get(device.id);
    return hit ? { ...device, sequence: hit.sequence, name: hit.name, buildingFloor: hit.buildingFloor } : device;
  });
  // A tag is used once per building (job 150 gap 3); a Device with no building clashes with every building.
  const names = new Map<string, string>();
  const homeless = next.filter((device) => !deviceTagBuilding(device));
  const anywhere = new Set(homeless.map((device) => device.name));
  for (const device of next) {
    const building = deviceTagBuilding(device);
    const key = `${building}\u0000${device.name}`;
    const other = names.get(key);
    if (other === undefined && building && anywhere.has(device.name)) {
      // The clash is a Device on a Sheet with no building (a site plan), whose tag counts in every building: say which
      // and how to fix it (set 9 job 04 bug 5, the gate cameras' C-1-15 on the site plan stopped Student Nutrition's renumber).
      const there = homeless.find((one) => one.name === device.name)!;
      const sheet = there.placement.kind === "placed" ? drawingNumber(there.placement.sheetId) : "";
      throw new Error(`${device.name} would be used twice. The ${device.name} on ${sheet || "a Page"} has no building, so its tag counts in every building. Open ${sheet || "that Page"} and type its Building in Properties, or renumber that Block first`);
    }
    if (other !== undefined) throw new Error(`${device.name} would be used twice. Rename it in the Schedule first`);
    names.set(key, device.id);
  }
  return next;
}
