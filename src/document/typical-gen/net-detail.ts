import { TEXT, bounds, pt, shift, wrap, type Prim } from "./geometry.ts";
import { resolveHeights } from "./heights.ts";
import { keyList, notesBlock } from "./annotate.ts";
import type { Segment, WiringOut } from "./wiring.ts";
import { outletWiring } from "./net-wiring.ts";
import { findCrossings } from "./check.ts";
import { netViews } from "./net-view.ts";
import { rackCurrent } from "./net-current.ts";
import type { NetContext, TypicalSpec } from "./types.ts";
import type { TypicalOut } from "./detail.ts";
import { undrawnConductors } from "./detail.ts";

/**
 * One network typical column (data outlets, access points, racks), stacked as
 * SE-011 stacks N1: title, the views side by side with the keyed list under
 * them, the notes, then the wiring diagram (the PoE home run onto the telecom
 * outlet, the patch cord to the device, as N1). A rack has no wiring diagram,
 * as Schneider's rack elevations have none: its patching is the Patching
 * Schedule; it carries the current table instead, and draws its in-rack
 * cords (fiber jumper, line cords) in the elevation (net-rack-cords.ts).
 */

const NO_WIRING: WiringOut = { prims: [], width: 0, height: 0, segments: [], deviceBoxes: [], junctionBox: null, resistors: [] };

/** A rack draws its cords in the elevation (net-rack-cords.ts): each cord's run, as the circuit check reads a wiring segment. */
function cordSegments(prims: readonly Prim[]): Segment[] {
  const out: Segment[] = [];
  for (const p of prims) {
    if (p.t !== "poly" || !p.tag?.startsWith("cord:")) continue;
    const net = `${p.tag.slice(5)}#0`;
    for (let i = 1; i < p.pts.length; i++) out.push({ net, x1: p.pts[i - 1]![0], y1: p.pts[i - 1]![1], x2: p.pts[i]![0], y2: p.pts[i]![1] });
  }
  return out;
}

export function netTypical(spec: TypicalSpec, ctx: NetContext): TypicalOut {
  const rackOnly = ctx.views.every((v) => v.mount === "rack2" || v.mount === "rack4");
  // A rack places its items by rack unit (net-rack.ts), not by height, so the
  // height resolver leaves them out; it would only report moves nobody drew.
  const heights = resolveHeights(rackOnly ? { ...spec, parts: spec.parts.filter((p) => !p.rackU && p.kind !== "rack" && p.kind !== "cableManager") } : spec);
  const views = netViews(spec, ctx, heights.aff);
  const W = Math.max(4.6, views.width + pt(48));
  const titleLines = wrap(spec.title, TEXT.title, W - pt(16), { font: "arial", bold: true });
  const prims: Prim[] = titleLines.map((s, k) => ({ t: "text", x: W / 2, y: pt(12.58) + k * pt(11.95), s, size: TEXT.title, anchor: "middle", bold: true, font: "arial", tag: "title" }));
  const top = pt(24) + (titleLines.length - 1) * pt(11.95);
  const vx = Math.max(pt(20), (W - views.width) / 2);
  prims.push(...shift(views.prims, vx, top));
  let y = top + views.height + pt(16);
  const keys = keyList(spec, pt(40), y, pt(300), pt(9.84));
  prims.push(...keys.prims);
  y += keys.height;
  if (rackOnly) {
    const table = rackCurrent(spec, pt(40), y + pt(14));
    prims.push(...table.prims);
    y = table.bottom;
  }
  if (spec.notes) {
    const n = notesBlock(spec.notes.heading, spec.notes.paragraphs, pt(34.02), y + pt(18), Math.min(pt(420), W - pt(60)));
    prims.push(...n.prims);
    y = n.lastBaseline;
  }
  let wiring = NO_WIRING;
  let height = y + pt(18);
  if (!rackOnly) {
    wiring = outletWiring(spec);
    const wb = bounds(wiring.prims);
    const jb = wiring.junctionBox;
    const dx = jb ? W / 2 - (jb.x + jb.w / 2) : (W - wb.w) / 2 - wb.x;
    const dy = y + pt(40);
    prims.push(...shift(wiring.prims, dx, dy));
    height = dy + wiring.height;
  }
  const all = bounds(prims);
  return {
    drawing: { width: Math.max(W, all.x + all.w + pt(4.5)), height, prims },
    report: { moves: heights.moves, conflicts: heights.conflicts, crossings: findCrossings(wiring.segments).length, undrawn: undrawnConductors(spec, rackOnly ? cordSegments(views.prims) : wiring.segments) },
    wiring,
    aff: heights.aff,
  };
}

