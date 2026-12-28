import { TEXT, WEIGHT, pt, textWidth, type Box, type Prim } from "./geometry.ts";
import { placeSymbol } from "./symbols/index.ts";
import { BUBBLE_R, JB_HALF, elevScale, bubble, doorView, drawCeiling, drawDoor, edges, hiddenBox, leafBox, leafOf, partX, px, py, type DoorView } from "./door-view.ts";
import { fedThrough, isWired, keyNumbers } from "./parts.ts";
import { homePartIds } from "./home-part.ts";
import { conduitCallout, heightDimension, homeRun, viewCaption } from "./annotate.ts";
import { crashBar, drawTrim } from "./door-openings.ts";
import { hasTrimArt, lockTrimArt, trimAboveIn } from "./door-lock-art.ts";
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
  /** Paper y of the floor line. */
  floorY: number;
  /** Paper y of the ceiling line (the key list lines up with it). */
  ceilingY: number;
  /** Paper x of the right edge of the last view (the key list starts after it). */
  viewsRight: number;
  /** Door leaf of each view, paper inches: conduits must stay out. */
  leaves: Box[];
}

/** SE-011: 9 pt between the entry and exit views. */
const GAP = pt(9);

export function doorElevations(spec: TypicalSpec, ctx: DoorContext, aff: Record<string, number>): ElevationOut {
  const keys = keyNumbers(spec);
  const faces = (["entry", "exit"] as const).filter((f) => spec.parts.some((p) => p.face === f || p.face === "both"));
  const topIn = Math.max(ctx.ceilingIn + 27, ...spec.parts.map((p) => (aff[p.id] ?? 0) + p.size.h / 2 + 6));
  const floorY = pt(8) + topIn * elevScale(ctx);
  const leftPad = pt(16); // room for the "Ceiling" label and a dimension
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
  const lock = spec.parts.find((p) => p.slot === "latchEdge") ?? spec.parts.find((p) => p.kind === "maglock" || p.kind === "lock");
  for (const v of views) {
    if (!ctx.noCeiling) prims.push(...drawCeiling(v));
    const trim = v.face === "entry" ? ctx.trim?.entry ?? "lever" : ctx.trim?.exit ?? "none";
    // A lock with the maker's trim art draws it in place of Schneider's plain lever (Hazlet gap 20).
    const art = hasTrimArt(lock) && lock!.face !== undefined && (lock!.face === "both" || lock!.face === v.face);
    prims.push(...drawDoor(v, trim === "lever" && !art, lock ? aff[lock.id] : 42));
    prims.push(...(art ? lockTrimArt(v, lock!, aff[lock!.id]!) : drawTrim(v, trim, lock ? aff[lock.id]! : 42)));
    prims.push(...drawViewParts(spec, v, aff, keys));
    prims.push(...viewCaption(v));
  }
  for (const p of prims) if (p.t === "text" && p.tag === "conduitCallout") clearCallout(p, prims);
  const cy = py(views[0]!, ctx.ceilingIn);
  // SE-011: Calibri italic, ending 1.97 pt before the ceiling line, baseline 1.51 pt under it.
  if (!ctx.noCeiling) prims.push({ t: "text", x: views[0]!.x0 - pt(1.97), y: cy + pt(1.51), s: "Ceiling", size: TEXT.body, italic: true, anchor: "end", tag: "ceilingLabel" });
  // SE-011 B4 labels the floor the same way, 1.5 pt clear of the leftmost line on the floor (a dimension's extension).
  if (ctx.floorLabel) {
    const onFloor = prims.flatMap((p) => (p.t === "line" && Math.abs(p.y1 - floorY) < 1e-6 && Math.abs(p.y2 - floorY) < 1e-6 ? [p.x1, p.x2] : []));
    const x = Math.min(views[0]!.x0, ...onFloor) - pt(1.5);
    prims.push({ t: "text", x, y: floorY + pt(1.51), s: "Floor", size: TEXT.body, italic: true, anchor: "end", tag: "floorLabel" });
  }
  return { prims, width: right + 0.9, height: floorY + 0.3, floorY, ceilingY: cy, viewsRight: right, leaves: views.map(leafBox) };
}

function onView(p: PartSpec, v: DoorView): boolean {
  return p.face === "both" || p.face === v.face;
}

function drawViewParts(spec: TypicalSpec, v: DoorView, aff: Record<string, number>, keys: Map<string, number>): Prim[] {
  const out: Prim[] = [];
  const jb = spec.parts.find((p) => p.role === "enclosure");
  // A remote part (C2's PIM, on the wall by the controller) and head-end gear a home run lands on (a lock power supply) show only in the wiring.
  const home = homePartIds(spec);
  const shown = spec.parts.filter((p) => onView(p, v) && p.role !== "enclosure" && p.role !== "remote" && !home.has(p.id));
  const wired = shown.filter((p) => p.elevation?.conduit ?? (isWired(spec, p.id) && !fedThrough(spec, p.id)));
  // SE-011: the junction box sits over the middle of the door, a 9 pt square (G1's 1.1 pt left of it).
  const jbX = px(v, v.totalIn / 2) + pt(v.ctx.jbDx ?? 0);
  const jbY = jb ? py(v, aff[jb.id]!) : 0;
  if (jb) {
    if (onView(jb, v)) {
      out.push({ t: "rect", x: jbX - JB_HALF, y: jbY - JB_HALF, w: 2 * JB_HALF, h: 2 * JB_HALF, sw: WEIGHT.thin, tag: "jbElevation" });
      out.push(...bubble(jbX, jbY, keys.get(jb.id) ?? 0));
      out.push(...homeRun(spec, jbX, jbY - JB_HALF, px(v, v.totalIn), v.ctx.homeRunFrom === "side"));
    } else if (wired.length) {
      out.push(...hiddenBox(jbX, jbY));
    }
  }
  const taps: [number, number][] = [];
  const routes: [number, number][][] = [];
  const perSide = new Map<number, number>();
  for (const p of wired) {
    if (!jb) break;
    const side = px(v, partX(v, p)) < jbX ? -1 : 1;
    const k = perSide.get(side) ?? 0;
    perSide.set(side, k + 1);
    const route = conduitRoute(v, p, aff[p.id]!, jbX, jbY, k);
    out.push({ t: "poly", pts: route, w: WEIGHT.box, tag: "conduit" });
    routes.push(route);
    const drop = route.findIndex(([vx], j) => j > 0 && Math.abs(vx - route[j - 1]![0]) < 1e-9);
    if (drop > 0 && p.elevation?.tap !== false) taps.push([route[drop]![0], 0]);
  }
  out.push(...conduitCallout(v, taps, routes));
  // Galaxy D2: the floor contact's armored cable runs on from a low box, down and across to the contact, with its own callout.
  for (const p of shown) {
    const src = p.elevation?.from && shown.find((q) => q.id === p.elevation!.from);
    if (!src) continue;
    const sx = px(v, partX(v, src));
    const sy = py(v, aff[src.id]!) + BUBBLE_R;
    const x = px(v, partX(v, p));
    const y = py(v, aff[p.id]!);
    // Galaxy D2 bends it in a quarter arc of the bubble's radius (3.37 pt), not a square corner.
    const s = sx > x ? -1 : 1;
    const r = BUBBLE_R;
    const k = r * 0.5523;
    out.push({
      t: "path",
      segs: [["M", sx, sy], ["L", sx, y - r], ["C", sx, y - r + k, sx + s * (r - k), y, sx + s * r, y], ["L", x - s * BUBBLE_R, y]],
      w: WEIGHT.box,
      tag: "conduit",
    });
    if (p.elevation?.callout) {
      // Galaxy D2: the tap sits 1.9 pt above the turn into the contact.
      const ty = y - pt(1.9);
      out.push(...placeSymbol("conduitTap", sx, ty, { tag: "conduitTap" }));
      out.push({ t: "line", x1: sx + pt(9), y1: ty - pt(3.6), x2: sx + pt(0.84), y2: ty - pt(0.34), w: WEIGHT.thin });
      out.push({ t: "line", x1: sx + pt(9), y1: ty - pt(3.6), x2: sx + pt(13.5), y2: ty - pt(3.6), w: WEIGHT.thin });
      out.push({ t: "text", x: sx + pt(15.6), y: ty - pt(2.3), s: p.elevation.callout, size: TEXT.body, font: v.ctx.calloutFont ?? "arial", tag: "conduitCallout" });
    }
  }
  // Exit devices show their push bar across the leaf on the side people push.
  for (const p of shown) if (p.kind === "exitDevice" && v.face === "exit" && p.elevation?.bar !== false) out.push(crashBar(v, leafOf(v, p), aff[p.id]!));
  for (const p of shown) {
    const x = px(v, partX(v, p));
    const y = py(v, aff[p.id]!);
    const via = fedThrough(spec, p.id);
    const from = via ? spec.parts.find((q) => q.id === via) : undefined;
    if (from && onView(from, v)) {
      // Through the leaf from the hinge to the lock: bubble edge to bubble edge.
      const fx = px(v, partX(v, from));
      const s = x > fx ? 1 : -1;
      out.push({ t: "line", x1: fx + s * BUBBLE_R, y1: py(v, aff[from.id]!), x2: x - s * BUBBLE_R, y2: y, w: WEIGHT.box, tag: "inDoor" });
    }
    const link = p.elevation?.linkTo ? shown.find((q) => q.id === p.elevation!.linkTo) : undefined;
    if (link) {
      // Galaxy B3: the conduit joining the pair's contacts, bubble edge to bubble edge, midway up the frame head.
      const lx = px(v, partX(v, link));
      const s = lx > x ? 1 : -1;
      const ly = py(v, v.ctx.heightIn + v.ctx.frameIn / 2);
      out.push({ t: "line", x1: x + s * BUBBLE_R, y1: ly, x2: lx - s * BUBBLE_R, y2: ly, w: WEIGHT.box, tag: "conduit" });
    }
    // A lock drawn with its trim keeps its number clear of the art, just over the trim's top.
    const by = hasTrimArt(p) ? y - trimAboveIn(p, v) - BUBBLE_R - pt(1.5) : y;
    if (keys.has(p.id)) out.push(...bubble(x, by, keys.get(p.id)!));
    else if (p.keyAs && keys.has(p.keyAs)) out.push(...bubble(x, y, keys.get(p.keyAs)!));
    if (p.dimension) out.push(...heightDimension(v, x, y, aff[p.id]!, p.elevation?.dim));
  }
  return out;
}

/**
 * The words of a conduit callout stand right of their leader (SE-011). Where the
 * next view's conduit runs through that spot, they sit over the leader's end
 * instead, between the two views.
 */
function clearCallout(words: Extract<Prim, { t: "text" }>, prims: Prim[]): void {
  if (words.anchor === "end") return;
  const w = textWidth(words.s, words.size, { font: words.font });
  const crossed = prims.some(
    (p) =>
      p.t === "poly" &&
      p.tag === "conduit" &&
      p.pts.some(([bx, by], i) => {
        const [ax, ay] = p.pts[i - 1] ?? [bx, by];
        return Math.max(ax, bx) > words.x - pt(1) && Math.min(ax, bx) < words.x + w + pt(1) && Math.max(ay, by) > words.y - pt(5) && Math.min(ay, by) < words.y + pt(1);
      }),
  );
  if (!crossed) return;
  words.x -= pt(2);
  words.y -= pt(2.75);
  words.anchor = "end";
}

/**
 * A square conduit path from the junction box to a part, paper inches, the way
 * SE-011 runs them: out of the box side (left at its centre line, right 2.25 pt
 * lower), across, then straight down. Jamb parts drop in a lane 6.75 pt outside
 * the frame and turn in to the part at its height, so nothing crosses the leaf.
 * `k` is the part's index among parts leaving the same side.
 */
export function conduitRoute(v: DoorView, p: PartSpec, affIn: number, jbX: number, jbY: number, k = 0): [number, number][] {
  const x = px(v, partX(v, p));
  const y = py(v, affIn);
  const r = BUBBLE_R;
  const side = x < jbX ? -1 : 1;
  const lane = p.elevation?.lane !== undefined ? jbY - JB_HALF + pt(p.elevation.lane) : jbY + (side > 0 ? pt(2.25) : 0) + k * pt(2.25);
  if (Math.abs(x - jbX) < JB_HALF) return [[x, jbY + JB_HALF], [x, y - r]];
  if (p.slot === "hingeJamb" || p.slot === "latchJamb" || p.slot === "latchEdge" || p.slot === "floor") {
    const { hinge, latch, latchSign } = edges(v, leafOf(v, p));
    const edge = p.slot === "hingeJamb" ? hinge : latch;
    const sign = p.slot === "hingeJamb" ? -latchSign : latchSign;
    const laneX = px(v, edge + sign * v.ctx.frameIn) + sign * pt(6.75);
    // A floor contact sits inside the opening: its armored cable turns in along the floor.
    const end = p.slot === "latchEdge" ? px(v, edge) : x + sign * r;
    const s2 = laneX < jbX ? -1 : 1;
    return [[jbX + s2 * JB_HALF, lane], [laneX, lane], [laneX, y], [end, y]];
  }
  // SE-011 B4: the run to the integrated door contact comes down beside its bubble, to the bubble's centre height.
  if (p.elevation?.conduitTo === "side") return [[jbX + side * JB_HALF, lane], [x - side * pt(3.8), lane], [x - side * pt(3.8), y]];
  return [[jbX + side * JB_HALF, lane], [x, lane], [x, y - r]];
}
