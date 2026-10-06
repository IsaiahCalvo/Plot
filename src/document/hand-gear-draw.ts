import { TEXT, WEIGHT, pt, setBodyFace, textWidth, type Prim } from "./typical-gen/geometry.ts";
import { keyAt } from "./typical-gen/av-view-parts.ts";
import { rect } from "./typical-gen/net-draw.ts";
import { contentHash, type GeneratedColumn } from "./typical-drawing.ts";
import { WALL_WEIGHT } from "./wall-fields/draw-wall.ts";
import { WALL_MAX_SCALE } from "./wall-fields/layout.ts";
import { amps, keyList, table } from "./wall-fields/draw-tables.ts";
import { WALL } from "./paper-tokens.ts";
import { boxPart, boxRects, handArea, HAND_PAD_IN, HAND_TABLES_IN, HAND_TITLE, railsOf, scaleWords, U_IN, type HandBox, type HandLayout, type Rect } from "./hand-gear.ts";
import { handTables, type AmpTable } from "./hand-gear-tables.ts";
import type { HandPart } from "./hand-parts.ts";

/**
 * A layout he draws himself, drawn the way Plot draws its own wall pages
 * (wall-fields/draw-wall.ts, Schneider's SEC-G02): grey plywood at 0.25 pt,
 * white enclosures at 0.72 pt with tag, part and size, a grey rack with its
 * rails and U numbers, key bubbles, then the key, the current table and the
 * Rack Power tables in the column on the right. Every box at its real size
 * for the Sheet's scale; the words at the wall pages' sizes. One drawing
 * serves the desk and the Issue.
 */

/** The wall pages' scale for words: 6 pt body on 11 x 17. */
export const HAND_WORDS_SCALE = WALL_MAX_SCALE;

type View = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };

const fits = (s: string, w: number, size: number = TEXT.body, bold = false) => textWidth(s, size, { bold }) <= w - pt(3);
const inch = (n: number) => `${Math.round(n * 10) / 10}"`;
const sizeText = (p: HandPart) => `${inch(p.size.h)}x${inch(p.size.w)}x${inch(p.size.d)} (HxWxD)`;

function words(b: HandBox, p: HandPart): string[] {
  return [b.tag, p.partNumber || p.label, b.byOthers ? "(by others)" : ""].filter(Boolean);
}

function plainBox(b: HandBox, p: HandPart, r: Rect, key: number | undefined): Prim[] {
  const out: Prim[] = [rect(r.x, r.y, r.w, r.h, `hand:${b.id}`, WALL_WEIGHT.enclosure, "#ffffff")];
  const lines = words(b, p);
  const cx = r.x + r.w / 2;
  const inside = lines.every((s, k) => fits(s, r.w, TEXT.body, k === 0)) && r.h > pt(7 + lines.length * 6 + (key ? 10 : 0));
  if (inside) {
    lines.forEach((s, k) => out.push({ t: "text", x: cx, y: r.y + pt(7 + k * 6), s, size: TEXT.body, anchor: "middle", bold: k === 0, tag: "gearWords" }));
    if (fits(sizeText(p), r.w) && r.h > pt(44)) out.push({ t: "text", x: cx, y: r.y + r.h - pt(3), s: sizeText(p), size: TEXT.body * 0.8, anchor: "middle", tag: "gearSize" });
    if (key !== undefined) out.push(...keyAt(cx, r.y + pt(7 + (lines.length - 1) * 6 + 9), key));
  } else {
    lines.forEach((s, k) => out.push({ t: "text", x: r.x, y: r.y + r.h + pt(6 + k * 6), s, size: TEXT.body, bold: k === 0, tag: "gearWords" }));
    if (key !== undefined) out.push(...keyAt(r.x + r.w + pt(6), r.y + Math.min(r.h / 2, pt(5)), key));
  }
  return out;
}

function rackBox(b: HandBox, p: HandPart, r: Rect, key: number | undefined, R: number): Prim[] {
  const units = p.units ?? 1;
  const rails = railsOf({ x: 0, y: 0, w: p.size.w, h: p.size.h }, units);
  const rx = r.x + rails.x * R, ry = r.y + rails.y * R, uh = U_IN * R;
  const out: Prim[] = [rect(r.x, r.y, r.w, r.h, `hand:${b.id}`, WEIGHT.thin, "#7f7f7f"), rect(rx, ry, rails.w * R, units * uh, "rackRails", WEIGHT.thin, "#a5a5a5")];
  const size = Math.min(TEXT.body * 0.8, (uh * 72) * 0.75);
  for (let u = 1; u <= units; u += 1) {
    const y = ry + (units - u) * uh;
    out.push({ t: "line", x1: rx, y1: y, x2: rx + rails.w * R, y2: y, w: WEIGHT.thin * 0.5, tag: "rackRow" });
    if (size >= 2.5) out.push({ t: "text", x: rx - pt(1.5), y: y + uh / 2 + pt(size * 0.35), s: String(u), size, anchor: "end", tag: "rackU" });
  }
  const caption = [b.tag, p.label, b.byOthers ? "(by others)" : ""].filter(Boolean).join(", ");
  out.push({ t: "text", x: r.x + r.w / 2, y: r.y + r.h + pt(7), s: caption, size: TEXT.body, anchor: "middle", bold: true, tag: "gearWords" });
  if (key !== undefined) out.push(...keyAt(r.x + r.w / 2 + textWidth(caption, TEXT.body, { bold: true }) / 2 + pt(7), r.y + r.h + pt(5.2), key));
  return out;
}

function rackGear(b: HandBox, p: HandPart, r: Rect, key: number | undefined): Prim[] {
  const out: Prim[] = [rect(r.x, r.y, r.w, r.h, `hand:${b.id}`, WEIGHT.thin, "#ffffff")];
  const size = Math.min(TEXT.body, r.h * 72 * 0.6);
  const s = [b.tag ? `${b.tag}, ${p.label}` : p.label, b.byOthers ? "(by others)" : ""].filter(Boolean).join(" ");
  out.push({ t: "text", x: r.x + pt(2), y: r.y + r.h / 2 + pt(size * 0.35), s, size, tag: "gearWords" });
  if (key !== undefined) out.push(...keyAt(r.x + r.w - pt(6), r.y + r.h / 2, key));
  return out;
}

function wallSide(b: HandBox, p: HandPart, r: Rect): Prim[] {
  if (p.role === "plywood") {
    const out: Prim[] = [rect(r.x, r.y, r.w, r.h, `hand:${b.id}`, WALL_WEIGHT.plywood, "#f2f2f2")];
    if (fits(p.description, r.w)) out.push({ t: "text", x: r.x + pt(4), y: r.y + r.h - pt(4), s: p.description, size: TEXT.body, italic: true, tag: "plywoodLabel" });
    return out;
  }
  const out: Prim[] = [rect(r.x, r.y, r.w, r.h, `hand:${b.id}`, WALL_WEIGHT.trough, "#ffffff")];
  const size = Math.min(TEXT.body * 0.8, r.h * 72 * 0.7);
  if (fits(p.description, r.w, size)) out.push({ t: "text", x: r.x + r.w / 2, y: r.y + r.h / 2 + pt(size * 0.35), s: p.description, size, anchor: "middle", tag: "troughLabel" });
  return out;
}

function ampBlock(t: AmpTable, x: number, y: number, w: number) {
  const rows = t.rows.map((r): [string, string] => [r.name, r.amps !== undefined ? amps(r.amps) : r.words ?? ""]);
  return table(t.title, ["Equipment", "Max. Amps"], rows, [t.totalLabel, amps(t.total)], x, y, w);
}

/** The whole page's drawing, in the wall pages' units, placed at HAND_WORDS_SCALE from the Viewport's top-left. */
export function handColumn(layout: HandLayout, view: View, title: string): GeneratedColumn {
  const k = HAND_WORDS_SCALE;
  const prev = setBodyFace("arial");
  try {
    const area = handArea(layout, view);
    const R = area.s / k;
    const ax = area.x / k, ay = area.y / k;
    const rects = boxRects(layout);
    const tables = handTables(layout);
    const prims: Prim[] = [];
    // Plywood and trough first, then racks, then what hangs on them.
    const order = (b: HandBox) => ({ plywood: 0, trough: 1, box: 2, rack: 2, rackGear: 3 })[boxPart(b)?.role ?? "box"] + (b.rack ? 1 : 0);
    for (const b of [...layout.boxes].sort((a, c) => order(a) - order(c))) {
      const p = boxPart(b);
      const at = rects.get(b.id);
      if (!p || !at) continue;
      const r = { x: ax + at.x * R, y: ay + at.y * R, w: at.w * R, h: at.h * R };
      const key = tables.keyOf.get(b.id);
      if (p.role === "plywood" || p.role === "trough") prims.push(...wallSide(b, p, r));
      else if (p.role === "rack") prims.push(...rackBox(b, p, r, key, R));
      else if (b.rack) prims.push(...rackGear(b, p, r, key));
      else prims.push(...plainBox(b, p, r, key));
    }
    const tx = (view.w - HAND_PAD_IN - HAND_TABLES_IN) / k;
    const tw = HAND_TABLES_IN / k;
    let y = ay + pt(WALL.title);
    prims.push({ t: "text", x: tx, y, s: title || HAND_TITLE[layout.kind], size: WALL.title, bold: true, tag: "handTitle" });
    y += pt(10);
    prims.push({ t: "text", x: tx, y, s: `Scale: ${scaleWords(layout.scale)}`, size: TEXT.body, tag: "handScale" });
    y += pt(12);
    const blocks = [
      tables.key.length ? keyList(tables.key.map((e) => ({ key: e.key, text: e.text })), tx, y, tw) : null,
    ];
    for (const block of blocks) if (block) { prims.push(...block.prims); y += block.h + pt(12); }
    for (const t of [tables.current, ...tables.racks]) {
      if (!t) continue;
      const block = ampBlock(t, tx, y, tw);
      prims.push(...block.prims);
      y += block.h + pt(12);
    }
    const drawing = { width: 0, height: 0, prims, face: "arial" as const };
    return { drawing, box: { x: 0, y: 0, w: view.w / k, h: view.h / k }, hash: contentHash(JSON.stringify(prims)) };
  } finally {
    setBodyFace(prev);
  }
}

type SheetLike = { readonly handLayout?: HandLayout; readonly name: string; readonly titleBlock: { readonly drawingTitle: string } };
export type HandItem = { x: number; y: number; scale: number; column: GeneratedColumn; typicalId: string };
const drawn = new WeakMap<object, HandItem>();

/** A hand layout Sheet's drawing as one placed column; kept per Sheet, since the desk paints it often. */
export function handSheetItem(sheet: SheetLike, view: View): HandItem | null {
  if (!sheet.handLayout) return null;
  const hit = drawn.get(sheet);
  if (hit) return hit;
  const item = { x: 0, y: 0, scale: HAND_WORDS_SCALE, column: handColumn(sheet.handLayout, view, sheet.titleBlock.drawingTitle || sheet.name), typicalId: "" };
  drawn.set(sheet, item);
  return item;
}
