/**
 * Survey's "handles never collide" rule, for every handle Plot draws.
 *
 * Survey (handleHitPad.js `resolveHandleHitPadSize`) gives each grabber an
 * invisible pad, 32 px with a mouse and 44 with a finger, and shrinks it to
 * the gap to its nearest neighbour so pads tile instead of stacking, never
 * smaller than the dot you see. When even the dots would not fit, its tiers
 * (selectionHandleVisibility.js) drop the edge pills, then all corners but
 * the bottom right one. Plot runs that on every pair of grabbers, not just
 * one spacing per box, so a pill, the rotate handle and the pin are held
 * apart too. A grabber marked `optional` (the pin) steps out rather than
 * sit on another. All sizes are screen px.
 */

export type HitItem = {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  /** What you see, which never shrinks. */
  readonly visW: number;
  readonly visH: number;
  /** The pad it would like: Survey's 32 or 44. */
  readonly pad: number;
  readonly optional?: boolean;
};

export type HitRect = { readonly id: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number };

type Live = { id: string; x: number; y: number; visW: number; visH: number; w: number; h: number; optional: boolean };

const EPS = 1e-6;

function overlaps(a: Live, b: Live): boolean {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 - EPS && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - EPS;
}

/** Share `room` between two sizes, neither under its floor. False when the floors do not fit. */
function share(a: number, aMin: number, b: number, bMin: number, room: number): [number, number] | null {
  if (aMin + bMin > room + EPS) return null;
  let na = Math.max(aMin, (room * a) / (a + b));
  let nb = Math.max(bMin, room - na);
  if (na + nb > room) na = Math.max(aMin, room - nb);
  nb = Math.min(nb, b);
  na = Math.min(na, a);
  return [na, nb];
}

/** Shrink pads until no two hit areas overlap; drop an optional grabber that cannot fit. */
export function tileHits(items: readonly HitItem[]): { rects: HitRect[]; dropped: string[] } {
  let live: Live[] = items.map((item) => ({
    id: item.id,
    x: item.x,
    y: item.y,
    visW: item.visW,
    visH: item.visH,
    w: Math.max(item.pad, item.visW),
    h: Math.max(item.pad, item.visH),
    optional: item.optional === true,
  }));
  const dropped: string[] = [];
  for (let round = 0; round < 24; round += 1) {
    let changed = false;
    for (let i = 0; i < live.length; i += 1) {
      for (let j = i + 1; j < live.length; j += 1) {
        const a = live[i]!;
        const b = live[j]!;
        if (!overlaps(a, b)) continue;
        const dx = Math.abs(a.x - b.x);
        const dy = Math.abs(a.y - b.y);
        // Part them along the axis they are further apart on, else the other.
        const order: ("x" | "y")[] = dx >= dy ? ["x", "y"] : ["y", "x"];
        let done = false;
        for (const axis of order) {
          const fit = axis === "x" ? share(a.w, a.visW, b.w, b.visW, dx * 2) : share(a.h, a.visH, b.h, b.visH, dy * 2);
          if (!fit) continue;
          if (axis === "x") [a.w, b.w] = fit;
          else [a.h, b.h] = fit;
          done = true;
          break;
        }
        if (!done) {
          const loser = b.optional ? b : a.optional ? a : null;
          if (loser) {
            dropped.push(loser.id);
            live = live.filter((item) => item !== loser);
            changed = true;
            break;
          }
        }
        changed = true;
      }
    }
    if (!changed) break;
  }
  return { rects: live.map(({ id, x, y, w, h }) => ({ id, x, y, w, h })), dropped };
}

/** True when two hit areas overlap: the test the look and the unit tests use. */
export function hitsOverlap(a: HitRect, b: HitRect): boolean {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 1e-3 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 1e-3;
}
