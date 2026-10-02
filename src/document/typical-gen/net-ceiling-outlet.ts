import { TEXT, WEIGHT, pt, type Prim } from "./geometry.ts";
import type { ViewOut } from "./av-view-parts.ts";
import type { Callout } from "./camera-callouts.ts";
import { bi, caption, finish, keysFor, rect } from "./net-draw.ts";
import type { NetContext, NetView, PartSpec } from "./types.ts";

/**
 * A ceiling data outlet, enlarged (1:4) as the wall outlet's section is: the
 * gypsum board with its framing, the 4 in square box above it, the
 * single-gang mud ring through the board, the faceplate under it with its
 * jack, the horizontal cable in from the left into the box top, and the patch
 * cord down to the ceiling device it serves (an AP or a camera, by others).
 */

const E = 1 / 4;
type C = Callout & { dy?: number; knee?: number };

export function netCeilingOutlet(view: NetView, ctx: NetContext, parts: PartSpec[], keys: Map<string, number>, x0: number, top: number, cord = "CAT6 Patch Cord"): ViewOut {
  const out: Prim[] = [];
  const callouts: C[] = [];
  const keyed: { id: string; x: number; y: number; dx?: number; dy?: number }[] = [];
  const W = 16 * E;
  const cx = x0 + W / 2;
  const X = (n: number) => cx + n * E;
  out.push(caption(cx, top + pt(8), view.caption, `view:${view.mount}`));
  const lidTop = top + pt(24) + 7 * E;
  const lidT = 0.625 * E;
  const ceil = lidTop + lidT;
  // Board, cut for the ring; the framing each side (by others).
  out.push(rect(x0, lidTop, X(-1.15) - x0, lidT, "gypsum", WEIGHT.thin, "#f2f2f2"), rect(X(1.15), lidTop, x0 + W - X(1.15), lidT, "gypsum", WEIGHT.thin, "#f2f2f2"));
  out.push({ t: "text", x: x0, y: ceil + pt(8), s: "Finished Ceiling", size: TEXT.body, ...bi, tag: "ceilingLabel" });
  for (const t of [-6.5, 6.5]) out.push(rect(X(t) - 0.8 * E, lidTop - 3.625 * E, 1.625 * E, 3.625 * E, "framing", WEIGHT.box));
  callouts.push({ lines: ["Ceiling Framing (by others)"], target: [X(7.3), lidTop - 1.8 * E], side: 1, end: "arrow", dy: -pt(6) });
  // Box above the board, the ring through it, the plate under it, the jack through the plate.
  const bw = 4 * E;
  const bh = 2.125 * E;
  out.push(rect(X(-2), lidTop - bh, bw, bh, "outletBox", WEIGHT.box));
  out.push(rect(X(-1.15), lidTop, 2.3 * E, lidT, "mudRing", WEIGHT.thin));
  out.push(rect(X(-2.27), ceil, 4.54 * E, 0.2 * E, "faceplate", WEIGHT.box));
  out.push(rect(X(-0.33), ceil - 0.6 * E, 0.66 * E, 1.3 * E, "jack", WEIGHT.thin));
  // The horizontal cable in from the left on a J-hook, down into the box.
  const run = top + pt(24) + 1.2 * E;
  out.push({ t: "poly", pts: [[x0, run], [X(-0.6), run], [X(-0.6), lidTop - bh]], w: WEIGHT.cable, tag: "fieldCable" });
  if (ctx.cableCallout) callouts.push({ lines: ctx.cableCallout, target: [X(-4.5), run], side: -1, end: "tap", dy: -pt(4) });
  // Patch cord down from the jack to the device.
  const j: [number, number] = [X(0), ceil + 0.7 * E];
  out.push({ t: "path", segs: [["M", ...j], ["C", j[0], j[1] + 1.5 * E, X(2), j[1] + 1.2 * E, X(2.2), j[1] + 3.2 * E]], w: WEIGHT.thin, tag: "patchCord" });
  callouts.push({ lines: [cord, "to Ceiling Device (by others)"], target: [X(1.95), j[1] + 2 * E], side: 1, end: "tap", dy: pt(6) });
  const has = (id: string) => parts.some((p) => p.id === id);
  if (has("JB")) keyed.push({ id: "JB", x: X(2), y: lidTop - bh / 2, dx: pt(16), dy: -pt(10) });
  if (has("MR")) keyed.push({ id: "MR", x: X(-1.15), y: lidTop + lidT / 2, dx: -pt(22), dy: -pt(12) });
  if (has("FP")) keyed.push({ id: "FP", x: X(-2.27), y: ceil + 0.1 * E, dx: -pt(16), dy: pt(10) });
  if (has("JK1") || parts.some((p) => p.id.startsWith("JK"))) keyed.push({ id: "JK1", x: X(0.33), y: ceil + 0.5 * E, dx: pt(10), dy: pt(14) });
  out.push(...keysFor(keyed, keys));
  return finish(out, callouts, x0, x0 - pt(4), x0 + W + pt(10), W, j[1] + 3.6 * E - top);
}
