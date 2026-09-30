import { TEXT, WEIGHT, type Box, type Prim } from "./geometry.ts";
import { BUBBLE_R, ELEV_SCALE, bubble, doorView, drawCeiling, drawDoor, edges, hiddenBox, leafBox, partX, px, py, type DoorView } from "./door-view.ts";
import { fedThrough, isWired, keyNumbers } from "./parts.ts";
import { conduitCallout, heightDimension, homeRun, viewCaption } from "./annotate.ts";
import type { DoorContext, PartSpec, TypicalSpec } from "./types.ts";

/**
 * Door elevations, entry and exit, side by side. Every part sits at its
 * resolved height as a circled key number; conduits run square from the
 * junction box and never cross the door leaf.
 */

export interface ElevationOut {
  prims: Prim[];
  width: number;
  height: number;
  /** Paper y of the ceiling line (the key list lines up with it). */
  ceilingY: number;
  /** Paper x of the right edge of the last view (the key list starts after it). */
  viewsRight: number;
  /** Door leaf of each view, paper inches: conduits must stay out. */
  leaves: Box[];
}

const GAP = 0.45;

export function doorElevations(spec: TypicalSpec, ctx: DoorContext, aff: Record<string, number>): ElevationOut {
  const keys = keyNumbers(spec);
  const faces = (["entry", "exit"] as const).filter((f) => spec.parts.some((p) => p.face === f || p.face === "both"));
  const topIn = Math.max(ctx.ceilingIn + 16, ...spec.parts.map((p) => (aff[p.id] ?? 0) + p.size.h / 2 + 6));
  const floorY = 0.12 + topIn * ELEV_SCALE;
  const leftPad = 0.28; // room for the "Ceiling" label and a dimension
  const prims: Prim[] = [];
  let x = leftPad;
  let right = x;
  const views: DoorView[] = [];
  for (const face of faces) {
    const v = doorView(ctx, face, x, floorY);
    views.push(v);
    x = px(v, v.totalIn) + GAP;
    right = px(v, v.totalIn);
  }
  for (const [i, v] of views.entries()) {
    const last = i === views.length - 1;
    prims.push(...drawCeiling(v, i === 0 ? leftPad - 0.02 : GAP / 2, last ? 0.05 : GAP / 2));
    prims.push(...drawDoor(v, v.face === "entry"));
    prims.push(...drawViewParts(spec, v, aff, keys));
    prims.push(...viewCaption(v));
  }
  const cy = py(views[0]!, ctx.ceilingIn);
  prims.push({ t: "text", x: 0.02, y: cy - 0.025, s: "Ceiling", size: TEXT.body, bold: true, italic: true });
  return { prims, width: right + 0.9, height: floorY + 0.3, ceilingY: cy, viewsRight: right, leaves: views.map(leafBox) };
}

function onView(p: PartSpec, v: DoorView): boolean {
  return p.face === "both" || p.face === v.face;
}

function drawViewParts(spec: TypicalSpec, v: DoorView, aff: Record<string, number>, keys: Map<string, number>): Prim[] {
  const out: Prim[] = [];
  const jb = spec.parts.find((p) => p.role === "enclosure");
  const shown = spec.parts.filter((p) => onView(p, v) && p.role !== "enclosure");
  const wired = shown.filter((p) => isWired(spec, p.id) && !fedThrough(spec, p.id));
  let jbX = 0;
  let jbY = 0;
  let jbHalf = 0.06;
  if (jb) {
    const x = partX(v, jb);
    jbY = py(v, aff[jb.id]!);
    jbHalf = Math.max(0.06, (jb.size.w * ELEV_SCALE) / 2);
    if (onView(jb, v)) {
      jbX = px(v, x);
      out.push({ t: "rect", x: jbX - jbHalf, y: jbY - jbHalf, w: 2 * jbHalf, h: 2 * jbHalf, sw: WEIGHT.box });
      out.push(...bubble(jbX, jbY, keys.get(jb.id) ?? 0));
      out.push(...homeRun(spec, jbX + jbHalf, jbY - jbHalf, px(v, v.totalIn) + 0.1));
    } else if (wired.length) {
      jbX = px(v, v.totalIn - x);
      out.push(hiddenBox(jbX, jbY, jbHalf));
    }
  }
  const conduitTaps: [number, number][] = [];
  wired.forEach((p, i) => {
    if (!jb) return;
    const route = conduitRoute(v, p, aff[p.id]!, jbX, jbY, jbHalf, i);
    for (let k = 1; k < route.length; k++) {
      const [x1, y1] = route[k - 1]!;
      const [x2, y2] = route[k]!;
      out.push({ t: "line", x1, y1, x2, y2, w: WEIGHT.box, tag: "conduit" });
    }
    const k = route.findIndex(([vx], j) => j > 0 && Math.abs(vx - route[j - 1]![0]) < 1e-9);
    if (k > 0) {
      const lo = Math.min(route[k]![1], route[k - 1]![1]);
      const hi = Math.max(route[k]![1], route[k - 1]![1]);
      const want = py(v, v.ctx.ceilingIn) + 0.1;
      conduitTaps.push([route[k]![0], Math.min(hi - 0.02, Math.max(lo + 0.02, want))]);
    }
    if (p.slot === "latchEdge") {
      const [ex, ey] = route[route.length - 1]!;
      const px2 = px(v, partX(v, p));
      out.push({ t: "line", x1: ex, y1: ey, x2: px2 + (ex < px2 ? -BUBBLE_R : BUBBLE_R), y2: ey, w: WEIGHT.box, tag: "inDoor" });
    }
  });
  out.push(...conduitCallout(v, conduitTaps));
  for (const p of shown) {
    const x = px(v, partX(v, p));
    const y = py(v, aff[p.id]!);
    const via = fedThrough(spec, p.id);
    const from = via ? spec.parts.find((q) => q.id === via) : undefined;
    if (from && onView(from, v)) {
      out.push({ t: "line", x1: px(v, partX(v, from)), y1: py(v, aff[from.id]!), x2: x, y2: y, w: WEIGHT.box, tag: "inDoor" });
    }
    if (keys.has(p.id)) out.push(...bubble(x, y, keys.get(p.id)!));
    if (p.dimension) out.push(...heightDimension(v, x, y, aff[p.id]!));
  }
  return out;
}

/**
 * A square conduit path from the junction box to a part, in paper inches.
 * Wall and jamb parts drop outside the frame; head parts drop straight down.
 */
export function conduitRoute(v: DoorView, p: PartSpec, affIn: number, jbX: number, jbY: number, jbHalf: number, i: number): [number, number][] {
  const x = px(v, partX(v, p));
  const y = py(v, affIn);
  const side = x < jbX ? -1 : 1;
  const exitX = jbX + side * jbHalf;
  const lane = jbY + (i % 3) * 0.025 - 0.025;
  const r = BUBBLE_R;
  if (Math.abs(x - jbX) < jbHalf) return [[x, jbY + jbHalf], [x, y - r]];
  if (p.slot === "hingeJamb" || p.slot === "latchJamb" || p.slot === "latchEdge") {
    const { hinge, latch, latchSign } = edges(v);
    const edge = p.slot === "hingeJamb" ? hinge : latch;
    const sign = p.slot === "hingeJamb" ? -latchSign : latchSign;
    const laneX = px(v, edge + sign * (v.ctx.frameIn + 4));
    const jambX = px(v, edge);
    const end = p.slot === "latchEdge" ? jambX : x + sign * r;
    const s2 = laneX < jbX ? -1 : 1;
    return [[jbX + s2 * jbHalf, lane], [laneX, lane], [laneX, y], [end, y]];
  }
  return [[exitX, lane], [x, lane], [x, y - r]];
}
