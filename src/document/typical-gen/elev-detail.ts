import { TEXT, bounds, pt, shift, wrap, type Prim } from "./geometry.ts";
import { resolveHeights } from "./heights.ts";
import { keyList, notesBlock } from "./annotate.ts";
import { keyNumbers } from "./parts.ts";
import { wiringDiagram } from "./wiring.ts";
import { avWiringDiagram } from "./av-wiring.ts";
import { findCrossings } from "./check.ts";
import { elevView } from "./elev-view.ts";
import type { ElevContext, TypicalSpec } from "./types.ts";
import type { TypicalOut } from "./detail.ts";
import { undrawnConductors } from "./detail.ts";

/**
 * One elevation column (M6 intrusion alarm, M7 cellular booster), stacked as
 * the other generated typicals are: title, the views side by side, the keyed
 * list, the notes, then the wiring diagram. The wiring draws each cable from
 * part to part (avLines: the panel's or amplifier's own terminals out to each
 * device), with end-of-line resistors where the maker puts them.
 */

const GAP = pt(24);

export function elevTypical(spec: TypicalSpec, ctx: ElevContext): TypicalOut {
  const heights = resolveHeights(spec);
  const keys = keyNumbers(spec);
  const views: Prim[] = [];
  let vx = 0;
  let vh = 0;
  for (const view of ctx.views) {
    const v = elevView(view, spec.parts, heights.aff, keys, vx, 0);
    views.push(...v.prims);
    vx += v.w + GAP;
    vh = Math.max(vh, v.h);
  }
  const viewsW = Math.max(0, vx - GAP);
  const wiring = spec.avLines ? avWiringDiagram(spec) : wiringDiagram(spec);
  const wb = bounds(wiring.prims);
  const W = Math.max(4.6, viewsW + pt(48), wb.w + pt(48));
  const titleLines = wrap(spec.title, TEXT.title, W - pt(16), { font: "arial", bold: true });
  const prims: Prim[] = titleLines.map((s, k) => ({ t: "text", x: W / 2, y: pt(12.58) + k * pt(11.95), s, size: TEXT.title, anchor: "middle", bold: true, font: "arial", tag: "title" }));
  const top = pt(24) + (titleLines.length - 1) * pt(11.95);
  prims.push(...shift(views, Math.max(pt(20), (W - viewsW) / 2), top));
  let y = top + vh + pt(16);
  const list = keyList(spec, pt(40), y, pt(300), pt(9.84));
  prims.push(...list.prims);
  y += list.height;
  if (spec.notes) {
    const n = notesBlock(spec.notes.heading, spec.notes.paragraphs, pt(34.02), y + pt(18), Math.min(pt(520), W - pt(60)));
    prims.push(...n.prims);
    y = n.lastBaseline;
  }
  const dx = (W - wb.w) / 2 - wb.x;
  const dy = y + pt(40) - wb.y;
  prims.push(...shift(wiring.prims, dx, dy));
  const all = bounds(prims);
  return {
    drawing: { width: Math.max(W, all.x + all.w + pt(4.5)), height: Math.max(dy + wiring.height, all.y + all.h + pt(4.5)), prims },
    report: { moves: heights.moves, conflicts: heights.conflicts, crossings: findCrossings(wiring.segments).length, undrawn: undrawnConductors(spec, wiring.segments) },
    wiring,
    aff: heights.aff,
  };
}
