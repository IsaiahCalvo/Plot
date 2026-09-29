/**
 * Which room label a Device can "see". The nearest label is often the room
 * next door: a camera by a partition is closer to the neighbour's name than
 * to its own room's name in the middle of a big space (workflow-b walk: C-1-05
 * read Restroom from the Break Room, DC-1-03 read Workroom from Conference).
 * A person reading the plan looks for the name inside the same walls. So a
 * label counts the plan lines drawn between it and the Device, and the label
 * with the fewest lines in the way wins; distance only breaks a tie.
 */

/** The plan's ink as a grid of dark or light cells, one per rendered pixel. */
export type InkMask = { readonly width: number; readonly height: number; readonly dark: Uint8Array };

/** A pixel is ink when its luminance is under half: plan lines, not a pale fill or a hatch tint. */
export function inkMaskOf(rgba: Uint8ClampedArray, width: number, height: number): InkMask {
  const dark = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i += 1) {
    const r = rgba[i * 4]!;
    const g = rgba[i * 4 + 1]!;
    const b = rgba[i * 4 + 2]!;
    const a = rgba[i * 4 + 3]!;
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) * (a / 255) + 255 * (1 - a / 255);
    dark[i] = lum < 128 ? 1 : 0;
  }
  return { width, height, dark };
}

/**
 * How many separate runs of ink the straight path from (x0, y0) to (x1, y1)
 * crosses, in mask pixels. `skip` leaves out pixels that belong to the label
 * itself, so the letters of its own name are not counted as a wall.
 */
export function inkCrossings(mask: InkMask, x0: number, y0: number, x1: number, y1: number, skip: (x: number, y: number) => boolean): number {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  let runs = 0;
  let inInk = false;
  // A Device drawn on a wall starts in that wall's ink: that run is where it
  // sits, not a wall between it and a label (round 7 review).
  let leaving = true;
  for (let i = 0; i <= steps; i += 1) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps);
    const y = Math.round(y0 + ((y1 - y0) * i) / steps);
    if (x < 0 || y < 0 || x >= mask.width || y >= mask.height || skip(x, y)) {
      inInk = false;
      continue;
    }
    const ink = mask.dark[y * mask.width + x] === 1;
    if (leaving && ink) {
      inInk = true;
      continue;
    }
    leaving = false;
    if (ink && !inInk) runs += 1;
    inInk = ink;
  }
  return runs;
}

export type SightLabel = { readonly text: string; readonly xIn: number; readonly yIn: number };

/**
 * The label to name the room at (x, y): among labels within `reach`, the one
 * with no plan line in the way, then the nearest. No such label in reach is
 * an empty answer, never a guess from across the building or a wall.
 */
export function roomInSight<L extends SightLabel>(labels: readonly L[], x: number, y: number, reach: number, linesBetween: (label: L) => number): L | null {
  let best: { label: L; lines: number; d: number } | null = null;
  for (const label of labels) {
    const d = Math.hypot(label.xIn - x, label.yIn - y);
    if (d >= reach) continue;
    const lines = linesBetween(label);
    if (!best || lines < best.lines || (lines === best.lines && d < best.d)) {
      best = { label, lines, d };
    }
  }
  // A label behind a wall is the room next door: the corridor camera read
  // "Kitchen 107" (round 7 review). Blank is honest; a wrong room prints.
  return best && best.lines === 0 ? best.label : null;
}
