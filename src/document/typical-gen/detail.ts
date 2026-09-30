import { TEXT, bounds, shift, type Drawing, type Prim } from "./geometry.ts";
import { resolveHeights, type Conflict, type Move } from "./heights.ts";
import { doorElevations } from "./door-elevation.ts";
import { ceilingSection } from "./ceiling-view.ts";
import { keyList, notesBlock } from "./annotate.ts";
import { wiringDiagram, type WiringOut } from "./wiring.ts";
import { findCrossings } from "./check.ts";
import type { TypicalSpec } from "./types.ts";

/**
 * One typical detail column, top to bottom the way Schneider stacks it:
 * title, elevations (or ceiling section) with the keyed list, the operation
 * or note text, then the wiring diagram.
 */

export interface TypicalReport {
  moves: Move[];
  conflicts: Conflict[];
  /** Wire pairs that cross; the layout aims for none. */
  crossings: number;
}

export interface TypicalOut {
  drawing: Drawing;
  report: TypicalReport;
  wiring: WiringOut;
  /** Resolved centre heights above finished floor, by part id. */
  aff: Record<string, number>;
}

export interface DetailOptions {
  /** Column width in paper inches. Schneider runs three door columns on ANSI B. */
  width?: number;
}

export function generateTypical(spec: TypicalSpec, options: DetailOptions = {}): TypicalOut {
  const W = options.width ?? (spec.context.kind === "door" ? 3.9 : 5.6);
  const heights = resolveHeights(spec);
  const prims: Prim[] = [{ t: "text", x: W / 2, y: 0.2, s: spec.title, size: TEXT.title, anchor: "middle", bold: true, tag: "title" }];
  let y = 0.38;
  if (spec.context.kind === "door") {
    const elev = doorElevations(spec, spec.context, heights.aff);
    prims.push(...shift(elev.prims, 0, y));
    const kx = Math.min(elev.viewsRight + 0.12, W - 1.1);
    const keys = keyList(spec, kx, y + elev.ceilingY + 0.35, W - kx);
    prims.push(...keys.prims);
    y += Math.max(elev.height, elev.ceilingY + 0.35 + keys.height) + 0.2;
  } else {
    const sec = ceilingSection(spec, spec.context, heights.aff);
    prims.push(...shift(sec.prims, 0.3, y));
    y += sec.height + 0.35;
    const keys = keyList(spec, 0.8, y, W - 1);
    prims.push(...keys.prims);
    y += keys.height + 0.15;
  }
  if (spec.notes) {
    const n = notesBlock(spec.notes.heading, spec.notes.paragraphs, 0.3, y, W - 0.6);
    prims.push(...n.prims);
    y += n.height + 0.25;
  }
  const wiring = wiringDiagram(spec);
  const wb = bounds(wiring.prims);
  const dx = (W - wb.w) / 2 - wb.x;
  prims.push(...shift(wiring.prims, dx, y));
  const height = y + wiring.height;
  return {
    drawing: { width: Math.max(W, wb.w), height, prims },
    report: { moves: heights.moves, conflicts: heights.conflicts, crossings: findCrossings(wiring.segments).length },
    wiring,
    aff: heights.aff,
  };
}
