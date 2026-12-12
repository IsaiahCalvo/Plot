import { TEXT, WEIGHT, pt, type Prim } from "../typical-gen/geometry.ts";
import { keyAt } from "../typical-gen/av-view-parts.ts";
import type { ClosetGear, GearItem } from "./gear.ts";
import { isEnclosureUpsDefault } from "./enclosure-power.ts";
import { regularWidthIn } from "../print-text.ts";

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

/** Where the nth of `count` surge protectors (or switch ports) sits across a box `w` wide. */
function slotX(n: number, count: number, x0: number, w: number): number {
  // Inset past the switch's own frame (0.15 in), so a port never sits on its edge.
  const gap = count > 0 ? Math.min(0.15, (w - 0.5 - count * SP_W) / Math.max(1, count - 1)) : 0;
  return x0 + 0.25 + n * (SP_W + Math.max(0.04, gap));
}

/** The surge protectors on a box's ground bar, and each cable down to its camera. */
function surgeRow(out: Prim[], items: readonly GearItem[], keyOf: KeyOf, x0: number, top: number, w: number, count = items.length): void {
  items.forEach((g, n) => {
    const x = slotX(n, count, x0, w);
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

const SW_H = 0.8;
const PORT_H = 0.26;

/**
 * The switch's PoE ports along its foot, each with the camera landed on it, and a patch from each
 * surge protector up to its port: camera, surge, then port, as the cable runs (UI audit 18).
 */
/**
 * The words under a pole box's tag: the switch it holds, as the gear list, key and BOM name it. They said
 * NetWaySP4BTWPX whatever `gear set` had made the switch (content check, Englewood Parks, 2026-11-10).
 */
export function poleBoxWords(sw: Pick<GearItem, "maker" | "partNumber">): string {
  const name = [sw.maker, sw.partNumber].map((word) => word.trim()).filter(Boolean).join(" ");
  if (!name) return "PoE switch, on the pole";
  return sw.partNumber === "NetWaySP4BTWPX" ? `${name} on a PMK2 pole kit` : `${name}, on the pole`;
}

function portNames(sw: GearItem): string[] {
  return sw.partNumber === "NetWaySP4BTWPX" ? Array.from({ length: 4 }, (_, n) => `PoE ${n + 1}`) : sw.lands.map((land) => land.at);
}

/** Ports and surge protectors share one spacing, so each patch runs straight up. */
function slotCount(sw: GearItem | null, surges: readonly GearItem[]): number {
  return Math.max(sw ? portNames(sw).length : 0, surges.length);
}

function portRow(out: Prim[], sw: GearItem, surges: readonly GearItem[], x0: number, top: number, w: number, surgeTop: number, count = slotCount(sw, surges)): void {
  const names = portNames(sw);
  names.forEach((at, n) => {
    const px = slotX(n, count, x0, w);
    const land = sw.lands.find((one) => one.at === at);
    out.push({ t: "rect", x: px, y: top, w: SP_W, h: PORT_H, sw: WEIGHT.thin, tag: "port" });
    out.push(words(px + SP_W / 2, top + pt(7.5), at, TEXT.body, { anchor: "middle" }));
    if (land) out.push(words(px + SP_W / 2, top + pt(15), land.tag, TEXT.body, { anchor: "middle", bold: true }));
    const surge = land ? surges.findIndex((g) => g.lands[0]?.tag === land.tag) : -1;
    if (surge < 0) return;
    // Up from the surge protector to its port, square, so it reads which port each camera takes.
    const sx = slotX(surge, count, x0, w) + SP_W / 2;
    const cx = px + SP_W / 2;
    const mid = (top + PORT_H + surgeTop) / 2;
    out.push({ t: "poly", pts: [[sx, surgeTop], [sx, mid], [cx, mid], [cx, top + PORT_H]], w: WEIGHT.box, tag: "patch" });
  });
}

/**
 * One box: its outline, its switches (each with its PoE ports), the other boxes stacked under them (`extra`: supplies,
 * UPS units), its surge row and ground bar. Wide enough for the longest port row or surge row.
 */
/** A box's width: room for its longest port row or surge row. */
function boxWidth(sws: readonly GearItem[], surges: readonly GearItem[]): number {
  const slots = Math.max(surges.length, ...sws.map((sw) => slotCount(sw, [])));
  return Math.max(BOX_W, 0.5 + slots * (SP_W + 0.06));
}

function box(out: Prim[], x: number, y: number, title: string, sub: string, sws: readonly GearItem[], extra: readonly GearItem[], surges: readonly GearItem[], keyOf: KeyOf, frame: GearItem | null): number {
  const slots = Math.max(surges.length, ...sws.map((sw) => slotCount(sw, [])));
  const w = boxWidth(sws, surges);
  // Taller when more switches, supplies and UPS units stack in it than the usual one switch and one supply.
  const BOX_H = boxHeight(sws.length, extra.length);
  out.push({ t: "rect", x, y, w, h: BOX_H, sw: WEIGHT.frame, tag: "enclosure" });
  out.push(words(x + 0.12, y + pt(11), title, TEXT.name, { bold: true }));
  out.push(words(x + 0.12, y + pt(21), sub, TEXT.body));
  if (frame) key(out, frame, keyOf, x - pt(6), y - pt(6));
  let top = y + 0.55;
  // A patch from each surge protector up to its port only when one switch stands alone over the surge row: a box under
  // the switch, or a second switch, sits in the patches' way, so the ports name their cameras alone.
  const patched = sws.length === 1 && extra.length === 0;
  // Each key number once in the box, at the first box it names (three POE360 take one bubble).
  const keyed = new Set<number | undefined>();
  const keyOnce = (g: GearItem, kx: number, ky: number): void => {
    if (keyed.has(keyOf(g))) return;
    keyed.add(keyOf(g));
    key(out, g, keyOf, kx, ky);
  };
  sws.forEach((sw, n) => {
    const ports = sw.lands.length;
    out.push({ t: "rect", x: x + 0.15, y: top, w: w - 0.3, h: SW_H, sw: WEIGHT.box, tag: "switch" });
    out.push(words(x + 0.25, top + pt(11), `${sw.tag}: PoE Switch`, TEXT.body, { bold: true }));
    const used = sw.partNumber === "NetWaySP4BTWPX" ? `${ports} of 4 PoE ports used` : `${ports} PoE port${ports === 1 ? "" : "s"} used`;
    out.push(words(x + 0.25, top + pt(21), `${n === 0 ? "SFP uplink" : `Linked to ${sws[0]!.tag}`}. ${used}.`, TEXT.body));
    if (!frame) key(out, sw, keyOf, x - pt(6), y - pt(6));
    else keyOnce(sw, x + 0.15 - pt(5), top - pt(4));
    // Every switch's ports at one spacing, so the rows line up.
    portRow(out, sw, patched ? surges : [], x, top + SW_H - PORT_H - 0.06, w, y + BOX_H - SP_H - 0.35, patched ? slotCount(sw, surges) : slots);
    top += SW_H + 0.15;
  });
  for (const g of extra) {
    out.push({ t: "rect", x: x + 0.15, y: top, w: w - 0.3, h: 0.4, sw: WEIGHT.box, tag: g.kind });
    out.push(words(x + 0.25, top + pt(16), `${g.tag}: ${g.label}`, TEXT.body, { bold: true }));
    keyOnce(g, x + 0.15 - pt(5), top - pt(4));
    top += 0.55;
  }
  const surgeTop = y + BOX_H - SP_H - 0.35;
  surgeRow(out, surges, keyOf, x, surgeTop, w, Math.max(surges.length, sws[0] ? slotCount(sws[0], surges) : 0));
  // The ground bar under the surge protectors, to the pole or building ground.
  const barY = y + BOX_H - 0.18;
  out.push({ t: "line", x1: x + 0.15, y1: barY, x2: x + w - 0.15, y2: barY, w: WEIGHT.frame, tag: "groundBar" });
  out.push(words(x + w - 0.15, barY - pt(3), "Ground bar", TEXT.body, { anchor: "end" }));
  // 120 VAC in at the bottom left; the uplink in at the top right.
  out.push({ t: "line", x1: x + 0.12, y1: y + BOX_H, x2: x + 0.12, y2: y + BOX_H + 0.35, w: WEIGHT.box, dash: [4, 2], tag: "power" });
  out.push(words(x + 0.12 - pt(2.5), y + BOX_H + 1.5, "120 VAC by the electrician", TEXT.body, { rot: -90 }));
  out.push({ t: "line", x1: x + w - 0.25, y1: y - 0.45, x2: x + w - 0.25, y2: y, w: WEIGHT.cable, tag: "uplink" });
  out.push(words(x + w - 0.3, y - 0.3, "Uplink into the SFP", TEXT.body, { anchor: "end" }));
  return BOX_H;
}

/** An enclosure's height: room for each switch, each box stacked under them, and the surge row. */
function boxHeight(switches: number, extras: number): number {
  return Math.max(BOX_H, 0.55 + Math.max(1, switches) * (SW_H + 0.15) + extras * 0.55 + SP_H + 0.6);
}

/** Kinds the box draws in their own places; the rest stack under the supplies. */
const DRAWN_KINDS: ReadonlySet<string> = new Set(["outdoorEnclosure", "networkSwitch", "surge", "dcSupply", "ups"]);

/** The UPS box's words fit this wide, inches, beside a 0.1 in margin each side. */
const UPS_WORDS_IN = 1.7;

/**
 * What a UPS box says under its tag: where it stands. Plot's own words say indoors; once its key words name a place
 * ("1500 VA UPS, in MASONRY BUILDING, feeds the enclosure"), the box says that place too, so the drawing and key row 5
 * agree (blind test 5 job 01, Red Bank Marine Park, round 4 gap 3: the box kept "Indoors" after the building was set).
 * Two lines at most.
 */
export function upsPlaceLines(description: string, sizePt: number = TEXT.body): string[] {
  if (!description.trim() || isEnclosureUpsDefault(description)) return ["Indoors, feeds the box"];
  const place = /\b(?:in|inside)\s+([^,]+)/i.exec(description)?.[1]?.trim();
  const fits = (line: string) => regularWidthIn(line, sizePt) <= UPS_WORDS_IN;
  const wrap = (text: string): string[] => {
    const lines: string[] = [];
    for (const word of text.split(/\s+/)) {
      const last = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
      if (lines.length && fits(last)) lines[lines.length - 1] = last;
      else lines.push(word);
    }
    return lines;
  };
  if (!place) return ["Feeds the box"];
  for (const text of [`In ${place}, feeds the box`, `In ${place}`]) {
    const lines = wrap(text);
    if (lines.length <= 2 && lines.every(fits)) return lines;
  }
  const [first = "", second = ""] = wrap(`In ${place}`);
  let cut = second;
  while (cut && !fits(`${cut}...`)) cut = cut.slice(0, -1).trimEnd();
  return [first, `${cut}...`];
}

/**
 * The enclosure's UPS units, beside the box and outside it: a 1500 VA tower stands indoors and feeds the box
 * (enclosure-fit.ts; Red Bank bug 1 drew it inside a WP3 it can't fit).
 */
function upsBeside(out: Prim[], ups: readonly GearItem[], x: number, y: number, keyOf: KeyOf): void {
  ups.forEach((g, n) => {
    const top = y + n * 0.8;
    out.push({ t: "rect", x, y: top, w: 1.9, h: 0.55, sw: WEIGHT.box, tag: "ups" });
    out.push(words(x + 0.1, top + pt(12), `${g.tag}: UPS`, TEXT.body, { bold: true }));
    upsPlaceLines(g.description).forEach((line, i) => out.push(words(x + 0.1, top + pt(23 + 11 * i), line, TEXT.body)));
    if (n === 0) key(out, g, keyOf, x - pt(5), top - pt(4));
    out.push({ t: "line", x1: x - 0.6, y1: top + 0.28, x2: x, y2: top + 0.28, w: WEIGHT.box, dash: [4, 2], tag: "power" });
  });
}

export function enclosurePrims(gear: ClosetGear, keyOf: KeyOf): Prim[] {
  const out: Prim[] = [];
  const pole = gear.closet.enclosure === "pole";
  const switches = gear.wall.filter((g) => g.kind === "networkSwitch");
  // A surge protector that hangs at its camera's pole is drawn on that pole's detail, not in this box (enclosure-gear.ts).
  const surges = gear.wall.filter((g) => g.kind === "surge" && !g.atPole);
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
      box(out, x, y, sw.tag, poleBoxWords(sw), [sw], [], used, keyOf, null);
      y += BOX_H + 2.2;
    });
  } else {
    const ups = gear.wall.filter((g) => g.kind === "ups");
    // Every other box in it (an ISP router he added, an injector) is drawn too: the Key numbers each one (Red Bank Marine
    // Park, blind test 5 job 01, bug 2: G02's Key listed the ISP router as item 4 and the box left it out).
    const others = gear.wall.filter((g) => !DRAWN_KINDS.has(g.kind));
    // Each switch with its ports, then its supplies and the other boxes under them (enclosure-gear.ts).
    const h = box(out, x, y, frame?.tag ?? "Enclosure", "NEMA 4X, on the outside wall", switches, [...supplies, ...others], surges, keyOf, frame);
    upsBeside(out, ups, x + boxWidth(switches, surges) + 0.6, y + 0.55, keyOf);
    y += h + 2.2;
  }
  out.push(words(x, y - 0.25, "120 VAC by the electrician. Not to scale.", TEXT.body, { italic: true }));
  return out;
}
