import { deviceHome, type HomeHost } from "./closet-homes.ts";
import { closetPlanOf } from "./closets.ts";
import type { Device } from "./device.ts";
import type { PathwayAction } from "./pathway-actions.ts";
import { closetSpotOn, type Closet as LinkCloset } from "./links/types.ts";
import { DEFAULT_CLOSET, LINK_REACH_IN, type Pathway } from "./pathways.ts";
import type { Sheet } from "./sheet.ts";

/**
 * The closet a home run ends at, by name: the home closet most of its
 * Devices run to (the riser's `deviceHome`), else the main closet. A job with
 * no closets yet keeps the stock "IDF-1".
 */
export function homeRunCloset(host: HomeHost, deviceIds: readonly string[]): string {
  const plan = closetPlanOf(host);
  if (plan.closets.length === 0) return DEFAULT_CLOSET;
  const counts = new Map<string, number>();
  for (const id of deviceIds) {
    const device = (host.devices as readonly Device[]).find((item) => item.id === id);
    const home = device ? deviceHome(host, device) : null;
    if (home) counts.set(home.closet.name, (counts.get(home.closet.name) ?? 0) + 1);
  }
  let best = "";
  let most = 0;
  // Ties go to the first Device's closet: Map keeps the order they were met.
  for (const [name, count] of counts) {
    if (count > most) [best, most] = [name, count];
  }
  if (best) return best;
  const main = plan.closets.find((closet) => closet.id === plan.mainId) ?? plan.closets[0]!;
  return main.name;
}

/** Whether this action leaves a home run that should be told its closet. */
function needsCloset(action: PathwayAction, before: Pathway | undefined): boolean {
  if (action.type === "drawPathway") return action.kind === "homeRun" && !action.toLabel?.trim();
  return action.patch.kind === "homeRun" && before?.kind !== "homeRun" && action.patch.toLabel === undefined;
}

/**
 * The closet whose tag a home run ends on, by name. The run said "TO IDF 1", its camera's home, with
 * its end on the MDF's own tag, and the Cable Schedule took the cable to IDF 1 (KAL-972).
 */
function closetAtEnd(host: HomeHost, sheet: Sheet, run: Pathway): string | null {
  const end = run.points.at(-1)!;
  const raws = (host as { readonly closets?: readonly LinkCloset[] }).closets ?? [];
  for (const closet of closetPlanOf(host).closets) {
    const raw = raws.find((item) => item.id === closet.id);
    const spot = raw && closetSpotOn(raw, sheet.id);
    const geom = spot && sheet.shapes.find((shape) => shape.id === spot.shapeId)?.geom;
    if (!geom || (geom.kind !== "text" && geom.kind !== "callout")) continue;
    const { origin, widthIn, heightIn } = geom;
    const out = Math.max(origin.xIn - end.xIn, end.xIn - origin.xIn - widthIn, origin.yIn - end.yIn, end.yIn - origin.yIn - heightIn);
    const tip = geom.kind === "callout" ? Math.hypot(geom.tip.xIn - end.xIn, geom.tip.yIn - end.yIn) : Infinity;
    if (Math.min(out, tip) <= LINK_REACH_IN) return closet.name;
  }
  return null;
}

/** Whether this edit put the run's closet end somewhere new. */
function movedEnd(action: PathwayAction, before: Pathway | undefined): boolean {
  if (action.type !== "editPathway" || action.patch.toLabel !== undefined || !action.patch.points || before?.kind !== "homeRun") return false;
  const was = before.points.at(-1)!;
  const now = action.patch.points.at(-1);
  return !!now && (now.xIn !== was.xIn || now.yIn !== was.yIn);
}

/**
 * A home run drawn (or switched to) with no closet typed gets its Devices'
 * home closet, so it never says IDF-1 on a job whose closets are MDF and IDF 2.
 * An end put on a closet's tag, drawn or dragged there, goes to that closet.
 */
export function withHomeRunCloset(host: HomeHost, before: Sheet, after: Sheet, action: PathwayAction): Sheet {
  const id = action.type === "drawPathway" ? action.id : action.pathwayId;
  const old = (before.pathways ?? []).find((item) => item.id === id);
  const moved = movedEnd(action, old);
  if (!moved && !needsCloset(action, old)) return after;
  const pathways = after.pathways ?? [];
  // A draw with no id gets a fresh one: it is the last Pathway on the Sheet.
  const target = id ? pathways.find((item) => item.id === id) : pathways.at(-1);
  if (!target || target.kind !== "homeRun" || (target.toLabel && !moved)) return after;
  const toLabel = closetAtEnd(host, after, target) ?? (moved ? target.toLabel : homeRunCloset(host, target.deviceIds));
  if (toLabel === target.toLabel) return after;
  return { ...after, pathways: pathways.map((item) => (item === target ? { ...item, toLabel } : item)) };
}
