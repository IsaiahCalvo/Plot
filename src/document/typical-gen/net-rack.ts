import { TEXT, WEIGHT, pt, textWidth, type Prim } from "./geometry.ts";
import { BUBBLE_R } from "./door-view.ts";
import { keyAt, floorDim, dimWordsW, type ViewOut } from "./av-view-parts.ts";
import { placeSymbol } from "./symbols/index.ts";
import { vendorAsset } from "./symbols/network-art.ts";
import { vendorModelStencil, vendorStencil } from "./symbols/products/vendor.ts";
import { caption, rect } from "./net-draw.ts";
import { rackCordLayout, rackCords, type ItemBox } from "./net-rack-cords.ts";
import type { NetView, PartSpec, TypicalSpec } from "./types.ts";

/**
 * An IDF rack elevation the way Schneider draws Rock Center's (SE-014,
 * SE-T-G01 to G05): the rack from the front, rack units numbered 1 at the
 * bottom on the left rail, each item a white bar the height of its units
 * with its key bubble and short name, the vertical cable managers beside a
 * two-post rack, the key list below and the notes under it
 * (docs/spec/v2/wall-fields-and-racks-decisions.md: plain labeled bars, real
 * sizes with dimensions, scale None, every item by EDC or by others, a
 * current table summed from the parts).
 *
 * When the makers' vendor art is loaded (vendor-art/, or PLOT_VENDOR_ART), each item with a
 * look draws its front face in its bar and its name moves beside the rack on
 * a leader, so the words never sit on the art. 1:16.
 */

const R = 1 / 16;
const U = 1.75;

/** The maker's face named by `art`, fitted and centered in a box, when its vendor art is loaded; null otherwise (plain). */
function artIn(art: string | undefined, tag: string, x: number, y: number, w: number, h: number): Prim[] | null {
  const m = /^vendor:([^:|]+):([^|]+)/.exec(art ?? "");
  if (!m || !vendorAsset(m[1]!, m[2]!)) return null;
  const v = (vendorModelStencil(m[1]!) ?? vendorStencil(m[1]!))!.views[m[2]!]!;
  const [vw, vh] = v.size;
  const k = Math.min(w / vw, h / vh);
  return placeSymbol(art!, x + (w - vw * k) / 2, y + (h - vh * k) / 2, { scale: k, tag });
}

/** Smallest size a bar's words print at to stay inside it: three quarters of the body size. */
const BAR_WORDS_FLOOR = 0.75;

/**
 * Where a plain bar's words go: centered in the bar at the body size when they fit (the usual
 * case), else smaller and centered in the room right of the key bubble, else "beside" the rack.
 */
export function barWords(label: string, inner: number, open: number, keyed: boolean): { x: number; size: number } | "beside" {
  const center = inner + open / 2 + pt(3);
  const from = inner + (keyed ? pt(5) + BUBBLE_R + pt(1.5) : pt(2));
  const to = inner + open - pt(2);
  const w = textWidth(label, TEXT.body);
  if (center - w / 2 >= from && center + w / 2 <= to) return { x: center, size: TEXT.body };
  const size = TEXT.body * Math.min(1, (to - from) / w);
  if (size < TEXT.body * BAR_WORDS_FLOOR) return "beside";
  return { x: (from + to) / 2, size };
}

/** "SW-Guard Booth, PoE Switch, 48P (by others)" as "SW-Guard Booth (by others)": the tag alone, for a bar whose key names the product. */
export function shortBarLabel(label: string): string | null {
  const comma = label.indexOf(", ");
  if (comma <= 0) return null;
  return `${label.slice(0, comma)}${label.endsWith(" (by others)") ? " (by others)" : ""}`;
}

const itemArt = (p: PartSpec, x: number, y: number, w: number, h: number): Prim[] | null => artIn(p.art, `rackArt:${p.id}`, x, y, w, h);

export function netRack(spec: TypicalSpec, view: NetView, parts: PartSpec[], keys: Map<string, number>, x0: number, top: number): ViewOut {
  const out: Prim[] = [];
  const rack = parts.find((p) => p.kind === "rack");
  const units = view.units ?? 45;
  const twoPost = view.mount === "rack2";
  const vcm = parts.filter((p) => p.kind === "cableManager" && !p.rackU);
  const vcmW = twoPost && vcm.length ? (vcm[0]!.size.w) * R : 0;
  const railW = (twoPost ? 3 : 2) * R;
  const open = 19 * R;
  const heightIn = rack?.size.h ?? units * U + 6;
  const dimW = dimWordsW(heightIn) + pt(10);
  // Room left of the rack for the cords' names and lanes (net-rack-cords.ts), and
  // on a four-post frame for the unit numbers outside the maker's frame.
  const cords = rackCordLayout(spec);
  const numW = twoPost ? 0 : pt(10);
  const cordRoom = cords.cords.length ? cords.wordsW + cords.lanesW + pt(4) : 0;
  const left = x0 + dimW + pt(14) + cordRoom + numW + vcmW;
  const lanesLeft = left - vcmW - numW - pt(3) - cords.lanesW;
  const rackTop = top + pt(30);
  const floorY = rackTop + heightIn * R;
  const uTop = floorY - (heightIn - units * U) / 2 * R - units * U * R; // units centered in the frame
  const unitY = (u: number) => uTop + (units - u + 1) * U * R; // bottom of unit u
  const inner = left + railW;
  out.push(caption(inner + open / 2, top + pt(8), view.caption, `view:${view.mount}`));
  // The frame: the maker's own front when loaded (APC AR203A, real size), else
  // rails each side, top and bottom members (2-post base plate; 4-post frame).
  const frameW = (rack?.size.w ?? 0) * R;
  const frameArt = rack ? artIn(rack.art, `rackArt:${rack.id}`, inner + open / 2 - frameW / 2, rackTop, frameW, floorY - rackTop) : null;
  if (frameArt) out.push(...frameArt);
  else out.push(rect(left, rackTop, railW, floorY - rackTop, "rail", WEIGHT.box, "#e6e6e6"));
  if (!frameArt) {
    out.push(rect(inner + open, rackTop, railW, floorY - rackTop, "rail", WEIGHT.box, "#e6e6e6"));
    out.push(rect(left, rackTop, open + 2 * railW, 1.5 * R, "rackTop", WEIGHT.box, "#e6e6e6"));
    out.push(rect(twoPost ? left - 2 * R : left, floorY - 2 * R, open + 2 * railW + (twoPost ? 4 * R : 0), 2 * R, "rackBase", WEIGHT.box, "#e6e6e6"));
  }
  if (!twoPost && !frameArt) {
    // The rear posts seen through the opening edge, as a 4-post frame shows them.
    for (const x of [inner + 0.6 * R, inner + open - 0.6 * R]) out.push({ t: "line", x1: x, y1: rackTop + 1.5 * R, x2: x, y2: floorY - 2 * R, w: WEIGHT.thin, dash: [3, 2], tag: "rearPost" });
  }
  // Rack units on the left rail, 1 at the bottom (SE-014 numbers both rails).
  // Over the maker's frame the rail holds its own holes and marks, so the
  // numbers stand just outside it instead.
  const frameLeft = inner + open / 2 - frameW / 2;
  for (let u = 1; u <= units; u++) {
    const y = unitY(u);
    const ty = y - U * R / 2 + pt(1.2);
    if (frameArt) {
      out.push({ t: "line", x1: frameLeft - pt(2), y1: y, x2: frameLeft, y2: y, w: 0.2, tag: "ruTick" });
      out.push({ t: "text", x: frameLeft - pt(2.5), y: ty, s: String(u), size: 3.2, anchor: "end", tag: "ru" });
      continue;
    }
    out.push({ t: "line", x1: left, y1: y, x2: left + railW * 0.35, y2: y, w: 0.2, tag: "ruTick" });
    out.push({ t: "text", x: left + railW * 0.62, y: ty, s: String(u), size: 3.2, anchor: "middle", tag: "ru" });
  }
  // Vertical cable managers beside a two-post rack.
  if (twoPost) for (const m of vcm.slice(0, 1)) {
    for (const x of [left - vcmW, inner + open + railW]) {
      const face = artIn(m.art, `rackArt:${m.id}`, x, rackTop - 2 * R, vcmW, floorY - rackTop + 2 * R);
      if (face) { out.push(...face); continue; }
      out.push(rect(x, rackTop - 2 * R, vcmW, floorY - rackTop + 2 * R, `vcm:${m.id}`, WEIGHT.box));
      for (let y = rackTop + 2 * R; y < floorY - 2 * R; y += 6 * R) out.push({ t: "line", x1: x + 0.8 * R, y1: y, x2: x + vcmW - 0.8 * R, y2: y, w: 0.2, tag: "vcmFinger" });
    }
    if (keys.has(m.id)) out.push(...keyAt(left - vcmW / 2, floorY - 18 * R, keys.get(m.id)!));
  }
  // Items as white bars; their words inside, or beside the rack when the maker's face is drawn.
  const labelX = inner + open + railW + vcmW + pt(14);
  let lastLabelY = -Infinity;
  const items = new Map<string, ItemBox>();
  for (const p of parts.filter((q) => q.rackU).sort((a, b) => b.rackU!.at - a.rackU!.at)) {
    const { at, units: n } = p.rackU!;
    const y = unitY(at + n - 1) - U * R;
    const h = n * U * R;
    items.set(p.id, { y, h });
    out.push(rect(inner, y, open, h, `item:${p.id}`, WEIGHT.box, "#ffffff"));
    const art = itemArt(p, inner, y, open, h);
    const k = keys.get(p.keyAs ?? p.id);
    const bubbleX = inner + pt(5);
    // Plain bar words that would run past the bar's edge or under the bubble print smaller to fit, as
    // Schneider keeps each name inside its bar; too long even then, they go beside the rack on a leader.
    // A name too long even small keeps its tag in the bar ("SW-Guard Booth (by others)"); the key names the rest (bughunt 29).
    let fit = art ? null : barWords(p.label, inner, open, k !== undefined);
    let words = p.label;
    const short = shortBarLabel(p.label);
    if (fit === "beside" && short && k !== undefined) {
      const shortFit = barWords(short, inner, open, true);
      if (shortFit !== "beside") [fit, words] = [shortFit, short];
    }
    if (art || fit === "beside") {
      if (art) out.push(...art);
      const ly = Math.max(y + h / 2, lastLabelY + pt(6.5));
      out.push({ t: "poly", pts: [[inner + open - pt(2), y + h / 2], [labelX - pt(3), ly]], w: WEIGHT.thin, tag: "leader" });
      out.push({ t: "text", x: labelX, y: ly + pt(1.8), s: p.label, size: TEXT.body, tag: `itemLabel:${p.id}` });
      if (k) out.push(...keyAt(labelX + textWidth(p.label, TEXT.body) + pt(6), ly, k));
      lastLabelY = ly;
    } else if (fit) {
      out.push({ t: "text", x: fit.x, y: y + h / 2 + pt(1.8 * fit.size / TEXT.body), s: words, size: fit.size, anchor: "middle", tag: `itemLabel:${p.id}` });
      if (k) out.push(...keyAt(bubbleX, y + h / 2, k));
    }
  }
  out.push(...rackCords(cords, items, lanesLeft, inner, floorY));
  if (rack && keys.has(rack.id)) out.push(...keyAt(inner + open / 2, floorY - R, keys.get(rack.id)!));
  // Floor and the rack's height.
  out.push({ t: "line", x1: Math.min(left - vcmW, cords.cords.length ? lanesLeft : Infinity) - pt(8), y1: floorY, x2: inner + open + railW + vcmW + pt(8), y2: floorY, w: WEIGHT.box, tag: "floor" });
  out.push({ t: "text", x: left - vcmW - pt(6), y: floorY + pt(7), s: "Finished Floor", size: TEXT.body, bold: true, italic: true });
  out.push(...floorDim(x0 + dimW, left - vcmW, rackTop, floorY, heightIn));
  const right = Math.max(labelX + pt(100), inner + open + railW + vcmW + pt(8));
  return { prims: out, w: right - x0, h: floorY + pt(12) - top };
}
