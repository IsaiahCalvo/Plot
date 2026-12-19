import { closetPlanOf } from "./closet-actions.ts";
import { closetNameIn } from "./closets.ts";
import { closetsOf } from "./links/types.ts";
import { planScaleOf } from "./pathways.ts";
import { drawingNumber } from "./sheet.ts";
import { backboneRouteOf, closetPointOn, ROUTE_END_REACH_FT } from "./set-schedules/route-estimate.ts";

type Host = Parameters<typeof backboneRouteOf>[0];

/**
 * Feet a drawn route's end may sit from a closet's spot and still read as meant for it: past ROUTE_END_REACH_FT the
 * backbone stops taking the route, and up to this it warns, since a tag moved off the route's end (Linde Keasbey, blind
 * test set 5 job 03 round 2, gap 4: the tag's spot moved 12 ft and the Cable Schedule fell back to an estimate unsaid).
 */
export const ROUTE_MISS_FT = 30;

/** A backbone with a route drawn near its two closets that no longer meets one of them. */
export type RouteMiss = { readonly from: string; readonly to: string; readonly number: string; readonly feet: number; /** The closet whose tag the route's end misses. */ readonly closet: string };

type Line = { readonly id: string; readonly fromClosetId: string; readonly toClosetId: string; readonly lengthFt?: number; readonly existing?: true; readonly cables: readonly unknown[] };

function measuredLines(host: Host): Line[] {
  return (closetPlanOf(host as never).backbones as readonly Line[]).filter((line) => line.lengthFt === undefined && line.cables.length > 0 && line.fromClosetId !== line.toClosetId);
}

/**
 * Backbones Plot measures (no typed length) that take no drawn route, while a route on a scaled plan showing both closets
 * ends within ROUTE_MISS_FT of each: the nearest such route, by its far end. Its cables print an estimate instead.
 */
export function backboneRouteMisses(host: Host): RouteMiss[] {
  const closets = closetsOf(host as never);
  const sheets = host.sections.flatMap((section) => section.sheets);
  const out: RouteMiss[] = [];
  for (const line of measuredLines(host)) {
    if (backboneRouteOf(host, line)) continue;
    const from = closets.find((closet) => closet.id === line.fromClosetId);
    const to = closets.find((closet) => closet.id === line.toClosetId);
    if (!from || !to) continue;
    let best: { feet: number; number: string; closet: string } | null = null;
    for (const sheet of sheets) {
      const scale = planScaleOf(sheet);
      const a = scale ? closetPointOn(host, from, sheet) : null;
      const b = a ? closetPointOn(host, to, sheet) : null;
      if (!scale || !a || !b) continue;
      const feet = (p: { xIn: number; yIn: number }, q: { xIn: number; yIn: number }): number => Math.hypot(p.xIn - q.xIn, p.yIn - q.yIn) / scale / 12;
      for (const route of sheet.pathways ?? []) {
        if (route.kind === "homeRun" || route.points.length < 2) continue;
        const first = route.points[0]!;
        const last = route.points.at(-1)!;
        const ab = [feet(first, a), feet(last, b)] as const;
        const ba = [feet(first, b), feet(last, a)] as const;
        // Each end pairs with the closet it is nearer, as backboneRoute pairs them; the miss is the end further off.
        const [atA, atB] = Math.max(...ab) <= Math.max(...ba) ? [ab[0], ab[1]] : [ba[1], ba[0]];
        const far = Math.max(atA, atB);
        if (far <= ROUTE_END_REACH_FT || far > ROUTE_MISS_FT || (best && best.feet <= far)) continue;
        best = { feet: far, number: drawingNumber(sheet.id), closet: closetNameIn(atA >= atB ? from : to, closets) };
      }
    }
    if (best) out.push({ from: closetNameIn(from, closets), to: closetNameIn(to, closets), number: best.number, feet: Math.round(best.feet), closet: best.closet });
  }
  return out;
}

export function routeMissText(miss: RouteMiss): string {
  return `The route drawn on ${miss.number} from ${miss.from} to ${miss.to} ends ${miss.feet} ft from ${miss.closet}'s tag, so the backbone's length is an estimate, not the route. Put the tag back on the route's end (plot closet spot <job> "${miss.closet}" --sheet ${miss.number} --at x,y), or drag the route's end to the tag.`;
}

/**
 * Backbones that took a drawn route before a step and take none after it: the step moved a closet's tag or the route.
 * One line each for the reply, so the change is never silent.
 */
export function routesLost(before: Host, after: Host): string[] {
  // Only a job with a drawn route that is not a home run can lose one.
  if (!before.sections.some((section) => section.sheets.some((sheet) => (sheet.pathways ?? []).some((route) => route.kind !== "homeRun")))) return [];
  const closets = closetsOf(after as never);
  const had = new Set(measuredLines(before).filter((line) => backboneRouteOf(before, line)).map((line) => line.id));
  if (had.size === 0) return [];
  return measuredLines(after)
    .filter((line) => had.has(line.id) && !backboneRouteOf(after, line))
    .map((line) => {
      const name = (id: string) => { const closet = closets.find((item) => item.id === id); return closet ? closetNameIn(closet, closets) : "a closet"; };
      return `The backbone from ${name(line.fromClosetId)} to ${name(line.toClosetId)} no longer meets its drawn route, so the Cable Schedule now prints an estimate. Put the closet's tag back on the route's end, or drag the route's end to the tag.`;
    });
}
