import { TEXT, bounds, pt, shift, wrap, type Prim } from "./geometry.ts";
import { resolveHeights } from "./heights.ts";
import { keyList, notesBlock } from "./annotate.ts";
import { keyNumbers } from "./parts.ts";
import { wiringDiagram } from "./wiring.ts";
import { findCrossings } from "./check.ts";
import { findCollisions, leaderCrossings } from "./collisions.ts";
import { sensorSection } from "./sensor-section.ts";
import type { PartSpec, SensorContext, TypicalSpec } from "./types.ts";
import type { TypicalOut } from "./detail.ts";
import { undrawnConductors } from "./detail.ts";

/**
 * One ceiling sensor column (vape and air quality, M family), stacked as
 * SE-011 stacks N1 and as the network AP typical W1 does: title, the two
 * ceiling sections side by side with the keyed list under them, the notes,
 * then N1's wiring (the PoE home run onto a telecom outlet in the box above
 * the ceiling, a patch cord to the sensor's RJ45).
 */

const GAP = pt(24);

function viewParts(spec: TypicalSpec, ids?: string[]): PartSpec[] {
  if (!ids) return spec.parts.filter((p) => p.role !== "remote");
  return ids.map((id) => spec.parts.find((p) => p.id === id)).filter((p): p is PartSpec => !!p);
}

export function sensorTypical(spec: TypicalSpec, ctx: SensorContext): TypicalOut {
  const heights = resolveHeights(spec);
  const keys = keyNumbers(spec);
  const cord = spec.cables.find((c) => c.tickText && /patch cord/i.test(c.tickText))?.tickText ?? "CAT6 Patch Cord";
  const views: Prim[] = [];
  let vx = 0;
  let vh = 0;
  for (const view of ctx.views) {
    const v = sensorSection(view, ctx, viewParts(spec, view.parts), keys, vx, 0, cord);
    views.push(...v.prims);
    vx += v.w + GAP;
    vh = Math.max(vh, v.h);
  }
  const viewsW = Math.max(0, vx - GAP);
  const W = Math.max(4.6, viewsW + pt(48));
  const titleLines = wrap(spec.title, TEXT.title, W - pt(16), { font: "arial", bold: true });
  const prims: Prim[] = titleLines.map((s, k) => ({ t: "text", x: W / 2, y: pt(12.58) + k * pt(11.95), s, size: TEXT.title, anchor: "middle", bold: true, font: "arial", tag: "title" }));
  const top = pt(24) + (titleLines.length - 1) * pt(11.95);
  const placed = shift(views, Math.max(pt(20), (W - viewsW) / 2), top);
  prims.push(...placed);
  // A line through words, or words on words, in the sections is a conflict the checker reports.
  const clash = findCollisions({ width: W, height: top + vh, prims: placed, face: spec.font ?? "arial" })
    .filter((c) => c.kind === "text/line" || c.kind === "text/text")
    .map((c) => ({ part: "drawing", reason: c.kind === "text/text" ? `the words ${c.a} and ${c.b} overlap` : `a line (${c.b}) runs through the words ${c.a}` }));
  for (const reason of leaderCrossings(placed)) clash.push({ part: "drawing", reason });
  let y = top + vh + pt(16);
  const list = keyList(spec, pt(40), y, pt(300), pt(9.84));
  prims.push(...list.prims);
  y += list.height;
  if (spec.notes) {
    const n = notesBlock(spec.notes.heading, numbered(spec.notes.paragraphs), pt(34.02), y + pt(18), Math.min(pt(420), W - pt(60)));
    prims.push(...n.prims);
    y = n.lastBaseline;
  }
  const wiring = wiringDiagram(spec);
  const wb = bounds(wiring.prims);
  const jb = wiring.junctionBox;
  const dx = jb ? W / 2 - (jb.x + jb.w / 2) : (W - wb.w) / 2 - wb.x;
  const dy = y + pt(40);
  prims.push(...shift(wiring.prims, dx, dy));
  const all = bounds(prims);
  return {
    drawing: { width: Math.max(W, all.x + all.w + pt(4.5)), height: dy + wiring.height, prims },
    report: { moves: heights.moves, conflicts: [...heights.conflicts, ...clash], crossings: findCrossings(wiring.segments).length, undrawn: undrawnConductors(spec, wiring.segments) },
    wiring,
    aff: heights.aff,
  };
}

/** Two or more notes print numbered, as M5 and SE-011 number theirs; a note that already starts "1." keeps its own number. */
export function numbered(paragraphs: readonly string[]): string[] {
  if (paragraphs.length < 2) return [...paragraphs];
  return paragraphs.map((p, i) => (/^\s*\d+[.)]\s/.test(p) ? p : `${i + 1}. ${p}`));
}
