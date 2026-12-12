import { deviceHome, type HomeHost } from "./closet-homes.ts";
import { closetPlanOf } from "./closets.ts";
import type { Device } from "./device.ts";
import type { PathwayAction } from "./pathway-actions.ts";
import { DEFAULT_CLOSET, type Pathway } from "./pathways.ts";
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
 * A home run drawn (or switched to) with no closet typed gets its Devices'
 * home closet, so it never says IDF-1 on a job whose closets are MDF and IDF 2.
 */
export function withHomeRunCloset(host: HomeHost, before: Sheet, after: Sheet, action: PathwayAction): Sheet {
  const id = action.type === "drawPathway" ? action.id : action.pathwayId;
  const old = (before.pathways ?? []).find((item) => item.id === id);
  if (!needsCloset(action, old)) return after;
  const pathways = after.pathways ?? [];
  // A draw with no id gets a fresh one: it is the last Pathway on the Sheet.
  const target = id ? pathways.find((item) => item.id === id) : pathways.at(-1);
  if (!target || target.kind !== "homeRun" || target.toLabel) return after;
  const toLabel = homeRunCloset(host, target.deviceIds);
  return { ...after, pathways: pathways.map((item) => (item === target ? { ...item, toLabel } : item)) };
}
