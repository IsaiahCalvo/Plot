import { ceilingDropFt, ceilingOf, closetSlackOf, DEFAULT_FLOOR_TO_FLOOR_FT, floorToFloorOf, rawRunAllowanceFt, runAllowanceFt } from "../cable-allowances.ts";
import { floorsApart } from "../floor-label.ts";
import { pinnedMap } from "../plan-line-up.ts";
import { detailAt, detailOf, detailScale, floorAreaAt, floorAreasOf, hasFloorAreas, sheetAtSpot, type DetailPin } from "../floor-areas.ts";
import { closetPlanOf } from "../closets.ts";
import { deviceField, type Device } from "../device.ts";
import { parseHeightIn } from "../systems/clock-heights.ts";
import type { Point } from "../geom.ts";
import { closetSpotOn, closetSpotsOf, closetsOf, closetTagPoint, equipmentOf, type Closet } from "../links/types.ts";
import { beyondFtOf, nearestOnPolyline, planScaleOf, polylineLengthIn, roundCableFeet, roundingOf, routeLengthIn, SLACK_FT, type Pathway } from "../pathways.ts";
import { drawingNumber, viewportBoxInches, type Sheet } from "../sheet.ts";
import { normalizeAxisDeg, sheetAxisDeg } from "../trace.ts";
import { sameUnderlaySource, underlayToViewport, viewportToUnderlay } from "../scale.ts";
import type { SetScheduleHost } from "./table.ts";
import { closetSpotOnCut } from "../closet-spot-cuts.ts";
import { FIBER_ENDS_FT } from "./fiber-backbone.ts";

/**
 * A cable's whole length to the closet it lands in (UI audit 16, Left 1 and 2,
 * made by Claude, Isaiah may overrule):
 *
 * - A drawn route measures from the Device to its home run's end. When that
 *   home run ends at another closet than the one the cable lands in (a door
 *   homed to IDF 1 whose panel hangs in the MDF), the backbone leg between the
 *   two closets is added: "Home run to IDF 1, backbone to MDF".
 * - With no drawn route the length is an estimate, and the Pathway says so:
 *   straight to the nearest home run to the landing closet and along it; else
 *   square across (along the walls, not through them) to the landing closet's
 *   place on the Sheet; else by the nearest home run, or the nearest closet the
 *   Sheet shows, and on over the backbone.
 * - A backbone leg on one plan is square across between the two closets; to
 *   another floor it is 14 ft a floor.
 * - Slack is added once, as on a drawn run. A drawn run rounds the job's way; an
 *   estimate rounds up to the next 5 ft (a tenth of a foot over stays), so it
 *   claims no foot it cannot know.
 *
 * A closet's place on a Sheet: its tag (closet-spot.ts), else the end of a home
 * run that names it, else its gear (a switch or panel Device placed there).
 */

/** Feet of riser between two floors, for a backbone leg up or down. */
export const FLOOR_TO_FLOOR_FT = DEFAULT_FLOOR_TO_FLOOR_FT;

export type RouteFeet = {
  /** Feet with slack, rounded the job's way, or null when nothing measures it. */
  readonly feet: number | null;
  readonly pathway: string;
  readonly estimated: boolean;
};

type Host = SetScheduleHost;

const squash = (text: string): string => text.toLowerCase().replace(/[\s_-]+/g, "");

/**
 * Whether a home run's "to" words name this closet: "IDF 1", "IDF-1", "MDF (120)", and with its building
 * after a comma as the Device list prints it, "MDF, Elementary School" or "MDF (3), Elementary School".
 */
export function namesCloset(label: string | undefined, closet: Pick<Closet, "name" | "room"> & Partial<Pick<Closet, "building">>): boolean {
  const words = squash(label ?? "");
  if (!words) return false;
  const name = squash(closet.name);
  const building = squash(closet.building ?? "");
  const tail = building && words.endsWith(`,${building}`) ? words.slice(0, -building.length - 1) : words;
  return tail === name || tail === squash(`${closet.name} (${closet.room})`) || tail.replace(/\(.*\)$/, "") === name;
}

/**
 * The closet a home run's words name, or null. On a job with two closets of one name (South Amboy's two
 * schools each have an MDF), the words pick by the room in brackets, then the building after the comma,
 * then the building of the Sheet the run is on; only then the first (Nov 9 audit).
 */
export function closetOfLabel(host: Host, label: string | undefined, sheet?: Pick<Sheet, "building"> | null): Closet | null {
  const named = closetsOf(host).filter((closet) => namesCloset(label, closet));
  if (named.length < 2) return named[0] ?? null;
  const words = squash(label ?? "");
  const same = (a: string | undefined, b: string | undefined) => squash(a ?? "") === squash(b ?? "");
  const byRoom = named.filter((closet) => !!closet.room.trim() && words.includes(squash(`(${closet.room})`)));
  const pool = byRoom.length > 0 ? byRoom : named;
  const byWords = pool.filter((closet) => !!(closet.building ?? "").trim() && words.endsWith(`,${squash(closet.building ?? "")}`));
  const bySheet = sheet ? pool.filter((closet) => same(closet.building, sheet.building)) : [];
  return byWords[0] ?? bySheet[0] ?? pool[0] ?? null;
}

function sheetById(host: Host, id: string): Sheet | null {
  for (const section of host.sections) {
    const sheet = section.sheets.find((item) => item.id === id);
    if (sheet) return sheet;
  }
  return null;
}

/** Where the closet sits on this Sheet, Viewport inches, or null when the Sheet does not show it. */
export function closetPointOn(host: Host, closet: Closet, sheet: Sheet, floorOnly = false): Point | null {
  const point = closetPointAnywhereOn(host, closet, sheet, floorOnly);
  // A detail drawn at its own spot on the page is its own part of the building: a closet in another detail, or on the
  // page outside the details, is not across the paper from it (fixes 165; Anchorage's enlarged plans measured vestibule
  // doors 50 to 150 ft straight across the page to comm rooms in unrelated details, blind test set 10 job 02).
  if (!point || !floorOnly || !hasFloorAreas(sheet)) return point;
  const whole = sheetById(host, sheet.id) ?? sheet;
  return detailAt(whole, point)?.id === detailOf(sheet) ? point : null;
}

function closetPointAnywhereOn(host: Host, closet: Closet, sheet: Sheet, floorOnly: boolean): Point | null {
  const tag = floorOnly && hasFloorAreas(sheet) ? tagOnFloor(closet, sheet, sheetById(host, sheet.id) ?? sheet) : undefined;
  if (tag) return tag;
  // Every tag here is on another floor's part: find the closet the other ways, never by those tags.
  const spot = tag === null ? undefined : closetSpotOn(closet, sheet.id);
  if (spot) {
    const shape = sheet.shapes.find((item) => item.id === spot.shapeId);
    const at = closetTagPoint(shape);
    if (at) return at;
  }
  // A run with feet typed past the Page's edge stops at that edge, short of the closet: its end is no place for the
  // closet (Washington Irving, blind test 8 job 02, KAL-612 fixes 138: first floor Area A's run to the MDF leaves its
  // page 50 ft short, and the second floor's run measured its leg to that edge, 24.9 ft where the pins give 71 ft).
  const runs = sheet.pathways ?? [];
  const run = runs.find((item) => item.kind === "homeRun" && item.points.length > 1 && closetOfLabel(host, item.toLabel, sheet)?.id === closet.id && beyondFtOf(runs, item) === 0);
  if (run) return run.points.at(-1)!;
  for (const record of equipmentOf(host)) {
    if (record.closetId !== closet.id || !record.deviceId) continue;
    const device = host.devices.find((item) => item.id === record.deviceId);
    const at = device?.placement;
    if (at?.kind === "placed" && at.sheetId === sheet.id) return { xIn: at.xIn, yIn: at.yIn };
  }
  return closetSpotOnCut(sheetsIn(host), closet, sheet);
}

/**
 * On a Sheet of several floors, `sheet` is the part a Device sits on (sheetAtSpot): the closet's tag there is the one
 * on that floor's part, its own tag or a riser tag. A tag on another floor's part is not a place to measure to: the
 * page between two floor plans is no building (Bellmawr B01, blind test 02 round 3: Burke's basement camera measured
 * 180 ft across the page to the first-floor MDF, where the riser makes it about 50). Undefined when the closet has no
 * tag on this Sheet, so the other ways of finding it still run; null when every tag here is on another floor.
 */
function tagOnFloor(closet: Closet, sheet: Sheet, whole: Sheet): Point | null | undefined {
  const points = closetSpotsOf(closet)
    .filter((spot) => spot.sheetId === sheet.id)
    .flatMap((spot) => { const at = closetTagPoint(sheet.shapes.find((item) => item.id === spot.shapeId)); return at ? [at] : []; });
  if (points.length === 0) return undefined;
  const key = (one: Sheet) => `${one.buildingFloor}|${(one.building ?? "").trim().toLowerCase()}|${detailOf(one) ?? ""}`;
  // Read each tag's floor off the Sheet as stored: `sheet` already carries the Device's floor (and its detail).
  return points.find((point) => key(sheetAtSpot(whole, point)) === key(sheet)) ?? null;
}

const axes = new WeakMap<Sheet, number>();

/**
 * The angle a plan's building sits at on its Sheet, 0 to under 90 degrees: the axis he traced, else the main
 * direction of the Sheet's Walls (weighted by length; a wall and the one square to it count as one direction).
 * 0 when the Sheet has neither, or its walls point every which way.
 */
export function planAxisDeg(sheet: Sheet): number {
  const known = axes.get(sheet);
  if (known !== undefined) return known;
  let axis = sheetAxisDeg(sheet) ?? 0;
  if (sheetAxisDeg(sheet) === null) {
    let x = 0, y = 0, length = 0, count = 0;
    for (const shape of sheet.shapes ?? []) {
      if (shape.geom.kind !== "wall") continue;
      const dx = shape.geom.b.xIn - shape.geom.a.xIn;
      const dy = shape.geom.b.yIn - shape.geom.a.yIn;
      const long = Math.hypot(dx, dy);
      if (long < 0.05) continue;
      // Four times the angle: 0, 90, 180 and 270 degrees all fold onto one direction.
      const turn = 4 * Math.atan2(dy, dx);
      x += long * Math.cos(turn);
      y += long * Math.sin(turn);
      length += long;
      count += 1;
    }
    if (count >= 4 && Math.hypot(x, y) / length >= 0.6) axis = normalizeAxisDeg(((Math.atan2(y, x) / 4) * 180) / Math.PI);
  }
  axes.set(sheet, axis);
  return axis;
}

/**
 * Cable runs along the building, not across it: the two gaps are taken along the building's own axes. On a plan
 * drawn at an angle the Sheet's x and y read long or short: turning Avon's scans 5 degrees upright changed three
 * rows by 5 ft, Calvary's 10 degrees changed eighteen (hub, look pass 12).
 */
function square(a: Point, b: Point, sheet?: Sheet): number {
  const dx = a.xIn - b.xIn;
  const dy = a.yIn - b.yIn;
  const axis = sheet ? (planAxisDeg(sheet) * Math.PI) / 180 : 0;
  if (!axis) return Math.abs(dx) + Math.abs(dy);
  return Math.abs(dx * Math.cos(axis) + dy * Math.sin(axis)) + Math.abs(dy * Math.cos(axis) - dx * Math.sin(axis));
}

/** Square across a plan from one point to another, in Sheet inches (see `square`). */
export const squareAcross = (a: Point, b: Point, sheet: Sheet): number => square(a, b, sheet);

/** Real feet from one closet to another: the backbone length he typed, else measured on a plan that shows both, else stacked floors; null when nothing measures it. */
export function backboneFeet(host: Host, from: Closet, to: Closet): number | null {
  return closetLegFeet(host, from, to, false);
}

/**
 * As backboneFeet, but null where the run across the floor is unknown: closets on two floors whose plans do not line up
 * (KAL-612 fixes 100, blind test set 6 job 01 bug 1). There backboneFeet counts the rise alone, 0 ft across, so IDF 7 at
 * the east end of level 3 and IDF 8 at the west end of level 4, about 200 ft apart, measured 14 ft and the fiber chain
 * hopped between them. A chain picks its links by this, never by a guess.
 */
export function backboneFeetKnown(host: Host, from: Closet, to: Closet): number | null {
  return closetLegFeet(host, from, to, true);
}

/** The length typed on a backbone between the two closets, either way round, or null. */
export function typedBackboneFeet(host: Host, from: Pick<Closet, "id">, to: Pick<Closet, "id">): number | null {
  const typed = closetPlanOf(host as never).backbones.find((item) => item.lengthFt && ((item.fromClosetId === from.id && item.toClosetId === to.id) || (item.fromClosetId === to.id && item.toClosetId === from.id)));
  return typed?.lengthFt ?? null;
}

/**
 * `known`: false takes any length (typed, measured, or the rise alone); true leaves out the rise-alone guess; "measured"
 * leaves out a typed length too, so the fiber chain can tell a leg it measured from one he typed (KAL-612 fixes 102).
 */
function closetLegFeet(host: Host, from: Closet, to: Closet, known: boolean | "measured"): number | null {
  if (from.id === to.id) return 0;
  // The length he typed on the backbone between them wins: he measured it (bughunt 17).
  const typed = known === "measured" ? undefined : typedBackboneFeet(host, from, to);
  if (typed) return typed;
  const drawn = backboneRoute(host, from, to);
  if (drawn) return drawn.feet;
  for (const section of host.sections) {
    for (const sheet of section.sheets) {
      const scale = planScaleOf(sheet);
      const a = scale ? closetPointOn(host, from, sheet) : null;
      const b = a ? closetPointOn(host, to, sheet) : null;
      if (a && b && scale) return square(a, b, sheet) / scale / 12;
    }
  }
  const sameBuilding = (from.building ?? "").trim().toLowerCase() === (to.building ?? "").trim().toLowerCase();
  // Plans he lined up with `sheet line-up`, each at its own scale: across, plus the rise when the floors differ.
  const pinned = sameBuilding ? pinnedFeet(host, from, to) : null;
  if (pinned !== null) return pinned + (from.buildingFloor === to.buildingFloor ? 0 : floorsApart(from.buildingFloor, to.buildingFloor, jobFloors(host)) * floorToFloorOf(host));
  if (!sameBuilding || from.buildingFloor === to.buildingFloor) return null;
  const across = stackedFeet(host, from, to);
  if (across === null && known) return null;
  return (across ?? 0) + floorsApart(from.buildingFloor, to.buildingFloor, jobFloors(host)) * floorToFloorOf(host);
}

/**
 * The run across, real feet, between two closets on plans he lined up (`Sheet.lineUp`, KAL-612 fixes 102): the from
 * closet's spot carried onto the to closet's plan, each plan at its own scale. Null when no pin joins their plans.
 */
function pinnedFeet(host: Host, from: Closet, to: Closet): number | null {
  const sheets = sheetsIn(host);
  if (!sheets.some((sheet) => sheet.lineUp)) return null;
  // Each closet's own floor first: on another floor's plan its spot is at best where a run meets the riser (KAL-612
  // fixes 138, Washington Irving: IDF 1's leg to the MDF measured from the sub-basement run's riser end, not IDF 1).
  const onFloor = (floor: number) => [...sheets.filter((sheet) => sheet.buildingFloor === floor), ...sheets.filter((sheet) => sheet.buildingFloor !== floor)];
  for (const one of onFloor(from.buildingFloor)) {
    const a = planScaleOf(one) ? closetPointOn(host, from, one, true) : null;
    if (!a) continue;
    for (const other of onFloor(to.buildingFloor)) {
      const scale = planScaleOf(other);
      const map = scale ? linedUp(sheets, one, other) : null;
      const b = map ? closetPointOn(host, to, other, true) : null;
      if (map && b && scale) return square(map(a), b, other) / scale / 12;
    }
  }
  return null;
}

/** How close, in real feet, a drawn route's end must come to a closet's spot to start or end there. */
export const ROUTE_END_REACH_FT = 5;

/**
 * A route drawn from one closet to the other (J-hooks, conduit, tray: any but a Device's home run), whose two ends sit on
 * the two closets' spots of one scaled plan. Its feet, the bits from its ends to the spots included, win over Plot's
 * square estimate: he drew the path (Linde Keasbey, blind test set 5 job 03: 230 ft of J-hooks drawn, the backbone
 * measured 240 ft square across).
 */
export function backboneRoute(host: Host, from: Closet, to: Closet): { feet: number; sheet: Sheet; route: Pathway } | null {
  for (const section of host.sections) {
    for (const sheet of section.sheets) {
      const scale = planScaleOf(sheet);
      const routes = (sheet.pathways ?? []).filter((item) => item.kind !== "homeRun" && item.points.length > 1);
      if (!scale || routes.length === 0) continue;
      const a = closetPointOn(host, from, sheet);
      const b = a ? closetPointOn(host, to, sheet) : null;
      if (!a || !b) continue;
      const reach = Math.max(0.25, ROUTE_END_REACH_FT * 12 * scale);
      const gap = (p: Point, q: Point): number => Math.hypot(p.xIn - q.xIn, p.yIn - q.yIn);
      for (const route of routes) {
        const first = route.points[0]!;
        const last = route.points.at(-1)!;
        const ends = gap(first, a) + gap(last, b) <= gap(first, b) + gap(last, a) ? [gap(first, a), gap(last, b)] : [gap(first, b), gap(last, a)];
        if (ends[0]! > reach || ends[1]! > reach) continue;
        return { feet: (polylineLengthIn(route.points) + ends[0]! + ends[1]!) / scale / 12, sheet, route };
      }
    }
  }
  return null;
}

/**
 * The run across the floor between two closets on stacked plans of one building: a set's floor plans line up on their
 * pages (Hoboken A1.11 and A1.12, Stair #1 within 3 ft; Trenton's two Visio pages), so the lower closet runs across its
 * floor to under the upper one, then rises. Only when the plans stack (one scale, placed alike), or when they are pages of
 * one size drawn at near one scale, each scaled by its own measured length (pageMap; blind test set 6 job 01: levels 3
 * and 4, both snapped to 1" = 40'-0", measured 7% apart). Else null: the caller counts the rise alone, as before
 * (Trenton McKnight, job 172 gap 8: the MDF on B01 and both IDFs on B02 measured 24 ft each).
 */
function stackedFeet(host: Host, from: Closet, to: Closet): number | null {
  const sheets = sheetsIn(host);
  for (const one of sheets) {
    const scale = planScaleOf(one);
    const a = scale ? closetPointOn(host, from, one) : null;
    if (!a || !scale) continue;
    for (const other of sheets) {
      if (other.id === one.id) continue;
      const map = stackMap(one, other);
      const b = map ? closetPointOn(host, to, other) : null;
      if (map && b) return square(a, map(b), one) / scale / 12;
    }
  }
  for (const one of sheets) {
    const scale = planScaleOf(one);
    const a = scale ? closetPointOn(host, from, one) : null;
    if (!a || !scale) continue;
    for (const other of sheets) {
      if (other.id === one.id || other.buildingFloor === one.buildingFloor) continue;
      const map = pageMap(one, other);
      const b = map ? closetPointOn(host, to, other) : null;
      const otherScale = planScaleOf(other);
      if (map && b && otherScale) return square(map(a), b, other) / otherScale / 12;
    }
  }
  return null;
}

/**
 * A home run drawn on another floor than its closet ends where the riser goes
 * down (or up): EDC draws "TO IDF 1" on the mezzanine to the sleeve. The cable
 * then rides the riser, 14 ft a floor (Davion gap 14: the mezzanine's cables
 * measured only their run on B02). Nothing on another building's floor, or on
 * the closet's own floor.
 */
export function riseFeet(host: Host, sheet: Sheet, end: Closet): number {
  if (sheet.buildingFloor === end.buildingFloor) return 0;
  if ((sheet.building ?? "").trim().toLowerCase() !== (end.building ?? "").trim().toLowerCase()) return 0;
  return floorsApart(sheet.buildingFloor, end.buildingFloor, jobFloors(host)) * floorToFloorOf(host);
}

/** ", down 1 floor" when the run rides the riser to its closet's floor. */
export function riseWords(sheet: Sheet, end: Closet, feet: number, floorFt = FLOOR_TO_FLOOR_FT): string {
  if (feet === 0) return "";
  const floors = Math.round((feet / floorFt) * 2) / 2;
  const count = floors === 0.5 ? "half a floor" : `${floors} floor${floors === 1 ? "" : "s"}`;
  return `, ${end.buildingFloor > sheet.buildingFloor ? "up" : "down"} ${count}`;
}

const total = (host: Host, feet: number, ends = SLACK_FT): number => roundCableFeet(feet + ends, roundingOf(host));

/**
 * One cable on a backbone: the length typed on it, else the leg Plot measures between its closets (as a door
 * cable riding it counts that leg) with slack, rounded the job's way. Null when nothing measures it (bughunt 36).
 */
export function backboneCableFeet(host: Host, line: { readonly fromClosetId: string; readonly toClosetId: string; readonly lengthFt?: number; readonly existing?: true }, fiber = false, known: boolean | "measured" = false): number | null {
  if (line.lengthFt !== undefined) return line.lengthFt;
  const closets = closetsOf(host);
  const from = closets.find((closet) => closet.id === line.fromClosetId);
  const to = closets.find((closet) => closet.id === line.toClosetId);
  const leg = from && to ? closetLegFeet(host, from, to, known) : null;
  // A new fiber run takes a drop and a service loop at each end in place of the copper slack (fiber-backbone.ts).
  return leg === null ? null : total(host, leg, fiber && !line.existing ? FIBER_ENDS_FT : closetSlackOf(host));
}

/** The drawn route a backbone takes, when one runs closet to closet (see backboneRoute); none for a typed length. */
export function backboneRouteOf(host: Host, line: { readonly fromClosetId: string; readonly toClosetId: string; readonly lengthFt?: number }): { sheet: Sheet; route: Pathway } | null {
  if (line.lengthFt !== undefined) return null;
  const closets = closetsOf(host);
  const from = closets.find((closet) => closet.id === line.fromClosetId);
  const to = closets.find((closet) => closet.id === line.toClosetId);
  return from && to && from.id !== to.id ? backboneRoute(host, from, to) : null;
}

/**
 * A backbone length measured on a plan marked not to scale: either closet stands on such a plan. A typed length is his
 * own figure and never is (Bellmawr, blind test 02 round 5: BB-05 printed "520 ft" where every camera row printed "±").
 */
export function backboneOffNts(host: Host, line: { readonly fromClosetId: string; readonly toClosetId: string; readonly lengthFt?: number }): boolean {
  if (line.lengthFt !== undefined) return false;
  const ends = closetsOf(host).filter((closet) => closet.id === line.fromClosetId || closet.id === line.toClosetId);
  return host.sections.some((section) => section.sheets.some((sheet) => (sheet as { notToScale?: true }).notToScale === true && ends.some((closet) => closetPointOn(host, closet, sheet) !== null)));
}

/** An estimate claims no foot: with slack, up to the next 5 ft; a tenth of a foot over stays (a plan read off a PDF). */
export const ESTIMATE_STEP_FT = 5;
export function estimateFeet(feet: number): number {
  return Math.max(ESTIMATE_STEP_FT, Math.ceil((feet + SLACK_FT - 0.1) / ESTIMATE_STEP_FT) * ESTIMATE_STEP_FT);
}

/**
 * A length Plot found by its own rule (a few feet at the door, a hop to the hub before it, a run to another Device) with
 * the job's cable allowances (KAL-856, #649): the closet slack's change, the Device slack and the drop from the ceiling,
 * as every run to a closet gets them. An estimate keeps its 5 ft steps and never reads under 5 ft. Unchanged on a job
 * that sets none.
 */
export function withJobAllowance(host: object, device: Device, feet: number, estimate: boolean): number {
  const extra = runAllowanceFt(host, deviceField(device, "mountHeight"), estimate);
  return extra ? Math.max(estimate ? ESTIMATE_STEP_FT : 0, feet + extra) : feet;
}

/** ", backbone to MDF", or nothing when the cable lands where the route ends. */
function backboneWords(end: Closet | null, landing: Closet | null): string {
  if (!end || !landing || end.id === landing.id) return "";
  // To another building, say which: "backbone to IDF 1, Building B" (bughunt 16).
  const away = (landing.building ?? "").trim() && (landing.building ?? "").trim().toLowerCase() !== (end.building ?? "").trim().toLowerCase();
  return `, backbone to ${landing.name}${away ? `, ${landing.building!.trim()}` : ""}`;
}

/**
 * The drawn route's feet with the backbone leg on to the landing closet.
 * `label` is the drawn route's words ("Home run to IDF 1, Conduit 3/4"").
 */
export function drawnRouteFeet(host: Host, device: Device, pathwayId: string, label: string, landing: Closet | null): RouteFeet | null {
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
  // Feet he typed past the Page's edge are that leg already.
  const beyond = beyondFtOf(sheet.pathways ?? [], route);
  const below = end && rise && !beyond ? legOnClosetFloor(host, sheet, route.points.at(-1)!, end) : 0;
  const feet = routeLengthIn(route.points, at) / scale / 12 + rise + below + beyond;
  const riser = end ? riseWords(sheet, end, rise, floorToFloorOf(host)) : "";
  // A leg nothing measures (two closets no plan shows together) keeps the drawn part, and says so.
  if (leg === null) return { feet: total(host, feet), pathway: `${label}${riser}${backboneWords(end, landing)} (not counted)`, estimated: false };
  return { feet: total(host, feet + leg), pathway: `${label}${riser}${backboneWords(end, landing)}`, estimated: false };
}

type Option = { readonly feet: number; readonly words: string; /** Its backbone leg is a length he typed. */ readonly typed?: true };

type Run = { readonly run: Pathway; readonly end: Closet; readonly off: number };

/** The Sheet's home runs that name a closet, nearest the Device first. */
function homeRunsNear(host: Host, sheet: Sheet, at: Point): Run[] {
  return (sheet.pathways ?? [])
    .filter((item): item is Pathway => item.kind === "homeRun" && item.points.length > 1)
    .flatMap((run) => {
      const end = closetOfLabel(host, run.toLabel, sheet);
      return end ? [{ run, end, off: nearestOnPolyline(run.points, at).distance }] : [];
    })
    .sort((a, b) => a.off - b.off);
}

/** Straight to the home run, along it to its end, then the backbone leg on to the landing closet. */
function along(host: Host, sheet: Sheet, pick: Run | undefined, scale: number, at: Point, landing: Closet): Option | null {
  if (!pick) return null;
  const leg = backboneFeet(host, pick.end, landing);
  if (leg === null) return null;
  const rise = riseFeet(host, sheet, pick.end);
  const beyond = beyondFtOf(sheet.pathways ?? [], pick.run);
  const below = rise && !beyond ? legOnClosetFloor(host, sheet, pick.run.points.at(-1)!, pick.end) : 0;
  return { feet: routeLengthIn(pick.run.points, at) / scale / 12 + rise + below + leg + beyond, words: `Estimate: home run to ${pick.end.name}${riseWords(sheet, pick.end, rise, floorToFloorOf(host))}${backboneWords(pick.end, landing)}` };
}

/** Square across to the nearest closet the Sheet shows, then on by backbone. */
function viaNearestCloset(host: Host, sheet: Sheet, scale: number, at: Point, landing: Closet): Option | null {
  const candidates = closetsOf(host)
    .flatMap((closet) => {
      const spot = closetPointOn(host, closet, sheet, true);
      const leg = spot ? backboneFeet(host, closet, landing) : null;
      return spot && leg !== null ? [{ closet, feet: square(at, spot, sheet) / scale / 12 + riseFeet(host, sheet, closet) + leg, typed: typedBackboneFeet(host, closet, landing) !== null }] : [];
    })
    .sort((a, b) => a.feet - b.feet);
  // A backbone length he typed is his measure of the riser between the two closets (#659): the cable goes by way of it,
  // not by a nearer closet whose riser Plot only guesses (Codex on PR 663: a second floor 2 closet with no backbone
  // took the camera off the typed 400 ft one).
  const shown = candidates.find((item) => item.typed) ?? candidates[0];
  return shown ? { feet: shown.feet, words: `Estimate: no route drawn${backboneWords(shown.closet, landing)}`, ...(shown.typed ? { typed: true as const } : {}) } : null;
}

/**
 * The best guess, in order: a home run to the landing closet; square across to
 * the landing closet when the Sheet shows it; a home run to another closet and
 * the backbone on; square across to another closet and the backbone on.
 */
function bestGuess(host: Host, sheet: Sheet, scale: number, at: Point, landing: Closet): Option | null {
  const runs = homeRunsNear(host, sheet, at);
  const own = along(host, sheet, runs.find((item) => item.end.id === landing.id), scale, at, landing);
  if (own) return own;
  const spot = closetPointOn(host, landing, sheet, true);
  // A riser tag on another floor (Mt Vernon gap 8): square across to it, then down the riser.
  const rise = spot ? riseFeet(host, sheet, landing) : 0;
  // Then on along the closet's own floor from where the riser lands (blind test 6 job 01 bug 6: a roof camera sent to
  // the level 6 enclosure by its stair riser tag measured the roof run and 14 ft, not the run from the stair to IDF 13).
  const below = spot && rise ? legOnClosetFloor(host, sheet, spot, landing) : 0;
  if (spot) return { feet: square(at, spot, sheet) / scale / 12 + rise + below, words: `Estimate: no route drawn${riseWords(sheet, landing, rise, floorToFloorOf(host))}` };
  const pinned = viaDetailPin(host, sheet, scale, at, landing);
  if (pinned) return pinned;
  const run = along(host, sheet, runs[0], scale, at, landing);
  if (run) return run;
  // Across to another closet and on by backbone, or straight down the riser to the landing closet on the stacked plan:
  // the shorter. A camera sent one floor down to TC-D measured 75 ft by the riser and over 400 ft by way of its own
  // floor's TC-F (blind test set 7 job 04, round 4 gap 3; KAL-612 fixes 126).
  const across = viaNearestCloset(host, sheet, scale, at, landing);
  const stacked = viaStack(host, sheet, scale, at, landing);
  // A typed backbone wins over the stacked plan's straight-line guess: he measured that leg (#659).
  if (across?.typed) return across;
  return across && stacked ? (stacked.feet < across.feet ? stacked : across) : across ?? stacked;
}

/**
 * Across the reference plan a detail is pinned to (`sheet area set --pin`): the Device's spot laid onto that plan from
 * its detail's pin, at the two scales, and the closet's spot there, either on the plan itself or in another detail pinned
 * to it. A vestibule detail on an enlarged-plan page reaches its telecom room this way (fixes 165; Anchorage, blind test
 * set 10 job 02: no route could run from a vestibule to its comm room, so every length was typed). Null when the Device's
 * detail has no pin and its Sheet is no reference plan, or the closet shows on neither.
 */
function viaDetailPin(host: Host, sheet: Sheet, scale: number, at: Point, landing: Closet): Option | null {
  const whole = sheetById(host, sheet.id);
  if (!whole) return null;
  const mine = detailOf(sheet) ? floorAreasOf(whole).find((area) => area.id === detailOf(sheet)) : undefined;
  const reference = mine?.pin ? sheetById(host, mine.pin.sheetId) : mine ? null : whole;
  const refScale = reference ? planScaleOf(reference) : null;
  if (!reference || !refScale) return null;
  const onRef = mine?.pin ? fromPin(mine.pin, at, scale, refScale) : at;
  // On the Device's own plan the closet's spot was already tried; only a detail pinned to it can add one.
  const spot = closetOnReference(host, landing, reference, refScale, mine?.id, Boolean(mine?.pin));
  if (!spot) return null;
  // The riser from the Device's own floor: a basement plan pinned to the floor plan above it (one page, several floor
  // plans) rides up to the closet's floor, as a run on the basement plan's own Sheet would (KAL-612 fixes 177, bug B5).
  const rise = riseFeet(host, sheet, landing);
  return { feet: square(onRef, spot, reference) / refScale / 12 + rise, words: `Estimate: no route drawn${mine?.pin ? `, across ${acrossName(reference, mine.pin, whole)}` : ""}${riseWords(sheet, landing, rise, floorToFloorOf(host))}` };
}

/** The plan a pin lays a detail on: its Sheet, or on the detail's own Sheet the named floor area the pin lands in. */
function acrossName(reference: Sheet, pin: DetailPin, whole: Sheet): string {
  if (reference.id !== whole.id) return drawingNumber(reference.id);
  const area = floorAreaAt(whole, { xIn: pin.toXIn, yIn: pin.toYIn });
  return area?.name ? `${area.name} (${drawingNumber(reference.id)})` : drawingNumber(reference.id);
}

/** A spot in a pinned detail laid onto its reference plan: the offset from the pin, in real inches, at the plan's scale. */
function fromPin(pin: { readonly atXIn: number; readonly atYIn: number; readonly toXIn: number; readonly toYIn: number }, p: Point, from: number, to: number): Point {
  const k = to / from;
  return { xIn: pin.toXIn + (p.xIn - pin.atXIn) * k, yIn: pin.toYIn + (p.yIn - pin.atYIn) * k };
}

/**
 * The closet on a reference plan: its own tag there, else its tag in a detail on any Sheet pinned to that plan (not
 * `skip`), else the plan's other guesses (a run's end, its equipment, a cut). A tag he placed beats a guess.
 */
function closetOnReference(host: Host, closet: Closet, reference: Sheet, refScale: number, skip: string | undefined, onPlan: boolean): Point | null {
  const tag = onPlan ? closetSpotOn(closet, reference.id) : undefined;
  const own = tag ? closetTagPoint(reference.shapes.find((item) => item.id === tag.shapeId)) : null;
  // A tag in a floor area pinned to this same plan is laid onto the plan from its pin (closetInPinnedDetail).
  if (own && !(detailAt(reference, own)?.pin?.sheetId === reference.id)) return own;
  return closetInPinnedDetail(host, closet, reference, refScale, skip) ?? (onPlan ? closetPointOn(host, closet, reference, true) : null);
}

function closetInPinnedDetail(host: Host, closet: Closet, reference: Sheet, refScale: number, skip: string | undefined): Point | null {
  for (const section of host.sections) {
    for (const other of section.sheets) {
      for (const area of floorAreasOf(other)) {
        if (area.id === skip || area.pin?.sheetId !== reference.id) continue;
        const otherScale = area.scale ? detailScale(other, area) : planScaleOf(other);
        if (!otherScale) continue;
        for (const spot of closetSpotsOf(closet)) {
          if (spot.sheetId !== other.id) continue;
          const point = closetTagPoint(other.shapes.find((item) => item.id === spot.shapeId));
          if (point && detailAt(other, point)?.id === area.id) return fromPin(area.pin, point, otherScale, refScale);
        }
      }
    }
  }
  return null;
}

const near = (a: number, b: number, tolerance: number): boolean => Math.abs(a - b) <= tolerance;

/**
 * A floor with no closet of its own (bughunt 22: floors 2, 4 and 6 of a mid-rise, its garage, its
 * roof; made by Claude, Isaiah may overrule): where another floor's plan of the same building is
 * placed the same way at the same scale, the floors stack, so the landing closet's tag there marks
 * the riser's spot on this plan too. Square across to that spot, then 14 ft a floor up or down.
 */
/**
 * Two floors' plans of one building stack when their pages are one size and draw at one real scale: a set's floor plans
 * line up on their pages (bughunt 22; Hoboken A1.11 and A1.12, Stair #1 within 3 ft though each page is cropped to its
 * own part). Hands back the map from a point on the other plan to the same spot on this one, or null.
 */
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
  // Real inches a page unit: the page's placed size over its units, over the plan's scale.
  const realA = pa.widthIn / a.source.width / scaleA;
  const realB = pb.widthIn / b.source.width / scaleB;
  if (!near(realA, realB, realA * 0.01)) return null;
  return (point) => {
    const u = ((point.xIn - pb.xIn) * b.source.width) / pb.widthIn;
    const v = ((point.yIn - pb.yIn) * b.source.height) / pb.heightIn;
    return { xIn: pa.xIn + (u * pa.widthIn) / a.source.width, yIn: pa.yIn + (v * pa.heightIn) / a.source.height };
  };
}

/**
 * The leg on the closet's own floor from where the riser lands to the closet, for a run that ends at the riser on
 * another floor: the spot the run ends on this plan is the riser's spot on the stacked plan below or above (Hoboken
 * Jackson St, job 171 gap 4: Lobby #2's run to MDF 132 rode the riser down and stopped at Stair #1). 0 when no
 * stacked plan of the closet's floor shows the closet.
 */
function legOnClosetFloor(host: Host, sheet: Sheet, riser: Point, end: Closet): number {
  return closetFloorLeg(host, sheet, riser, end) ?? 0;
}

/** The leg above, or null when the closet's floor has a plan that shows it but nothing places the riser on it. */
function closetFloorLeg(host: Host, sheet: Sheet, riser: Point, end: Closet): number | null {
  if (sheet.buildingFloor === end.buildingFloor) return 0;
  const scale = planScaleOf(sheet);
  if (!scale) return 0;
  const sheets = sheetsIn(host);
  const others = sheets.filter((other) => other.id !== sheet.id && other.buildingFloor === end.buildingFloor);
  // Plans he lined up with `sheet line-up`, each at its own scale (KAL-612 fixes 102), first: his pin beats a page that
  // only looks like it stacks. Community School 35 (blind test set 7 job 02, page 6 of the plans) draws the community
  // wing's basement and first floor side by side on one page; cut into two Sheets, the page match measured the first
  // floor's runs from the wrong half of the page, about 150 ft long, though he had pinned the two plans.
  for (const other of others) {
    const map = linedUp(sheets, sheet, other);
    const spot = map ? closetPointOn(host, end, other) : null;
    const otherScale = planScaleOf(other);
    if (map && spot && otherScale) return square(map(riser), spot, other) / otherScale / 12;
  }
  // A page match needs two pages laid out alike (KAL-612 fixes 131, blind test 8 job 02): the sub-basement and basement
  // parts cut from one page that holds three plans, or another area's page, do not stack on the ground floor's page.
  const alike = others.filter((other) => pagesAlike(sheets, sheet, other));
  for (const other of alike) {
    const map = stackMap(sheet, other);
    const spot = map ? closetPointOn(host, end, other) : null;
    if (map && spot) return square(riser, map(spot), sheet) / scale / 12;
  }
  // Two pages of one set at one drawing scale, each scaled by its own measured length a few percent apart: the spot on
  // the page still lines up, so measure the leg on the closet's own plan at its own scale (blind test 6 job 01: the roof
  // and level 6 plans, both snapped to 1" = 40'-0", measured 7% apart and never stacked, so C-R-03 lost its level 6 leg).
  for (const other of alike) {
    const map = pageMap(sheet, other);
    const spot = map ? closetPointOn(host, end, other) : null;
    const otherScale = planScaleOf(other);
    if (map && spot && otherScale) return square(map(riser), spot, other) / otherScale / 12;
  }
  return others.some((other) => closetPointOn(host, end, other)) ? null : 0;
}

/** Every Sheet of the job, one list for each `sections`: what is worked out from the Sheets is kept by that list. */
const sheetLists = new WeakMap<Host["sections"], readonly Sheet[]>();
function sheetsIn(host: Host): readonly Sheet[] {
  let sheets = sheetLists.get(host.sections);
  if (!sheets) sheetLists.set(host.sections, (sheets = host.sections.flatMap((section) => section.sheets)));
  return sheets;
}

type SpotMap = ((point: Point) => Point) | null;
/** How two plans line up, kept for each list of Sheets: every Device far from its closet asks the same few pairs. */
const linedUpPairs = new WeakMap<readonly Sheet[], WeakMap<Sheet, WeakMap<Sheet, { readonly map: SpotMap }>>>();
function linedUp(sheets: readonly Sheet[], from: Sheet, to: Sheet): SpotMap {
  let pairs = linedUpPairs.get(sheets);
  if (!pairs) linedUpPairs.set(sheets, (pairs = new WeakMap()));
  let ends = pairs.get(from);
  if (!ends) pairs.set(from, (ends = new WeakMap()));
  let kept = ends.get(to);
  if (!kept) ends.set(to, (kept = { map: pinnedMap(sheets, from, to, alikePageMap(sheets)) }));
  return kept.map;
}

/** True when another Sheet cuts a part of this Sheet's page that this one leaves out: the page holds several plans. */
function partOfPage(sheets: readonly Sheet[], sheet: Sheet): boolean {
  const mine = sheet.viewport.underlay;
  return !!mine && sheets.some((other) => other.id !== sheet.id && !!other.viewport.underlay && twoDrawingsOfOnePage(mine, other.viewport.underlay));
}

/** The Sheet's wing, else the "Area B" or "Wing 2" its name gives (a letter, as "Wing 1" may name a floor); blank when neither says. */
function wingOf(sheet: Sheet): string {
  const typed = (sheet.wing ?? "").trim().toLowerCase();
  if (typed) return typed;
  const named = /\b(area|wing)\s+([a-z])\b/i.exec(sheet.name ?? "");
  return named ? `${named[1]} ${named[2]}`.toLowerCase() : "";
}

/** Two Sheets whose pages may line up spot for spot: both whole-page plans or both parts of a page, of one wing. */
function pagesAlike(sheets: readonly Sheet[], one: Sheet, other: Sheet): boolean {
  if (partOfPage(sheets, one) !== partOfPage(sheets, other)) return false;
  const a = wingOf(one);
  const b = wingOf(other);
  return !a || !b || a === b;
}

/**
 * The page match a pin chain may take: only between pages laid out alike (pagesAlike), so two area plans of one floor
 * never stack on each other's floors by page size alone. Washington Irving (blind test 8 job 02, KAL-612 fixes 138):
 * the second floor Area A page matched the first floor Area B page by size and scale, so the pin from first floor Area A
 * to Area B never counted and the run to the MDF measured 24.9 ft where the pins give about 71 ft.
 */
function alikePageMap(sheets: readonly Sheet[]): (one: Sheet, other: Sheet) => ((point: Point) => Point) | null {
  return (one, other) => (pagesAlike(sheets, one, other) && shownAlike(one, other) ? pageMap(one, other) : null);
}

/** The share of its page a plan shows: its crop's area over the page's, or 1 with no crop. */
function shownShare(sheet: Sheet): number {
  const underlay = sheet.viewport.underlay;
  if (!underlay?.clip || underlay.source.width <= 0 || underlay.source.height <= 0) return 1;
  const { x0, y0, x1, y1 } = underlay.clip;
  return Math.max(0, ((x1 - x0) * (y1 - y0)) / (underlay.source.width * underlay.source.height));
}

/**
 * Two plans that show near the same share of their pages (the smaller at least two thirds of the larger): pages of one
 * set laid out alike. Washington Irving's Area A plans (blind test 8 job 02) each keep 47 to 51% of their pages, cut the
 * same way floor to floor; a plan cut to a third of a page does not line up with a whole page by chance (KAL-612 fixes 138).
 */
function shownAlike(one: Sheet, other: Sheet): boolean {
  const a = shownShare(one);
  const b = shownShare(other);
  return Math.min(a, b) >= (2 / 3) * Math.max(a, b);
}

/** How Plot measures a home run to a closet on another floor: the drawn part, the feet typed off the Page, the riser
 * and the leg on the closet's floor, each once. closetFloorFt is null when no plan places the riser on the closet's
 * floor (line the plans up, or type the leg off the Page). Null for a run to a closet on its own floor. */
export type HomeRunParts = { readonly closet: string; readonly drawnFt: number; readonly beyondFt: number; readonly riserFt: number; readonly closetFloorFt: number | null; readonly totalFt: number };

export function homeRunParts(host: Host, sheet: Sheet, route: Pathway): HomeRunParts | null {
  const scale = planScaleOf(sheet);
  const end = route.kind === "homeRun" ? closetOfLabel(host, route.toLabel, sheet) : null;
  if (!scale || !end || route.points.length < 2) return null;
  const riserFt = riseFeet(host, sheet, end);
  if (!riserFt) return null;
  const beyondFt = beyondFtOf(sheet.pathways ?? [], route);
  const closetFloorFt = beyondFt ? 0 : closetFloorLeg(host, sheet, route.points.at(-1)!, end);
  const drawnFt = polylineLengthIn(route.points) / scale / 12;
  const r = (feet: number) => Math.round(feet * 10) / 10;
  return { closet: end.name, drawnFt: r(drawnFt), beyondFt, riserFt: r(riserFt), closetFloorFt: closetFloorFt === null ? null : r(closetFloorFt), totalFt: r(drawnFt + beyondFt + riserFt + (closetFloorFt ?? 0)) };
}

/**
 * Two plans cut from one page of one file, side by side (Community School 35, blind test set 7 job 02: page 6 draws the
 * community wing's basement and first floor next to each other): two drawings, not two floors stacked on the page. True
 * when both Sheets show the same page and their cuts share no part of it. One floor plan placed for two floors (a typical
 * floor) shows the same cut on both, so it still stacks.
 */
function twoDrawingsOfOnePage(a: NonNullable<Sheet["viewport"]["underlay"]>, b: NonNullable<Sheet["viewport"]["underlay"]>): boolean {
  if (!sameUnderlaySource(a.source, b.source) || a.source.page !== b.source.page || !a.clip || !b.clip) return false;
  return a.clip.x1 <= b.clip.x0 || b.clip.x1 <= a.clip.x0 || a.clip.y1 <= b.clip.y0 || b.clip.y1 <= a.clip.y0;
}

/**
 * The same spot on another page of one size, one building, drawn at near one real scale (within a tenth): a point on
 * `one` mapped onto `other` by page units. Null for pages of another size, or an enlarged plan (twice the scale).
 */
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

function viaStack(host: Host, sheet: Sheet, scale: number, at: Point, landing: Closet): Option | null {
  const mine = sheet.viewport.underlay?.placement;
  if (!mine || (sheet.building ?? "").trim().toLowerCase() !== (landing.building ?? "").trim().toLowerCase()) return null;
  const sheets = sheetsIn(host);
  const sameFloor = sheet.buildingFloor === landing.buildingFloor;
  for (const other of sheets) {
    const theirs = other.viewport.underlay?.placement;
    const otherScale = planScaleOf(other);
    if (other.id === sheet.id || !theirs || !otherScale || other.buildingFloor !== landing.buildingFloor) continue;
    // His pin first: it beats a page that only looks like it stacks (St. Joseph High School, blind test set 7 job 04).
    const pinned = linedUp(sheets, other, sheet);
    // Two plans of one floor sit side by side, not stacked: a closet on this floor's other plan keeps the blank length
    // until he types the backbone's length (bughunt 17 ruling), or lines the two plans up (KAL-612 fixes 114: St. Joseph's
    // lower floor B lined up with lower floor A at the gas meter printed blank lengths).
    if (sameFloor && !pinned) continue;
    const map = pinned ?? (other.buildingFloor === sheet.buildingFloor ? null : stackMap(sheet, other));
    const found = map ? closetPointOn(host, landing, other) : null;
    if (!map || !found) continue;
    const spot = map(found);
    if (sameFloor) return { feet: square(at, spot, sheet) / scale / 12, words: `Estimate: no route drawn, across to ${landing.name}` };
    const floors = floorsApart(sheet.buildingFloor, landing.buildingFloor, jobFloors(host));
    const way = landing.buildingFloor > sheet.buildingFloor ? "up" : "down";
    const count = floors === 0.5 ? "half a floor" : `${floors} floor${floors === 1 ? "" : "s"}`;
    return { feet: square(at, spot, sheet) / scale / 12 + floors * floorToFloorOf(host), words: `Estimate: no route drawn, ${way} ${count} to ${landing.name}` };
  }
  return null;
}

/**
 * The estimate's own feet, before slack and before rounding to 5 ft steps: what the closet pick holds to the 295 ft
 * limit once it adds the job's slack (closet-homes.ts reachHome, #657). Null as estimatedRouteFeet.
 */
export function estimatedRouteRawFeet(host: Host, device: Device, landing: Closet | null): number | null {
  const at = device.placement;
  if (at.kind !== "placed" || !landing) return null;
  const onSheet = sheetById(host, at.sheetId);
  const sheet = onSheet ? sheetAtSpot(onSheet, at) : undefined;
  const scale = sheet ? planScaleOf(sheet) : null;
  if (!sheet || !scale) return null;
  return bestGuess(host, sheet, scale, { xIn: at.xIn, yIn: at.yIn }, landing)?.feet ?? null;
}

/** The estimate for a cable with no drawn route, or null when the Sheet shows no closet and no home run. */
export function estimatedRouteFeet(host: Host, device: Device, landing: Closet | null): RouteFeet | null {
  const at = device.placement;
  if (at.kind !== "placed" || !landing) return null;
  const onSheet = sheetById(host, at.sheetId);
  const sheet = onSheet ? sheetAtSpot(onSheet, at) : undefined;
  const scale = sheet ? planScaleOf(sheet) : null;
  if (!sheet || !scale) return null;
  const point = { xIn: at.xIn, yIn: at.yIn };
  const best = bestGuess(host, sheet, scale, point, landing);
  return best ? { feet: estimateFeet(best.feet), pathway: best.words, estimated: true } : null;
}

/**
 * The climb a Device-to-Device estimate adds past this end's ceiling drop, which rides in the job's allowance. With no
 * ceiling height, the rise between the two mount heights, as before. With one, the cable goes up to the higher of the
 * ceiling and the two mounts and back down: a camera at 18 ft on a radio at 28 ft under a 12 ft ceiling still climbs
 * 10 ft (Codex on PR 663), and two Devices at 8 ft under 10 ft each drop 2 ft.
 */
function farEndRiseFt(host: Host, a: number | null, b: number | null, homeHeight: string, ownHeight: string): number {
  const ceiling = ceilingOf(host);
  if (ceiling === null) return a !== null && b !== null ? Math.abs(a - b) / 12 : 0;
  if (a === null || b === null || a <= 0 || b <= 0) return ceilingDropFt(host, homeHeight);
  const top = Math.max(ceiling, a / 12, b / 12);
  return Math.max(0, top - a / 12 + top - b / 12 - ceilingDropFt(host, ownHeight));
}

/** Every plan Sheet's floor, so the roof counts one floor over the job's top floor (bughunt 23). */
function jobFloors(host: { readonly sections: readonly { readonly sheets: readonly Sheet[] }[] }): number[] {
  return host.sections.flatMap((section) => section.sheets.map((sheet) => sheet.buildingFloor));
}

/**
 * A cable whose home is a Device out on the plan (homeDeviceOf, Camden gap 6): a home run drawn to that
 * Device's tag ("--to SOL-1-01") measures along the run; else square across the plan from Device to
 * Device, plus the rise between their mount heights, as an estimate. Null when the two are on different
 * Sheets or the plan has no scale.
 */
export function deviceHomeFeet(host: Host, device: Device, home: Device): RouteFeet | null {
  const at = device.placement;
  const there = home.placement;
  if (at.kind !== "placed" || there.kind !== "placed" || at.sheetId !== there.sheetId) return null;
  const sheet = sheetById(host, at.sheetId);
  const scale = sheet ? planScaleOf(sheet) : null;
  if (!sheet || !scale) return null;
  const tag = squash(home.name);
  const drawn = (sheet.pathways ?? []).find((item) => item.kind === "homeRun" && item.points.length > 1 && squash(item.toLabel ?? "") === tag && item.deviceIds.includes(device.id));
  // The job's allowances ride on it as on a run to a closet (#649), added before rounding.
  if (drawn) return { feet: Math.max(0, total(host, routeLengthIn(drawn.points, { xIn: at.xIn, yIn: at.yIn }) / scale / 12 + rawRunAllowanceFt(host, deviceField(device, "mountHeight")))), pathway: `Home run to ${home.name}`, estimated: false };
  const center = (p: { xIn: number; yIn: number; widthIn: number; heightIn: number }): Point => ({ xIn: p.xIn + p.widthIn / 2, yIn: p.yIn + p.heightIn / 2 });
  const across = square(center(at), center(there), sheet) / scale / 12;
  const a = parseHeightIn(deviceField(device, "mountHeight"));
  const b = parseHeightIn(deviceField(home, "mountHeight"));
  // With a ceiling height set the cable goes up and over: this end's drop rides in the job's allowance, the far
  // end's is added here (#649). With none, the rise between the two mount heights, as before.
  const rise = farEndRiseFt(host, a, b, deviceField(home, "mountHeight"), deviceField(device, "mountHeight"));
  return { feet: withJobAllowance(host, device, estimateFeet(across + rise), true), pathway: `Estimate: to ${home.name}`, estimated: true };
}

/**
 * The plans to pin with `sheet line-up` so Plot can measure a home run's leg on its closet's floor (KAL-612 fixes 136,
 * blind test 8 job 02: Washington Irving's sub-basement Area B runs to IDF 1 on the ground floor's Area A plan, and the
 * area plans, cut from pages of two layouts, never stack). `closetPlan` shows the closet; `via` is the closet floor's
 * plan of the run's own wing or area, when that is another Sheet: pin the run's plan to it, and it to the closet's plan,
 * and the pins chain. Null when the leg already measures, or no plan on that floor shows the closet.
 */
export function closetFloorLineUp(host: Host, sheet: Sheet, route: Pathway): { readonly closetPlan: Sheet; readonly via?: Sheet; readonly viaStacks?: true } | null {
  const parts = homeRunParts(host, sheet, route);
  if (!parts || parts.closetFloorFt !== null) return null;
  const end = closetOfLabel(host, route.toLabel, sheet);
  if (!end) return null;
  const sheets = sheetsIn(host).filter((other) => other.id !== sheet.id && other.buildingFloor === end.buildingFloor);
  const closetPlan = sheets.find((other) => closetPointOn(host, end, other));
  if (!closetPlan) return null;
  const wing = wingOf(sheet);
  const via = wing && wingOf(closetPlan) !== wing ? sheets.find((other) => other.viewport.underlay && wingOf(other) === wing) : undefined;
  // The run's plan already lines up with its own area's plan on the closet's floor, page for page (KAL-612 fixes 138):
  // one pin, from that plan to the closet's, does it.
  const all = sheetsIn(host);
  const viaStacks = via && alikePageMap(all)(sheet, via) ? { viaStacks: true as const } : {};
  return { closetPlan, ...(via ? { via } : {}), ...viaStacks };
}

/** The `sheet line-up` steps closetFloorLineUp names, in words for a note or a hint. Null when none are needed. */
export function closetFloorLineUpWords(host: Host, sheet: Sheet, route: Pathway, job: string): string | null {
  const plans = closetFloorLineUp(host, sheet, route);
  if (!plans) return null;
  const end = closetOfLabel(host, route.toLabel, sheet);
  const name = (one: Sheet) => drawingNumber(one.id);
  const quoted = /\s/.test(job) ? `"${job}"` : job;
  const step = (from: Sheet, to: Sheet) => `plot sheet line-up ${quoted} ${name(from)} --at x,y --to ${name(to)} --to-at x,y`;
  const closet = end?.name ?? "the closet";
  if (!plans.via) return `Pin ${name(sheet)} to ${name(plans.closetPlan)}, ${closet}'s plan, at a spot both show, such as a stair corner: ${step(sheet, plans.closetPlan)}.`;
  if (plans.viaStacks) return `Pin ${name(plans.via)} to ${name(plans.closetPlan)}, ${closet}'s plan, where the two areas meet: ${step(plans.via, plans.closetPlan)}. ${name(sheet)} already lines up with ${name(plans.via)} on the page.`;
  const viaPinned = !!plans.via.lineUp;
  const second = viaPinned ? "" : `, then ${step(plans.via, plans.closetPlan)}`;
  const area = wingOf(sheet).replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
  return `Pin ${name(sheet)} to ${name(plans.via)}, the ${area} plan on ${closet}'s floor, at a spot both show, such as a stair corner${viaPinned ? "" : `, and ${name(plans.via)} to ${name(plans.closetPlan)}, ${closet}'s plan, where the two areas meet`}: ${step(sheet, plans.via)}${second}.`;
}

/**
 * Home runs to a closet on another floor whose leg on the closet's floor Plot can't place (closetFloorFt null), so their
 * length counts no leg there: a hint for `job check`, with the line-up step for the first (KAL-612 fixes 136, set 8 job 02).
 * Null when every such run measures, or carries feet typed off the Page.
 */
export function closetFloorLegHint(host: Host, job: string): { readonly runs: string[]; readonly hint: string } | null {
  const found: { run: string; words: string | null }[] = [];
  for (const sheet of sheetsIn(host)) {
    (sheet.pathways ?? []).forEach((route, index) => {
      if (homeRunParts(host, sheet, route)?.closetFloorFt !== null) return;
      found.push({ run: `${drawingNumber(sheet.id)}/${index + 1}`, words: closetFloorLineUpWords(host, sheet, route, job) });
    });
  }
  if (found.length === 0) return null;
  const runs = found.map((one) => one.run);
  const lead = found.length === 1 ? `Home run ${runs[0]} counts` : `${found.length} home runs (${runs.join(", ")}) count`;
  const step = found.find((one) => one.words)?.words;
  return { runs, hint: `${lead} no feet on the closet's floor: Plot can't find where the riser lands there, so the cable reads short. Line the plans up, or type that leg with plot pathway edit --beyond.${step ? ` ${step}` : ""}` };
}
