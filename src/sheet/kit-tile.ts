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

/** A pad's size and middle; `dx`, `dy` slide it off the grabber's middle (clearBody). */
export type HitRect = { readonly id: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly dx?: number; readonly dy?: number };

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

/**
 * Keep a small box's body clear of its grabbers' pads, as mxGraph does: when a
 * box is less than two handles across, `mxVertexHandler.getHandlePadding`
 * moves the handles out past its edges so a press on the body still moves it
 * (https://github.com/jgraph/mxgraph, javascript/src/js/handler/mxVertexHandler.js).
 * Plot leaves the grabbers you see where they are and slides each pad out,
 * off the body, by the least it takes; the grabber itself still takes a
 * direct hit. Before this, a closet tag on a 1/16" plan was all pads and every
 * press resized it (full job walk, 2026-10-21). Big boxes keep their pads as
 * they were. `skip` names grabbers left alone (the pin, the rotate handle).
 */
export function clearBody(rects: readonly HitRect[], items: readonly HitItem[], body: { x: number; y: number; w: number; h: number }, pad: number, skip: (id: string) => boolean = () => false): HitRect[] {
  if (body.w >= pad * 2 && body.h >= pad * 2) return [...rects];
  const left = body.x;
  const right = body.x + body.w;
  const top = body.y;
  const bottom = body.y + body.h;
  const out = [...rects];
  const onBody = (r: HitRect): boolean => {
    const cx = r.x + (r.dx ?? 0);
    const cy = r.y + (r.dy ?? 0);
    return cx + r.w / 2 > left + EPS && cx - r.w / 2 < right - EPS && cy + r.h / 2 > top + EPS && cy - r.h / 2 < bottom - EPS;
  };
  out.forEach((rect, i) => {
    if (skip(rect.id) || !onBody(rect)) return;
    // How far the pad must slide out each way; a grabber inside the body's span cannot go that way.
    const needX = rect.x <= left ? left - (rect.x + rect.w / 2) : rect.x >= right ? right - (rect.x - rect.w / 2) : Number.NaN;
    const needY = rect.y <= top ? top - (rect.y + rect.h / 2) : rect.y >= bottom ? bottom - (rect.y - rect.h / 2) : Number.NaN;
    const tries: HitRect[] = [];
    const slideX = Number.isFinite(needX) ? { ...rect, dx: needX } : null;
    const slideY = Number.isFinite(needY) ? { ...rect, dy: needY } : null;
    if (slideX && slideY) tries.push(...(Math.abs(needX) <= Math.abs(needY) ? [slideX, slideY] : [slideY, slideX]));
    else if (slideX) tries.push(slideX);
    else if (slideY) tries.push(slideY);
    const free = tries.find((next) => out.every((other, j) => j === i || !hitsOverlap(next, other)));
    if (free) {
      out[i] = free;
      return;
    }
    // No room to slide (another pad is there): shrink it to the grabber you see instead.
    const item = items.find((one) => one.id === rect.id);
    if (item) out[i] = { ...rect, w: Math.min(rect.w, Math.max(item.visW, 0)), h: Math.min(rect.h, Math.max(item.visH, 0)) };
  });
  return out;
}

/** True when two hit areas overlap: the test the look and the unit tests use. */
export function hitsOverlap(a: HitRect, b: HitRect): boolean {
  const ax = a.x + (a.dx ?? 0);
  const ay = a.y + (a.dy ?? 0);
  const bx = b.x + (b.dx ?? 0);
  const by = b.y + (b.dy ?? 0);
  return Math.abs(ax - bx) < (a.w + b.w) / 2 - 1e-3 && Math.abs(ay - by) < (a.h + b.h) / 2 - 1e-3;
}
