import type { PanelBuild, PlacedBoard } from "./build.ts";
import { Ink, PT, W } from "./draw-kit.ts";
import type { Key } from "./draw-key.ts";
import { supplyBox } from "./draw-verkada.ts";
import { boardName } from "./names.ts";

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

function boardBox(ink: Ink, key: Key, b: PlacedBoard, name: string, x: number, y: number, s: number): void {
  const w = SLOT.w * s;
  const h = SLOT.h * s;
  ink.rect(x, y, w, h, W.box);
  ink.text(x + 0.08, y + 0.28, b.position, 13);
  ink.boxWords(x, y + h * 0.18, w, h * 0.35, [name, b.product.model], PT.part);
  ink.balloon(x + w / 2, y + h * 0.66, key.of(b.product));
}

/** Two columns of board slots from (x, y); returns nothing. */
function slots(ink: Ink, key: Key, build: PanelBuild, boards: readonly PlacedBoard[], x: number, y: number, s: number): void {
  boards.forEach((b, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    boardBox(ink, key, b, boardName(build, b), x + col * (SLOT.w + SLOT.gap) * s, y + row * (SLOT.h + SLOT.gap) * s, s);
  });
}

export function drawEnclosure(ink: Ink, build: PanelBuild, key: Key, zone: Zone): number {
  const enc = build.enclosure!;
  const door = build.boards.filter((b) => b.where === "door");
  const views = door.length > 0 ? 2 : 1;
  const gap = 1;
  // Supplies in their own boxes hang to the right, 4 in apart.
  const outside = build.supplies.filter((one) => one.outside);
  const outW = outside.reduce((sum, one) => sum + one.product.w + 4, 0);
  const s = Math.min((zone.w - gap * (views - 1)) / (enc.w * views + outW), (zone.h - 0.6) / enc.h, 0.5);
  const total = enc.w * s * views + gap * (views - 1) + outW * s;
  let x = zone.x + (zone.w - total) / 2;
  const y = zone.y + 0.5;
  const encKey = key.of(enc);
  if (door.length > 0) {
    ink.text(x + (enc.w * s) / 2, zone.y + 0.25, "Door", PT.head, { anchor: "middle", italic: true });
    ink.rect(x, y, enc.w * s, enc.h * s, W.frame);
    ink.rect(x + 2 * s, y + 2 * s, (enc.w - 4) * s, (enc.h - 4) * s, W.thin);
    slots(ink, key, build, door, x + (enc.w / 2 - SLOT.w - SLOT.gap / 2) * s, y + 3 * s, s);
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
  const colW = 7;
  for (const supply of build.supplies.filter((one) => !one.outside)) {
    const h = Math.min(supply.product.h, 7);
    ink.rect(inX(left), inY(sy), colW * s, h * s, W.box);
    ink.boxWords(inX(left), inY(sy), colW * s, h * s * 0.6, [supply.tag, supply.product.model], PT.part);
    ink.balloon(inX(left + colW / 2), inY(sy + h * 0.75), key.of(supply.product));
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
  const bx = sy > 1 || build.others.length > 0 ? left + colW + 1 : left;
  slots(ink, key, build, build.boards.filter((b) => b.where === "main"), inX(bx), inY(1), s);
  const tx = enc.w - 0.5 - TROUGH - 0.4 - 1.25;
  const th = bottom - 3;
  if (tx > bx + SLOT.w * 2 + SLOT.gap && build.family !== "lens") {
    ink.rect(inX(tx), inY(1), 1.25 * s, th * s, W.box);
    for (let t = 1.35; t < 1 + th - 0.2; t += 0.45) ink.line(inX(tx), inY(t), inX(tx + 1.25), inY(t), 0.25);
    ink.balloon(inX(tx + 0.625), inY(1 + th / 2), key.plain("Terminal blocks, two-level (see Typical Terminations)"));
  }
  // Low Voltage band and the battery reserve.
  ink.rect(inX(0.5), inY(bottom - 1.6), (enc.w - 1) * s, 1.2 * s, W.thin);
  ink.text(inX(enc.w / 2), inY(bottom - 0.8), "Low Voltage", PT.head, { anchor: "middle" });
  const insideCount = build.supplies.filter((one) => !one.outside).length;
  if (insideCount > 0 || build.family === "lens") {
    const bz = { x: inX(1), y: inY(bottom), w: (enc.w - 2) * s, h: BATTERY_IN * s };
    ink.hatch(bz.x, bz.y, bz.w, bz.h);
    ink.rect(bz.x, bz.y, bz.w, bz.h, W.thin);
    ink.rect(bz.x + bz.w / 2 - 1.45, bz.y + bz.h / 2 - 0.2, 2.9, 0.34, 0, { fill: "#ffffff" });
    ink.text(bz.x + bz.w / 2, bz.y + bz.h / 2 + 0.06, "Space Reserve for Batteries", PT.head, { anchor: "middle" });
    ink.line(bz.x + bz.w + 0.12, bz.y, bz.x + bz.w + 0.12, bz.y + bz.h, W.thin);
    ink.text(bz.x + bz.w + 0.2, bz.y + bz.h / 2 + 0.05, "4.00", PT.small);
  }
  ink.balloon(inX(0.5) + 0.18, inY(enc.h) - 0.18, encKey, PT.small);
  // Batteries in the enclosure only when a supply sits inside it; a supply in its own box keeps its own (drawn there).
  if (insideCount > 0 && build.batteries.length > 0) key.of(build.batteries[0]!, ` (${insideCount * 2})`);
  let ox = x + enc.w * s + 4 * s;
  for (const one of outside) {
    const w = one.product.w * s;
    const h = one.product.h * s;
    supplyBox(ink, key, build, one, ox, y + enc.h * s - h, w, h);
    ox += w + 4 * s;
  }
  return y + enc.h * s + 0.4;
}
