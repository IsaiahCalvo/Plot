import { TEXT, WEIGHT, bounds, pt, shift, textWidth, type Prim } from "./geometry.ts";
import { placeSymbol } from "./symbols/index.ts";
import type { Callout } from "./camera-callouts.ts";
import { keyAt, stackCallouts, type ViewOut, inkBounds } from "./av-view-parts.ts";
import type { AvContext, AvView, PartSpec } from "./types.ts";

/**
 * Ceiling sections for ceiling speakers, after SE-011's N1 sections: slab with
 * its hatch, plenum, and the finished ceiling, at 1:16 so a 13 in grille
 * reads. Lay-in tile: T-bar grid, tile cut for the speaker, Bogen TB8 tile
 * bridge on the tile, RE84 back can on the bridge. Gypsum board: ceiling
 * framing hung from the slab, the board under it, support rails resting on
 * the framing above the ceiling, the can hung between them. Key bubbles sit
 * on the parts (N1); cables, boxes and framing are named by words on leaders.
 */

/** Paper inches per real inch: 1:16. */
export const AV_SECTION = 1 / 16;
const S = AV_SECTION;
export const SECTION_W = 52 * S;
const SLAB_H = pt(4.5);
const bi = { bold: true, italic: true } as const;

function slab(x: number, y: number): Prim[] {
  const out: Prim[] = [{ t: "rect", x, y, w: SECTION_W, h: SLAB_H, sw: WEIGHT.thin, tag: "slab" }];
  for (let hx = x - pt(1.42); hx < x + SECTION_W; hx += pt(6)) {
    const a = Math.max(hx, x);
    const b = Math.min(hx + SLAB_H, x + SECTION_W);
    if (b <= a) continue;
    const yAt = (px: number) => y + SLAB_H - ((px - hx) / SLAB_H) * SLAB_H;
    out.push({ t: "line", x1: a, y1: yAt(a), x2: b, y2: yAt(b), w: 0.55, tag: "hatch" });
  }
  return out;
}

/** A callout; `bay` words sit inside the gypsum framing bay (see `ceilingView`). */
type SectionCallout = Callout & { dy?: number; knee?: number; bay?: boolean };

const rect = (x: number, y: number, w: number, h: number, tag: string, sw: number = WEIGHT.thin, fill?: string): Prim =>
  ({ t: "rect", x, y, w, h, sw, tag, ...(fill ? { fill } : {}) });

/** One ceiling section; `top` is the caption's top. */
export function ceilingView(view: AvView, ctx: AvContext, parts: PartSpec[], keys: Map<string, number>, x0: number, top: number): ViewOut {
  const out: Prim[] = [];
  const y0 = top + pt(29); // slab top under the caption and the "Ceiling Slab" words
  out.push({ t: "text", x: x0 + SECTION_W / 2, y: top + pt(8), s: view.caption, size: TEXT.body, anchor: "middle", bold: true, tag: `view:${view.mount}` });
  out.push({ t: "text", x: x0, y: y0 - pt(3.35), s: "Ceiling Slab", size: TEXT.body, ...bi });
  out.push(...slab(x0, y0));
  const slabBottom = y0 + SLAB_H;
  const ceil = slabBottom + ctx.plenumIn * S;
  const cx = x0 + 23 * S;
  const X = (inches: number) => cx + inches * S;
  const tile = view.mount === "tile";
  const lidT = (tile ? 0.75 : 0.625) * S;
  const lidTop = ceil - lidT;
  const fill = "#f2f2f2";
  const find = (f: (p: PartSpec) => boolean) => parts.find(f);
  const keyed: { id: string; x: number; y: number; dx?: number; dy?: number }[] = [];
  const callouts: SectionCallout[] = [];
  // Ceiling board, cut for the speaker; lay-in tile breaks at the T-bars 12 in each side.
  // A 2x2 drop-in speaker takes the whole tile's place (Bogen CSD2X2), so no tile is left in its cell.
  const dropIn = tile && (find((p) => p.kind === "speaker")?.size.w ?? 0) >= 23;
  const cuts: [number, number][] = dropIn
    ? [[x0, X(-12.5)], [X(12.5), x0 + SECTION_W]]
    : tile ? [[x0, X(-12.5)], [X(-11.5), X(-6.25)], [X(6.25), X(11.5)], [X(12.5), x0 + SECTION_W]] : [[x0, X(-6.25)], [X(6.25), x0 + SECTION_W]];
  for (const [a, b] of cuts) out.push(rect(a, lidTop, b - a, lidT, tile ? "tile" : "gypsum", WEIGHT.thin, fill));
  out.push({ t: "text", x: x0, y: lidTop - pt(2.5), s: "Finished Ceiling", size: TEXT.body, ...bi, tag: "ceilingLabel" });
  let seat = lidTop; // what the can's bottom sits on
  if (tile) {
    for (const t of [-12, 12]) out.push({ t: "poly", pts: [[X(t - 0.6), ceil], [X(t + 0.6), ceil], [X(t), ceil], [X(t), ceil - 1.6 * S]], w: WEIGHT.thin, tag: "tbar" });
    const bridge = find((p) => p.art === "tileBridge");
    if (bridge) {
      const h = 0.75 * S;
      out.push(rect(X(-11.375), lidTop - h, 5.25 * S, h, "tileBridge"), rect(X(6.125), lidTop - h, 5.25 * S, h, "tileBridge"));
      keyed.push({ id: bridge.id, x: X(9), y: lidTop - h, dx: pt(5), dy: -pt(8) });
      seat = lidTop - h;
    }
  } else {
    // Ceiling framing, 24 in on centre, hung from the slab; the board is screwed to its underside.
    const fh = 3.625 * S;
    for (const t of [-12, 12]) {
      // A channel, web on its outer side and flanges toward the can.
      const web = X(t + Math.sign(t) * 0.8125);
      const lip = X(t - Math.sign(t) * 0.8125);
      out.push({ t: "poly", pts: [[lip, lidTop - fh], [web, lidTop - fh], [web, lidTop], [lip, lidTop]], w: WEIGHT.box, tag: "framing" });
      // Its hanger wire through the web, on the outer side, so the words' leaders pass inside it.
      out.push({ t: "line", x1: web, y1: lidTop - fh, x2: web, y2: slabBottom, w: WEIGHT.thin, tag: "hangerWire" });
    }
    callouts.push({ lines: ["Ceiling Framing (by others)"], target: [X(12.8125), lidTop - fh / 2], side: 1, end: "arrow", dy: pt(4) });
    const rails = find((p) => p.art === "rails");
    if (rails) {
      // Rails rest on the framing, above the ceiling, and carry the can by its sides.
      const h = 0.75 * S;
      const ry = lidTop - fh - h;
      out.push(rect(X(-13), ry, 6.875 * S, h, "rails"), rect(X(6.125), ry, 6.875 * S, h, "rails"));
      keyed.push({ id: rails.id, x: X(10), y: ry, dx: pt(5), dy: -pt(8) });
    }
  }
  const can = find((p) => p.art === "backCan");
  let canTop = seat;
  if (can) {
    canTop = seat - can.size.h * S;
    out.push(rect(X(-can.size.w / 2), canTop, can.size.w * S, can.size.h * S, "backCan", WEIGHT.box));
    keyed.push({ id: can.id, x: X(4.9), y: canTop + pt(6) });
    // Support wires from the can's attachment tabs to the structure (by others), keyed on the wire.
    const wires = find((p) => p.art === "supportWire");
    if (wires) {
      for (const s of [-1, 1]) out.push({ t: "line", x1: X(s * 3), y1: canTop, x2: X(s * 3), y2: slabBottom, w: WEIGHT.thin, tag: "supportWire" });
      // Keyed beside the wire on a short leader, as Schneider keys a part, not on it.
      keyed.push({ id: wires.id, x: X(3), y: slabBottom + (canTop - slabBottom) * 0.35, dx: pt(7), dy: -pt(3) });
    }
  }
  // A speaker module that sits on the back of the can (V38's Bogen NQ-GA10P on a kept back box): drawn on the can's top, keyed.
  const module = can ? find((p) => p.kind === "amplifier" && p.within === can.id) : undefined;
  if (module) {
    const mh = module.size.h * S;
    out.push(rect(X(-module.size.w / 2), canTop - mh, module.size.w * S, mh, "module", WEIGHT.box));
    keyed.push({ id: module.id, x: X(module.size.w / 2), y: canTop - mh / 2, dx: pt(8), dy: 0 });
  }
  const spk = find((p) => p.kind === "speaker");
  if (spk) {
    const gw = spk.size.w;
    out.push(rect(X(-gw / 2), ceil, gw * S, 0.35 * S, "grille", WEIGHT.box));
    out.push(...placeSymbol("bogenSpeakerSide", cx, ceil, { rotate: 90, tag: "speakerArt" }));
    keyed.push({ id: spk.id, x: cx, y: ceil + 0.35 * S + pt(5) });
  }
  cable(out, callouts, ctx, spk, can, X, slabBottom, canTop, tile);
  out.push(...keyed.filter((k) => keys.has(k.id)).flatMap((k) => keyAt(k.x, k.y, keys.get(k.id)!, k.dx, k.dy)));
  // Words in a column each side, as N1 sets them, with leaders that reach their part without crossing another.
  const art = bounds(out);
  out.push(...stackCallouts(callouts.filter((c) => c.side > 0), art.x + art.w + pt(14), pt(12)));
  // Gypsum: the left framing's hanger wire stands at X(-12.8), so the left words, their leaders and every
  // left target sit outside it (N1's leaders start clear of every line and cross nothing).
  out.push(...stackCallouts(callouts.filter((c) => c.side < 0 && !c.bay), tile ? X(-13.4) : X(-22), pt(12)));
  // Gypsum: the hanger, the support wire and the rails close the cell round the can top, so the
  // Cable Connector and Speaker Terminal Strip words sit inside it, flush right of the hanger, and
  // their leaders run down to the parts without crossing a line (N1 names its outlet in both views).
  // Each block is set flush left just inside the hanger, so its leader starts as far from the cable drop as it can.
  for (const c of callouts.filter((k) => k.bay)) {
    out.push(...stackCallouts([c], X(-12.2) + Math.max(...c.lines.map((l) => textWidth(l, TEXT.body))), 0));
  }
  // Words left of the section push it right; words right of it widen it.
  const all = inkBounds(out);
  const dx = Math.max(0, x0 - all.x);
  return { prims: dx ? shift(out, dx, 0) : out, w: Math.max(SECTION_W, all.x + all.w - x0) + dx, h: ceil + pt(18) - top };
}

/**
 * The field cable: in from the left on J-hooks, then into the back can through
 * a cable connector to the speaker's terminal strip (analog), or onto a
 * Telecom Outlet on the can with a CAT6 patch cord into the can (IP, as N1).
 */
function cable(out: Prim[], callouts: SectionCallout[], ctx: AvContext, spk: PartSpec | undefined, can: PartSpec | undefined, X: (n: number) => number, slabBottom: number, canTop: number, tile: boolean) {
  if (!can) return;
  const run = slabBottom + 4 * S;
  const ip = !!spk?.terminals.some((t) => t.jack);
  // Gypsum IP: the outlet sits out on the cable left of the framing hanger (as N1 sets it away from the mount).
  const ox = tile ? X(-9.75) : X(-16.5);
  const dropX = ip ? ox + 0.75 * S : X(-4.6);
  const oyTop = canTop - 4.5 * S;
  const x0 = X(-23);
  out.push({ t: "poly", pts: [[x0, run], [dropX, run], [dropX, ip ? oyTop : canTop - 0.5 * S]], w: WEIGHT.box, tag: "fieldCable" });
  for (const hx of [ip && !tile ? X(-17) : X(-11)]) out.push({ t: "poly", pts: [[hx, slabBottom], [hx, run + 0.6 * S], [hx - 0.8 * S, run + 0.6 * S], [hx - 0.8 * S, run - 0.2 * S]], w: WEIGHT.thin, tag: "jhook" });
  // Cable words in the left column, on a leader to the cable with a tap, as N1 names its CAT6 Cable.
  if (ctx.cableCallout?.length) callouts.push({ lines: ctx.cableCallout, target: [tile ? X(-10) : X(-19), run], side: -1, end: "tap", dy: pt(9) });
  if (ip) {
    // Telecom outlet in a box, patch cord over into the can.
    const oy = canTop - 4.5 * S;
    out.push(rect(ox, oy, 1.5 * S, 2.25 * S, "telecomOutlet", WEIGHT.box));
    // Gypsum: the cord leaves the outlet's bottom (the cable takes its top), so its words reach it from below the outlet.
    const c0: [number, number] = tile ? [ox + 1.5 * S, oy + 0.6 * S] : [ox + 0.75 * S, oy + 2.25 * S];
    const c1: [number, number] = tile ? [X(-6.5), oy - 1.5 * S] : [ox + 0.75 * S, canTop - 0.4 * S];
    const c2: [number, number] = tile ? [X(-5), canTop - 2.5 * S] : [X(-8), canTop - 2 * S];
    const c3: [number, number] = [X(-4.5), canTop];
    out.push({ t: "path", segs: [["M", ...c0], ["C", ...c1, ...c2, ...c3]], w: WEIGHT.thin, tag: "patchCord" });
    callouts.push({ lines: ["Telecom Outlet"], target: [ox, oy + 1.2 * S], side: -1, end: "arrow", dy: tile ? -pt(4) : pt(2) });
    // Gypsum: tapped on the cord under the outlet, before it passes the hanger.
    const t = 0.2;
    const bz = (k: 0 | 1) => (1 - t) ** 3 * c0[k] + 3 * (1 - t) ** 2 * t * c1[k] + 3 * (1 - t) * t * t * c2[k] + t ** 3 * c3[k];
    callouts.push({ lines: ["CAT6 Patch Cord"], target: tile ? [X(-5.3), canTop - 1.4 * S] : [bz(0), bz(1)], side: -1, end: "tap", dy: pt(4) });
    return;
  }
  // Cable connector on the can top, the conductors on to the speaker's terminal strip inside the can.
  out.push(rect(X(-5), canTop - 0.5 * S, 0.8 * S, 0.5 * S, "cableConnector", WEIGHT.thin));
  out.push(rect(X(-5.9), canTop + 1.4 * S, 1.6 * S, 0.9 * S, "terminalStrip", WEIGHT.thin));
  out.push({ t: "poly", pts: [[X(-4.6), canTop], [X(-4.6), canTop + 1.4 * S]], w: WEIGHT.thin, tag: "conductors" });
  // Lay-in: from the left column. Gypsum: from inside the framing bay, the words broken to fit it,
  // so no leader crosses the hanger, the rails or the framing.
  callouts.push(tile
    ? { lines: ["Cable Connector"], target: [X(-5), canTop - 0.25 * S], side: -1, end: "arrow", dy: -pt(10) }
    : { lines: ["Cable", "Connector"], target: [X(-5), canTop - 0.25 * S], side: -1, end: "arrow", dy: -pt(26), knee: pt(1.5), bay: true });
  // A 2x2 drop-in has leads, spliced with wire nuts in the speaker's own electrical box (Bogen CSD2X2), not a strip.
  const leads = (spk?.size.w ?? 0) >= 23;
  callouts.push(tile
    ? { lines: [leads ? "Electrical Box, Wire-Nut Splices" : "Speaker Terminal Strip"], target: [X(-5.9), canTop + 1.85 * S], side: -1, end: "arrow", dy: leads ? -pt(1) : pt(2) }
    : { lines: ["Speaker", "Terminal", "Strip"], target: [X(-5.2), canTop + 1.4 * S], side: -1, end: "arrow", dy: -pt(17), knee: pt(1.5), bay: true });
}
