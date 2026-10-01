import { TEXT, WEIGHT, pt, type Prim } from "./geometry.ts";
import { formatHeight } from "./parts.ts";
import { placeSymbol } from "./symbols/index.ts";
import { keyColumn, type Keyed, type ViewOut } from "./av-view-parts.ts";
import type { AvContext, AvView, PartSpec } from "./types.ts";

/**
 * Ceiling sections for ceiling speakers, after SE-011's N1 sections: slab
 * with its hatch, plenum, and the finished ceiling, at 1:16 so a 13 in grille
 * reads. Lay-in tile: T-bar grid, tile cut for the speaker, Bogen TB8 tile
 * bridge on the tile, RE84 back can on the bridge. Hard lid: gypsum board,
 * framing, support rails across the framing, the can on the rails. The
 * speaker is Bogen's own cone drawing, cone down, flange on the ceiling.
 * Key numbers stand in a column on the right with leaders, as on SEC-O01.
 */

/** Paper inches per real inch: 1:16. */
export const AV_SECTION = 1 / 16;
const S = AV_SECTION;
export const SECTION_W = 44 * S;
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
  const cx = x0 + 18.5 * S;
  const X = (inches: number) => cx + inches * S;
  const tile = view.mount === "tile";
  const lidT = (tile ? 0.75 : 0.625) * S;
  const lidTop = ceil - lidT;
  const fill = "#f2f2f2";
  // Ceiling board, cut for the speaker; lay-in tile breaks at the T-bars 12 in each side.
  const cuts: [number, number][] = tile ? [[x0, X(-12.5)], [X(-11.5), X(-6.25)], [X(6.25), X(11.5)], [X(12.5), x0 + SECTION_W]] : [[x0, X(-6.25)], [X(6.25), x0 + SECTION_W]];
  for (const [a, b] of cuts) out.push(rect(a, lidTop, b - a, lidT, tile ? "tile" : "gypsum", WEIGHT.thin, fill));
  // Under the ceiling on the left, clear of the grid, the bridge and the grille.
  const words = ["Finished Ceiling", `${formatHeight(ctx.ceilingIn)} AFF`, ...(tile ? [] : ["Gypsum Board"])];
  words.forEach((s, i) => out.push({ t: "text", x: x0, y: ceil + pt(7) + i * pt(6), s, size: TEXT.body, ...bi, tag: "ceilingLabel" }));
  let seat = lidTop; // top of whatever the can sits on
  const keyed: Keyed[] = [];
  const find = (f: (p: PartSpec) => boolean) => parts.find(f);
  if (tile) {
    for (const t of [-12, 12]) out.push({ t: "poly", pts: [[X(t - 0.6), ceil], [X(t + 0.6), ceil], [X(t), ceil], [X(t), ceil - 1.6 * S]], w: WEIGHT.thin, tag: "tbar" });
    const bridge = find((p) => p.art === "tileBridge");
    if (bridge) {
      const h = 0.75 * S;
      out.push(rect(X(-11.375), lidTop - h, 5.25 * S, h, "tileBridge"), rect(X(6.125), lidTop - h, 5.25 * S, h, "tileBridge"));
      keyed.push({ id: bridge.id, x: X(11.375), y: lidTop - h / 2 });
      seat = lidTop - h;
    }
  } else {
    for (const t of [-16, 16]) out.push(rect(X(t - 0.8), lidTop - 2.5 * S, 1.6 * S, 2.5 * S, "framing"));
    const rails = find((p) => p.art === "rails");
    if (rails) {
      const h = 0.75 * S;
      // Rails rest on the framing and hold the can at its sides; the can's ring sits on the board.
      const ry = lidTop - 2.5 * S - h;
      out.push(rect(X(-16.8), ry, 10.675 * S, h, "rails"), rect(X(6.125), ry, 10.675 * S, h, "rails"));
      keyed.push({ id: rails.id, x: X(16.8), y: ry + h / 2 });
    }
  }
  const can = find((p) => p.art === "backCan");
  let canTop = seat;
  if (can) {
    canTop = seat - can.size.h * S;
    out.push(rect(X(-can.size.w / 2), canTop, can.size.w * S, can.size.h * S, "backCan", WEIGHT.box));
    keyed.push({ id: can.id, x: X(can.size.w / 2), y: canTop + (can.size.h * S) / 3 });
    // Support wires from the can to the structure (independent support, by others).
    for (const s of [-1, 1]) out.push({ t: "line", x1: X(s * (can.size.w / 2 - 0.5)), y1: canTop, x2: X(s * (can.size.w / 2 - 0.5)), y2: slabBottom, w: WEIGHT.thin, dash: [1.75, 1.25], tag: "supportWire" });
  }
  const spk = find((p) => p.kind === "speaker");
  if (spk) {
    const gw = spk.size.w;
    out.push(rect(X(-gw / 2), ceil, gw * S, 0.35 * S, "grille", WEIGHT.box));
    out.push(...placeSymbol("bogenSpeakerSide", cx, ceil, { rotate: 90, tag: "speakerArt" }));
    keyed.push({ id: spk.id, x: X(gw / 2), y: ceil + 0.175 * S });
  }
  // Field cable: out of the can's top, up to the J-hooks, then away to the left.
  const run = slabBottom + 4 * S;
  if (can) {
    out.push({ t: "poly", pts: [[X(-3), canTop], [X(-3), run], [x0, run]], w: WEIGHT.box, tag: "fieldCable" });
    for (const hx of [X(-3) - 8 * S]) out.push({ t: "poly", pts: [[hx, slabBottom], [hx, run + 0.6 * S], [hx - 0.8 * S, run + 0.6 * S], [hx - 0.8 * S, run - 0.2 * S]], w: WEIGHT.thin, tag: "jhook" });
    (ctx.cableCallout ?? []).forEach((s, i) => out.push({ t: "text", x: x0, y: run + pt(7) + i * pt(6), s, size: TEXT.body, tag: "callout" }));
  }
  out.push(...keyColumn(keyed, keys, x0 + SECTION_W - pt(6)));
  return { prims: out, w: SECTION_W, h: ceil + pt(7) + words.length * pt(6) - top };
}
