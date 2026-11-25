import type { CameraKind } from "./camera-plan.ts";
import type { ConePoint } from "./view-cone-geometry.ts";

/**
 * Where the camera for a gap goes, and how much overlap an open site wants (blind test 5 job 01, Red Bank Marine Park,
 * round 3 gap 1: `camera coverage` said one more camera fills the gap "such as from a building wall", named no spot,
 * and called 6 pole cameras enough at Detect).
 *
 * - **A spot for each gap.** The gaps no camera sees are grouped, each group as wide as half a dome's reach. Each group's
 *   dome goes on the nearest traced Wall within its reach, else on the edge of the nearest named room or area (a
 *   building, a lot) within its reach, else on a new pole in the gap. EDC's Red Bank layout (RB MARINE PARK Layout
 *   7/30/2025, p.1) puts its domes on the bathroom building and round the lots, and its multisensors on poles.
 * - **Overlap.** The same layout's views add up to about 2.4 times the park and lots at Detect (4 CH52-E at about
 *   97,000 sq ft, 9 CD62-E at about 30,600, over about 274,000 sq ft; camera-plan.ts). So an open area measured at
 *   Detect is weighed against views that add up to 2.4 times it. One job is the evidence, so the target is the owner's
 *   call (docs/research/rule-evidence-audit.md). A hint only: nothing fails.
 */

/** What an open area's views add up to, at Detect, in EDC's park layout. */
export const OVERLAP_TIMES = 2.4;

export type GapMount = { readonly kind: "wall" | "area" | "pole"; readonly name?: string };
export type GapSpot = { readonly at: ConePoint; readonly aimAt: ConePoint; readonly mount: GapMount; readonly seesSqFt: number };
export type NamedRing = { readonly name: string; readonly ring: readonly ConePoint[] };

/** Most gap spots Plot names. */
const MOST_GAPS = 8;

/** The nearest point on a segment, and how far it is. */
function nearestOn(p: ConePoint, a: ConePoint, b: ConePoint): { at: ConePoint; dist: number } {
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  const len = dx * dx + dy * dy;
  const t = len > 0 ? Math.max(0, Math.min(1, ((p.xIn - a.xIn) * dx + (p.yIn - a.yIn) * dy) / len)) : 0;
  const at = { xIn: a.xIn + t * dx, yIn: a.yIn + t * dy };
  return { at, dist: Math.hypot(p.xIn - at.xIn, p.yIn - at.yIn) };
}

const round2 = (p: ConePoint): ConePoint => ({ xIn: Math.round(p.xIn * 100) / 100, yIn: Math.round(p.yIn * 100) / 100 });

/** The mount for a dome aimed at `c`: a traced Wall, else a named room or area's edge, within `reach` (Viewport inches). */
export function gapMount(c: ConePoint, reach: number, walls: readonly (readonly [ConePoint, ConePoint])[], areas: readonly NamedRing[]): { at: ConePoint; mount: GapMount } {
  let best: { at: ConePoint; dist: number } | null = null;
  for (const [a, b] of walls) {
    const one = nearestOn(c, a, b);
    if (one.dist <= reach && (!best || one.dist < best.dist)) best = one;
  }
  if (best) return { at: round2(best.at), mount: { kind: "wall" } };
  let area: { at: ConePoint; dist: number; name: string } | null = null;
  for (const { name, ring } of areas) {
    for (let i = 0; i < ring.length; i += 1) {
      const one = nearestOn(c, ring[i]!, ring[(i + 1) % ring.length]!);
      if (one.dist <= reach && (!area || one.dist < area.dist)) area = { ...one, name };
    }
  }
  if (area) return { at: round2(area.at), mount: { kind: "area", name: area.name } };
  return { at: round2(c), mount: { kind: "pole" } };
}

/**
 * Spots for domes over the gaps left: the group of gap points that is biggest first, while a group still holds a tenth
 * of what one dome sees. `perFt`: Viewport inches a foot.
 */
export function gapSpots(left: readonly ConePoint[], sampleSqFt: number, perFt: number, dome: CameraKind, walls: readonly (readonly [ConePoint, ConePoint])[], areas: readonly NamedRing[]): GapSpot[] {
  const reach = dome.reachFt * perFt;
  const r = reach / 2;
  let rest = [...left];
  const out: GapSpot[] = [];
  const stride = Math.max(1, Math.floor(left.length / 300));
  while (rest.length > 0 && out.length < MOST_GAPS) {
    let best: ConePoint | null = null;
    let gain = 0;
    for (let i = 0; i < rest.length; i += stride) {
      const c = rest[i]!;
      let n = 0;
      for (const p of rest) if (Math.hypot(p.xIn - c.xIn, p.yIn - c.yIn) <= r) n += 1;
      if (n > gain) [gain, best] = [n, c];
    }
    if (!best || gain * sampleSqFt < dome.sqFtEach / 10) break;
    const c = best;
    const group = rest.filter((p) => Math.hypot(p.xIn - c.xIn, p.yIn - c.yIn) <= r);
    const mid = { xIn: group.reduce((sum, p) => sum + p.xIn, 0) / group.length, yIn: group.reduce((sum, p) => sum + p.yIn, 0) / group.length };
    const { at, mount } = gapMount(mid, reach * 0.75, walls, areas);
    out.push({ at, aimAt: round2(mid), mount, seesSqFt: Math.round(gain * sampleSqFt) });
    rest = rest.filter((p) => Math.hypot(p.xIn - c.xIn, p.yIn - c.yIn) > r);
  }
  return out;
}

/** "on the wall at 3.2,4.1", "on the edge of Bathroom building at ...", "on a new pole at ...". */
export function gapSpotWords(spot: GapSpot): string {
  const at = `${spot.at.xIn},${spot.at.yIn}`;
  if (spot.mount.kind === "wall") return `on the wall at ${at}`;
  if (spot.mount.kind === "area") return `on ${spot.mount.name} at ${at}`;
  return `on a new pole at ${at}`;
}

/** How many times over the views add up to the area, to one place, and how many more of `kind` reach OVERLAP_TIMES. */
export function overlapOf(viewsSqFt: number, areaSqFt: number, kind: CameraKind | null): { timesOver: number; more: number } {
  const timesOver = areaSqFt > 0 ? Math.round((viewsSqFt / areaSqFt) * 10) / 10 : 0;
  const short = OVERLAP_TIMES * areaSqFt - viewsSqFt;
  return { timesOver, more: kind && short > 0 ? Math.ceil(short / kind.sqFtEach) : 0 };
}
