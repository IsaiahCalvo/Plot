import { boxRects, findBox, GRID_IN, handArea, railsOf, rackItems, U_IN, type HandBox, type HandLayout, type Rect } from "./hand-gear.ts";
import { partOf, type HandPart } from "./hand-parts.ts";

/**
 * Where a dropped box lands (BUILD-PLAN slice 18): rack gear dropped over a
 * rack snaps to its U rows, the nearest free rows to where he let go; every
 * other box, and rack gear off a rack, snaps to the grid (2 in on a wall,
 * 1/2 in in a panel) and stays inside the drawing. The desk, the CLI and the
 * steps all call this, so a box lands the same way from each.
 */

export type Landing = {
  readonly xIn: number;
  readonly yIn: number;
  readonly rack?: { readonly box: string; readonly u: number };
  /** Plain words when it did not land where he asked. */
  readonly said?: string;
};

type View = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };

export class HandGearError extends Error {
  readonly name = "HandGearError";
}

const snap = (v: number, step: number) => Math.round(v / step) * step;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** U rows taken in a rack, by its other boxes. */
function takenRows(layout: HandLayout, rackId: string, ignore?: string): Set<number> {
  const rows = new Set<number>();
  for (const b of rackItems(layout, rackId)) {
    if (b.id === ignore) continue;
    const n = partOf(b.part)?.units ?? 1;
    for (let k = 0; k < n; k += 1) rows.add(b.rack!.u + k);
  }
  return rows;
}

const fitsAt = (taken: Set<number>, u: number, n: number, units: number) => u >= 1 && u + n - 1 <= units && Array.from({ length: n }, (_, k) => u + k).every((row) => !taken.has(row));

/** The free U nearest the one he wants, or null when the rack has no room. */
export function freeU(layout: HandLayout, rack: HandBox, n: number, want: number, ignore?: string): number | null {
  const units = partOf(rack.part)?.units ?? 0;
  const taken = takenRows(layout, rack.id, ignore);
  for (let d = 0; d <= units; d += 1) {
    for (const u of d === 0 ? [want] : [want + d, want - d]) if (fitsAt(taken, u, n, units)) return u;
  }
  return null;
}

/** The rack under a point, real inches. */
function rackAt(layout: HandLayout, rects: Map<string, Rect>, cx: number, cy: number, ignore?: string): HandBox | undefined {
  return [...layout.boxes].reverse().find((b) => {
    if (b.id === ignore || partOf(b.part)?.role !== "rack") return false;
    const r = rects.get(b.id);
    return !!r && cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h;
  });
}

/** Finest step a nudge takes, real inches. */
const FINE_IN = 1 / 16;

function onGrid(layout: HandLayout, part: HandPart, view: View, xIn: number, yIn: number, fine?: number): { xIn: number; yIn: number } {
  const area = handArea(layout, view);
  const step = fine !== undefined && Number.isFinite(fine) ? Math.min(GRID_IN[layout.kind], Math.max(FINE_IN, fine)) : GRID_IN[layout.kind];
  return { xIn: clamp(snap(xIn, step), 0, Math.max(0, area.w - part.size.w)), yIn: clamp(snap(yIn, step), 0, Math.max(0, area.h - part.size.h)) };
}

const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * A spot for a part he tapped rather than dragged (or an agent added with no
 * spot): rack gear goes in the first rack with room, at its top free row;
 * plywood beside the plywood already up; any other box at the first clear
 * spot on the grid, reading left to right and top to bottom.
 */
export function freeSpot(layout: HandLayout, part: HandPart, view: View): Landing {
  if (part.role === "rackGear") {
    for (const rack of layout.boxes.filter((b) => partOf(b.part)?.role === "rack")) {
      const units = partOf(rack.part)?.units ?? 0;
      const u = freeU(layout, rack, part.units ?? 1, units - (part.units ?? 1) + 1);
      if (u !== null) return { xIn: 0, yIn: 0, rack: { box: rack.id, u } };
    }
  }
  const area = handArea(layout, view);
  const rects = boxRects(layout);
  const flat = (b: HandBox) => ["plywood", "trough"].includes(partOf(b.part)?.role ?? "");
  const mine = part.role === "plywood" || part.role === "trough";
  const others = layout.boxes.filter((b) => !b.rack && flat(b) === mine).map((b) => rects.get(b.id)!).filter(Boolean);
  const step = GRID_IN[layout.kind] * 2;
  const pad = part.role === "plywood" ? 0 : step;
  for (let y = pad; y + part.size.h <= area.h; y += step) {
    for (let x = pad; x + part.size.w <= area.w; x += step) {
      const spot = { x, y, w: part.size.w, h: part.size.h };
      const m = mine ? 0 : 1;
      if (!others.some((o) => overlaps(spot, { x: o.x - m, y: o.y - m, w: o.w + 2 * m, h: o.h + 2 * m }))) return { xIn: x, yIn: y };
    }
  }
  return onGrid(layout, part, view, 0, 0);
}

/**
 * Where a part lands with its top-left at (xIn, yIn). `ignore`: the box
 * being moved. `want`: a rack named outright (the CLI's --rack and --u),
 * which must have the room or the step is refused. `step`: a snap finer than
 * the grid, real inches (Visio's Shift+arrow nudge), never under 1/16 in.
 */
export function settle(layout: HandLayout, part: HandPart, view: View, xIn: number, yIn: number, ignore?: string, want?: { rack: string; u?: number }, step?: number): Landing {
  const n = part.units ?? 1;
  if (want) {
    const rack = findBox(layout, want.rack);
    if (!rack || partOf(rack.part)?.role !== "rack") throw new HandGearError(`There is no rack "${want.rack}" on this Sheet.`);
    if (part.role !== "rackGear") throw new HandGearError(`${part.label} does not go in a rack. Put it on the wall.`);
    const units = partOf(rack.part)?.units ?? 0;
    const u = want.u ?? freeU(layout, rack, n, units - n + 1, ignore);
    if (u === null || !fitsAt(takenRows(layout, rack.id, ignore), u, n, units)) {
      throw new HandGearError(u === null ? `${rack.tag || "The rack"} has no room for ${n}U.` : `U${u} of ${rack.tag || "the rack"} is taken or past its top. Pick another U, or leave --u off for the first free one.`);
    }
    return { xIn: 0, yIn: 0, rack: { box: rack.id, u } };
  }
  const rects = boxRects(layout);
  if (part.role === "rackGear") {
    const rack = rackAt(layout, rects, xIn + part.size.w / 2, yIn + (n * U_IN) / 2, ignore);
    const rackPart = rack ? partOf(rack.part) : undefined;
    if (rack && rackPart) {
      const units = rackPart.units ?? 1;
      const rails = railsOf(rects.get(rack.id)!, units);
      const fromTop = Math.round((yIn - rails.y) / U_IN);
      const u = freeU(layout, rack, n, clamp(units - fromTop - n + 1, 1, Math.max(1, units - n + 1)), ignore);
      if (u !== null) return { xIn: 0, yIn: 0, rack: { box: rack.id, u } };
      return { ...onGrid(layout, part, view, rects.get(rack.id)!.x + rects.get(rack.id)!.w + 4, yIn, step), said: `${rack.tag || "The rack"} has no room for ${n}U, so it sits on the wall beside it.` };
    }
  }
  return onGrid(layout, part, view, xIn, yIn, step);
}
