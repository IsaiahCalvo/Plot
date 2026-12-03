import type { PanelBuild, PlacedBoard } from "./build.ts";
import { boardShows, CAP, Ink, PT, W, widthOf } from "./draw-kit.ts";
import type { Key } from "./draw-key.ts";
import { supplyBox } from "./draw-verkada.ts";
import { boardName, supplyBoardsInUse } from "./names.ts";
import { LSP_M8 } from "./catalog.ts";

/**
 * A backplate panel (Mercury in an Altronix Trove, i-PRO in a LifeSafety
 * Power E8M2, LENS), as Schneider's SEC-H03: the enclosure outline at real
 * proportions, supplies at the top left, boards in lettered slots, a
 * two-level terminal strip, wire trough down both sides, a Low Voltage band
 * and the hatched space reserved for batteries. Boards past the main
 * backplate's slots go on the door backplate, drawn as a second view.
 */

type Zone = { x: number; y: number; w: number; h: number };

const TROUGH = 1.5;
const SLOT = { w: 6, h: 8, gap: 0.75 };
const BATTERY_IN = 4;
/** Sheet inches above a supply box for its tag. */
const SUPPLY_TAG = 0.25;

function boardBox(ink: Ink, key: Key, b: PlacedBoard, name: string, x: number, y: number, s: number, size: Size = SLOT): void {
  const w = size.w * s;
  const h = size.h * s;
  ink.rect(x, y, w, h, W.box);
  // A board drawn small (an enclosure and its door side by side, an E8M2 at about 1/15) takes its words and
  // balloon down to fit, so the tag no longer runs past the box and the balloon no longer sits on the letter.
  const narrow = w < 0.75;
  const partPt = Math.max(4.5, Math.min(PT.part, ...[name, b.product.model].map((t) => (PT.part * (w - 0.08)) / Math.max(0.01, widthOf(t, PT.part)))));
  const letterPt = LETTER_PT;
  const ballPt = narrow ? PT.small : PT.body;
  // The position letter in the top corner, the tag and model under its
  // baseline, then the balloon. On a door backplate the boards draw small,
  // and the tag used to run into the letter (slice 11 leftover).
  const base = y + LETTER_TOP + (letterPt / 72) * CAP;
  ink.text(x + 0.08, base, b.position, letterPt);
  const r = (ballPt / 72) * 0.85;
  // A board too short for the letter, two lines and the balloon in a stack (an MP1501 at 2 in tall): the balloon
  // goes to the top right corner, level with the letter, and the words sit at the foot of the box, so the balloon
  // no longer prints over the board's own name (hub, Manchester Phase 3 H01, 2026-11-12).
  const lead = (partPt / 72) * 1.2;
  if (base + LETTER_GAP + lead * 2 + r * 2 + 0.09 > y + h) {
    const foot = y + h - 0.07;
    ink.text(x + w / 2, foot - lead, name, partPt, { anchor: "middle" });
    ink.text(x + w / 2, foot, b.product.model, partPt, { anchor: "middle" });
    ink.balloon(x + w - r - 0.04, y + r + 0.04, key.of(b.product), ballPt);
    return;
  }
  const under = ink.wordsUnder(x, base + LETTER_GAP, w, [name, b.product.model], partPt);
  ink.balloon(x + w / 2, Math.min(Math.max(y + h * 0.66, under + r + 0.05), y + h - r - 0.04), key.of(b.product), ballPt);
}

/** The largest size up to `max` at which every line fits `room` inches, 4.5 pt at least. */
function fitPt(lines: readonly string[], room: number, max: number): number {
  return Math.max(4.5, Math.min(max, ...lines.map((t) => (max * Math.max(0.1, room)) / Math.max(0.01, widthOf(t, max)))));
}

/** The position letter's size, its caps' gap from the board's top edge, and the clear space under its baseline. */
export const LETTER_PT = 13;
const LETTER_TOP = 0.06;
export const LETTER_GAP = 0.08;

/**
 * Two columns of board slots from (x, y). With `column` (a box too narrow for two, the Trove1 kit) the
 * boards stack in one column at their own sizes, an LP1501 over an MR16IN, shrunk alike only when they
 * would run past `column.h`.
 */
function slots(ink: Ink, key: Key, build: PanelBuild, boards: readonly PlacedBoard[], x: number, y: number, s: number, column?: { readonly w: number; readonly h: number }, fitH?: number): void {
  if (column && boards.length > 1) {
    const sizes = boards.map((b) => ({ w: Math.min(b.product.w || SLOT.w, column.w), h: Math.min(b.product.h || SLOT.h, SLOT.h) }));
    const need = sizes.reduce((sum, one) => sum + one.h, 0) + SLOT.gap * (boards.length - 1);
    const k = Math.min(1, (column.h - SLOT.gap * (boards.length - 1)) / (need - SLOT.gap * (boards.length - 1)));
    let by = y;
    boards.forEach((b, i) => {
      const size = { w: sizes[i]!.w, h: sizes[i]!.h * k };
      boardBox(ink, key, b, boardName(build, b), x, by, s, size);
      ink.hit(x, by, size.w * s, size.h * s, `device:${build.panel.device.id}`, `Board ${b.position} on ${build.panel.tag}`, boardShows(build, b));
      by += (size.h + SLOT.gap) * s;
    });
    return;
  }
  // Two columns; rows past the room given (`fitH`, inches) draw shorter so they stay inside: the seventh board on a
  // Trove2's door drew past its frame (blind test set 10, job 01 bug 4).
  const rows = Math.ceil(boards.length / 2);
  const k = fitH === undefined ? 1 : Math.min(1, (fitH - SLOT.gap * (rows - 1)) / (rows * SLOT.h));
  const size = k < 1 ? { w: SLOT.w, h: SLOT.h * k } : undefined;
  boards.forEach((b, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const bx = x + col * (SLOT.w + SLOT.gap) * s;
    const by = y + row * (SLOT.h * k + SLOT.gap) * s;
    boardBox(ink, key, b, boardName(build, b), bx, by, s, size);
    ink.hit(bx, by, SLOT.w * s, SLOT.h * k * s, `device:${build.panel.device.id}`, `Board ${b.position} on ${build.panel.tag}`, boardShows(build, b));
  });
}

type Size = { w: number; h: number };
type Supply = PanelBuild["supplies"][number];
/** Where the supplies in their own boxes go, the scale, and the width they take beside the enclosure. */
type SupplyLayout = { kind: "row" | "column" | "under"; s: number; sideW: number };

/** The largest of three layouts for the supply boxes (row beside, column beside, row under), capped at 1/2 scale. */
export function supplyLayout(enc: Size, views: number, gap: number, boxes: readonly Size[], zone: Zone): SupplyLayout {
  const wide = zone.w - gap * (views - 1);
  const high = zone.h - 0.6;
  const encsW = enc.w * views;
  const n = boxes.length;
  const rowW = boxes.reduce((sum, b) => sum + b.w + 4, 0);
  const tall = Math.max(0, ...boxes.map((b) => b.h));
  const row: SupplyLayout = { kind: "row", sideW: rowW, s: Math.min(wide / (encsW + rowW), high / enc.h, 0.5) };
  if (n === 0) return row;
  const colW = 4 + Math.max(...boxes.map((b) => b.w));
  const colH = boxes.reduce((sum, b) => sum + b.h, 0) + 4 * (n - 1);
  const column: SupplyLayout = { kind: "column", sideW: colW, s: Math.min(wide / (encsW + colW), high / enc.h, (high - SUPPLY_TAG) / colH, 0.5) };
  const under: SupplyLayout = { kind: "under", sideW: rowW - 4, s: Math.min(wide / encsW, zone.w / (rowW - 4), (high - SUPPLY_TAG) / (enc.h + 4 + tall), 0.5) };
  // Keep the usual row unless another layout draws clearly larger.
  return [column, under].reduce((best, one) => (one.s > best.s * 1.02 ? one : best), row);
}

/** The supplies in their own boxes, laid out as `lay` says; returns the y under the views. */
function drawOutside(ink: Ink, key: Key, build: PanelBuild, outside: readonly Supply[], lay: SupplyLayout, box: { x: number; y: number; w: number; h: number }, zone: Zone): number {
  const s = lay.s;
  const bottom = box.y + box.h;
  if (lay.kind === "under") {
    // A row centered under the enclosure, tops level.
    let ox = Math.max(zone.x, Math.min(box.x + (box.w - lay.sideW * s) / 2, zone.x + zone.w - lay.sideW * s));
    const oy = bottom + 4 * s + SUPPLY_TAG;
    for (const one of outside) {
      supplyBox(ink, key, build, one, ox, oy, one.product.w * s, one.product.h * s);
      ox += (one.product.w + 4) * s;
    }
    return oy + Math.max(...outside.map((one) => one.product.h)) * s + 0.4;
  }
  if (lay.kind === "column") {
    // One above the other, 4 in apart, the last level with the enclosure's bottom.
    const colH = outside.reduce((sum, one) => sum + one.product.h * s, 0) + 4 * s * (outside.length - 1);
    let oy = Math.max(box.y + SUPPLY_TAG, bottom - colH);
    const ox = box.x + box.w + 4 * s;
    for (const one of outside) {
      supplyBox(ink, key, build, one, ox, oy, one.product.w * s, one.product.h * s);
      oy += (one.product.h + 4) * s;
    }
    return Math.max(bottom, oy - 4 * s) + 0.4;
  }
  let ox = box.x + box.w + 4 * s;
  for (const one of outside) {
    const w = one.product.w * s;
    const h = one.product.h * s;
    supplyBox(ink, key, build, one, ox, bottom - h, w, h);
    ox += w + 4 * s;
  }
  return bottom + 0.4;
}

export function drawEnclosure(ink: Ink, build: PanelBuild, key: Key, zone: Zone): number {
  const enc = build.enclosure!;
  // Boards stay above the Low Voltage band and the battery space: two columns of 8 in slots from 1 in down. A main
  // backplate given more boards than fit there draws the rest on the door view (blind test 7 job 01, H05: boards G and H
  // of an E8M2 ran over the band and the batteries). A narrow box stacks its boards in one column and shrinks them instead.
  const fitRows = Math.max(1, Math.floor((enc.h - 1 - BATTERY_IN - 1.6 - 1 + SLOT.gap) / (SLOT.h + SLOT.gap)));
  const mainAll = build.boards.filter((b) => b.where === "main");
  const fit = enc.w >= 20 ? fitRows * 2 : mainAll.length;
  const main = mainAll.slice(0, fit);
  const door = [...build.boards.filter((b) => b.where === "door"), ...mainAll.slice(fit)];
  const views = door.length > 0 ? 2 : 1;
  const gap = 1;
  // Supplies in their own boxes sit 4 in from the enclosure: in a row beside
  // it, in a column beside it, or in a row under it. Plot keeps whichever
  // draws largest, so a width-bound row no longer leaves a band at the bottom.
  const outside = build.supplies.filter((one) => one.outside);
  // A door alarm interface box under the views (drawInterfaceBox) takes its share of the height first.
  const boxRows = Math.ceil(build.boards.filter((b) => b.where === "box").length / 3);
  const boxH = boxRows > 0 ? boxRows * (BOX_BOARD.h + 0.75) + 0.75 : 0;
  const viewZone = boxH > 0 ? { ...zone, h: (zone.h - 0.7) * (enc.h / (enc.h + boxH)) } : zone;
  const lay = supplyLayout(enc, views, gap, outside.map((one) => one.product), viewZone);
  const s = lay.s;
  const total = enc.w * s * views + gap * (views - 1) + (lay.kind === "under" ? 0 : lay.sideW * s);
  let x = zone.x + (zone.w - total) / 2;
  const y = zone.y + 0.5;
  const encKey = key.of(enc);
  if (door.length > 0) {
    ink.text(x + (enc.w * s) / 2, zone.y + 0.25, "Door", PT.head, { anchor: "middle", italic: true });
    ink.rect(x, y, enc.w * s, enc.h * s, W.frame);
    ink.rect(x + 2 * s, y + 2 * s, (enc.w - 4) * s, (enc.h - 4) * s, W.thin);
    slots(ink, key, build, door, x + (enc.w / 2 - SLOT.w - SLOT.gap / 2) * s, y + 3 * s, s, undefined, enc.h - 6);
    ink.balloon(x + 0.18, y + enc.h * s - 0.18, encKey, PT.small);
    x += enc.w * s + gap;
  }
  ink.text(x + (enc.w * s) / 2, zone.y + 0.25, "Enclosure", PT.head, { anchor: "middle", italic: true });
  ink.rect(x, y, enc.w * s, enc.h * s, W.frame);
  const inX = (real: number): number => x + real * s;
  const inY = (real: number): number => y + real * s;
  const bottom = enc.h - 1 - BATTERY_IN;
  // Wire trough down both sides and across the top.
  const troughKey = key.plain("Wire trough, 1.5 x 2 in");
  for (const tx of [0.5, enc.w - 0.5 - TROUGH]) {
    ink.rect(inX(tx), inY(1), TROUGH * s, (bottom - 2.8) * s, W.thin);
    ink.balloon(inX(tx + TROUGH / 2), inY(bottom - 1.8) - 0.25, troughKey, PT.small);
  }
  // Supplies (or LENS parts) stacked at the left.
  let sy = 1;
  const left = 0.5 + TROUGH + 0.5;
  // A narrow box (the Trove1 kit, 14.5 in) fits its supply and one board side by side only with a narrower supply column.
  const colGap = enc.w < 20 ? 0.5 : 1;
  const roomFor = enc.w - 0.5 - TROUGH - 0.5 - left - colGap - SLOT.w;
  const colW = Math.max(3, Math.min(7, roomFor));
  // The 4-door Trove1 kit's one eFlow4NB feeds the locks (ACM4) and the boards (VR6): one box with both tags, not two supplies.
  const inside = build.supplies.filter((one) => !one.outside);
  const shared = inside.length === 2 && inside.every((one) => one.inKit) && inside[0]!.product.board === inside[1]!.product.board && inside[0]!.product.model === inside[1]!.product.model;
  for (const supply of shared ? [inside[1]!] : inside) {
    const h = Math.min(supply.product.h, 7);
    ink.rect(inX(left), inY(sy), colW * s, h * s, W.box);
    const words = [...(shared ? [inside[0]!.tag] : []), supply.tag, supply.product.model];
    ink.boxWords(inX(left), inY(sy), colW * s, h * s * 0.6, words, fitPt(words, colW * s - 0.08, PT.part));
    ink.balloon(inX(left + colW / 2), inY(sy + h * 0.75), key.of(supply.product));
    // Its second M8 (PDB2), once a lock lands on it, is a part of its own in the key (catalog.ts LSP_M8).
    if (supply.product.distribution?.model === LSP_M8.model && supplyBoardsInUse(build, supply) > 1) ink.balloon(inX(left + colW * 0.85), inY(sy + h * 0.75), key.of(LSP_M8, " (PDB2)"));
    sy += h + 0.75;
  }
  // LENS: names only, two columns, dashed, until EDC sends a build (panel-layouts.md, question 3).
  build.others.forEach((part, i) => {
    const h = Math.min(part.h, 6);
    const px = left + (i % 2) * (colW + 1);
    const py = sy + Math.floor(i / 2) * 7;
    ink.rect(inX(px), inY(py), colW * s, h * s, W.box, { dash: [3, 2] });
    ink.boxWords(inX(px), inY(py), colW * s, h * s * 0.6, [part.description], PT.small);
    ink.balloon(inX(px + colW / 2), inY(py + h * 0.78), key.of(part));
  });
  if (build.family === "lens" && build.others.length > 0) {
    ink.text(x + (enc.w * s) / 2, y - 0.08, "To be confirmed: names only, no LENS build photo yet", PT.body, { anchor: "middle", italic: true });
  }
  // Boards in two columns, then the terminal strip.
  // Boards start past the supply column only when something is in it.
  const bx = sy > 1 || build.others.length > 0 ? left + colW + colGap : left;
  // A box with room for one column of boards (the Trove1 kit) stacks them down to the Low Voltage band.
  const across = enc.w - 0.5 - TROUGH - 0.5 - bx;
  const oneColumn = across < SLOT.w * 2 + SLOT.gap ? { w: across, h: bottom - 1.6 - 0.5 - 1 } : undefined;
  slots(ink, key, build, main, inX(bx), inY(1), s, oneColumn);
  const tx = enc.w - 0.5 - TROUGH - 0.4 - 1.25;
  const th = bottom - 3;
  if (tx > bx + SLOT.w * 2 + SLOT.gap && build.family !== "lens") {
    ink.rect(inX(tx), inY(1), 1.25 * s, th * s, W.box);
    for (let t = 1.35; t < 1 + th - 0.2; t += 0.45) ink.line(inX(tx), inY(t), inX(tx + 1.25), inY(t), 0.25);
    ink.balloon(inX(tx + 0.625), inY(1 + th / 2), key.plain("Terminal blocks, two-level (see Typical Terminations)"));
  }
  // Low Voltage band and the battery reserve.
  ink.rect(inX(0.5), inY(bottom - 1.6), (enc.w - 1) * s, 1.2 * s, W.thin);
  // Drawn small (beside a door view), the band's words shrink to sit inside it.
  const bandRoom = (1.2 * s * 72) / CAP;
  const bandPt = bandRoom / 1.15 >= PT.head ? PT.head : Math.max(4.5, bandRoom / 1.7);
  const bandY = bandPt >= PT.head ? inY(bottom - 0.8) : inY(bottom - 1.0) + ((bandPt / 72) * CAP) / 2;
  ink.text(inX(enc.w / 2), bandY, "Low Voltage", bandPt, { anchor: "middle" });
  const insideCount = build.supplies.filter((one) => !one.outside).length;
  if (insideCount > 0 || build.family === "lens") {
    const bz = { x: inX(1), y: inY(bottom), w: (enc.w - 2) * s, h: BATTERY_IN * s };
    ink.hatch(bz.x, bz.y, bz.w, bz.h);
    ink.rect(bz.x, bz.y, bz.w, bz.h, W.thin);
    // The words clear the enclosure's balloon at the left end of the band.
    const label = "Space Reserve for Batteries";
    const batPt = fitPt([label], bz.w - 0.9, PT.head);
    const labelW = widthOf(label, batPt) + 0.2;
    ink.rect(bz.x + bz.w / 2 - labelW / 2, bz.y + bz.h / 2 - (batPt / 72) * 0.85, labelW, (batPt / 72) * 1.45, 0, { fill: "#ffffff" });
    ink.text(bz.x + bz.w / 2, bz.y + bz.h / 2 + (batPt / 72) * 0.3, label, batPt, { anchor: "middle" });
    // The 4 in dimension outside the enclosure's edge: inside it, "4.00" ran across the frame line.
    const dimX = inX(enc.w) + 0.12;
    ink.line(dimX, bz.y, dimX, bz.y + bz.h, W.thin);
    ink.text(dimX + 0.08, bz.y + bz.h / 2 + 0.05, "4.00", PT.small);
  }
  ink.balloon(inX(0.5) + 0.18, inY(enc.h) - 0.18, encKey, PT.small);
  // Batteries in the enclosure only when a supply sits inside it; a supply in its own box keeps its own (drawn there).
  // A kit's supply takes the batteries the build gives it (the Trove1 kit's one); an Altronix or LifeSafety supply two.
  // Brivo's chassis supply takes its one 14 Ah (hub job 128), not an Altronix pair.
  // His battery pick (plot panel set --batteries) is the count in the panel's own box.
  const kitBatteries = build.batteryHand ? build.batteryHand.own : build.supplies.every((one) => one.inKit) ? build.batteries.length : build.family === "brivo" ? 1 : build.family === "istar" && build.supplies.some((one) => one.inKit) ? 2 : 0;
  if (insideCount > 0 && build.batteries.length > 0 && (!build.batteryHand || build.batteryHand.own > 0)) key.of(build.batteries[0]!, ` (${kitBatteries || insideCount * 2})`);
  const under = drawOutside(ink, key, build, outside, lay, { x, y, w: enc.w * s, h: enc.h * s }, zone);
  const boxed = build.boards.filter((b) => b.where === "box");
  return boxed.length > 0 ? drawInterfaceBox(ink, key, build, boxed, under, s, zone) : under;
}

/** A box module drawn 6 x 6 in, a little taller than its 6 x 5 (catalog.ts ISTAR_I8, `check`), so its letter, tag and model stack. */
const BOX_BOARD = { w: 6, h: 6 };

/**
 * The termination box beside an iSTAR panel that holds its I/8 and R/8 modules, three across, under the enclosure, as
 * the engineer's School 35 set hangs an "ILDA Interface" box beside each Ultra SE (SE-300 p. 12, SE-705 p. 24).
 * Returns the y under it.
 */
function drawInterfaceBox(ink: Ink, key: Key, build: PanelBuild, boxed: readonly PlacedBoard[], top: number, s: number, zone: Zone): number {
  const cols = Math.min(3, boxed.length);
  const rows = Math.ceil(boxed.length / cols);
  const gap = 0.75;
  const w = (cols * (BOX_BOARD.w + gap) + gap) * s;
  const h = (rows * (BOX_BOARD.h + gap) + gap) * s;
  const x = zone.x + (zone.w - w) / 2;
  const y = top + 0.3;
  ink.text(x + w / 2, y - 0.08, "Door Alarm Interface", PT.head, { anchor: "middle", italic: true });
  ink.rect(x, y, w, h, W.frame);
  boxed.forEach((b, i) => {
    const bx = x + (gap + (i % cols) * (BOX_BOARD.w + gap)) * s;
    const by = y + (gap + Math.floor(i / cols) * (BOX_BOARD.h + gap)) * s;
    boardBox(ink, key, b, boardName(build, b), bx, by, s, BOX_BOARD);
    ink.hit(bx, by, BOX_BOARD.w * s, BOX_BOARD.h * s, `device:${build.panel.device.id}`, `Board ${b.position} on ${build.panel.tag}`, boardShows(build, b));
  });
  return y + h + 0.4;
}
