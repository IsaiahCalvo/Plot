import { TEXT, WEIGHT, bounds, pt, type Prim } from "./geometry.ts";
import { placeCallouts, type Callout } from "./camera-callouts.ts";
import { dimWordsW, floorDim, keyAt, type ViewOut } from "./av-view-parts.ts";
import type { AvView, PartSpec } from "./types.ts";

/**
 * The head-end as a rack elevation, the form Elyon's Rock Center AV set uses
 * (RCH page 15): a 19 in wall-mount rack, a shelf with the MVP130BG and the
 * UTI1 on it, the TPU60B on its RPK82 rack kit, the receptacle beside the
 * rack with the amplifier's line cord to it, the field cables leaving the
 * rack top for the ceiling, and floor-to-centre heights of the rack and the
 * receptacle. Key bubbles on the equipment.
 */

/** Paper inches per real inch: 1:24. */
const S = 1 / 24;
const U = 1.75;
const TOP_IN = 70;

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
  const left = x0 + dimW + pt(20);
  const y0 = top + pt(16);
  const floorY = y0 + TOP_IN * S;
  const yAt = (inches: number) => floorY - inches * S;
  const rw = rack.size.w * S;
  const rh = rack.size.h * S;
  const rTop = yAt(rackAff + rack.size.h / 2);
  const rx = left;
  const rail = 0.75 * S;
  const key = (p: PartSpec | undefined, x: number, y: number, dx = 0, dy = 0) => (p && keys.has(p.id) ? out.push(...keyAt(x, y, keys.get(p.id)!, dx, dy)) : 0);
  out.push({ t: "text", x: rx + rw / 2, y: top + pt(8), s: view.caption, size: TEXT.body, anchor: "middle", bold: true, tag: `view:${view.mount}` });
  out.push({ t: "line", x1: x0, y1: floorY, x2: rx + rw + 16 * S, y2: floorY, w: WEIGHT.frame, tag: "floor" });
  out.push({ t: "text", x: rx + rw + 16 * S, y: floorY + pt(7), s: "Finished Floor", size: TEXT.body, anchor: "end", italic: true, bold: true, tag: "floorLabel" });
  out.push({ t: "rect", x: rx, y: rTop, w: rw, h: rh, sw: WEIGHT.box, tag: "rack" });
  for (const x of [rx + rail, rx + rw - rail]) out.push({ t: "line", x1: x, y1: rTop, x2: x, y2: rTop + rh, w: WEIGHT.thin, tag: "rackRail" });
  key(rack, rx, rTop + rh - pt(4), -pt(9), pt(5));
  // Top 2U: the shelf, the MVP130BG and the UTI1 standing on it.
  const shelfY = rTop + 2 * U * S;
  if (shelf) {
    out.push({ t: "rect", x: rx + rail, y: shelfY, w: rw - 2 * rail, h: 0.25 * S, sw: WEIGHT.thin, tag: "shelf" });
    key(shelf, rx + rw - rail - 1 * S, shelfY + 0.25 * S, pt(9), pt(5));
  }
  let sx = rx + rail + 1.5 * S;
  for (const p of onShelf) {
    const w = p.size.w * S;
    const h = p.size.h * S;
    out.push({ t: "rect", x: sx, y: shelfY - h, w, h, sw: WEIGHT.box, tag: `part:${p.id}` });
    key(p, sx + w / 2, shelfY - h, pt(3), -pt(8));
    sx += w + 1.5 * S;
  }
  // Next 5U: the RPK82 brackets with the TPU60B between them.
  const ky = shelfY + 0.25 * S + 0.5 * S;
  if (kit) out.push({ t: "rect", x: rx + rail, y: ky, w: rw - 2 * rail, h: 5 * U * S, sw: WEIGHT.thin, tag: "rackKit" });
  if (amp) {
    const w = amp.size.w * S;
    const h = amp.size.h * S;
    const ax = rx + (rw - w) / 2;
    out.push({ t: "rect", x: ax, y: ky + (5 * U * S - h) / 2, w, h, sw: WEIGHT.box, tag: `part:${amp.id}` });
    key(amp, ax + w / 2, ky + 5 * U * S / 2);
    key(kit, rx + rail + 0.6 * S, ky + 5 * U * S - 1 * S, -pt(9), pt(2));
    // Line cord from the amplifier to the receptacle on the wall beside the rack.
    if (rec) {
      const recX = rx + rw + 6 * S;
      const recY = yAt(aff[rec.id] ?? 18);
      out.push({ t: "rect", x: recX, y: recY - (rec.size.h * S) / 2, w: rec.size.w * S, h: rec.size.h * S, sw: WEIGHT.box, tag: `part:${rec.id}` });
      key(rec, recX + rec.size.w * S, recY, pt(8), pt(4));
      out.push({ t: "poly", pts: [[ax + w, ky + 3 * S], [rx + rw + 3 * S, ky + 3 * S], [rx + rw + 3 * S, recY], [recX, recY]], w: WEIGHT.thin, tag: "lineCord" });
      callouts.push({ lines: ["TPU60B Line Cord"], target: [rx + rw + 3 * S, (ky + recY) / 2], side: 1, end: "tap" });
      const recR = recX + rec.size.w * S;
      out.push(...floorDim(recR + dimWordsW(aff[rec.id] ?? 18) + pt(8), recR + pt(2), recY, floorY, aff[rec.id] ?? 18));
    }
  }
  // Field cables out of the rack top, up to the ceiling.
  const cx = rx + rw / 2;
  out.push({ t: "line", x1: cx, y1: rTop, x2: cx, y2: y0 - pt(2), w: WEIGHT.box, tag: "fieldCable" });
  callouts.push({ lines: ["Field Cables to", "above finished ceiling"], target: [cx, (y0 + rTop) / 2], side: 1, end: "tap" });
  out.push(...floorDim(x0 + dimW + pt(4), rx, yAt(rackAff), floorY, rackAff));
  const art = bounds(out);
  out.push(...placeCallouts(out, { ...art, x: rx, w: rw + 10 * S }, callouts, { top: y0, bottom: floorY - pt(4) }));
  const all = bounds(out);
  return { prims: out, w: all.x + all.w - x0 + pt(4), h: floorY + pt(10) - top };
}
