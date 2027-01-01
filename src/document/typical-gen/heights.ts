import type { Context, Mount, PartSpec, Slot, TypicalSpec } from "./types.ts";

/**
 * Mounting heights: turn each part's mount (or the job's override) into a
 * height above finished floor, keep parts apart, keep ADA, and say what moved.
 * Never guesses: when no legal spot exists it returns a conflict.
 */

/** 2010 ADA Standards: 308 reach ranges and 307.2 protruding objects. */
export const ADA = {
  reachMinIn: 15,
  reachMaxIn: 48,
  protrusionLowIn: 27,
  protrusionHighIn: 80,
  protrusionMaxIn: 4,
} as const;

export interface Move {
  part: string;
  fromIn: number;
  toIn: number;
  because: string;
}

export interface Conflict {
  part: string;
  reason: string;
}

export interface HeightResult {
  /** Part centre, inches above finished floor. */
  aff: Record<string, number>;
  moves: Move[];
  conflicts: Conflict[];
}

const STEP_IN = 0.5;

/** Height of the part's centre above finished floor, or null if the mount cannot apply. */
export function mountToAff(mount: Mount, context: Context): number | null {
  if (mount.ref === "floor") return mount.heightIn;
  if (mount.ref === "ceiling") return context.ceilingIn - mount.heightIn;
  if (context.kind !== "door") return null;
  return context.heightIn + mount.heightIn;
}

/** The band a part's centre may travel in, or null when its slot is fixed. */
function travel(part: PartSpec, context: Context): [number, number] | null {
  const half = part.size.h / 2;
  const wall: Slot[] = ["wallLatch", "wallHinge", "wall", "backboard"];
  if (wall.includes(part.slot)) return [half, context.ceilingIn - half];
  if (context.kind !== "door") return null;
  if (part.slot === "latchEdge" || part.slot === "hingeJamb" || part.slot === "latchJamb") {
    return [half, context.heightIn - half];
  }
  if (part.slot === "overDoor") return [context.heightIn + context.frameIn + half, context.ceilingIn - half];
  return null;
}

/** Why this part may not sit at `aff`, or null when it may. */
export function adaProblem(part: PartSpec, aff: number): string | null {
  const fmt = (n: number) => `${round(n)}"`;
  if (part.operable && (aff < ADA.reachMinIn || aff > ADA.reachMaxIn)) {
    return `${part.label} at ${fmt(aff)} AFF is outside the ${ADA.reachMinIn}"–${ADA.reachMaxIn}" reach range`;
  }
  const band = part.codeBand;
  // A span (NFPA 72: the whole strobe lens) must sit inside the band, not just its centre.
  const half = (band?.spanIn ?? 0) / 2;
  if (band && (aff - half < band.minIn - 1e-9 || aff + half > band.maxIn + 1e-9)) {
    const what = half ? `${part.label} (${fmt(aff - half)} to ${fmt(aff + half)} AFF)` : `${part.label} at ${fmt(aff)} AFF`;
    return `${what} is outside ${band.rule} (${band.minIn}"–${band.maxIn}")`;
  }
  const onWall = part.slot === "wallLatch" || part.slot === "wallHinge" || part.slot === "wall";
  const lo = aff - part.size.h / 2;
  const hi = aff + part.size.h / 2;
  if (onWall && part.size.d > ADA.protrusionMaxIn && hi > ADA.protrusionLowIn && lo < ADA.protrusionHighIn) {
    return `${part.label} sticks out ${fmt(part.size.d)} between ${ADA.protrusionLowIn}" and ${ADA.protrusionHighIn}" AFF (max ${ADA.protrusionMaxIn}")`;
  }
  return null;
}

/** A removable center mullion: a frame member, floor to head, that other parts mount on. */
const isMullion = (p: PartSpec): boolean => p.kind === "other" && /\bmullion\b/i.test(p.label);

/** Two parts share a lane when they sit in the same slot on a shared face. */
export function shareLane(a: PartSpec, b: PartSpec): boolean {
  if (a.slot !== b.slot) return false;
  // A box and what sits in it, or a camera and its mount kit, share space by design.
  // So do a removable mullion and the strikes and reader screwed to it (A32, A44: the HES 9500 mounts on the mullion).
  const nests = (p: PartSpec) => p.role === "enclosure" || p.role === "inEnclosure" || p.kind === "mountKit" || p.role === "remote" || isMullion(p);
  if (nests(a) || nests(b)) return false;
  // The two leaves of a pair are different places.
  if ((a.leaf ?? "active") !== (b.leaf ?? "active")) return false;
  return a.face === "both" || b.face === "both" || a.face === b.face;
}

/**
 * Both parts drawn side by side on every elevation view that shows them, with no overlap left to right
 * (view.at): they never clash, whatever their heights. Two solar panel pairs at 35 and 85 in, 40 in wide,
 * were called a clash and one was pushed down (Camden gap 3).
 */
function apartInElev(spec: TypicalSpec, a: PartSpec, b: PartSpec): boolean {
  if (spec.context.kind !== "elev") return false;
  const both = spec.context.views.filter((view) => view.at[a.id] !== undefined && view.at[b.id] !== undefined);
  return both.length > 0 && both.every((view) => Math.abs(view.at[a.id]! - view.at[b.id]!) >= (a.size.w + b.size.w) / 2 - 1e-9);
}

function overlaps(a: PartSpec, ya: number, b: PartSpec, yb: number, clearance: number): boolean {
  return Math.abs(ya - yb) < (a.size.h + b.size.h) / 2 + clearance - 1e-9;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Resolve every part's height for this typical (with the job's overrides). */
export function resolveHeights(spec: TypicalSpec): HeightResult {
  const clearance = spec.clearanceIn ?? 2;
  const overrides = spec.overrides ?? {};
  const aff: Record<string, number> = {};
  const moves: Move[] = [];
  const conflicts: Conflict[] = [];
  const rank = (p: PartSpec) => (overrides[p.id] ? 1000 : 0) + (p.priority ?? 0);
  const order = spec.parts.map((p, i) => ({ p, i })).sort((a, b) => rank(b.p) - rank(a.p) || a.i - b.i);
  const placed: PartSpec[] = [];

  for (const { p } of order) {
    const mount = overrides[p.id] ?? p.mount;
    const want = mountToAff(mount, spec.context);
    if (want === null) {
      conflicts.push({ part: p.id, reason: `${p.label} is measured from the door frame, but this typical has no door` });
      continue;
    }
    const hits = (y: number) => placed.find((q) => shareLane(p, q) && !apartInElev(spec, p, q) && overlaps(p, y, q, aff[q.id]!, clearance));
    const legal = (y: number) => !hits(y) && !adaProblem(p, y);
    const ada = adaProblem(p, want);
    if (ada && overrides[p.id]) conflicts.push({ part: p.id, reason: ada });
    if (legal(want) || (ada && overrides[p.id] && !hits(want))) {
      aff[p.id] = want;
      placed.push(p);
      continue;
    }
    const band = travel(p, spec.context);
    const found = band ? nearestLegal(want, band, legal) : null;
    const blocker = hits(want);
    if (found === null) {
      const why = blocker ? `${p.label} collides with ${blocker.label} and has no legal spot` : ada ?? `${p.label} has no legal spot`;
      if (!conflicts.some((c) => c.part === p.id)) conflicts.push({ part: p.id, reason: why });
      aff[p.id] = want;
    } else {
      aff[p.id] = found;
      moves.push({ part: p.id, fromIn: want, toIn: found, because: blocker ? `clears ${blocker.label}` : ada ?? "" });
    }
    placed.push(p);
  }
  return { aff, moves, conflicts };
}

/** Closest height to `want` inside `band` that passes `legal`, stepping both ways. */
function nearestLegal(want: number, band: [number, number], legal: (y: number) => boolean): number | null {
  const [lo, hi] = band;
  const steps = Math.ceil((hi - lo) / STEP_IN) + 1;
  for (let k = 1; k <= steps; k++) {
    for (const y of [want + k * STEP_IN, want - k * STEP_IN]) {
      if (y >= lo - 1e-9 && y <= hi + 1e-9 && legal(y)) return round(y);
    }
  }
  return null;
}
