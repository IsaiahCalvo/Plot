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

/** `fromPlan` "pole": a light pole the plan's words mark ("LP"), which takes a dome with no new pole (plan-places.ts). */
export type GapMount = { readonly kind: "wall" | "area" | "pole"; readonly name?: string; /** Found from the plan's own words, not outlined. */ readonly fromPlan?: "building" | "lot" | "pole" };
/** `aimDeg`: the aim, degrees clockwise from up, as `device aim --deg` takes it. */
export type GapSpot = { readonly at: ConePoint; readonly aimAt: ConePoint; readonly aimDeg: number; readonly mount: GapMount; readonly seesSqFt: number };
export type NamedRing = { readonly name: string; readonly ring: readonly ConePoint[]; readonly fromPlan?: "building" | "lot" | "pole" };
/** What a dome sees from a spot: its reach and sweep (CameraKind). */
type DomeView = Pick<CameraKind, "reachFt" | "sweepDeg" | "sqFtEach">;

/**
 * A spot that needs no new pole (a traced Wall, a named building or area, a building or lot the plan's words name) is
 * named ahead of a new pole when it sees at least this share of what the best new-pole spot's group holds (blind test 5
 * job 01, Red Bank Marine Park, round 5 gap 1: the overlap hint named a multisensor on a new pole first, though its dome
 * spots on the plan's building and lot needed none). A new pole costs a pole and anchor base (bom-poles.ts), a concrete
 * footing, a trench, two conduits and a hand-hole: the Red Bank bid's item 94 sets each 25 ft pole on a 6 ft footing
 * with a NEMA box, a GFI outlet and two conduits from the cabinet. A dome on a wall or a lot's light pole takes a mount.
 * So EDC's Red Bank layout (RB MARINE PARK Layout 7/30/2025, p.1) hangs 9 domes on the bathroom building and round
 * the lots and puts only 4 multisensors on poles, and its Carteret Chrome Park design (INT p.1 to p.3) hangs every
 * camera on the park's own light poles. The share itself is the owner's call (docs/research/rule-evidence-audit.md).
 */
export const NO_POLE_SHARE = 0.75;

/** True when a spot needs no new pole: a wall, a named area or building, or a lot's light pole. */
export const needsNoPole = (spot: GapSpot): boolean => spot.mount.kind !== "pole";

/**
 * Domes that need no new pole at all, for the ground one camera alone sees (blind test 5 job 01, Red Bank Marine Park,
 * round 6 gap 1: Plot never offered a set of domes on the building and the park's light poles, so a designer it led
 * still bought an eighth pole). The same groups as gapSpots, but a group no traced Wall, named area, building, lot or
 * light pole the plan marks reaches is passed by. The caller offers the set as a choice of its own when it names every
 * dome the overlap takes and they see at least NO_POLE_SHARE of what that kind's spots with new poles see.
 */
export function noPoleSpots(left: readonly ConePoint[], sampleSqFt: number, perFt: number, dome: DomeView, walls: readonly (readonly [ConePoint, ConePoint])[], areas: readonly NamedRing[], inside: (p: ConePoint) => boolean, most: number): GapSpot[] {
  return gapSpots(left, sampleSqFt, perFt, dome, walls, areas, inside, most, NO_POLE_SHARE, true);
}

/**
 * True when a set of spots with no new pole stands in for a choice that takes new poles: it names all `n` cameras and
 * sees at least NO_POLE_SHARE of what the choice's spots see.
 */
export function noPoleSetHolds(bare: readonly GapSpot[], withPoles: readonly GapSpot[], n: number): boolean {
  const sees = (list: readonly GapSpot[]) => list.reduce((sum, spot) => sum + spot.seesSqFt, 0);
  return bare.length === n && bare.every(needsNoPole) && sees(bare) >= NO_POLE_SHARE * sees(withPoles);
}

/** New poles a set of spots takes, counting any camera Plot named no spot for as one more pole. */
export function newPolesFor(spots: readonly GapSpot[], cameras: number): number {
  return spots.filter((spot) => !needsNoPole(spot)).length + Math.max(0, cameras - spots.length);
}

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

/** The aim from one spot to another, degrees clockwise from up (y grows down), as `device aim --deg` takes it. */
export function headingTo(from: ConePoint, to: ConePoint): number {
  const deg = (Math.atan2(to.xIn - from.xIn, -(to.yIn - from.yIn)) * 180) / Math.PI;
  return Math.round((deg + 360) % 360) % 360;
}

/** True when `p` is in the view of a dome at `at` aimed `deg`: within `reach` and half its sweep either side. */
function inView(p: ConePoint, at: ConePoint, deg: number, reach: number, sweepDeg: number): boolean {
  const d = Math.hypot(p.xIn - at.xIn, p.yIn - at.yIn);
  if (d > reach) return false;
  if (sweepDeg >= 360 || d < 1e-9) return true;
  const off = Math.abs(((headingTo(at, p) - deg + 540) % 360) - 180);
  return off <= sweepDeg / 2;
}

/**
 * The mount for a dome aimed at `c`: a traced Wall, else a named room or area's edge (a building or lot the plan's words
 * name too), within `reach` (Viewport inches), else a new pole, which gapSpots moves to the gap's edge.
 */
export function gapMount(c: ConePoint, reach: number, walls: readonly (readonly [ConePoint, ConePoint])[], areas: readonly NamedRing[]): { at: ConePoint; mount: GapMount } {
  let best: { at: ConePoint; dist: number } | null = null;
  for (const [a, b] of walls) {
    const one = nearestOn(c, a, b);
    if (one.dist <= reach && (!best || one.dist < best.dist)) best = one;
  }
  if (best) return { at: round2(best.at), mount: { kind: "wall" } };
  let area: { at: ConePoint; dist: number; name: string; fromPlan?: "building" | "lot" | "pole" } | null = null;
  for (const { name, ring, fromPlan } of areas) {
    for (let i = 0; i < ring.length; i += 1) {
      const one = nearestOn(c, ring[i]!, ring[(i + 1) % ring.length]!);
      if (one.dist <= reach && (!area || one.dist < area.dist)) area = { ...one, name, ...(fromPlan ? { fromPlan } : {}) };
    }
  }
  if (area) return { at: round2(area.at), mount: { kind: "area", name: area.name, ...(area.fromPlan ? { fromPlan: area.fromPlan } : {}) } };
  return { at: round2(c), mount: { kind: "pole" } };
}

/**
 * A new pole for a gap's dome: at the gap's edge, aimed across it (Red Bank round 4 bug 1: the pole stood in the middle
 * of its gap aimed at itself, so half the gap stayed and Plot asked for a second pole a few feet away). Spots round the
 * gap's middle, out to most of the dome's reach and inside the area, are each aimed at the middle; the one that sees the
 * most of what is left wins, the nearest the middle on a tie. EDC's Red Bank layout (p.1) stands its overlook plaza dome
 * (mark 14) at the event lawn's edge, facing across it.
 */
function edgePole(mid: ConePoint, rest: readonly ConePoint[], reach: number, sweepDeg: number, inside: (p: ConePoint) => boolean): { at: ConePoint; deg: number } {
  const stride = Math.max(1, Math.floor(rest.length / 600));
  let best = { at: mid, deg: 0, n: -1 };
  for (const share of [0.2, 0.35, 0.5, 0.65, 0.8]) {
    for (let a = 0; a < 360; a += 15) {
      const rad = (a * Math.PI) / 180;
      const at = round2({ xIn: mid.xIn + Math.sin(rad) * share * reach, yIn: mid.yIn - Math.cos(rad) * share * reach });
      if (!inside(at)) continue;
      const deg = headingTo(at, mid);
      let n = 0;
      for (let i = 0; i < rest.length; i += stride) if (inView(rest[i]!, at, deg, reach, sweepDeg)) n += 1;
      if (n > best.n) best = { at, deg, n };
    }
  }
  return best.n >= 0 ? { at: best.at, deg: best.deg } : { at: round2(mid), deg: 0 };
}

/**
 * Spots for domes over the gaps left: the group of gap points that is biggest first, while a group still holds a tenth
 * of what one dome sees. Each dome is aimed at its group's middle, and what it sees comes off the rest before the next
 * group is found, so a spot never asks for a second dome beside it. `perFt`: Viewport inches a foot. `inside`: where a
 * new pole may stand (the area measured); `most` caps the spots.
 */
export function gapSpots(left: readonly ConePoint[], sampleSqFt: number, perFt: number, dome: DomeView, walls: readonly (readonly [ConePoint, ConePoint])[], areas: readonly NamedRing[], inside: (p: ConePoint) => boolean = () => true, most = MOST_GAPS, noPoleShare = 0, onlyNoPole = false): GapSpot[] {
  const reach = dome.reachFt * perFt;
  const r = reach / 2;
  let rest = [...left];
  const out: GapSpot[] = [];
  const stride = Math.max(1, Math.floor(left.length / 300));
  const groupAt = (c: ConePoint) => rest.filter((p) => Math.hypot(p.xIn - c.xIn, p.yIn - c.yIn) <= r);
  const middle = (group: readonly ConePoint[]) => round2({ xIn: group.reduce((sum, p) => sum + p.xIn, 0) / group.length, yIn: group.reduce((sum, p) => sum + p.yIn, 0) / group.length });
  while (rest.length > 0 && out.length < most) {
    const ranked: { c: ConePoint; n: number }[] = [];
    for (let i = 0; i < rest.length; i += stride) {
      const c = rest[i]!;
      let n = 0;
      for (const p of rest) if (Math.hypot(p.xIn - c.xIn, p.yIn - c.yIn) <= r) n += 1;
      ranked.push({ c, n });
    }
    ranked.sort((a, b) => b.n - a.n);
    const gain = ranked[0]?.n ?? 0;
    if (!ranked[0] || gain * sampleSqFt < dome.sqFtEach / 10) break;
    let group = groupAt(ranked[0].c);
    let mid = middle(group);
    let mounted = gapMount(mid, reach * 0.75, walls, areas);
    // A spot that needs no new pole wins when it sees about as much as the new pole would (NO_POLE_SHARE): a pole costs
    // a footing and a trench. Both are measured on what is left, the pole at the gap's edge where it would stand.
    if (noPoleShare > 0 && mounted.mount.kind === "pole") {
      const pole = edgePole(mid, rest, reach, dome.sweepDeg, inside);
      let poleSees = 0;
      for (const p of rest) if (inView(p, pole.at, pole.deg, reach, dome.sweepDeg)) poleSees += 1;
      // Each candidate a quarter reach from those tried, so one group is weighed once.
      const tried: ConePoint[] = [ranked[0].c];
      for (const one of ranked.slice(1)) {
        if (one.n < noPoleShare * Math.min(gain, poleSees)) break;
        if (tried.some((t) => Math.hypot(t.xIn - one.c.xIn, t.yIn - one.c.yIn) < r / 2)) continue;
        tried.push(one.c);
        const g = groupAt(one.c);
        const m = middle(g);
        const on = gapMount(m, reach * 0.75, walls, areas);
        if (on.mount.kind === "pole") continue;
        const deg = headingTo(on.at, m);
        let sees = 0;
        for (const p of rest) if (inView(p, on.at, deg, reach, dome.sweepDeg)) sees += 1;
        if (sees < noPoleShare * poleSees) continue;
        [group, mid, mounted] = [g, m, on];
        break;
      }
    }
    // Only spots that need no new pole (noPoleSpots): a group no wall, building, lot or light pole reaches is passed by.
    if (onlyNoPole && mounted.mount.kind === "pole") {
      const passed = new Set(group);
      rest = rest.filter((p) => !passed.has(p));
      continue;
    }
    const pole = mounted.mount.kind === "pole" ? edgePole(mid, rest, reach, dome.sweepDeg, inside) : null;
    const at = pole ? pole.at : mounted.at;
    const aimDeg = pole ? pole.deg : headingTo(at, mid);
    const seen = rest.filter((p) => inView(p, at, aimDeg, reach, dome.sweepDeg));
    // A spot that sees none of its group (a wall facing away) still takes the group off, so the loop moves on.
    const taken = new Set(seen.length ? seen : group);
    out.push({ at, aimAt: mid, aimDeg, mount: mounted.mount, seesSqFt: Math.round(seen.length * sampleSqFt) });
    rest = rest.filter((p) => !taken.has(p));
  }
  return out;
}

/**
 * "on the wall at 3.2,4.1, aimed 200°", "on Bathroom building at ...", "on \"MASONRY BUILDING\" (the plan's words) at ...",
 * "on a new pole at ...". `aimed` false for a camera that sees all round (a multisensor): its aim says nothing.
 */
export function gapSpotWords(spot: GapSpot, aimed = true): string {
  const at = `${spot.at.xIn},${spot.at.yIn}${aimed ? `, aimed ${spot.aimDeg}°` : ""}`;
  if (spot.mount.kind === "wall") return `on the wall at ${at}`;
  // A lot spot counts as no new pole (newPoles 0), so its words say the light pole too: Red Bank's lighting sheet and
  // Carteret's design hang lot cameras on the lot's light poles (KAL-612 fixes 159).
  if (spot.mount.fromPlan === "lot") return `at "${spot.mount.name}" (the plan's words), on a light pole there, at ${at}`;
  if (spot.mount.fromPlan === "pole") return `on the light pole the plan marks "${spot.mount.name}" at ${at}`;
  if (spot.mount.fromPlan === "building") return `on "${spot.mount.name}" (the plan's words) at ${at}`;
  if (spot.mount.kind === "area") return `on ${spot.mount.name} at ${at}`;
  return `on a new pole at ${at}`;
}

/** The `on` cell of a spot row: "a wall", an area's name, "a new pole". */
export function gapSpotOn(spot: GapSpot): string {
  if (spot.mount.kind === "wall") return "a wall";
  if (spot.mount.kind === "area" && spot.mount.fromPlan === "pole") return `the light pole marked "${spot.mount.name}"`;
  if (spot.mount.kind === "area") return spot.mount.fromPlan === "lot" ? `a light pole or a new pole at "${spot.mount.name}"` : spot.mount.fromPlan ? `"${spot.mount.name}"` : spot.mount.name!;
  return "a new pole";
}

/** How many times over the views add up to the area, to one place, and how many more of `kind` reach OVERLAP_TIMES. */
export function overlapOf(viewsSqFt: number, areaSqFt: number, kind: CameraKind | null): { timesOver: number; more: number } {
  const timesOver = areaSqFt > 0 ? Math.round((viewsSqFt / areaSqFt) * 10) / 10 : 0;
  const short = OVERLAP_TIMES * areaSqFt - viewsSqFt;
  return { timesOver, more: kind && short > 0 ? Math.ceil(short / kind.sqFtEach) : 0 };
}
