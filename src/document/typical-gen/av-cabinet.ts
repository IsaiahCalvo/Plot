import { TEXT, WEIGHT, pt, textWidth, type Prim } from "./geometry.ts";
import { keyAt, inkBounds, type ViewOut } from "./av-view-parts.ts";
import { BUBBLE_R } from "./door-view.ts";
import { keyBubbleScale } from "./annotate.ts";
import { formatHeight } from "./parts.ts";
import type { AvView, PartSpec } from "./types.ts";

/**
 * A head-end cabinet seen from the front with its door off: the cabinet
 * outline, its backplate (or rails), and every board the typical puts in it
 * (`within` the cabinet) at true size, packed in rows from the top in the
 * order of their mounting heights (or as the view's layout places them, with
 * the cabinet's other equipment drawn thin), each named by its model. Keyed
 * parts take their bubble at the right end of their own outline. Parts in the
 * view outside the cabinet go beside it (an integrator) or, below its bottom
 * or left out of the layout, under it on a wall shelf (a UPS). One scale:
 * 1 in = 1/8 in.
 */

const S = 1 / 8;
const GAP_IN = 1;
const fs = TEXT.body;

/** The words in a board: its model (the product id without the maker), else its label. */
export function boardWords(p: PartSpec): string {
  const maker = p.keyText?.includes(", ") ? p.keyText.split(", ")[0]! : "";
  const id = p.productId ?? "";
  if (maker && id.startsWith(`${maker} `)) return id.slice(maker.length + 1);
  return p.label;
}

/** One board in the cabinet: a part of this typical (bold), or other equipment in the same cabinet (thin, italic words). */
export type Board = { part?: PartSpec; words: string; w: number; h: number };

const boardOf = (p: PartSpec): Board => ({ part: p, words: boardWords(p), w: p.size.w, h: p.size.h });

function board(b: Board, x: number, y: number, keys: Map<string, number>): Prim[] {
  const w = b.w * S;
  const h = b.h * S;
  const tag = b.part ? `part:${b.part.id}` : "cabinetBoard";
  const out: Prim[] = [{ t: "rect", x, y, w, h, sw: b.part ? WEIGHT.frame : WEIGHT.thin, fill: "#fff", tag }];
  const k = b.part ? keys.get(b.part.id) : undefined;
  const r = k ? BUBBLE_R * keyBubbleScale(k) : 0;
  const room = w - (k ? 2 * r + pt(4) : 0);
  // The words stay at the body size: a smaller size printed under 4.5 pt on 11x17 ("TDR1" at 3.71 pt, CPC High Point
  // X03). A board too narrow for them and tall enough reads up its long side, as a terminal's name does.
  const wide = textWidth(b.words, fs, { font: "arial", italic: !b.part });
  const turned = wide > room - pt(3) && wide <= h - pt(3) && !k;
  if (turned) out.push({ t: "text", x: x + w / 2 + pt(fs) * 0.35, y: y + h / 2, s: b.words, size: fs, rot: -90, anchor: "middle", font: "arial", italic: !b.part, tag: `board:${b.part?.id ?? b.words}` });
  // Words wider than the room beside their number go under the board, not over its edge and the number.
  else if (k && wide > room) out.push({ t: "text", x: x + w / 2, y: y + h + pt(fs) + pt(1), s: b.words, size: fs, anchor: "middle", italic: !b.part, tag: `board:${b.part?.id ?? b.words}` });
  else out.push({ t: "text", x: x + room / 2, y: y + h / 2 + pt(fs) * 0.35, s: b.words, size: fs, anchor: "middle", italic: !b.part, tag: `board:${b.part?.id ?? b.words}` });
  if (k) out.push(...keyAt(wide > room ? x + w / 2 : x + w - r - pt(2), y + h / 2, k));
  return out;
}

/** Boards packed in rows, highest mount first, as many to a row as fit `inW` inches. */
export function packRows(inside: PartSpec[], inW: number): Board[][] {
  const rows: Board[][] = [];
  let used = Infinity;
  for (const p of [...inside].sort((a, b) => b.mount.heightIn - a.mount.heightIn)) {
    if (used + p.size.w > inW) { rows.push([]); used = 0; }
    rows.at(-1)!.push(boardOf(p));
    used += p.size.w + GAP_IN;
  }
  return rows;
}

export function cabinetView(view: AvView, cab: PartSpec, inside: PartSpec[], beside: PartSpec[], keys: Map<string, number>, x0: number, top: number, layout?: Board[][]): ViewOut {
  const out: Prim[] = [];
  const cw = cab.size.w * S;
  const ch = cab.size.h * S;
  const left = x0 + pt(8);
  const cTop = top + pt(22);
  out.push({ t: "text", x: left + cw / 2, y: top + pt(8), s: view.caption, size: TEXT.body, anchor: "middle", bold: true, tag: `view:${view.mount}` });
  out.push({ t: "rect", x: left, y: cTop, w: cw, h: ch, sw: WEIGHT.frame, fill: "#fff", tag: `part:${cab.id}` });
  // The backplate (or the 19 in rails), inset from the cabinet's sides.
  const margin = Math.max(0.75, Math.min(1.5, (cab.size.w - Math.max(0, ...inside.map((p) => p.size.w), ...(layout ?? []).flat().map((b) => b.w))) / 2));
  const inL = left + margin * S;
  const inW = cw - 2 * margin * S;
  out.push({ t: "rect", x: inL, y: cTop + 0.5 * S, w: inW, h: ch - 1 * S, sw: WEIGHT.thin, tag: "backplate" });
  // Boards in rows (the view's layout, else packed), each row as tall as its tallest board.
  const rows = layout ?? packRows(inside, inW / S);
  const gapY = layout ? Math.max(0.25, (ch / S - 2 - rows.reduce((s, r) => s + Math.max(...r.map((b) => b.h)), 0)) / (rows.length + 1)) : GAP_IN;
  let y = cTop + (layout ? 0.5 + gapY : 1.5) * S;
  for (const row of rows) {
    const rowW = row.reduce((s, b) => s + b.w, 0) + GAP_IN * (row.length - 1);
    let x = inL + (inW - rowW * S) / 2;
    for (const b of row) {
      out.push(...board(b, x, y, keys));
      x += (b.w + GAP_IN) * S;
    }
    y += (Math.max(...row.map((b) => b.h)) + gapY) * S;
  }
  const k = keys.get(cab.id);
  if (k) {
    const r = BUBBLE_R * keyBubbleScale(k);
    out.push(...keyAt(left + cw, cTop + pt(6), k, pt(10) + r, -pt(6)));
  }
  // Beside: parts above the cabinet's bottom go to its right; parts below it go under it, on a wall shelf.
  const bottom = cab.mount.heightIn - cab.size.h / 2;
  let bx = left + cw + pt(24);
  let uy = cTop + ch + pt(14);
  for (const p of beside) {
    if (p.within !== cab.id && p.mount.heightIn >= bottom) {
      out.push(...board(boardOf(p), bx, cTop + ch / 2 - (p.size.h * S) / 2, keys));
      bx += p.size.w * S + pt(12);
    } else {
      const x = left + (cw - p.size.w * S) / 2;
      out.push(...board(boardOf(p), x, uy, keys));
      out.push({ t: "rect", x: x - 1 * S, y: uy + p.size.h * S, w: p.size.w * S + 2 * S, h: 0.75 * S, sw: WEIGHT.thin, tag: "wallShelf" });
      out.push({ t: "text", x: x + p.size.w * S + 2 * S, y: uy + p.size.h * S + pt(1.5), s: "Wall Shelf", size: fs, italic: true, tag: "wallShelfLabel" });
      uy += (p.size.h + 0.75) * S + pt(14);
    }
  }
  out.push({ t: "text", x: left + cw / 2, y: uy + pt(2), s: `${formatHeight(cab.mount.heightIn)} AFF to center of cabinet`, size: fs, anchor: "middle", italic: true, tag: "cabinetHeight" });
  if (layout?.flat().some((b) => !b.part)) out.push({ t: "text", x: left + cw / 2, y: uy + pt(10), s: "Bold: this detail's parts. Thin: the cabinet's other equipment.", size: fs, anchor: "middle", italic: true, tag: "cabinetLegend" });
  const all = inkBounds(out);
  return { prims: out, w: all.x + all.w - x0 + pt(4), h: all.y + all.h - top + pt(4) };
}
