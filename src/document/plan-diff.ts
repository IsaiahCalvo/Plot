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

export type PlanChanges = {
  /** Where the two pages differ, largest first, each 0 to 1 across and down the page. */
  readonly boxes: readonly PlanChangeBox[];
  /** The share of all ink that changed: near 1 is another drawing, not a revision. */
  readonly share: number;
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

/**
 * `before` and `after` are the two pages' lightness, row by row, both `width`
 * by `height`. Pages of two sizes are not compared: the caller draws both at
 * one size, or does not ask.
 */
export function planChanges(before: ArrayLike<number>, after: ArrayLike<number>, width: number, height: number): PlanChanges {
  const size = width * height;
  if (!(width > 0 && height > 0) || before.length < size || after.length < size) return { boxes: [], share: 0 };
  const a = inkMask(before, size);
  const b = inkMask(after, size);
  const nearA = grown(a, width, height);
  const nearB = grown(b, width, height);
  const cols = Math.ceil(width / CELL_PX);
  const rows = Math.ceil(height / CELL_PX);
  const counts = new Uint16Array(cols * rows);
  let ink = 0;
  let changed = 0;
  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    const cellRow = Math.floor(y / CELL_PX) * cols;
    for (let x = 0; x < width; x += 1) {
      const i = row + x;
      if (!a[i] && !b[i]) continue;
      ink += 1;
      if ((a[i] && !nearB[i]) || (b[i] && !nearA[i])) {
        changed += 1;
        const cell = cellRow + Math.floor(x / CELL_PX);
        if (counts[cell]! < 65535) counts[cell]! += 1;
      }
    }
  }
  // Changed cells that touch, corners too, are one change.
  const seen = new Uint8Array(cols * rows);
  const found: { box: PlanChangeBox; weight: number }[] = [];
  for (let start = 0; start < counts.length; start += 1) {
    if (seen[start] || counts[start]! < CELL_MIN) continue;
    let x0 = cols, y0 = rows, x1 = -1, y1 = -1, weight = 0;
    const stack = [start];
    seen[start] = 1;
    while (stack.length > 0) {
      const cell = stack.pop()!;
      const cx = cell % cols;
      const cy = (cell - cx) / cols;
      weight += counts[cell]!;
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
      box: { x0: (x0 * CELL_PX) / width, y0: (y0 * CELL_PX) / height, x1: Math.min(1, ((x1 + 1) * CELL_PX) / width), y1: Math.min(1, ((y1 + 1) * CELL_PX) / height) },
    });
  }
  const area = (box: PlanChangeBox): number => (box.x1 - box.x0) * (box.y1 - box.y0);
  found.sort((p, q) => area(q.box) - area(p.box) || q.weight - p.weight);
  return { boxes: found.slice(0, PLAN_CHANGE_MAX_BOXES).map((item) => item.box), share: ink > 0 ? changed / ink : 0 };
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
