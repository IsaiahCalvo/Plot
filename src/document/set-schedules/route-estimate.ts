import { floorsApart } from "../floor-label.ts";
import { closetPlanOf } from "../closets.ts";
import { deviceField, type Device } from "../device.ts";
import { parseHeightIn } from "../systems/clock-heights.ts";
import type { Point } from "../geom.ts";
import { closetSpotOn, closetsOf, equipmentOf, type Closet } from "../links/types.ts";
import { nearestOnPolyline, planScaleOf, roundCableFeet, roundingOf, routeLengthIn, SLACK_FT, type Pathway } from "../pathways.ts";
import { viewportBoxInches, type Sheet } from "../sheet.ts";
import { sameUnderlaySource, underlayToViewport, viewportToUnderlay } from "../scale.ts";
import type { SetScheduleHost } from "./table.ts";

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
export const FLOOR_TO_FLOOR_FT = 14;

export type RouteFeet = {
  /** Feet with slack, rounded the job's way, or null when nothing measures it. */
  readonly feet: number | null;
  readonly pathway: string;
  readonly estimated: boolean;
};

type Host = SetScheduleHost;

const squash = (text: string): string => text.toLowerCase().replace(/[\s_-]+/g, "");

/** Whether a home run's "to" words name this closet: "IDF 1", "IDF-1", "MDF (120)". */
export function namesCloset(label: string | undefined, closet: Pick<Closet, "name" | "room">): boolean {
  const words = squash(label ?? "");
  if (!words) return false;
  const name = squash(closet.name);
  return words === name || words === squash(`${closet.name} (${closet.room})`) || words.replace(/\(.*\)$/, "") === name;
}

/** The closet a home run's words name, or null. */
export function closetOfLabel(host: Host, label: string | undefined): Closet | null {
  return closetsOf(host).find((closet) => namesCloset(label, closet)) ?? null;
}

function sheetById(host: Host, id: string): Sheet | null {
  for (const section of host.sections) {
    const sheet = section.sheets.find((item) => item.id === id);
    if (sheet) return sheet;
  }
  return null;
}

/** Where the closet sits on this Sheet, Viewport inches, or null when the Sheet does not show it. */
export function closetPointOn(host: Host, closet: Closet, sheet: Sheet): Point | null {
  const spot = closetSpotOn(closet, sheet.id);
  if (spot) {
    const shape = sheet.shapes.find((item) => item.id === spot.shapeId);
    if (shape?.geom.kind === "text") return { xIn: shape.geom.origin.xIn + shape.geom.widthIn / 2, yIn: shape.geom.origin.yIn + shape.geom.heightIn / 2 };
  }
  const run = (sheet.pathways ?? []).find((item) => item.kind === "homeRun" && item.points.length > 1 && namesCloset(item.toLabel, closet));
  if (run) return run.points.at(-1)!;
  for (const record of equipmentOf(host)) {
    if (record.closetId !== closet.id || !record.deviceId) continue;
    const device = host.devices.find((item) => item.id === record.deviceId);
    const at = device?.placement;
    if (at?.kind === "placed" && at.sheetId === sheet.id) return { xIn: at.xIn, yIn: at.yIn };
  }
  return onSamePlan(host, closet, sheet);
}

/**
 * One floor split over several Sheets (sheet plan --at/--crop, South Amboy 6: B01-B03): the closet's tag on
 * B01 is where it is on B02 too, off B02's frame, since both show the same page of the same PDF at the same
 * scale. Its spot on the page carries over, so B02 and B03's cables measure to it.
 */
function onSamePlan(host: Host, closet: Closet, sheet: Sheet): Point | null {
  const here = sheet.viewport.underlay;
  const spot = closet.spot;
  if (!here || !spot || spot.sheetId === sheet.id) return null;
  const there = sheetById(host, spot.sheetId);
  const plan = there?.viewport.underlay;
  // Two floors drawn from one page are two floors: only a Sheet of the same floor shares the spot.
  if (!there || there.buildingFloor !== sheet.buildingFloor || (there.building ?? "") !== (sheet.building ?? "")) return null;
  if (!plan || !sameUnderlaySource(plan.source, here.source) || plan.source.page !== here.source.page) return null;
  const sameScale = Math.abs(plan.placement.widthIn - here.placement.widthIn) <= here.placement.widthIn * 1e-6;
  if (!sameScale) return null;
  const shape = there.shapes.find((item) => item.id === spot.shapeId);
  if (shape?.geom.kind !== "text") return null;
  const at = { xIn: shape.geom.origin.xIn + shape.geom.widthIn / 2, yIn: shape.geom.origin.yIn + shape.geom.heightIn / 2 };
  const mapped = underlayToViewport(viewportToUnderlay(at, plan.placement), here.placement);
  // The tag lands off this Sheet's frame, where the rest of the floor goes. On the frame it would show here,
  // so a Sheet that shows the same spot without the tag is another drawing reusing the page (bughunt 17).
  // A page slid to another spot is the same floor cut again, and cuts overlap: South Amboy's MDF shows on
  // B01, B02 and B03 with its tag on B01 only (Nov 9 audit), so its spot stands on the other two.
  const slid = Math.abs(plan.placement.xIn - here.placement.xIn) > 0.1 || Math.abs(plan.placement.yIn - here.placement.yIn) > 0.1;
  if (slid) return mapped;
  const view = viewportBoxInches(sheet);
  const onFrame = mapped.xIn >= 0 && mapped.yIn >= 0 && mapped.xIn <= view.w && mapped.yIn <= view.h;
  return onFrame ? null : mapped;
}

const square = (a: Point, b: Point): number => Math.abs(a.xIn - b.xIn) + Math.abs(a.yIn - b.yIn);

/** Real feet from one closet to another: the backbone length he typed, else measured on a plan that shows both, else stacked floors; null when nothing measures it. */
export function backboneFeet(host: Host, from: Closet, to: Closet): number | null {
  if (from.id === to.id) return 0;
  // The length he typed on the backbone between them wins: he measured it (bughunt 17).
  const typed = closetPlanOf(host as never).backbones.find((item) => item.lengthFt && ((item.fromClosetId === from.id && item.toClosetId === to.id) || (item.fromClosetId === to.id && item.toClosetId === from.id)));
  if (typed?.lengthFt) return typed.lengthFt;
  for (const section of host.sections) {
    for (const sheet of section.sheets) {
      const scale = planScaleOf(sheet);
      const a = scale ? closetPointOn(host, from, sheet) : null;
      const b = a ? closetPointOn(host, to, sheet) : null;
      if (a && b && scale) return square(a, b) / scale / 12;
    }
  }
  const sameBuilding = (from.building ?? "").trim().toLowerCase() === (to.building ?? "").trim().toLowerCase();
  if (sameBuilding && from.buildingFloor !== to.buildingFloor) return floorsApart(from.buildingFloor, to.buildingFloor, jobFloors(host)) * FLOOR_TO_FLOOR_FT;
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
  return floorsApart(sheet.buildingFloor, end.buildingFloor, jobFloors(host)) * FLOOR_TO_FLOOR_FT;
}

/** ", down 1 floor" when the run rides the riser to its closet's floor. */
function riseWords(sheet: Sheet, end: Closet, feet: number): string {
  if (feet === 0) return "";
  const floors = Math.round((feet / FLOOR_TO_FLOOR_FT) * 2) / 2;
  const count = floors === 0.5 ? "half a floor" : `${floors} floor${floors === 1 ? "" : "s"}`;
  return `, ${end.buildingFloor > sheet.buildingFloor ? "up" : "down"} ${count}`;
}

const total = (host: Host, feet: number): number => roundCableFeet(feet + SLACK_FT, roundingOf(host));

/**
 * One cable on a backbone: the length typed on it, else the leg Plot measures between its closets (as a door
 * cable riding it counts that leg) with slack, rounded the job's way. Null when nothing measures it (bughunt 36).
 */
export function backboneCableFeet(host: Host, line: { readonly fromClosetId: string; readonly toClosetId: string; readonly lengthFt?: number }): number | null {
  if (line.lengthFt !== undefined) return line.lengthFt;
  const closets = closetsOf(host);
  const from = closets.find((closet) => closet.id === line.fromClosetId);
  const to = closets.find((closet) => closet.id === line.toClosetId);
  const leg = from && to ? backboneFeet(host, from, to) : null;
  return leg === null ? null : total(host, leg);
}

/** An estimate claims no foot: with slack, up to the next 5 ft; a tenth of a foot over stays (a plan read off a PDF). */
export const ESTIMATE_STEP_FT = 5;
export function estimateFeet(feet: number): number {
  return Math.max(ESTIMATE_STEP_FT, Math.ceil((feet + SLACK_FT - 0.1) / ESTIMATE_STEP_FT) * ESTIMATE_STEP_FT);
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
  const sheet = sheetById(host, at.sheetId);
  const route = sheet?.pathways?.find((item) => item.id === pathwayId);
  const scale = sheet ? planScaleOf(sheet) : null;
  if (!sheet || !route || !scale) return null;
  const end = route.kind === "homeRun" ? closetOfLabel(host, route.toLabel) : null;
  const leg = end && landing ? backboneFeet(host, end, landing) : 0;
  const rise = end ? riseFeet(host, sheet, end) : 0;
  const feet = routeLengthIn(route.points, at) / scale / 12 + rise;
  const riser = end ? riseWords(sheet, end, rise) : "";
  // A leg nothing measures (two closets no plan shows together) keeps the drawn part, and says so.
  if (leg === null) return { feet: total(host, feet), pathway: `${label}${riser}${backboneWords(end, landing)} (not counted)`, estimated: false };
  return { feet: total(host, feet + leg), pathway: `${label}${riser}${backboneWords(end, landing)}`, estimated: false };
}

type Option = { readonly feet: number; readonly words: string };

type Run = { readonly run: Pathway; readonly end: Closet; readonly off: number };

/** The Sheet's home runs that name a closet, nearest the Device first. */
function homeRunsNear(host: Host, sheet: Sheet, at: Point): Run[] {
  return (sheet.pathways ?? [])
    .filter((item): item is Pathway => item.kind === "homeRun" && item.points.length > 1)
    .flatMap((run) => {
      const end = closetOfLabel(host, run.toLabel);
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
  return { feet: routeLengthIn(pick.run.points, at) / scale / 12 + rise + leg, words: `Estimate: home run to ${pick.end.name}${riseWords(sheet, pick.end, rise)}${backboneWords(pick.end, landing)}` };
}

/** Square across to the nearest closet the Sheet shows, then on by backbone. */
function viaNearestCloset(host: Host, sheet: Sheet, scale: number, at: Point, landing: Closet): Option | null {
  const shown = closetsOf(host)
    .flatMap((closet) => {
      const spot = closetPointOn(host, closet, sheet);
      const leg = spot ? backboneFeet(host, closet, landing) : null;
      return spot && leg !== null ? [{ closet, feet: square(at, spot) / scale / 12 + leg }] : [];
    })
    .sort((a, b) => a.feet - b.feet)[0];
  return shown ? { feet: shown.feet, words: `Estimate: no route drawn${backboneWords(shown.closet, landing)}` } : null;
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
  const spot = closetPointOn(host, landing, sheet);
  if (spot) return { feet: square(at, spot) / scale / 12, words: "Estimate: no route drawn" };
  return along(host, sheet, runs[0], scale, at, landing) ?? viaNearestCloset(host, sheet, scale, at, landing) ?? viaStack(host, sheet, scale, at, landing);
}

const near = (a: number, b: number, tolerance: number): boolean => Math.abs(a - b) <= tolerance;

/**
 * A floor with no closet of its own (bughunt 22: floors 2, 4 and 6 of a mid-rise, its garage, its
 * roof; made by Claude, Isaiah may overrule): where another floor's plan of the same building is
 * placed the same way at the same scale, the floors stack, so the landing closet's tag there marks
 * the riser's spot on this plan too. Square across to that spot, then 14 ft a floor up or down.
 */
function viaStack(host: Host, sheet: Sheet, scale: number, at: Point, landing: Closet): Option | null {
  const mine = sheet.viewport.underlay?.placement;
  // Two plans of one floor sit side by side, not stacked: a closet on this floor's other plan keeps the
  // blank length until he types the backbone's length (bughunt 17 ruling), not "down 0 floors".
  if (sheet.buildingFloor === landing.buildingFloor) return null;
  if (!mine || (sheet.building ?? "").trim().toLowerCase() !== (landing.building ?? "").trim().toLowerCase()) return null;
  for (const other of host.sections.flatMap((section) => section.sheets)) {
    const theirs = other.viewport.underlay?.placement;
    const otherScale = planScaleOf(other);
    // Two plans of one floor (a store and its warehouse) are side by side, not stacked.
    if (other.id === sheet.id || !theirs || !otherScale || other.buildingFloor !== landing.buildingFloor || other.buildingFloor === sheet.buildingFloor) continue;
    if (!near(otherScale, scale, scale * 0.01) || !near(theirs.xIn, mine.xIn, 0.1) || !near(theirs.yIn, mine.yIn, 0.1) || !near(theirs.widthIn, mine.widthIn, 0.1)) continue;
    const spot = closetPointOn(host, landing, other);
    if (!spot) continue;
    const floors = floorsApart(sheet.buildingFloor, landing.buildingFloor, jobFloors(host));
    const way = landing.buildingFloor > sheet.buildingFloor ? "up" : "down";
    const count = floors === 0.5 ? "half a floor" : `${floors} floor${floors === 1 ? "" : "s"}`;
    return { feet: square(at, spot) / scale / 12 + floors * FLOOR_TO_FLOOR_FT, words: `Estimate: no route drawn, ${way} ${count} to ${landing.name}` };
  }
  return null;
}

/** The estimate for a cable with no drawn route, or null when the Sheet shows no closet and no home run. */
export function estimatedRouteFeet(host: Host, device: Device, landing: Closet | null): RouteFeet | null {
  const at = device.placement;
  if (at.kind !== "placed" || !landing) return null;
  const sheet = sheetById(host, at.sheetId);
  const scale = sheet ? planScaleOf(sheet) : null;
  if (!sheet || !scale) return null;
  const point = { xIn: at.xIn, yIn: at.yIn };
  const best = bestGuess(host, sheet, scale, point, landing);
  return best ? { feet: estimateFeet(best.feet), pathway: best.words, estimated: true } : null;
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
  if (drawn) return { feet: total(host, routeLengthIn(drawn.points, { xIn: at.xIn, yIn: at.yIn }) / scale / 12), pathway: `Home run to ${home.name}`, estimated: false };
  const center = (p: { xIn: number; yIn: number; widthIn: number; heightIn: number }): Point => ({ xIn: p.xIn + p.widthIn / 2, yIn: p.yIn + p.heightIn / 2 });
  const across = square(center(at), center(there)) / scale / 12;
  const a = parseHeightIn(deviceField(device, "mountHeight"));
  const b = parseHeightIn(deviceField(home, "mountHeight"));
  const rise = a !== null && b !== null ? Math.abs(a - b) / 12 : 0;
  return { feet: estimateFeet(across + rise), pathway: `Estimate: to ${home.name}`, estimated: true };
}
