import { TEXT, WEIGHT, pt, type Prim } from "../typical-gen/geometry.ts";
import { keyAt } from "../typical-gen/av-view-parts.ts";
import type { ClosetGear, GearItem } from "./gear.ts";

/**
 * A pole or outdoor enclosure's elevation on Section G (bughunt 14, left 2),
 * not to scale, the way a Schneider panel layout keys its boxes: the
 * enclosure (each NetWay on a pole is its own), the switch with its SFP and
 * PoE ports, a surge protector per camera cable on the ground bar, the
 * uplink coming in at the top, the 120 VAC by the electrician at the bottom
 * left, and each camera cable leaving at the bottom with its tag.
 */

type KeyOf = (g: GearItem) => number | undefined;

const BOX_W = 2.9;
const BOX_H = 3.0;
const SP_W = 0.5;
const SP_H = 0.42;

function words(x: number, y: number, s: string, size: number = TEXT.body, more: Partial<Extract<Prim, { t: "text" }>> = {}): Prim {
  return { t: "text", x, y, s, size, ...more };
}

function key(out: Prim[], g: GearItem, keyOf: KeyOf, x: number, y: number): void {
  const k = keyOf(g);
  if (k !== undefined) out.push(...keyAt(x, y, k));
}

/** The surge protectors on a box's ground bar, and each cable down to its camera. */
function surgeRow(out: Prim[], items: readonly GearItem[], keyOf: KeyOf, x0: number, top: number, w: number): void {
  const gap = items.length > 0 ? Math.min(0.15, (w - 0.3 - items.length * SP_W) / Math.max(1, items.length - 1)) : 0;
  items.forEach((g, n) => {
    const x = x0 + 0.15 + n * (SP_W + Math.max(0.04, gap));
    out.push({ t: "rect", x, y: top, w: SP_W, h: SP_H, sw: WEIGHT.box, tag: "surge" });
    out.push(words(x + SP_W / 2, top + pt(9), g.tag, TEXT.body, { anchor: "middle", bold: true }));
    out.push(words(x + SP_W / 2, top + pt(18), "Surge", TEXT.body, { anchor: "middle" }));
    if (n === 0) key(out, g, keyOf, x - pt(5), top - pt(4));
    // The cable down out of the box to its camera.
    const cx = x + SP_W / 2;
    out.push({ t: "line", x1: cx, y1: top + SP_H, x2: cx, y2: top + SP_H + 1.5, w: WEIGHT.cable, tag: "cameraCable" });
    const land = g.lands[0];
    // Read bottom to top beside its cable, wholly below the box.
    if (land) out.push(words(cx - pt(2.5), top + SP_H + 1.5, `To ${land.tag} (${land.code})`, TEXT.body, { rot: -90 }));
  });
}

/** One box: its outline, its switch, its surge row and ground bar. `inside` are the other boxes drawn in it (a supply). */
function box(out: Prim[], x: number, y: number, title: string, sub: string, sw: GearItem | null, extra: readonly GearItem[], surges: readonly GearItem[], keyOf: KeyOf, frame: GearItem | null): void {
  const w = Math.max(BOX_W, 0.3 + surges.length * (SP_W + 0.06));
  out.push({ t: "rect", x, y, w, h: BOX_H, sw: WEIGHT.frame, tag: "enclosure" });
  out.push(words(x + 0.12, y + pt(11), title, TEXT.name, { bold: true }));
  out.push(words(x + 0.12, y + pt(21), sub, TEXT.body));
  if (frame) key(out, frame, keyOf, x - pt(6), y - pt(6));
  let top = y + 0.55;
  if (sw) {
    const ports = sw.lands.length;
    out.push({ t: "rect", x: x + 0.15, y: top, w: w - 0.3, h: 0.55, sw: WEIGHT.box, tag: "switch" });
    out.push(words(x + 0.25, top + pt(11), `${sw.tag}: PoE Switch`, TEXT.body, { bold: true }));
    const used = sw.partNumber === "NetWaySP4BTWPX" ? `${ports} of 4 PoE ports used` : `${ports} PoE port${ports === 1 ? "" : "s"} used`;
    out.push(words(x + 0.25, top + pt(21), `SFP uplink. ${used}.`, TEXT.body));
    if (!frame) key(out, sw, keyOf, x - pt(6), y - pt(6));
    else key(out, sw, keyOf, x + 0.15 - pt(5), top - pt(4));
    top += 0.7;
  }
  for (const g of extra) {
    out.push({ t: "rect", x: x + 0.15, y: top, w: w - 0.3, h: 0.4, sw: WEIGHT.box, tag: g.kind });
    out.push(words(x + 0.25, top + pt(16), `${g.tag}: ${g.label}`, TEXT.body, { bold: true }));
    key(out, g, keyOf, x + 0.15 - pt(5), top - pt(4));
    top += 0.55;
  }
  const surgeTop = y + BOX_H - SP_H - 0.35;
  surgeRow(out, surges, keyOf, x, surgeTop, w);
  // The ground bar under the surge protectors, to the pole or building ground.
  const barY = y + BOX_H - 0.18;
  out.push({ t: "line", x1: x + 0.15, y1: barY, x2: x + w - 0.15, y2: barY, w: WEIGHT.frame, tag: "groundBar" });
  out.push(words(x + w - 0.15, barY - pt(3), "Ground bar", TEXT.body, { anchor: "end" }));
  // 120 VAC in at the bottom left; the uplink in at the top right.
  out.push({ t: "line", x1: x + 0.12, y1: y + BOX_H, x2: x + 0.12, y2: y + BOX_H + 0.35, w: WEIGHT.box, dash: [4, 2], tag: "power" });
  out.push(words(x + 0.12 - pt(2.5), y + BOX_H + 1.5, "120 VAC by the electrician", TEXT.body, { rot: -90 }));
  out.push({ t: "line", x1: x + w - 0.25, y1: y - 0.45, x2: x + w - 0.25, y2: y, w: WEIGHT.cable, tag: "uplink" });
  out.push(words(x + w - 0.3, y - 0.3, "Uplink into the SFP", TEXT.body, { anchor: "end" }));
}

export function enclosurePrims(gear: ClosetGear, keyOf: KeyOf): Prim[] {
  const out: Prim[] = [];
  const pole = gear.closet.enclosure === "pole";
  const switches = gear.wall.filter((g) => g.kind === "networkSwitch");
  const surges = gear.wall.filter((g) => g.kind === "surge");
  const frame = gear.wall.find((g) => g.kind === "outdoorEnclosure") ?? null;
  const supplies = gear.wall.filter((g) => g.kind === "dcSupply");
  let x = pole ? 0.9 : 0.3;
  if (pole) {
    // The pole, by others, with the boxes strapped to it.
    const h = BOX_H * switches.length + 0.6 * (switches.length - 1) + 2.0;
    out.push({ t: "line", x1: 0.3, y1: -0.6, x2: 0.3, y2: h, w: WEIGHT.frame, tag: "pole" }, { t: "line", x1: 0.6, y1: -0.6, x2: 0.6, y2: h, w: WEIGHT.frame, tag: "pole" });
    out.push(words(0.45, h + pt(10), "Pole (by others)", TEXT.body, { anchor: "middle" }));
  }
  let y = 0;
  if (pole) {
    let at = 0;
    switches.forEach((sw) => {
      // Surge protectors and PoE ports run in the same cable order (enclosure-gear.ts).
      const used = surges.slice(at, at + sw.lands.length);
      at += used.length;
      out.push({ t: "line", x1: 0.6, y1: y + 0.4, x2: x, y2: y + 0.4, w: WEIGHT.box, tag: "strap" }, { t: "line", x1: 0.6, y1: y + BOX_H - 0.4, x2: x, y2: y + BOX_H - 0.4, w: WEIGHT.box, tag: "strap" });
      box(out, x, y, sw.tag, "Altronix NetWaySP4BTWPX on a PMK2 pole kit", sw, [], used, keyOf, null);
      y += BOX_H + 2.2;
    });
  } else {
    box(out, x, y, frame?.tag ?? "Enclosure", "NEMA 4X, on the outside wall", switches[0] ?? null, supplies, surges, keyOf, frame);
    y += BOX_H + 2.2;
  }
  out.push(words(x, y - 0.25, "120 VAC by the electrician. Not to scale.", TEXT.body, { italic: true }));
  return out;
}
