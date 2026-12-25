/**
 * What changed between the plan a Sheet had and the plan that replaced it, as
 * Bluebeam's Overlay Pages and Compare Documents show a designer where a
 * re-issued background moved. Both pages are drawn at one size and compared
 * as ink: a spot is a change when one page has ink there and the other has
 * none near it. "Near" forgives the pixel or two a re-plotted PDF shifts.
 *
 * It works on lightness alone (0 black to 255 white), so the desk and the
 * command line can both feed it, and it answers in fractions of the page.
 */

export type PlanChangeBox = { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };

/** What a change is: ink only the new plan has, ink only the old one had, or both (a wall that moved within the box). */
export type PlanChangeKind = "added" | "removed" | "both";

/** A change's box and what it is. */
export type PlanChangeMark = PlanChangeBox & { readonly kind: PlanChangeKind };

/**
 * How far the new page's drawing sits from the old one's, in pixels of the
 * compared pages: a wall at x on the old page is at x + dx on the new. A
 * re-plotted set often moves the whole drawing on the sheet (a new crop, a
 * new title block margin), which would mark every line as changed.
 */
export type PlanShift = { readonly dx: number; readonly dy: number };

export type PlanChanges = {
  /** Where the two pages differ, largest first, each 0 to 1 across and down the page. */
  readonly boxes: readonly PlanChangeMark[];
  /** The share of all ink that changed: near 1 is another drawing, not a revision. */
  readonly share: number;
  /** 1 where the old page had ink the new one has nowhere near, in the old page's pixels. */
  readonly removed?: Uint8Array;
  /** 1 where the new page has ink the old one had nowhere near, in the old page's pixels. */
  readonly added?: Uint8Array;
};

/** Darker than this is ink. Anti-aliased hairlines sit well above black. */
const INK_LUMA = 200;
/** A re-plotted page may sit this many pixels off and still be the same line. */
const NEAR_PX = 2;
/** The grid the changed pixels are counted on. */
const CELL_PX = 12;
/** Changed pixels a cell needs: under this is a stray dot of dither. */
const CELL_MIN = 5;
/** Changed pixels a whole change needs. */
const BOX_MIN = 30;
/** More boxes than this are not shown one by one: the reader gets the largest. */
export const PLAN_CHANGE_MAX_BOXES = 60;

function inkMask(luma: ArrayLike<number>, size: number): Uint8Array {
  const mask = new Uint8Array(size);
  for (let i = 0; i < size; i += 1) mask[i] = (luma[i] ?? 255) < INK_LUMA ? 1 : 0;
  return mask;
}

/** Each pixel within `NEAR_PX` of ink, by a box run across and then down. */
function grown(mask: Uint8Array, width: number, height: number): Uint8Array {
  const across = new Uint8Array(mask.length);
  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    let run = 0;
    for (let x = 0; x < width + NEAR_PX; x += 1) {
      if (x < width && mask[row + x]) run = 2 * NEAR_PX + 1;
      const at = x - NEAR_PX;
      if (run > 0 && at >= 0 && at < width) across[row + at] = 1;
      if (run > 0) run -= 1;
    }
  }
  const out = new Uint8Array(mask.length);
  for (let x = 0; x < width; x += 1) {
    let run = 0;
    for (let y = 0; y < height + NEAR_PX; y += 1) {
      if (y < height && across[y * width + x]) run = 2 * NEAR_PX + 1;
      const at = y - NEAR_PX;
      if (run > 0 && at >= 0 && at < height) out[at * width + x] = 1;
      if (run > 0) run -= 1;
    }
  }
  return out;
}

/** A change is "removed" or "added" when nine tenths of its changed ink is one kind. */
function changeKind(lost: number, all: number): PlanChangeKind {
  if (all <= 0) return "both";
  if (lost >= all * 0.9) return "removed";
  if (lost <= all * 0.1) return "added";
  return "both";
}

/** The mask read `shift` over: out[x, y] = mask[x + dx, y + dy], blank past the edge. */
function shiftedMask(mask: Uint8Array, width: number, height: number, shift: PlanShift): Uint8Array {
  const dx = Math.round(shift.dx);
  const dy = Math.round(shift.dy);
  if (dx === 0 && dy === 0) return mask;
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < height; y += 1) {
    const sy = y + dy;
    if (sy < 0 || sy >= height) continue;
    for (let x = 0; x < width; x += 1) {
      const sx = x + dx;
      if (sx >= 0 && sx < width) out[y * width + x] = mask[sy * width + sx]!;
    }
  }
  return out;
}

/** Ink pixels of `mask`, as indexes. */
function inkAt(mask: Uint8Array): Uint32Array {
  let n = 0;
  for (let i = 0; i < mask.length; i += 1) n += mask[i]!;
  const out = new Uint32Array(n);
  let k = 0;
  for (let i = 0; i < mask.length; i += 1) if (mask[i]) out[k++] = i;
  return out;
}

/** How many of `points` (ink of the old page) land on ink of `other` read `dx`, `dy` over. */
function overlap(points: Uint32Array, other: Uint8Array, width: number, height: number, dx: number, dy: number): number {
  let hits = 0;
  for (let k = 0; k < points.length; k += 1) {
    const i = points[k]!;
    const x = (i % width) + dx;
    const y = ((i - (i % width)) / width) + dy;
    if (x >= 0 && y >= 0 && x < width && y < height && other[y * width + x]) hits += 1;
  }
  return hits;
}

/** Each block of `f` by `f` pixels that holds any ink, as one pixel. */
function shrunk(mask: Uint8Array, width: number, height: number, f: number): { mask: Uint8Array; width: number; height: number } {
  const w = Math.ceil(width / f);
  const h = Math.ceil(height / f);
  const out = new Uint8Array(w * h);
  for (let y = 0; y < height; y += 1) {
    const row = Math.floor(y / f) * w;
    for (let x = 0; x < width; x += 1) if (mask[y * width + x]) out[row + Math.floor(x / f)] = 1;
  }
  return { mask: out, width: w, height: h };
}

/** How far a re-plotted page may have moved its drawing: a tenth of the page's long side. */
const SHIFT_REACH = 0.1;
/** Below this many pixels a shift is the re-plot jitter `NEAR_PX` forgives already. */
const SHIFT_MIN_PX = 3;
/** The best shift must line up this much more ink than none, or the drawing did not move. */
const SHIFT_GAIN = 1.25;

/**
 * Where the new page's drawing sits against the old one's, as Bluebeam's
 * Align Pages and Open PDF Studio's automatic alignment find it before a
 * compare. The best whole-page move is searched on a coarse copy of both
 * pages, then fine-tuned at full size. No move when none lines up clearly
 * more ink than staying put, so a revised plan is not slid to fit its edits.
 */
export function planShift(before: ArrayLike<number>, after: ArrayLike<number>, width: number, height: number): PlanShift {
  const size = width * height;
  const none = { dx: 0, dy: 0 };
  if (!(width > 0 && height > 0) || before.length < size || after.length < size) return none;
  const a = inkMask(before, size);
  const b = inkMask(after, size);
  const f = Math.max(1, Math.round(Math.max(width, height) / 300));
  const sa = shrunk(a, width, height, f);
  const sb = shrunk(b, width, height, f);
  const coarse = inkAt(sa.mask);
  if (coarse.length === 0) return none;
  const reach = Math.max(1, Math.round((Math.max(sa.width, sa.height) * SHIFT_REACH)));
  let best = { dx: 0, dy: 0, hits: overlap(coarse, sb.mask, sa.width, sa.height, 0, 0) };
  for (let dy = -reach; dy <= reach; dy += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      const hits = overlap(coarse, sb.mask, sa.width, sa.height, dx, dy);
      if (hits > best.hits || (hits === best.hits && Math.abs(dx) + Math.abs(dy) < Math.abs(best.dx) + Math.abs(best.dy))) best = { dx, dy, hits };
    }
  }
  const fine = inkAt(a);
  const still = overlap(fine, b, width, height, 0, 0);
  let top = { dx: best.dx * f, dy: best.dy * f, hits: -1 };
  for (let dy = best.dy * f - f; dy <= best.dy * f + f; dy += 1) {
    for (let dx = best.dx * f - f; dx <= best.dx * f + f; dx += 1) {
      const hits = overlap(fine, b, width, height, dx, dy);
      if (hits > top.hits) top = { dx, dy, hits };
    }
  }
  if (Math.hypot(top.dx, top.dy) < SHIFT_MIN_PX) return none;
  if (top.hits < still * SHIFT_GAIN || top.hits < fine.length * 0.3) return none;
  return { dx: top.dx, dy: top.dy };
}

/**
 * `before` and `after` are the two pages' lightness, row by row, both `width`
 * by `height`. Pages of two sizes are not compared: the caller draws both at
 * one size, or does not ask.
 */
export function planChanges(before: ArrayLike<number>, after: ArrayLike<number>, width: number, height: number, shift: PlanShift = { dx: 0, dy: 0 }): PlanChanges {
  const size = width * height;
  if (!(width > 0 && height > 0) || before.length < size || after.length < size) return { boxes: [], share: 0 };
  const a = inkMask(before, size);
  shift = { dx: Math.round(shift.dx), dy: Math.round(shift.dy) };
  const b = shiftedMask(inkMask(after, size), width, height, shift);
  const nearA = grown(a, width, height);
  const nearB = grown(b, width, height);
  const cols = Math.ceil(width / CELL_PX);
  const rows = Math.ceil(height / CELL_PX);
  const counts = new Uint16Array(cols * rows);
  const gone = new Uint32Array(cols * rows);
  const removed = new Uint8Array(size);
  const added = new Uint8Array(size);
  let ink = 0;
  let changed = 0;
  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    const cellRow = Math.floor(y / CELL_PX) * cols;
    const rowOff = y + shift.dy < 0 || y + shift.dy >= height;
    for (let x = 0; x < width; x += 1) {
      const i = row + x;
      if (!a[i] && !b[i]) continue;
      // Past the new page's edge once lined up: nothing there to compare with.
      if (rowOff || x + shift.dx < 0 || x + shift.dx >= width) continue;
      ink += 1;
      const lost = a[i] === 1 && !nearB[i];
      const fresh = b[i] === 1 && !nearA[i];
      if (lost) removed[i] = 1;
      if (fresh) added[i] = 1;
      if (lost || fresh) {
        changed += 1;
        const cell = cellRow + Math.floor(x / CELL_PX);
        if (counts[cell]! < 65535) counts[cell]! += 1;
        if (lost && !fresh) gone[cell]! += 1;
      }
    }
  }
  // Changed cells that touch, corners too, are one change.
  const seen = new Uint8Array(cols * rows);
  const found: { box: PlanChangeMark; weight: number }[] = [];
  for (let start = 0; start < counts.length; start += 1) {
    if (seen[start] || counts[start]! < CELL_MIN) continue;
    let x0 = cols, y0 = rows, x1 = -1, y1 = -1, weight = 0, lostWeight = 0;
    const stack = [start];
    seen[start] = 1;
    while (stack.length > 0) {
      const cell = stack.pop()!;
      const cx = cell % cols;
      const cy = (cell - cx) / cols;
      weight += counts[cell]!;
      lostWeight += gone[cell]!;
      x0 = Math.min(x0, cx); y0 = Math.min(y0, cy); x1 = Math.max(x1, cx); y1 = Math.max(y1, cy);
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
          const next = ny * cols + nx;
          if (seen[next] || counts[next]! < CELL_MIN) continue;
          seen[next] = 1;
          stack.push(next);
        }
      }
    }
    if (weight < BOX_MIN) continue;
    found.push({
      weight,
      box: { x0: (x0 * CELL_PX) / width, y0: (y0 * CELL_PX) / height, x1: Math.min(1, ((x1 + 1) * CELL_PX) / width), y1: Math.min(1, ((y1 + 1) * CELL_PX) / height), kind: changeKind(lostWeight, weight) },
    });
  }
  const area = (box: PlanChangeBox): number => (box.x1 - box.x0) * (box.y1 - box.y0);
  found.sort((p, q) => area(q.box) - area(p.box) || q.weight - p.weight);
  return { boxes: found.slice(0, PLAN_CHANGE_MAX_BOXES).map((item) => item.box), share: ink > 0 ? changed / ink : 0, removed, added };
}

/** Past this share of changed ink the new page is another drawing: nothing useful to point at. */
export const PLAN_CHANGE_OTHER_DRAWING = 0.6;

/**
 * The Devices that sit where the plan changed. `placement` is where the page
 * sits on the Sheet (Viewport inches); a Device counts when it is inside a
 * change or within `reachIn` of one, since a symbol sits beside the wall it
 * is on, not on it.
 */
export function devicesAtPlanChanges<T extends { readonly placement: { readonly xIn: number; readonly yIn: number } }>(
  devices: readonly T[],
  boxes: readonly PlanChangeBox[],
  placement: { readonly xIn: number; readonly yIn: number; readonly widthIn: number; readonly heightIn: number },
  reachIn = 0.2,
): T[] {
  if (!(placement.widthIn > 0 && placement.heightIn > 0)) return [];
  const inches = boxes.map((box) => planChangeBoxIn(box, placement));
  return devices.filter((device) => inches.some((box) => device.placement.xIn >= box.x - reachIn && device.placement.xIn <= box.x + box.w + reachIn && device.placement.yIn >= box.y - reachIn && device.placement.yIn <= box.y + box.h + reachIn));
}

/** A change's box on the Sheet, Viewport inches. */
export function planChangeBoxIn(box: PlanChangeBox, placement: { readonly xIn: number; readonly yIn: number; readonly widthIn: number; readonly heightIn: number }): { x: number; y: number; w: number; h: number } {
  return { x: placement.xIn + box.x0 * placement.widthIn, y: placement.yIn + box.y0 * placement.heightIn, w: (box.x1 - box.x0) * placement.widthIn, h: (box.y1 - box.y0) * placement.heightIn };
}
