import { TEXT, WEIGHT, pt, textWidth, type Prim } from "./geometry.ts";
import { placeSymbol } from "./symbols/index.ts";
import type { Callout } from "./camera-callouts.ts";
import type { ViewOut } from "./av-view-parts.ts";
import { bi, caption, finish, keysFor, rect, slab } from "./net-draw.ts";
import type { NetContext, NetView, PartSpec } from "./types.ts";

/**
 * Ceiling sections for access points and ceiling data outlets, after SE-011
 * N1's sections: slab and hatch, plenum, finished ceiling, the horizontal
 * cable in from the left on J-hooks, the telecom outlet, the patch cord and
 * words on leaders in a column each side. 1:16, a 48 in span.
 *
 * apGrid: lay-in tile on a 24 in T-bar grid; the AP hangs on the T-bar by its
 * ceiling rail adapter (no load on the tile); the outlet sits in a box above
 * the tile and the patch cord drops through a grommet hole in the tile.
 * apHardLid / outletCeiling: gypsum board on framing; a 4 in square box over
 * the board with a single-gang mud ring flush with it and the faceplate on
 * the ring; the AP covers the box on its flat mount (hard lid), or the cord
 * runs to a ceiling device by others (outlet).
 */

const S = 1 / 12;
const SPAN = 36 * S;

type C = Callout & { dy?: number; knee?: number };

export function netSection(view: NetView, ctx: NetContext, parts: PartSpec[], keys: Map<string, number>, x0: number, top: number, cord = "CAT6 Patch Cord"): ViewOut {
  const out: Prim[] = [];
  const callouts: C[] = [];
  const keyed: { id: string; x: number; y: number; dx?: number; dy?: number }[] = [];
  const y0 = top + pt(29);
  out.push(caption(x0 + SPAN / 2, top + pt(8), view.caption, `view:${view.mount}`));
  out.push({ t: "text", x: x0, y: y0 - pt(3.35), s: "Ceiling Slab", size: TEXT.body, ...bi });
  out.push(...slab(x0, y0, SPAN));
  const slabBottom = y0 + pt(4.5);
  const ceil = slabBottom + ctx.plenumIn * S;
  const cx = x0 + 19 * S;
  const X = (n: number) => cx + n * S;
  const grid = view.mount === "apGrid";
  const lidT = (grid ? 0.75 : 0.625) * S;
  const lidTop = ceil - lidT;
  const ap = parts.find((p) => p.kind === "accessPoint");
  const mount = parts.find((p) => p.kind === "mountKit");
  out.push({ t: "text", x: x0, y: lidTop - pt(2.5), s: "Finished Ceiling", size: TEXT.body, ...bi, tag: "ceilingLabel" });

  // The ceiling: tiles between T-bars (grid), or the board cut for the mud ring (hard lid).
  const hole = grid ? [X(-4.6), X(-3.6)] : [X(-1.2), X(1.2)];
  const cuts: [number, number][] = grid
    ? [[x0, X(-12.5)], [X(-11.5), hole[0]!], [hole[1]!, X(-0.5)], [X(0.5), X(11.5)], [X(12.5), x0 + SPAN]]
    : [[x0, hole[0]!], [hole[1]!, x0 + SPAN]];
  for (const [a, b] of cuts) if (b > a) out.push(rect(a, lidTop, b - a, lidT, grid ? "tile" : "gypsum", WEIGHT.thin, "#f2f2f2"));
  if (grid) {
    for (const t of [-12, 0, 12]) out.push({ t: "poly", pts: [[X(t - 0.47), ceil], [X(t + 0.47), ceil], [X(t), ceil], [X(t), ceil - 1.6 * S]], w: WEIGHT.thin, tag: "tbar" });
    callouts.push({ lines: ["Ceiling Grid, T-Bar", "(by others)"], target: [X(12), ceil - 0.8 * S], side: 1, end: "arrow", dy: -pt(8) });
  } else {
    // The joists clear the "Finished Ceiling" words: no line runs through them.
    const at = Math.max(-14, (textWidth("Finished Ceiling", TEXT.body, bi) + pt(3)) / S - 19 + 0.8125);
    for (const t of [at, -at]) {
      const web = X(t + Math.sign(t) * 0.8125);
      const lip = X(t - Math.sign(t) * 0.8125);
      const fh = 3.625 * S;
      out.push({ t: "poly", pts: [[lip, lidTop - fh], [web, lidTop - fh], [web, lidTop], [lip, lidTop]], w: WEIGHT.box, tag: "framing" });
    }
    callouts.push({ lines: ["Ceiling Framing (by others)"], target: [X(-at + 0.8), lidTop - 1.8 * S], side: 1, end: "arrow", dy: pt(10) });
  }

  // The outlet: a box above the tile beside the AP (grid), or the box over the ring with the plate under it.
  const boxW = 4 * S;
  const boxH = 2.125 * S;
  const bx = grid ? X(-9) : X(-2);
  const by = lidTop - boxH;
  out.push(rect(bx, by, boxW, boxH, "outletBox", WEIGHT.box));
  let jackAt: [number, number];
  if (grid) {
    // Faceplate on the box's side, jack facing the AP.
    out.push(rect(bx + boxW, by + 0.2 * S, 0.25 * S, boxH - 0.4 * S, "faceplate", WEIGHT.thin));
    jackAt = [bx + boxW + 0.25 * S, by + boxH / 2];
    callouts.push({ lines: ["Telecom Outlet in 4\" Square Box"], target: [bx, by + boxH / 2], side: -1, end: "arrow", dy: -pt(14) });
  } else {
    // Single-gang mud ring through the board, faceplate flush under it.
    out.push(rect(X(-1.15), lidTop, 2.3 * S, lidT, "mudRing", WEIGHT.thin));
    out.push(rect(X(-1.39), ceil, 2.78 * S, 0.2 * S, "faceplate", WEIGHT.thin));
    jackAt = [X(0), ceil + 0.2 * S];
    for (const [id, x, y] of [["FP", X(1.39), ceil + 0.1 * S], ["MR", X(1.15), lidTop + lidT / 2], ["JB", bx + boxW, by + boxH / 2]] as const) if (parts.some((p) => p.id === id)) keyed.push({ id, x, y, dx: pt(14), dy: id === "JB" ? -pt(8) : pt(6 + (id === "FP" ? 8 : 0)) });
    callouts.push({ lines: ["4\" Square Box with", "Single-Gang Mud Ring"], target: [bx, by + boxH / 2], side: -1, end: "arrow", dy: -pt(14) });
    callouts.push({ lines: ["Telecom Outlet (Faceplate)"], target: [X(-1.39), ceil + 0.1 * S], side: -1, end: "arrow", dy: pt(8) });
  }

  // The horizontal cable: in from the left on a J-hook, down into the box top.
  const run = slabBottom + 4 * S;
  const dropX = bx + boxW / 2;
  out.push({ t: "poly", pts: [[x0 - 0 * S, run], [dropX, run], [dropX, by]], w: WEIGHT.box, tag: "fieldCable" });
  const hx = X(-12);
  out.push({ t: "poly", pts: [[hx, slabBottom], [hx, run + 0.6 * S], [hx - 0.8 * S, run + 0.6 * S], [hx - 0.8 * S, run - 0.2 * S]], w: WEIGHT.thin, tag: "jhook" });
  if (ctx.cableCallout) callouts.push({ lines: ctx.cableCallout, target: [X(-17), run], side: -1, end: "tap", dy: -pt(6) });

  // The device under the ceiling, and the patch cord into its port.
  let apTop = ceil;
  if (mount) {
    const mh = 0.4 * S;
    const mw = (grid ? 2.5 : 5) * S;
    const mx = grid ? X(0) - mw / 2 : X(0) - mw / 2;
    out.push(rect(mx, grid ? ceil : ceil + 0.2 * S, mw, mh, "mountKit", WEIGHT.box));
    apTop = (grid ? ceil : ceil + 0.2 * S) + mh;
    keyed.push({ id: mount.id, x: mx + mw, y: apTop - mh / 2, dx: (ap ? (ap.size.w - mw / S) / 2 * S : 0) + pt(10), dy: 0 });
  }
  if (ap) {
    out.push(...placeSymbol("netApCeiling", X(-ap.size.w / 2), apTop - 0.3 * S, { scale: S, tag: "apArt" }));
    keyed.push({ id: ap.id, x: X(0), y: apTop + (ap.size.h - 0.3) * S + pt(5) });
    const port: [number, number] = [X(-2.2), apTop];
    const cordPath: Prim = grid
      ? { t: "path", segs: [["M", ...jackAt], ["C", jackAt[0] + 1.5 * S, jackAt[1], X(-4.1), lidTop - 2 * S, X(-4.1), ceil], ["C", X(-4.1), ceil + 1.2 * S, port[0], port[1] - 0.2 * S, ...port]], w: WEIGHT.thin, tag: "patchCord" }
      : { t: "path", segs: [["M", ...jackAt], ["C", jackAt[0] - 0.4 * S, jackAt[1] + 0.25 * S, port[0] + 0.6 * S, port[1] - 0.15 * S, ...port]], w: WEIGHT.thin, tag: "patchCord" };
    out.push(cordPath);
    callouts.push({ lines: [cord], target: grid ? [X(-4.1), ceil + 0.6 * S] : [port[0] + 0.3 * S, port[1] - 0.05 * S], side: -1, end: "tap", dy: pt(10) });
  } else {
    // Ceiling outlet: the cord drops to the device it serves.
    out.push({ t: "path", segs: [["M", ...jackAt], ["C", jackAt[0], jackAt[1] + 1.5 * S, X(3), ceil + 1 * S, X(4), ceil + 3 * S]], w: WEIGHT.thin, tag: "patchCord" });
    callouts.push({ lines: [cord, "to Ceiling Device (by others)"], target: [X(3.6), ceil + 2.2 * S], side: 1, end: "tap", dy: pt(8) });
  }
  out.push(...keysFor(keyed, keys));
  return finish(out, callouts, x0, x0 - pt(4), x0 + SPAN + pt(10), SPAN, ceil + pt(30) - top);
}
