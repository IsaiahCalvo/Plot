import { TEXT, WEIGHT, bounds, pt, type Prim } from "./geometry.ts";
import { placeCallouts, type Callout } from "./camera-callouts.ts";
import { dimWordsW, floorDim, keyAt, type ViewOut, inkBounds } from "./av-view-parts.ts";
import { BUBBLE_R } from "./door-view.ts";
import { keyBubbleScale } from "./annotate.ts";
import type { AvView, PartSpec } from "./types.ts";

/**
 * The head-end as a rack elevation, the form Elyon's Rock Center AV set uses
 * (RCH page 15): a 19 in wall-mount rack, the TPU60B on its RPK82 rack kit at the top (TPU manual
 * p. 5), 2" open under it, a shelf with the UTI1 standing on it, the receptacle beside the
 * rack with the amplifier's line cord to it, the field cables leaving the
 * rack top for the ceiling, and floor-to-centre heights of the rack and the
 * receptacle. Equipment too small to hold a bubble inside its outline is
 * keyed from a column left of the rack, each bubble on a leader to its part;
 * the amplifier holds its own.
 */

/** Paper inches per real inch: 1:24. */
const S = 1 / 24;
const U = 1.75;
const TOP_IN = 70;
/** Clear space under the amplifier, TPU manual p. 5: at least 2" (1 rack space). */
const AMP_CLEAR_IN = 2;

export function rackView(view: AvView, parts: PartSpec[], aff: Record<string, number>, keys: Map<string, number>, x0: number, top: number): ViewOut {
  const out: Prim[] = [];
  const callouts: Callout[] = [];
  const rack = parts.find((p) => p.role === "enclosure");
  const shelf = parts.find((p) => p.art === "shelf");
  const kit = parts.find((p) => p.art === "rackKit");
  const amp = parts.find((p) => p.kind === "amplifier");
  const onShelf = parts.filter((p) => p.kind === "pagingInterface");
  const rec = parts.find((p) => p.kind === "other");
  if (!rack) return { prims: [], w: 0, h: 0 };
  const rackAff = aff[rack.id] ?? 48;
  const dimW = dimWordsW(rackAff);
  const left = x0 + dimW + pt(34);
  const y0 = top + pt(16);
  const floorY = y0 + TOP_IN * S;
  const yAt = (inches: number) => floorY - inches * S;
  const rw = rack.size.w * S;
  const rh = rack.size.h * S;
  const rTop = yAt(rackAff + rack.size.h / 2);
  const rx = left;
  const rail = 0.75 * S;
  const key = (p: PartSpec | undefined, x: number, y: number, dx = 0, dy = 0) => (p && keys.has(p.id) ? out.push(...keyAt(x, y, keys.get(p.id)!, dx, dy)) : 0);
  const column: { k: number; x: number; y: number }[] = [];
  const right: { k: number; x: number; y: number }[] = [];
  const keyLeft = (p: PartSpec | undefined, x: number, y: number) => (p && keys.has(p.id) ? column.push({ k: keys.get(p.id)!, x, y }) : 0);
  const keyRight = (p: PartSpec | undefined, x: number, y: number) => (p && keys.has(p.id) ? right.push({ k: keys.get(p.id)!, x, y }) : 0);
  out.push({ t: "text", x: rx + rw / 2, y: top + pt(8), s: view.caption, size: TEXT.body, anchor: "middle", bold: true, tag: `view:${view.mount}` });
  out.push({ t: "line", x1: x0, y1: floorY, x2: rx + rw + 16 * S, y2: floorY, w: WEIGHT.frame, tag: "floor" });
  out.push({ t: "text", x: rx + rw + 16 * S, y: floorY + pt(7), s: "Finished Floor", size: TEXT.body, anchor: "end", italic: true, bold: true, tag: "floorLabel" });
  out.push({ t: "rect", x: rx, y: rTop, w: rw, h: rh, sw: WEIGHT.box, tag: "rack" });
  for (const x of [rx + rail, rx + rw - rail]) out.push({ t: "line", x1: x, y1: rTop, x2: x, y2: rTop + rh, w: WEIGHT.thin, tag: "rackRail" });
  keyLeft(rack, rx, rTop + rh - pt(3));
  // TPU manual 54-5900-01F p. 5: mount the amplifier at the top of the rack so nothing is above it,
  // with at least 2" (1 rack space) clear below it. So the top 5U is the RPK82 with the TPU60B.
  const ky = rTop + 0.5 * S;
  if (amp) {
    const w = amp.size.w * S;
    const h = amp.size.h * S;
    const ax = rx + (rw - w) / 2;
    const ay = ky + (5 * U * S - h) / 2;
    out.push({ t: "rect", x: ax, y: ay, w, h, sw: WEIGHT.box, tag: `part:${amp.id}` });
    key(amp, ax + w / 2, ky + 5 * U * S / 2);
    if (kit) {
      // The RPK82's two brackets carry the amplifier between the rails.
      for (const [bx, bw] of [[rx + rail, ax - rx - rail], [ax + w, rx + rw - rail - ax - w]] as const) out.push({ t: "rect", x: bx, y: ay, w: bw, h, sw: WEIGHT.box, tag: `part:${kit.id}` });
      keyLeft(kit, rx + rail, ay + h * 0.75);
    }
  }
  // Then 2" open under the amplifier, then the shelf with the interfaces standing on it (V10: the UTI1,
  // face out at Bogen's 12-3/16 W x 5-1/4 H, UTI1 manual p. 18, as it hangs on a wall).
  let y = ky + (amp ? 5 * U * S + AMP_CLEAR_IN * S : 0);
  // A unit lying flat on the shelf shows its depth as its height (onShelf: "flat").
  const faceH = (p: PartSpec) => (p.onShelf === "flat" ? p.size.d : p.size.h);
  const tallest = Math.max(0, ...onShelf.map(faceH));
  const shelfY = y + tallest * S;
  if (shelf) {
    out.push({ t: "rect", x: rx + rail, y: shelfY, w: rw - 2 * rail, h: 0.25 * S, sw: WEIGHT.thin, tag: "shelf" });
    keyLeft(shelf, rx + rail, shelfY + 0.125 * S);
  }
  let sx = rx + rail + 1.5 * S;
  for (const [i, p] of onShelf.entries()) {
    const w = p.size.w * S;
    const h = faceH(p) * S;
    out.push({ t: "rect", x: sx, y: shelfY - h, w, h, sw: WEIGHT.box, tag: `part:${p.id}` });
    // The first unit on the shelf is keyed from the left column, the last from the right, so no leader crosses a unit.
    if (i === onShelf.length - 1 && i > 0) keyRight(p, sx + w, shelfY - h / 2);
    else keyLeft(p, sx, shelfY - h / 2);
    sx += w + 1.5 * S;
  }
  y = shelfY + (shelf || onShelf.length ? 0.25 * S : 0);
  // A 1U patch panel, if the rack has one, with its port row.
  const panel = parts.find((p) => p.art === "patchPanel");
  if (panel) {
    const ph = U * S;
    y += 0.5 * S;
    out.push({ t: "rect", x: rx + rail, y, w: rw - 2 * rail, h: ph, sw: WEIGHT.box, tag: `part:${panel.id}` });
    for (let i = 0; i < 12; i++) out.push({ t: "rect", x: rx + rail + 2 * S + i * 1.2 * S, y: y + 0.45 * S, w: 0.8 * S, h: 0.8 * S, sw: WEIGHT.thin, tag: "port" });
    keyLeft(panel, rx + rail, y + ph / 2);
    y += ph;
  }
  // Then 1U: the rack power strip every line cord plugs into; its cord to the receptacle beside the rack.
  const strip = parts.find((p) => p.art === "powerStrip");
  const py = y + 0.5 * S;
  if (strip) {
    out.push({ t: "rect", x: rx + rail, y: py, w: rw - 2 * rail, h: U * S, sw: WEIGHT.box, tag: `part:${strip.id}` });
    for (let i = 0; i < 6; i++) out.push({ t: "circle", cx: rx + rail + 2.5 * S + i * 2 * S, cy: py + U * S / 2, r: 0.35 * S, sw: WEIGHT.thin, tag: "outlet" });
    keyLeft(strip, rx + rail, py + U * S / 2);
  }
  // The ground bar in its own space under the power strip, laid along the bottom on the left rail
  // (Elyon draws no unit over another), keyed from the left column.
  const bar = parts.find((p) => p.art === "groundBar");
  if (bar) {
    const bl = bar.size.h * S;
    const bt = bar.size.w * S * (2 / 3);
    const by = py + U * S + 1 * S;
    out.push({ t: "rect", x: rx + rail, y: by, w: bl, h: bt, sw: WEIGHT.box, tag: `part:${bar.id}` });
    // Keyed from below: a short straight leader up into the bar's underside, so it passes no corner
    // or rail and cannot read as a second pointer to the rack (keyed at that corner from the left).
    if (keys.has(bar.id)) {
      const r = BUBBLE_R * keyBubbleScale(keys.get(bar.id)!);
      key(bar, rx + rail + bl / 2, by + bt, 0, rTop + rh - by - bt + pt(4) + r);
    }
  }
  if (rec && strip) {
    const recX = rx + rw + 6 * S;
    const recY = yAt(aff[rec.id] ?? 18);
    out.push({ t: "rect", x: recX, y: recY - (rec.size.h * S) / 2, w: rec.size.w * S, h: rec.size.h * S, sw: WEIGHT.box, tag: `part:${rec.id}` });
    key(rec, recX + rec.size.w * S, recY, pt(8), pt(9));
    const cy = py + U * S / 2;
    out.push({ t: "poly", pts: [[rx + rw - rail, cy], [rx + rw + 3 * S, cy], [rx + rw + 3 * S, recY], [recX, recY]], w: WEIGHT.thin, tag: "lineCord" });
    callouts.push({ lines: ["Power Strip Cord"], target: [rx + rw + 3 * S, (cy + recY) / 2], side: 1, end: "tap" });
    const recR = recX + rec.size.w * S;
    out.push(...floorDim(recR + dimWordsW(aff[rec.id] ?? 18) + pt(8), recR + pt(2), recY, floorY, aff[rec.id] ?? 18));
  }
  // Field cables out of the rack top, up to the ceiling.
  const cx = rx + rw / 2;
  out.push({ t: "line", x1: cx, y1: rTop, x2: cx, y2: y0 - pt(2), w: WEIGHT.box, tag: "fieldCable" });
  callouts.push({ lines: ["Field Cables to", "above finished ceiling"], target: [cx, (y0 + rTop) / 2], side: 1, end: "tap" });
  out.push(...floorDim(x0 + dimW + pt(4), rx, yAt(rackAff), floorY, rackAff));
  // The key column: bubbles in target order, each clear of the last and of the rack's dimension line.
  const bx = rx - pt(13);
  const dimY = yAt(rackAff);
  let next = -Infinity;
  for (const c of column.sort((a, b) => a.y - b.y)) {
    const r = BUBBLE_R * keyBubbleScale(c.k);
    let y = Math.max(c.y, next + r);
    if (Math.abs(y - dimY) < r + pt(1.5)) y = dimY + r + pt(1.5);
    out.push(...keyAt(c.x, c.y, c.k, bx - c.x, y - c.y));
    next = y + r + pt(1.5);
  }
  for (const c of right) out.push(...keyAt(c.x, c.y, c.k, rx + rw + pt(13) - c.x, 0));
  const art = bounds(out);
  out.push(...placeCallouts(out, { ...art, x: rx, w: rw + 10 * S }, callouts, { top: y0, bottom: floorY - pt(4) }));
  const all = inkBounds(out);
  return { prims: out, w: all.x + all.w - x0 + pt(4), h: floorY + pt(10) - top };
}
