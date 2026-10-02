import { TEXT, WEIGHT, pt, textWidth, type Prim } from "./geometry.ts";
import type { Callout } from "./camera-callouts.ts";
import type { ViewOut } from "./av-view-parts.ts";
import { bi, caption, finish, keysFor, rect, slab } from "./net-draw.ts";
import type { PartSpec, SensorContext, SensorView } from "./types.ts";

/**
 * Ceiling sections for a vape / air quality sensor, after SE-011 N1's sections
 * and the network AP typical W1: slab and hatch, plenum, finished ceiling, the
 * horizontal cable in on a J-hook, a telecom outlet in a 4" box above the
 * ceiling, a patch cord into the sensor, words on leaders. 1:12, a 36 in span.
 *
 * sensorGrid: the sensor's mount plate fixed to the middle of one lay-in tile
 * (with the machine screws, wing nuts and washers when the wiring has a
 * mountKit part: Verkada SV21/23/25 install guide pp.3 and 9), the cord down
 * through a hole in that tile from the outlet box hung above the ceiling at
 * the box's own mount height.
 * sensorHardLid: a 4" square box with a single-gang mud ring flush with the
 * board; the mount plate fixes to the ring on the single-gang hole pattern
 * (guide p.4, pattern B) and covers it; the cord runs from the outlet in the box.
 * The words on the sensor and the hole are the wiring's own (SensorContext).
 */

const S = 1 / 12;
const SPAN = 36 * S;

type C = Callout & { dy?: number; knee?: number };

export function sensorSection(view: SensorView, ctx: SensorContext, parts: PartSpec[], keys: Map<string, number>, x0: number, top: number, cord: string): ViewOut {
  const out: Prim[] = [];
  const callouts: C[] = [];
  const keyed: { id: string; x: number; y: number; dx?: number; dy?: number }[] = [];
  const y0 = top + pt(29);
  out.push(caption(x0 + SPAN / 2, top + pt(8), view.caption, `view:${view.mount}`));
  out.push({ t: "text", x: x0, y: y0 - pt(3.35), s: "Ceiling Slab", size: TEXT.body, ...bi });
  out.push(...slab(x0, y0, SPAN));
  const slabBottom = y0 + pt(4.5);
  const ceil = slabBottom + ctx.plenumIn * S;
  const X = (n: number) => x0 + 19 * S + n * S;
  const grid = view.mount === "sensorGrid";
  const lidT = (grid ? 0.75 : 0.625) * S;
  const lidTop = ceil - lidT;
  out.push({ t: "text", x: x0, y: lidTop - pt(2.5), s: "Finished Ceiling", size: TEXT.body, ...bi, tag: "ceilingLabel" });

  // The ceiling: tiles between T-bars, holed for the cable (grid); the board cut for the mud ring (hard lid).
  const hole = (ctx.holeIn ?? 1) / 2;
  const cuts: [number, number][] = grid
    ? [[x0, X(-12.5)], [X(-11.5), X(-hole)], [X(hole), X(11.5)], [X(12.5), x0 + SPAN]]
    : [[x0, X(-1.2)], [X(1.2), x0 + SPAN]];
  for (const [a, b] of cuts) if (b > a) out.push(rect(a, lidTop, b - a, lidT, grid ? "tile" : "gypsum", WEIGHT.thin, "#f2f2f2"));
  if (grid) {
    for (const t of [-12, 12]) out.push({ t: "poly", pts: [[X(t - 0.47), ceil], [X(t + 0.47), ceil], [X(t), ceil], [X(t), ceil - 1.6 * S]], w: WEIGHT.thin, tag: "tbar" });
    callouts.push({ lines: ["Ceiling Grid, T-Bar", "(by others)"], target: [X(12), ceil - 0.8 * S], side: 1, end: "arrow", dy: -pt(8) });
  } else {
    // The joists clear the "Finished Ceiling" words: no line runs through them.
    const words = textWidth("Finished Ceiling", TEXT.body, bi) + pt(3);
    const at = Math.max(-14, words / S - 19 + 0.8125);
    for (const t of [at, -at]) {
      const web = X(t + Math.sign(t) * 0.8125);
      const lip = X(t - Math.sign(t) * 0.8125);
      out.push({ t: "poly", pts: [[lip, lidTop - 3.625 * S], [web, lidTop - 3.625 * S], [web, lidTop], [lip, lidTop]], w: WEIGHT.box, tag: "framing" });
    }
    callouts.push({ lines: ["Ceiling Framing (by others)"], target: [X(-at + 0.8), lidTop - 1.8 * S], side: 1, end: "arrow", dy: -pt(10) });
  }
  if (ctx.ceilingCallout) callouts.push({ lines: ctx.ceilingCallout, target: [grid ? X(8) : X(9), ceil], side: 1, end: "arrow", dy: pt(14) });

  // The outlet box: beside the sensor above the tile (grid), or over the ring the sensor covers (hard lid).
  const boxW = 4 * S;
  const boxH = 2.125 * S;
  const bx = grid ? X(-9) : X(-2);
  // Grid: hung from structure at the box's mount height (8 in over the tile), never resting on a lay-in tile.
  const boxPart = parts.find((p) => p.kind === "junctionBox") ?? parts.find((p) => p.kind === "telecomOutlet");
  const up = grid ? Math.max(2.125, -(boxPart?.mount.heightIn ?? -8)) : 0;
  const by = grid ? Math.max(slabBottom + 6 * S, lidTop - up * S - boxH / 2) : lidTop - boxH;
  out.push(rect(bx, by, boxW, boxH, "outletBox", WEIGHT.box));
  let jackAt: [number, number];
  if (grid) {
    out.push(rect(bx + boxW, by + 0.2 * S, 0.25 * S, boxH - 0.4 * S, "faceplate", WEIGHT.thin));
    out.push({ t: "line", x1: bx + boxW - 0.4 * S, y1: slabBottom, x2: bx + boxW - 0.4 * S, y2: by, w: WEIGHT.thin, tag: "boxHanger" });
    jackAt = [bx + boxW + 0.25 * S, by + boxH / 2];
    callouts.push({ lines: ["Telecom Outlet in 4\" Square Box"], target: [bx, by + boxH / 2], side: -1, end: "arrow", dy: -pt(14) });
  } else {
    out.push(rect(X(-1.15), lidTop, 2.3 * S, lidT, "mudRing", WEIGHT.thin));
    // A keystone outlet on the box's back wall, facing down to the ring.
    out.push(rect(X(-1.7), by + 0.15 * S, 0.9 * S, 0.7 * S, "telecomOutlet", WEIGHT.thin));
    jackAt = [X(-1.25), by + 0.85 * S];
    callouts.push({ lines: ["Telecom Outlet in 4\" Square Box", "with Single-Gang Mud Ring"], target: [bx, by + boxH / 2], side: -1, end: "arrow", dy: -pt(14) });
  }

  // The horizontal cable in from the left on a J-hook, down into the box top.
  const run = slabBottom + 4 * S;
  const dropX = bx + boxW / 2;
  out.push({ t: "poly", pts: [[x0, run], [dropX, run], [dropX, by]], w: WEIGHT.box, tag: "fieldCable" });
  const hx = X(-12);
  out.push({ t: "poly", pts: [[hx, slabBottom], [hx, run + 0.6 * S], [hx - 0.8 * S, run + 0.6 * S], [hx - 0.8 * S, run - 0.2 * S]], w: WEIGHT.thin, tag: "jhook" });
  if (ctx.cableCallout) callouts.push({ lines: ctx.cableCallout, target: [X(-17), run], side: -1, end: "tap", dy: -pt(6) });

  // The sensor: mount plate flat on the ceiling, the body under it.
  const sns = parts.find((p) => p.kind === "other");
  const plateH = 0.25 * S;
  if (sns) {
    const w = sns.size.w;
    const h = sns.size.h;
    out.push(rect(X(-w / 2 + 0.3), ceil, (w - 0.6) * S, plateH, "mountPlate", WEIGHT.thin));
    const b0 = ceil + plateH;
    const b1 = ceil + h * S;
    out.push({ t: "poly", pts: [[X(-w / 2), b0], [X(w / 2), b0], [X(w / 2 - 0.5), b1], [X(-w / 2 + 0.5), b1]], closed: true, w: WEIGHT.box, tag: "sensorArt" });
    keyed.push({ id: sns.id, x: X(0), y: b1 + pt(5) });
    const words = view.sensorCallout ?? ctx.sensorCallout;
    if (words?.length) callouts.push({ lines: words, target: [X(w / 2 - 0.4), ceil + plateH / 2], side: 1, end: "arrow", dy: pt(4) });
  }
  // On the left, steeply down onto the hole's edge: clear of the right-hand leaders and out of the tile.
  if (grid && ctx.holeCallout?.length) callouts.push({ lines: ctx.holeCallout, target: [X(-hole), lidTop], side: -1, end: "arrow", dy: -pt(26) });
  // Grid: the machine screws through plate and tile, washer and wing nut on top.
  const screws = parts.find((p) => p.kind === "mountKit");
  if (grid && screws) {
    for (const s of [-2.2, 2.2]) {
      out.push({ t: "line", x1: X(s), y1: ceil + plateH, x2: X(s), y2: lidTop - 1.0 * S, w: WEIGHT.thin, tag: "screw" });
      out.push(rect(X(s - 0.4), lidTop - 0.08 * S, 0.8 * S, 0.08 * S, "washer", WEIGHT.thin));
      out.push({ t: "poly", pts: [[X(s - 0.55), lidTop - 0.55 * S], [X(s - 0.2), lidTop - 0.2 * S], [X(s + 0.2), lidTop - 0.2 * S], [X(s + 0.55), lidTop - 0.55 * S]], w: WEIGHT.thin, tag: "wingNut" });
    }
    keyed.push({ id: screws.id, x: X(2.2), y: lidTop - 0.8 * S, dx: pt(12), dy: -pt(10) });
  }
  // The patch cord from the outlet into the sensor's RJ45 behind the plate.
  const port: [number, number] = [X(0), ceil + plateH];
  // Grid: the cord bends out of the faceplate and drops straight through the hole in the tile.
  const bend: [number, number, number, number] = [jackAt[0] + 1.5 * S, jackAt[1], X(0), Math.min(lidTop - 2 * S, jackAt[1] + 3 * S)];
  const cordPath: Prim = grid
    ? { t: "path", segs: [["M", ...jackAt], ["C", ...bend, X(0), lidTop], ["L", ...port]], w: WEIGHT.thin, tag: "patchCord" }
    : { t: "path", segs: [["M", ...jackAt], ["C", jackAt[0], jackAt[1] + 0.6 * S, X(0.4), lidTop - 0.4 * S, X(0.4), lidTop], ["L", X(0.4), port[1]]], w: WEIGHT.thin, tag: "patchCord" };
  out.push(cordPath);
  // Grid: named where it drops to the tile. Hard lid: the cord stays inside the box and ring, so the outlet's words cover it.
  if (grid) {
    // Tapped on the curve itself, three quarters of the way down.
    const t = 0.75;
    const u = 1 - t;
    const on = (a: number, b: number, c: number, d: number) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
    const target: [number, number] = [on(jackAt[0], bend[0], bend[2], X(0)), on(jackAt[1], bend[1], bend[3], lidTop)];
    callouts.push({ lines: [cord], target, side: -1, end: "tap", dy: -pt(30) });
  }
  out.push(...keysFor(keyed, keys));
  return finish(out, callouts, x0, x0 - pt(4), x0 + SPAN + pt(10), SPAN, ceil + pt(30) - top);
}
