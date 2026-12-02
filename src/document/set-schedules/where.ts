import { floorToFloorOf } from "../cable-allowances.ts";
import { deviceHome, typedHomeDevice, type HomeHost } from "../closet-homes.ts";
import type { Device } from "../device.ts";
import { sheetAtSpot } from "../floor-areas.ts";
import { floorsApart } from "../floor-label.ts";
import type { Point } from "../geom.ts";
import type { Closet, CableRun as LinkRun } from "../links/types.ts";
import { closetsOf, equipmentOf } from "../links/types.ts";
import { beyondFtOf, deviceRuns, nearestOnPolyline, planScaleOf, roundCableFeet, roundingOf, routeLengthIn, SLACK_FT, type CableRounding, type DeviceRun, type Pathway } from "../pathways.ts";
import { pinnedMap } from "../plan-line-up.ts";
import { sameUnderlaySource } from "../scale.ts";
import type { Sheet } from "../sheet.ts";
import type { SetScheduleHost } from "./table.ts";
import { backboneFeet, closetOfLabel, closetPointOn, drawnRouteFeet, estimatedRouteFeet, estimateFeet, riseFeet, squareAcross } from "./route-estimate.ts";
import { roomRepeatsName, withBuilding } from "../closet-words.ts";

/**
 * Where a schedule row terminates and how its cable gets there, read off the
 * closet and panel model (links/types.ts, closet-homes.ts) and the Pathways
 * drawn on the plan (pathways.ts). Nothing here is typed into a schedule:
 * move the panel into another closet, or redraw the route, and every
 * schedule follows.
 */

/** "MDF (1-10)": the closet's name, then its room in brackets, as SE-011 prints "IT Room (C-10)". */
export function closetText(closet: Pick<Closet, "name" | "room" | "building">, all: readonly Pick<Closet, "name" | "building">[] = []): string {
  const room = closet.room.trim();
  const text = room && !roomRepeatsName(closet.name, room) ? `${closet.name} (${room})` : closet.name;
  // On a campus, IDF 1 in Building B and IDF 1 in Building C read apart: "IDF 1 (120), Building B" (bughunt 15).
  const building = closet.building?.trim() ?? "";
  const twin = building && all.some((other) => other.name.trim().toLowerCase() === closet.name.trim().toLowerCase() && (other.building?.trim() ?? "").toLowerCase() !== building.toLowerCase());
  return twin ? withBuilding(text, building) : text;
}

function findCloset(host: SetScheduleHost, id: string | null | undefined): Closet | null {
  return (id && closetsOf(host).find((closet) => closet.id === id)) || null;
}

/** The closet a Device's cable runs to: his choice, the floor's rule, then the nearest (riser decision 4). */
export function homeClosetOf(host: SetScheduleHost, device: Device): Closet | null {
  if (closetsOf(host).length === 0) return null;
  const home = deviceHome(host as unknown as HomeHost, device);
  return home ? findCloset(host, home.closet.id) : null;
}

/** The closet a panel Device sits in: the equipment record that is this Device, else its own home. */
export function panelClosetOf(host: SetScheduleHost, panel: Device): Closet | null {
  const record = equipmentOf(host).find((item) => item.deviceId === panel.id && item.closetId);
  return findCloset(host, record?.closetId) ?? homeClosetOf(host, panel);
}

/** The closet a run lands in, when it lands on equipment that sits in one. */
export function runClosetOf(host: SetScheduleHost, run: LinkRun): Closet | null {
  const end = run.b;
  if (end.kind !== "port" && end.kind !== "equipment") return null;
  const record = equipmentOf(host).find((item) => item.id === end.equipmentId);
  return findCloset(host, record?.closetId);
}

/**
 * The Device a run lands on when that Device sits out on the plan, in no closet: an intercom's
 * relay pair on the existing ACP above the lobby ceiling (River Edge gap 13). Null for a closet end.
 */
export function runDeviceEndOf(host: SetScheduleHost, run: LinkRun): Device | null {
  const end = run.b;
  if (end.kind !== "port" && end.kind !== "equipment") return null;
  const record = equipmentOf(host).find((item) => item.id === end.equipmentId);
  if (!record?.deviceId || findCloset(host, record.closetId)) return null;
  return host.devices.find((device) => device.id === record.deviceId) ?? null;
}

/**
 * The Device a cable goes home to when that Device is out on the plan, not in a closet (Camden gap 6):
 * the cameras on a solar pole run a few feet to the Sentry's PoE ports on the same pole. Read from the
 * run's landing first, else the Patching Schedule's Switch naming another Device by its tag
 * ("SOL-1-01"). A switch Device that sits in a closet is closet gear, not a Device home. Null for any
 * cable that goes to a closet.
 */
export function homeDeviceOf(host: SetScheduleHost, device: Device, run?: LinkRun | null): Device | null {
  const landed = run ? runDeviceEndOf(host, run) : null;
  return landed ?? typedHomeDevice(host as unknown as HomeHost, device);
}

/** The panel Devices (ACPs) whose equipment record sits in this closet. */
export function panelsInCloset(host: SetScheduleHost, closet: Closet, isPanel: (device: Device) => boolean): Device[] {
  const ids = new Set(equipmentOf(host).filter((item) => item.closetId === closet.id && item.deviceId).map((item) => item.deviceId!));
  return host.devices.filter((device) => ids.has(device.id) && isPanel(device));
}

/** Drawn routes by Device, built once per model state. */
const routeCache = new WeakMap<readonly Device[], { sections: SetScheduleHost["sections"]; rounding: CableRounding; runs: Map<string, DeviceRun> }>();

export function drawnRunOf(host: SetScheduleHost, device: Device): DeviceRun | null {
  const hit = routeCache.get(host.devices);
  const rounding = roundingOf(host);
  if (hit && hit.sections === host.sections && hit.rounding === rounding) return hit.runs.get(device.id) ?? null;
  const runs = deviceRuns(host.sections.flatMap((section) => section.sheets), host.devices, rounding);
  routeCache.set(host.devices, { sections: host.sections, rounding, runs });
  return runs.get(device.id) ?? null;
}

export type RunRoute = {
  /** "142 ft", or blank when nothing measures it. */
  readonly length: string;
  readonly feet: number | null;
  /** "Home run to MDF, Conduit 3/4"", or blank. */
  readonly pathway: string;
};

const near = (a: number, b: number, tolerance: number): boolean => Math.abs(a - b) <= tolerance;

function sheetById(host: SetScheduleHost, id: string): Sheet | null {
  for (const section of host.sections) {
    const sheet = section.sheets.find((item) => item.id === id);
    if (sheet) return sheet;
  }
  return null;
}

function twoDrawingsOfOnePage(a: NonNullable<Sheet["viewport"]["underlay"]>, b: NonNullable<Sheet["viewport"]["underlay"]>): boolean {
  if (!sameUnderlaySource(a.source, b.source) || a.source.page !== b.source.page || !a.clip || !b.clip) return false;
  return a.clip.x1 <= b.clip.x0 || b.clip.x1 <= a.clip.x0 || a.clip.y1 <= b.clip.y0 || b.clip.y1 <= a.clip.y0;
}

function stackMap(one: Sheet, other: Sheet): ((point: Point) => Point) | null {
  const a = one.viewport.underlay;
  const b = other.viewport.underlay;
  const scaleA = planScaleOf(one);
  const scaleB = planScaleOf(other);
  if (!a || !b || !scaleA || !scaleB) return null;
  if ((one.building ?? "").trim().toLowerCase() !== (other.building ?? "").trim().toLowerCase()) return null;
  if (twoDrawingsOfOnePage(a, b)) return null;
  const pa = a.placement;
  const pb = b.placement;
  if (!near(a.source.width, b.source.width, a.source.width * 0.01) || !near(a.source.height, b.source.height, a.source.height * 0.01)) return null;
  const realA = pa.widthIn / a.source.width / scaleA;
  const realB = pb.widthIn / b.source.width / scaleB;
  if (!near(realA, realB, realA * 0.01)) return null;
  return (point) => {
    const u = ((point.xIn - pb.xIn) * b.source.width) / pb.widthIn;
    const v = ((point.yIn - pb.yIn) * b.source.height) / pb.heightIn;
    return { xIn: pa.xIn + (u * pa.widthIn) / a.source.width, yIn: pa.yIn + (v * pa.heightIn) / a.source.height };
  };
}

function pageMap(one: Sheet, other: Sheet): ((point: Point) => Point) | null {
  const a = one.viewport.underlay;
  const b = other.viewport.underlay;
  const scaleA = planScaleOf(one);
  const scaleB = planScaleOf(other);
  if (!a || !b || !scaleA || !scaleB) return null;
  if ((one.building ?? "").trim().toLowerCase() !== (other.building ?? "").trim().toLowerCase()) return null;
  if (twoDrawingsOfOnePage(a, b)) return null;
  if (!near(a.source.width, b.source.width, a.source.width * 0.01) || !near(a.source.height, b.source.height, a.source.height * 0.01)) return null;
  const realA = a.placement.widthIn / a.source.width / scaleA;
  const realB = b.placement.widthIn / b.source.width / scaleB;
  if (!near(realA, realB, realA * 0.1)) return null;
  const pa = a.placement;
  const pb = b.placement;
  return (point) => {
    const u = ((point.xIn - pa.xIn) * a.source.width) / pa.widthIn;
    const v = ((point.yIn - pa.yIn) * a.source.height) / pa.heightIn;
    return { xIn: pb.xIn + (u * pb.widthIn) / b.source.width, yIn: pb.yIn + (v * pb.heightIn) / b.source.height };
  };
}

/** Matches route-estimate.ts legOnClosetFloor so cross-floor routes stay unrounded before adding allowances. */
function legOnClosetFloor(host: SetScheduleHost, sheet: Sheet, riser: Point, end: Closet): number {
  if (sheet.buildingFloor === end.buildingFloor) return 0;
  const scale = planScaleOf(sheet);
  if (!scale) return 0;
  const sheets = host.sections.flatMap((section) => section.sheets);
  const others = sheets.filter((other) => other.id !== sheet.id && other.buildingFloor === end.buildingFloor);
  for (const other of others) {
    const map = pinnedMap(sheets, sheet, other, pageMap);
    const spot = map ? closetPointOn(host, end, other) : null;
    const otherScale = planScaleOf(other);
    if (map && spot && otherScale) return squareAcross(map(riser), spot, other) / otherScale / 12;
  }
  for (const other of others) {
    const map = stackMap(sheet, other);
    const spot = map ? closetPointOn(host, end, other) : null;
    if (map && spot) return squareAcross(riser, map(spot), sheet) / scale / 12;
  }
  for (const other of others) {
    const map = pageMap(sheet, other);
    const spot = map ? closetPointOn(host, end, other) : null;
    const otherScale = planScaleOf(other);
    if (map && spot && otherScale) return squareAcross(map(riser), spot, other) / otherScale / 12;
  }
  return 0;
}

/**
 * Unrounded feet of a drawn route (without slack), matching route-estimate.ts drawnRouteFeet.
 * Lets runRoute add fractional allowances before rounding once, without touching route-estimate.ts.
 */
function rawDrawnRouteFeet(host: SetScheduleHost, device: Device, pathwayId: string, landing: Closet | null): number | null {
  const at = device.placement;
  if (at.kind !== "placed") return null;
  const onSheet = sheetById(host, at.sheetId);
  const sheet = onSheet ? sheetAtSpot(onSheet, at) : undefined;
  const route = sheet?.pathways?.find((item) => item.id === pathwayId);
  const scale = sheet ? planScaleOf(sheet) : null;
  if (!sheet || !route || !scale) return null;
  const end = route.kind === "homeRun" ? closetOfLabel(host, route.toLabel, sheet) : null;
  const leg = end && landing ? backboneFeet(host, end, landing) : 0;
  const rise = end ? riseFeet(host, sheet, end) : 0;
  const beyond = beyondFtOf(sheet.pathways ?? [], route);
  const below = end && rise && !beyond ? legOnClosetFloor(host, sheet, route.points.at(-1)!, end) : 0;
  return routeLengthIn(route.points, at) / scale / 12 + rise + below + beyond + (leg ?? 0);
}

/**
 * Unrounded feet of an estimated route (without slack), matching route-estimate.ts estimatedRouteFeet.
 * Lets runRoute add fractional allowances before estimateFeet's single 5 ft round-up step.
 */
function rawEstimatedRouteFeet(host: SetScheduleHost, device: Device, landing: Closet | null): number | null {
  const at = device.placement;
  if (at.kind !== "placed" || !landing) return null;
  const onSheet = sheetById(host, at.sheetId);
  const sheet = onSheet ? sheetAtSpot(onSheet, at) : undefined;
  const scale = sheet ? planScaleOf(sheet) : null;
  if (!sheet || !scale) return null;
  const point = { xIn: at.xIn, yIn: at.yIn };
  const runs = (sheet.pathways ?? [])
    .filter((item): item is Pathway => item.kind === "homeRun" && item.points.length > 1)
    .flatMap((run) => {
      const end = closetOfLabel(host, run.toLabel, sheet);
      return end ? [{ run, end, off: nearestOnPolyline(run.points, point).distance }] : [];
    })
    .sort((a, b) => a.off - b.off);
  const along = (pick: (typeof runs)[number] | undefined): number | null => {
    if (!pick) return null;
    const leg = backboneFeet(host, pick.end, landing);
    if (leg === null) return null;
    const rise = riseFeet(host, sheet, pick.end);
    const beyond = beyondFtOf(sheet.pathways ?? [], pick.run);
    const below = rise && !beyond ? legOnClosetFloor(host, sheet, pick.run.points.at(-1)!, pick.end) : 0;
    return routeLengthIn(pick.run.points, point) / scale / 12 + rise + below + leg + beyond;
  };
  const own = along(runs.find((item) => item.end.id === landing.id));
  if (own !== null) return own;
  const spot = closetPointOn(host, landing, sheet, true);
  const rise = spot ? riseFeet(host, sheet, landing) : 0;
  const below = spot && rise ? legOnClosetFloor(host, sheet, spot, landing) : 0;
  if (spot) return squareAcross(point, spot, sheet) / scale / 12 + rise + below;
  const anyRun = along(runs[0]);
  if (anyRun !== null) return anyRun;
  const viaCloset = closetsOf(host)
    .flatMap((closet) => {
      const found = closetPointOn(host, closet, sheet, true);
      const leg = found ? backboneFeet(host, closet, landing) : null;
      return found && leg !== null ? [squareAcross(point, found, sheet) / scale / 12 + riseFeet(host, sheet, closet) + leg] : [];
    })
    .sort((a, b) => a - b)[0];
  if (viaCloset !== undefined) return viaCloset;
  const mine = sheet.viewport.underlay?.placement;
  if (!mine || (sheet.building ?? "").trim().toLowerCase() !== (landing.building ?? "").trim().toLowerCase()) return null;
  const sheets = host.sections.flatMap((section) => section.sheets);
  const sameFloor = sheet.buildingFloor === landing.buildingFloor;
  const jobFloors = sheets.map((item) => item.buildingFloor);
  for (const other of sheets) {
    const theirs = other.viewport.underlay?.placement;
    const otherScale = planScaleOf(other);
    if (other.id === sheet.id || !theirs || !otherScale || other.buildingFloor !== landing.buildingFloor) continue;
    const pinned = pinnedMap(sheets, other, sheet, pageMap);
    if (sameFloor && !pinned) continue;
    const map = pinned ?? (other.buildingFloor === sheet.buildingFloor ? null : stackMap(sheet, other));
    const found = map ? closetPointOn(host, landing, other) : null;
    if (!map || !found) continue;
    const mapped = map(found);
    if (sameFloor) return squareAcross(point, mapped, sheet) / scale / 12;
    return squareAcross(point, mapped, sheet) / scale / 12 + floorsApart(sheet.buildingFloor, landing.buildingFloor, jobFloors) * floorToFloorOf(host);
  }
  return null;
}

/**
 * One cable's length and route. A length set on its own run wins (model-
 * linking's record); else the drawn route that serves its Device, measured
 * at the plan's scale with slack and `extraFt` (unrounded job allowances past
 * the default 10 ft slack), plus the backbone leg when its home run ends at
 * another closet than `landing`; else an estimate, which its Pathway says it
 * is (route-estimate.ts, UI audit 16).
 */
export function runRoute(host: SetScheduleHost, device: Device, run?: LinkRun | null, landing: Closet | null = null, extraFt = 0): RunRoute {
  if (run?.lengthFt !== undefined) {
    const drawn = drawnRunOf(host, device);
    return { feet: run.lengthFt, length: `${run.lengthFt} ft`, pathway: drawn?.label ?? (run.pathway ? "Drawn route" : "") };
  }
  const drawn = drawnRunOf(host, device) ?? closetMateRun(host, device);
  const routed = drawn ? drawnRouteFeet(host, device, drawn.pathwayId, drawn.label, landing) : estimatedRouteFeet(host, device, landing);
  if (routed) {
    let feet = routed.feet;
    if (extraFt && feet !== null) {
      if (routed.estimated) {
        const raw = rawEstimatedRouteFeet(host, device, landing);
        feet = raw !== null ? estimateFeet(raw + extraFt) : Math.max(0, feet + (extraFt > 0 ? Math.ceil(extraFt / 5 - 1e-9) * 5 : -Math.floor(-extraFt / 5 + 1e-9) * 5));
      } else {
        const raw = drawn ? rawDrawnRouteFeet(host, device, drawn.pathwayId, landing) : null;
        feet = roundCableFeet(raw !== null ? raw + SLACK_FT + extraFt : feet + extraFt, roundingOf(host));
      }
    }
    return { feet, length: feet === null ? "" : `${feet} ft`, pathway: routed.pathway };
  }
  const base = drawn?.lengthFt ?? null;
  const feet = base !== null && extraFt ? roundCableFeet(base + extraFt, roundingOf(host)) : base;
  return { feet, length: feet === null ? "" : `${feet} ft`, pathway: drawn?.label ?? (run?.pathway ? "Drawn route" : "") };
}

/**
 * A panel stands in its closet beside the others there: when the route drawn to that closet takes one of them, it takes
 * them all, though one's symbol sits a little further off the route. Blind test set 5 job 02 round 3: three AC12s in the
 * MDF, ACP-2-01 and ACP-2-02 read "J-hooks every 4 ft", and ACP-2-03, 0.4 in further down the page, read "Estimate: no
 * route drawn". The nearest panel of the same closet on the same Sheet that a route serves lends its route; the length
 * is still measured from this panel's own spot. Null for anything else.
 */
function closetMateRun(host: SetScheduleHost, device: Device): DeviceRun | null {
  const isPanel = (one: Device): boolean => host.stencil.blocks.find((block) => block.id === one.blockId)?.categoryId === "acp";
  const at = device.placement;
  if (at.kind !== "placed" || !isPanel(device)) return null;
  const closetOf = (one: Device): string | undefined => deviceHome(host as unknown as HomeHost, one)?.closet.id;
  const closetId = closetOf(device);
  if (!closetId) return null;
  const near = host.devices
    .flatMap((one) => {
      const there = one.placement;
      if (one.id === device.id || there.kind !== "placed" || there.sheetId !== at.sheetId || !isPanel(one) || closetOf(one) !== closetId) return [];
      const run = drawnRunOf(host, one);
      return run ? [{ run, d: Math.hypot(there.xIn - at.xIn, there.yIn - at.yIn) }] : [];
    })
    .sort((a, b) => a.d - b.d)[0];
  return near?.run ?? null;
}

/**
 * The switch an IP Device's cable lands on, and its port, when Plot knows
 * them: the Patching Schedule's Switch and Switch port, else the one switch
 * in the Device's closet (port not chosen yet). Null when neither says.
 */
export function switchOf(host: SetScheduleHost, device: Device): { board: string; port: string } | null {
  const typed = device.patch.switch.trim();
  if (typed) return { board: typed, port: device.patch.switchPort.trim() };
  const closet = homeClosetOf(host, device);
  const switches = closet ? equipmentOf(host).filter((item) => item.kind === "switch" && item.closetId === closet.id && item.name) : [];
  // A switch that is a Device's own (the paging head end's, PA-1-01) is not the closet's: beside it the closet's
  // one switch is still the one. Kent Place's three panels in the MDF read no To end at all (look pass 11, Nov 10).
  const own = switches.filter((item) => !item.deviceId);
  const one = switches.length === 1 ? switches[0]! : own.length === 1 ? own[0]! : null;
  return one ? { board: one.name, port: device.patch.switchPort.trim() } : null;
}

/** "SW1 port 12", or "SW1" while no port is chosen. */
export function switchText(found: { board: string; port: string }): string {
  return found.port ? `${found.board} port ${found.port}` : found.board;
}

/**
 * The amplifier a speaker line goes home to (Isaiah, 2026-10-02: amplifiers
 * are closet equipment): the one amplifier in the Device's closet. Null when
 * the closet has none, or more than one to choose from.
 */
export function amplifierOf(host: SetScheduleHost, device: Device): string | null {
  const closet = homeClosetOf(host, device);
  const amps = closet ? equipmentOf(host).filter((item) => item.kind === "amplifier" && item.closetId === closet.id && item.name) : [];
  return amps.length === 1 ? amps[0]!.name : null;
}
