/**
 * Where each split bubble sits, the way Schneider sets them: touching its
 * Device when there is room, else a ring or two out with a leader back to the
 * glyph. A bubble may sit over the plan's lines (Schneider's often cross a
 * wall); it never sits on another bubble, another glyph, or a leader, and never
 * past the Viewport's edge. A bubble he dragged by hand stays where he put it,
 * and the rest flow round it.
 *
 * Paper inches throughout, with each answer measured from its Device's center.
 */

import { BoxGrid, segmentBox } from "./bubble-grid.ts";

type Rect = { left: number; top: number; right: number; bottom: number };
type Segment = { a: { x: number; y: number }; b: { x: number; y: number } };

export type BubbleInput = {
  /** The Device's center and glyph size. */
  readonly cx: number;
  readonly cy: number;
  readonly w: number;
  readonly h: number;
  /** His hand-set bubble center, from the Device's center. */
  readonly pinned?: { readonly dxIn: number; readonly dyIn: number; /** Where he bent its leader, from the Device's center. */ readonly knee?: { readonly dxIn: number; readonly dyIn: number } };
  /**
   * Where the last layout set this bubble. It stays there while that spot is
   * still clear (no glyph, bubble or own word under it, inside the frame), so
   * an edit moves only the bubbles it has to. Plot's own: AutoCAD and Visio
   * never lay tags out, so their tags never move unasked.
   */
  readonly kept?: { readonly dxIn: number; readonly dyIn: number };
  /**
   * A camera whose view cone shows: its compass heading (0 up, clockwise) and
   * the cone's width. Its bubble keeps off the view and the turn handle.
   */
  readonly aim?: { readonly headingDeg: number; readonly spreadDeg: number };
  /**
   * From the Device's center to its symbol's printed outline along (cos, sin):
   * the leader starts there, touching the symbol (glyph-reach.ts). Without it,
   * or where the ray meets no ink, the leader starts on the glyph's box.
   */
  readonly edge?: (cos: number, sin: number) => number | undefined;
  /** This bubble's own radius, when a long tag grows it past the Sheet's (tag-bubble.ts `bubbleOwnDiameterIn`). */
  readonly r?: number;
};

export type BubblePlace = {
  /** The bubble's center from the Device's center. */
  readonly dx: number;
  readonly dy: number;
  /** Glyph edge to the bubble's ring, from the Device's center; absent when they touch. */
  readonly leader?: BubbleLeader;
};

/**
 * A leader is straight, glyph to ring. One that would run through Plot's own
 * words takes a single bend (`bend`, from the Device's center) round them:
 * AutoCAD's multileader is drawn as "one or more segments", and drafting
 * manuals say never to run a leader through other work. Neither routes one by
 * itself; the bend at the words' corner is Plot's.
 */
export type BubbleLeader = { x1: number; y1: number; x2: number; y2: number; bend?: { x: number; y: number } };

/** The air between a bubble and the glyph it touches, and between two bubbles. */
export const BUBBLE_GAP_IN = 0.03;
/** How far a kept spot may sit over a limit it was set against (bubble spots are saved rounded). */
const KEPT_SLACK_IN = 0.001;
/** Past this much air a bubble draws a leader back to its glyph. */
export const LEADER_FROM_IN = 0.06;
/** Clear paper between a bubble and its symbol's ink past which a leader is drawn: 6 pt. */
const OUTLINE_LEADER_IN = 6 / 72;
/** Clear paper between a bubble and its symbol's box under which it reads as the symbol's own: 6 pt. */
const BY_SYMBOL_IN = 6 / 72;

/** Up first, as Schneider sets most, then round the compass. Degrees, y down. */
const DIRECTIONS = [270, 0, 90, 180, 315, 45, 135, 225, 292.5, 337.5, 22.5, 67.5, 112.5, 157.5, 202.5, 247.5];
const RINGS = 8;

const HARD = 1000;
const OUT_OF_BOUNDS = 1e6;
const LEADER_CROSS = 200;
const RING_COST = 30;
/** Two leaders crossing cost two rings out: worth a short step to untangle, never a long reach. */
const LEADER_KNOT = RING_COST * 2;
/** A bubble over a plan line costs less than one ring out. */
const LINE_COST = 8;
/** A bubble in a camera's view costs more than a ring out. */
const IN_VIEW_COST = RING_COST * 1.5;
/**
 * A bubble on the architect's words (a room name) costs more than one ring out: on a plan where the room names are
 * all that tells one door from the next (Manchester Phase 3, B02), a bubble takes a leader sooner than cover one.
 * It was 12, under a ring, and bubbles sat on GIRLS, LOUNGE, MEN and WOMEN with clear paper one step away.
 */
const TEXT_COST = 45;
/** Plot's own words on the plan (a door number, a keyed note oval, a route's size, a match line label): a bubble covers one only when nothing else is left. */
const OWN_TEXT_COST = 500;

/** Does a bubble out along `degrees` (screen, y down) sit in the camera's view? */
function inView(aim: BubbleInput["aim"], degrees: number): boolean {
  if (!aim || aim.spreadDeg >= 300) return false;
  const heading = aim.headingDeg - 90;
  const off = Math.abs((((degrees - heading) % 360) + 540) % 360 - 180);
  return off < aim.spreadDeg / 2 + 20;
}

/** From the glyph's center to its edge along a direction. */
export function edgeReach(w: number, h: number, cos: number, sin: number): number {
  const x = Math.abs(cos) > 1e-9 ? w / 2 / Math.abs(cos) : Infinity;
  const y = Math.abs(sin) > 1e-9 ? h / 2 / Math.abs(sin) : Infinity;
  return Math.min(x, y);
}

function circleHitsRect(x: number, y: number, r: number, rect: Rect): boolean {
  const nx = Math.min(Math.max(x, rect.left), rect.right) - x;
  const ny = Math.min(Math.max(y, rect.top), rect.bottom) - y;
  return nx * nx + ny * ny < r * r;
}

function segmentNear(seg: Segment, x: number, y: number): number {
  const dx = seg.b.x - seg.a.x;
  const dy = seg.b.y - seg.a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.min(1, Math.max(0, ((x - seg.a.x) * dx + (y - seg.a.y) * dy) / len2)) : 0;
  return Math.hypot(seg.a.x + dx * t - x, seg.a.y + dy * t - y);
}

/**
 * The leader from the symbol's outline to the ring, or none when the bubble
 * stands within LEADER_FROM_IN of the glyph's box. It touches both, with no
 * air at either end, as Schneider draws it.
 */
export function bubbleLeader(w: number, h: number, dx: number, dy: number, r: number, edge?: BubbleInput["edge"]): BubblePlace["leader"] {
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-9) return undefined;
  const cos = dx / dist;
  const sin = dy / dist;
  // Measured to the symbol as drawn, not its box: a reader is half as wide
  // as its box, so a bubble off its corner stands clear and needs a leader.
  const outline = edge?.(cos, sin) ?? edgeReach(w, h, cos, sin);
  const end = dist - r;
  // A bubble set right by its symbol's box is plainly its own and stays bare,
  // however thin the symbol is inside that box (Isaiah, Nov 3: no leader on a
  // tag that sits by its symbol). Past that, over 6 pt of paper between the
  // ring and the ink, the eye cannot tell whose bubble it is.
  if (end - Math.min(edgeReach(w, h, cos, sin), dist) < BY_SYMBOL_IN) return undefined;
  if (end - Math.min(outline, dist) < Math.max(LEADER_FROM_IN, edge ? OUTLINE_LEADER_IN : 0)) return undefined;
  const start = Math.min(outline, end);
  return { x1: cos * start, y1: sin * start, x2: cos * end, y2: sin * end };
}

function leaderSegment(item: BubbleInput, place: BubblePlace): Segment | null {
  const l = place.leader;
  return l ? { a: { x: item.cx + l.x1, y: item.cy + l.y1 }, b: { x: item.cx + l.x2, y: item.cy + l.y2 } } : null;
}

/** A leader's drawn pieces on the plan: one, or two either side of its bend. */
export function leaderPieces(cx: number, cy: number, l: BubbleLeader): Segment[] {
  const a = { x: cx + l.x1, y: cy + l.y1 };
  const b = { x: cx + l.x2, y: cy + l.y2 };
  if (!l.bend) return [{ a, b }];
  const m = { x: cx + l.bend.x, y: cy + l.bend.y };
  return [{ a, b: m }, { a: m, b }];
}

/** Whether a segment runs into a box (crosses an edge, or starts or ends inside it). */
function segmentHitsRect(seg: Segment, box: Rect): boolean {
  const inside = (p: Segment["a"]): boolean => p.x > box.left && p.x < box.right && p.y > box.top && p.y < box.bottom;
  if (inside(seg.a) || inside(seg.b)) return true;
  const c = [{ x: box.left, y: box.top }, { x: box.right, y: box.top }, { x: box.right, y: box.bottom }, { x: box.left, y: box.bottom }];
  return c.some((p, k) => segmentsCross(seg, { a: p, b: c[(k + 1) % 4]! }));
}

/** His own spots first, then the spots the last layout kept, then the rest. */
function held(item: BubbleInput): number {
  return item.pinned ? 2 : item.kept ? 1 : 0;
}

/** How many other glyphs sit within reach: the crowded place first, while room is left. */
function crowdOrder(items: readonly BubbleInput[], r: number): number[] {
  const reach = (r * 2 + BUBBLE_GAP_IN) * 2;
  const crowd = items.map((a) => items.filter((b) => b !== a && Math.hypot(a.cx - b.cx, a.cy - b.cy) < reach).length);
  return items
    .map((_, index) => index)
    .sort((a, b) => held(items[b]!) - held(items[a]!) || crowd[b]! - crowd[a]! || items[a]!.cy - items[b]!.cy || items[a]!.cx - items[b]!.cx || a - b);
}

/**
 * Every bubble on one Sheet, of diameter `diameterIn` unless a long tag's
 * own is larger (`BubbleInput.r`). `lines` are the
 * plan's drawn lines (Walls, Shapes) in the same inches; `bounds` the
 * Viewport's clear box.
 */
export function placeBubbles(
  items: readonly BubbleInput[],
  diameterIn: number,
  lines: readonly Segment[] = [],
  bounds?: Rect,
  /** The plan's own words (plan-text.ts), same inches: a bubble keeps off room names when it can. */
  texts: readonly (Rect & { readonly own?: boolean })[] = [],
): BubblePlace[] {
  const r = diameterIn / 2;
  const most = Math.max(r, ...items.map((item) => item.r ?? 0));
  const cell = Math.max(most * 4, 0.25);
  const grow = (box: Rect, by: number): Rect => ({ left: box.left - by, top: box.top - by, right: box.right + by, bottom: box.bottom + by });
  const glyphs = new BoxGrid<number>(cell);
  // Placed bubbles and leaders carry their owner and version: a bubble moved by the second look
  // leaves its old entry in the grid, skipped from then on.
  type Owned<T> = T & { readonly owner: number; readonly version: number };
  const circles = new BoxGrid<Owned<{ x: number; y: number; r: number }>>(cell);
  const leaders = new BoxGrid<Owned<{ seg: Segment }>>(cell);
  const version = items.map(() => 0);
  /** Kept bubbles a stuck one looks past, to see whether they are all that is in its way. */
  let lookPast: ReadonlySet<number> = new Set();
  const live = (entry: { owner: number; version: number }, self: number): boolean => entry.owner !== self && version[entry.owner] === entry.version && !lookPast.has(entry.owner);
  const walls = new BoxGrid<Segment>(cell);
  const rects = items.map((item): Rect => ({ left: item.cx - item.w / 2, top: item.cy - item.h / 2, right: item.cx + item.w / 2, bottom: item.cy + item.h / 2 }));
  rects.forEach((rect, index) => glyphs.add(rect, index));
  for (const line of lines) walls.add(segmentBox(line), line);
  const words = new BoxGrid<Rect & { readonly own?: boolean }>(cell);
  for (const text of texts) words.add(text, text);
  const out: BubblePlace[] = items.map(() => ({ dx: 0, dy: 0 }));
  /** What this spot costs `index`, against every other bubble placed so far. */
  const costAt = (index: number, dx: number, dy: number, base: number): { place: BubblePlace; cost: number; blocked: boolean } => {
    const item = items[index]!;
    const ri = item.r ?? r;
    const x = item.cx + dx;
    const y = item.cy + dy;
    const place: BubblePlace = { dx, dy, ...optionalLeader(bubbleLeader(item.w, item.h, dx, dy, ri, item.edge)) };
    let cost = base;
    // Something a bubble must never sit on: the frame's edge, a glyph, another bubble, Plot's own words.
    let blocked = false;
    if (bounds && (x - ri < bounds.left || y - ri < bounds.top || x + ri > bounds.right || y + ri > bounds.bottom)) {
      cost += OUT_OF_BOUNDS;
      // A kept spot is saved to 1/10000 in: rounding must not push it over a line it sat on.
      blocked ||= x - ri < bounds.left - KEPT_SLACK_IN || y - ri < bounds.top - KEPT_SLACK_IN || x + ri > bounds.right + KEPT_SLACK_IN || y + ri > bounds.bottom + KEPT_SLACK_IN;
    }
    // Its own symbol as drawn: a turned horn or camera reaches past its box at the corners, and a
    // bubble set by the box then touched the symbol (Specialty Steel HRN-1-05, YMCA: fifth look pass).
    const far = Math.hypot(dx, dy);
    if (item.edge && far > 1e-6) {
      const reach = item.edge(dx / far, dy / far);
      if (reach !== undefined && far < reach + ri + BUBBLE_GAP_IN / 2 - KEPT_SLACK_IN) {
        cost += HARD * 2;
        blocked = true;
      }
    }
    const disc = grow({ left: x, top: y, right: x, bottom: y }, ri + BUBBLE_GAP_IN);
    glyphs.near(disc, (other) => {
      if (circleHitsRect(x, y, ri + BUBBLE_GAP_IN / 2, rects[other]!)) {
        cost += other === index ? HARD * 2 : HARD;
        blocked = true;
      }
    });
    circles.near(grow(disc, most), (c) => {
      const apart = Math.hypot(c.x - x, c.y - y);
      if (live(c, index) && apart < ri + c.r + BUBBLE_GAP_IN) {
        cost += HARD;
        blocked ||= apart < ri + c.r + BUBBLE_GAP_IN - KEPT_SLACK_IN;
      }
    });
    leaders.near(disc, (l) => {
      if (live(l, index) && segmentNear(l.seg, x, y) < ri) cost += LEADER_CROSS;
    });
    const mine = leaderSegment(item, place);
    if (mine) {
      const reach = segmentBox(mine);
      circles.near(grow(reach, most), (c) => {
        if (live(c, index) && segmentNear(mine, c.x, c.y) < c.r) cost += LEADER_CROSS;
      });
      // Two leaders that cross read as a knot: the eye cannot follow either to its Device.
      leaders.near(reach, (l) => {
        if (live(l, index) && segmentsCross(mine, l.seg)) cost += LEADER_KNOT;
      });
      glyphs.near(reach, (other) => {
        const glyph = rects[other]!;
        const half = Math.max(glyph.right - glyph.left, glyph.bottom - glyph.top) / 2;
        if (other !== index && segmentNear(mine, (glyph.left + glyph.right) / 2, (glyph.top + glyph.bottom) / 2) < half) cost += LEADER_CROSS / 2;
      });
    }
    walls.near(disc, (line) => {
      if (segmentNear(line, x, y) < ri) cost += LINE_COST;
    });
    words.near(disc, (text) => {
      if (circleHitsRect(x, y, ri + (text.own ? BUBBLE_GAP_IN : 0), text)) {
        cost += text.own ? OWN_TEXT_COST : TEXT_COST;
        if (text.own) blocked = true;
      }
    });
    return { place, cost, blocked };
  };
  /** Bubbles that stay where they are: his own, and kept spots still clear. */
  const fixed = items.map((item) => Boolean(item.pinned));
  /** The cheapest spot for `index`, ring by ring out, stopping once a nearer ring has won. */
  const bestFor = (index: number): { place: BubblePlace; cost: number } => {
    const item = items[index]!;
    const ri = item.r ?? r;
    if (item.pinned) return { ...costAt(index, item.pinned.dxIn, item.pinned.dyIn, 0), cost: -Infinity };
    let best: { place: BubblePlace; cost: number } | null = null;
    for (let ring = 0; ring < RINGS && !(best && best.cost < RING_COST * ring); ring += 1) {
      for (let order = 0; order < DIRECTIONS.length; order += 1) {
        const degrees = DIRECTIONS[order]!;
        const angle = (degrees * Math.PI) / 180;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const dist = Math.max(edgeReach(item.w, item.h, cos, sin), item.edge?.(cos, sin) ?? 0) + ri + BUBBLE_GAP_IN + ring * r * 0.7;
        const found = costAt(index, round(cos * dist), round(sin * dist), ring * RING_COST + order * 0.5 + (inView(item.aim, degrees) ? IN_VIEW_COST : 0));
        if (!best || found.cost < best.cost) best = found;
      }
    }
    return best!;
  };
  const settle = (index: number, chosen: { place: BubblePlace; cost: number }): void => {
    const item = items[index]!;
    const v = (version[index] ?? 0) + 1;
    version[index] = v;
    out[index] = chosen.place;
    const at = { x: item.cx + chosen.place.dx, y: item.cy + chosen.place.dy, r: item.r ?? r, owner: index, version: v };
    circles.add({ left: at.x, top: at.y, right: at.x, bottom: at.y }, at);
    const seg = leaderSegment(item, chosen.place);
    if (seg) leaders.add(segmentBox(seg), { seg, owner: index, version: v });
  };
  const order = crowdOrder(items, r);
  // His spots and every kept spot still clear go down first, so a bubble that must move
  // finds room round all of them and never takes a kept neighbour's place (which would
  // move that one in turn).
  const rest: number[] = [];
  for (const index of order) {
    const item = items[index]!;
    if (item.pinned) {
      settle(index, bestFor(index));
      continue;
    }
    const there = item.kept ? costAt(index, item.kept.dxIn, item.kept.dyIn, 0) : null;
    if (there && !there.blocked) {
      fixed[index] = true;
      settle(index, there);
    } else rest.push(index);
  }
  // A bubble pushed off its kept spot that finds room only far out or across other work
  // (a long leader through the plan) reads worse than a neighbour stepping aside. When
  // looking past the kept bubbles near it gives a close clear spot, the ones on that spot
  // step aside and are set again after it; they never push another. Plot's own trade.
  const queue = [...rest];
  const steppedAside = new Set<number>();
  for (let k = 0; k < queue.length; k += 1) {
    const index = queue[k]!;
    let best = bestFor(index);
    if (items[index]!.kept && !steppedAside.has(index) && best.cost > STUCK_COST) {
      lookPast = new Set(items.map((_, other) => other).filter((other) => fixed[other] && !items[other]!.pinned));
      const past = bestFor(index);
      lookPast = new Set();
      if (past.cost <= STUCK_COST) {
        const ri = items[index]!.r ?? r;
        const x = items[index]!.cx + past.place.dx;
        const y = items[index]!.cy + past.place.dy;
        const inWay = items
          .map((_, other) => other)
          .filter((other) => fixed[other] && !items[other]!.pinned && Math.hypot(items[other]!.cx + out[other]!.dx - x, items[other]!.cy + out[other]!.dy - y) < ri + (items[other]!.r ?? r) + BUBBLE_GAP_IN);
        for (const other of inWay) {
          fixed[other] = false;
          version[other] = (version[other] ?? 0) + 1;
          steppedAside.add(other);
          queue.push(other);
        }
        best = past;
      }
    }
    settle(index, best);
  }
  // A second look, as a drafter tidies a crowded corner: each bubble is set again against all the
  // others, now that every one is down (the first pass only saw those placed before it). It moves
  // only when that is cheaper, so a clear Sheet never changes.
  for (let pass = 0; pass < SETTLE_PASSES; pass += 1) {
    let moved = false;
    for (const index of order) {
      if (fixed[index]) continue;
      const now = costAt(index, out[index]!.dx, out[index]!.dy, baseOf(items[index]!, out[index]!, r));
      if (now.cost <= 0) continue;
      const next = bestFor(index);
      if (next.cost < now.cost - 1e-6) {
        settle(index, next);
        moved = true;
      }
    }
    if (!moved) break;
  }
  bendAtKnees(items, out, r);
  bendRoundWords(items, out, r, rects, texts.filter((text) => text.own));
  return out;
}

/** Past this a bubble pushed off its kept spot is stuck: its leader runs across a bubble, or it sits rings out. */
const STUCK_COST = LEADER_CROSS;

/** A bent leader may run this much longer than the straight one, or it stays straight. */
const BEND_REACH = 1.6;
/**
 * The leader of a bubble he set with a bend: from the symbol's outline toward the bend, then to the ring. It is
 * his path, drawn as given while the bubble stands on his spot. A bend inside the symbol or the ring is no bend.
 */
export function kneeLeader(item: Pick<BubbleInput, "w" | "h" | "edge">, dx: number, dy: number, r: number, knee: { readonly dxIn: number; readonly dyIn: number }): BubbleLeader | undefined {
  const toBend = Math.hypot(knee.dxIn, knee.dyIn);
  const tx = dx - knee.dxIn;
  const ty = dy - knee.dyIn;
  const toRing = Math.hypot(tx, ty);
  if (toBend < 1e-9 || toRing <= r + 1e-6) return undefined;
  const cos = knee.dxIn / toBend;
  const sin = knee.dyIn / toBend;
  const start = Math.min(item.edge?.(cos, sin) ?? edgeReach(item.w, item.h, cos, sin), toBend);
  if (toBend - start < 1e-6) return undefined;
  const round = (v: number): number => Math.round(v * 10000) / 10000;
  return { x1: round(cos * start), y1: round(sin * start), x2: round(dx - (tx / toRing) * r), y2: round(dy - (ty / toRing) * r), bend: { x: round(knee.dxIn), y: round(knee.dyIn) } };
}

function bendAtKnees(items: readonly BubbleInput[], out: BubblePlace[], r: number): void {
  items.forEach((item, index) => {
    const knee = item.pinned?.knee;
    const place = out[index]!;
    // Moved off his spot (it was taken): the bend was for that spot, so the leader runs straight.
    if (!knee || !item.pinned || Math.hypot(place.dx - item.pinned.dxIn, place.dy - item.pinned.dyIn) > 1e-6) return;
    const leader = kneeLeader(item, place.dx, place.dy, item.r ?? r, knee);
    if (leader) out[index] = { ...place, leader };
  });
}

/** The sharpest turn a bend may make: a leader that doubles back no longer reads as one line. */
const BEND_MOST_DEG = 90;

/**
 * Each leader that runs through Plot's own words (a closet name, a door
 * number) bends once, at a corner of those words, when that clears them
 * without running into another bubble, glyph, word or leader. The shortest
 * such bend wins; with none, the leader stays straight.
 */
function bendRoundWords(items: readonly BubbleInput[], out: BubblePlace[], r: number, glyphs: readonly Rect[], words: readonly Rect[]): void {
  if (words.length === 0) return;
  const centers = out.map((place, index) => ({ x: items[index]!.cx + place.dx, y: items[index]!.cy + place.dy, r: items[index]!.r ?? r }));
  const pieces = (index: number): Segment[] => {
    const l = out[index]!.leader;
    return l ? leaderPieces(items[index]!.cx, items[index]!.cy, l) : [];
  };
  const clear = (index: number, seg: Segment): boolean => {
    if (words.some((box) => segmentHitsRect(seg, box))) return false;
    if (centers.some((c, other) => other !== index && segmentNear(seg, c.x, c.y) < c.r)) return false;
    if (glyphs.some((box, other) => other !== index && segmentHitsRect(seg, box))) return false;
    return out.every((_, other) => other === index || pieces(other).every((piece) => !segmentsCross(seg, piece)));
  };
  out.forEach((place, index) => {
    const item = items[index]!;
    const l = place.leader;
    if (!l || l.bend) return;
    const straight = leaderPieces(item.cx, item.cy, l)[0]!;
    const blocking = words.filter((box) => segmentHitsRect(straight, box));
    if (blocking.length === 0) return;
    const c = centers[index]!;
    const longest = Math.hypot(c.x - item.cx, c.y - item.cy) * BEND_REACH;
    // A quarter of a bubble clear of the words, so the bend never reads as their box's corner (Plot's choice).
    const pad = r * 0.25;
    const corners = blocking.flatMap((box) => [
      { x: box.left - pad, y: box.top - pad },
      { x: box.right + pad, y: box.top - pad },
      { x: box.right + pad, y: box.bottom + pad },
      { x: box.left - pad, y: box.bottom + pad },
    ]);
    let best: { leader: BubbleLeader; length: number } | null = null;
    for (const v of corners) {
      const gx = v.x - item.cx;
      const gy = v.y - item.cy;
      const toBend = Math.hypot(gx, gy);
      const tx = c.x - v.x;
      const ty = c.y - v.y;
      const toRing = Math.hypot(tx, ty);
      if (toBend < 1e-9 || toRing <= c.r + LEADER_FROM_IN) continue;
      const cos = gx / toBend;
      const sin = gy / toBend;
      const start = item.edge?.(cos, sin) ?? edgeReach(item.w, item.h, cos, sin);
      if (toBend <= start + LEADER_FROM_IN) continue;
      const turn = Math.acos(Math.max(-1, Math.min(1, (cos * tx + sin * ty) / toRing))) * (180 / Math.PI);
      if (turn > BEND_MOST_DEG) continue;
      const length = toBend + toRing;
      if (length > longest || (best && length >= best.length)) continue;
      const leader: BubbleLeader = {
        x1: round(cos * start),
        y1: round(sin * start),
        x2: round(c.x - item.cx - (tx / toRing) * c.r),
        y2: round(c.y - item.cy - (ty / toRing) * c.r),
        bend: { x: round(gx), y: round(gy) },
      };
      if (leaderPieces(item.cx, item.cy, leader).every((seg) => clear(index, seg))) best = { leader, length };
    }
    if (best) out[index] = { ...place, leader: best.leader };
  });
}

/** How many times the crowded bubbles are looked at again once all are down. */
const SETTLE_PASSES = 2;

/** The ring and direction cost of a spot already chosen, worked back from where it sits. */
function baseOf(item: BubbleInput, place: BubblePlace, r: number): number {
  const ri = item.r ?? r;
  const dist = Math.hypot(place.dx, place.dy);
  if (dist < 1e-9) return 0;
  const cos = place.dx / dist;
  const sin = place.dy / dist;
  const ring = Math.max(0, Math.round((dist - edgeReach(item.w, item.h, cos, sin) - ri - BUBBLE_GAP_IN) / (r * 0.7)));
  let degrees = (Math.atan2(sin, cos) * 180) / Math.PI;
  if (degrees < 0) degrees += 360;
  const order = DIRECTIONS.findIndex((d) => Math.abs(((d - degrees + 540) % 360) - 180) < 1e-3);
  return ring * RING_COST + Math.max(0, order) * 0.5 + (inView(item.aim, degrees) ? IN_VIEW_COST : 0);
}

/** Whether two segments cross (touching ends do not count). */
function segmentsCross(s: Segment, t: Segment): boolean {
  const side = (p: Segment["a"], q: Segment["a"], o: Segment["a"]): number => Math.sign((q.x - p.x) * (o.y - p.y) - (q.y - p.y) * (o.x - p.x));
  return side(s.a, s.b, t.a) * side(s.a, s.b, t.b) < 0 && side(t.a, t.b, s.a) * side(t.a, t.b, s.b) < 0;
}

function optionalLeader(leader: BubblePlace["leader"]): { leader?: NonNullable<BubblePlace["leader"]> } {
  return leader ? { leader } : {};
}

const round = (value: number): number => Math.round(value * 10000) / 10000;
