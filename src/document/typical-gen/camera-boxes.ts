import type { CableConnector } from "./types.ts";
import { TEXT, WEIGHT, pt, wrap, type Box, type Prim } from "./geometry.ts";
import { PLUG, jack, plug } from "./symbols.ts";
import type { PartSpec } from "./types.ts";

/**
 * Boxes of the chain wiring diagram (camera-wiring.ts), sized from SE-011
 * SEC-O01 (telecom outlet 58.5 x 72 pt, IP camera 45 x 54 pt) and the other
 * camera sheets: surge protector with IN/OUT jacks and a ground lug (Rock
 * Center Q2, Galaxy N6), media converter (550 Madison E1, Columbia O1), main
 * unit and sensor (Rock Center O1, Galaxy O1), power supply (550 Madison R1).
 */

export type BoxKind = "outlet" | "surge" | "converter" | "unit" | "end" | "side";

export function boxKind(p: PartSpec, side: boolean): BoxKind {
  if (side) return "side";
  if (p.kind === "telecomOutlet" || p.kind === "networkSwitch") return "outlet";
  if (p.kind === "surgeProtector") return "surge";
  if (p.kind === "mediaConverter") return "converter";
  if (p.kind === "mainUnit") return "unit";
  return "end";
}

export const BOX_SIZE: Record<BoxKind, { w: number; h: number }> = {
  outlet: { w: pt(58.5), h: pt(72) },
  surge: { w: pt(58.5), h: pt(81) },
  converter: { w: pt(45), h: pt(54) },
  unit: { w: pt(58.5), h: pt(63) },
  end: { w: pt(45), h: pt(54) },
  side: { w: pt(40.5), h: pt(49.5) },
};

/** Does this box take the cable from above through a plug (everything but an outlet fed by the home run)? */
export const hasBottomJack = (k: BoxKind) => k === "outlet" || k === "surge" || k === "converter" || k === "unit";

/** Words for a box's ports, top then bottom: the part's terminal words (e.g. Ditek's IN and OUT). */
function portWords(p: PartSpec): [string?, string?] {
  const t = p.terminals.map((x) => x.text ?? x.name);
  return [t[0], t[1]];
}

/** Draw one chain box with its jacks, port words and name. Returns where its name ends (for the column height). */
export function drawBox(p: PartSpec, kind: BoxKind, b: Box, last = true): { prims: Prim[]; bottom: number } {
  const out: Prim[] = [{ t: "rect", x: b.x, y: b.y, w: b.w, h: b.h, sw: WEIGHT.box, tag: `device:${p.id}` }];
  const cx = b.x + b.w / 2;
  let bottom = b.y + b.h;
  const sideways = (s: string) => out.push({ t: "text", x: b.x - pt(2.03), y: b.y + b.h - pt(3.9), s, size: TEXT.body, rot: -90, tag: "boxName" });
  const below = (s: string) => {
    // A cable leaves a mid-chain box downward through its center: its name goes beside it instead.
    if (!last) return sideways(s);
    const lines = wrap(s, TEXT.name, Math.max(b.w + pt(14), pt(60)));
    lines.forEach((l, i) => out.push({ t: "text", x: cx, y: b.y + b.h + pt(7.51) + i * pt(7.2), s: l, size: TEXT.name, anchor: "middle", tag: "deviceName" }));
    bottom = b.y + b.h + pt(7.51) + (lines.length - 1) * pt(7.2) + pt(2);
  };
  if (kind === "outlet") {
    out.push(jack(cx, b.y + pt(58.5)));
    sideways(p.label);
  } else if (kind === "surge") {
    const [top, bot] = portWords(p);
    out.push(jack(cx, b.y + pt(16)), jack(cx, b.y + b.h - pt(16)));
    if (top) out.push({ t: "text", x: cx, y: b.y + pt(33), s: top, size: TEXT.body, anchor: "middle", tag: "portName" });
    if (bot) out.push({ t: "text", x: cx, y: b.y + b.h - pt(28.5), s: bot, size: TEXT.body, anchor: "middle", tag: "portName" });
    // Ground lug: Schneider's circle with an X.
    const gx = b.x + b.w - pt(9);
    const gy = b.y + pt(16);
    const r = pt(3);
    out.push({ t: "circle", cx: gx, cy: gy, r, sw: WEIGHT.thin, tag: "groundLug" });
    out.push({ t: "line", x1: gx - r * 0.7, y1: gy - r * 0.7, x2: gx + r * 0.7, y2: gy + r * 0.7, w: WEIGHT.thin, tag: "groundLug" });
    out.push({ t: "line", x1: gx - r * 0.7, y1: gy + r * 0.7, x2: gx + r * 0.7, y2: gy - r * 0.7, w: WEIGHT.thin, tag: "groundLug" });
    sideways(p.label);
  } else if (kind === "converter" && p.label === "M/C") {
    // Schneider's own converters (550 Madison E1, Columbia O1): "M/C" in the box, the port word under it.
    out.push({ t: "text", x: cx, y: b.y + pt(24), s: "M/C", size: TEXT.name, anchor: "middle", tag: "boxWord" });
    const [top] = portWords(p);
    if (top) out.push({ t: "text", x: cx, y: b.y + pt(33), s: top, size: TEXT.body, anchor: "middle", tag: "portName" });
    below(p.label);
  } else if (kind === "converter") {
    // A converter with its name spelled out: no "M/C" word, each port named at its plug (top in, bottom out).
    const [top, bot] = portWords(p);
    if (top) out.push({ t: "text", x: cx, y: b.y + pt(9), s: top, size: TEXT.body, anchor: "middle", tag: "portName" });
    if (bot) out.push({ t: "text", x: cx, y: b.y + b.h - pt(4), s: bot, size: TEXT.body, anchor: "middle", tag: "portName" });
    below(p.label);
  } else if (kind === "unit") {
    out.push(jack(cx, b.y + pt(13.5)));
    below(p.label);
  } else {
    out.push(jack(cx, b.y + pt(13.5)));
    below(p.label);
  }
  return { prims: out, bottom };
}

/** A connector at a box: RJ45 plug (SE-011), a BNC (barrel with a slash, Rock Center O1), a duplex LC fiber plug, or nothing. */
export function connector(x: number, cy: number, facingDown: boolean, kind: CableConnector): Prim[] {
  if (kind === "none") return [];
  if (kind === "rj45") return plug(x, cy, facingDown);
  const w = pt(9);
  const h = PLUG.h;
  if (kind === "lc") {
    // Two ferrules side by side in one body: the duplex LC that plugs into an SFP.
    return [
      { t: "rect", x: x - w / 2, y: cy - h / 2, w, h, sw: WEIGHT.thin, fill: "#fff", tag: "lc" },
      { t: "line", x1: x - w / 6, y1: cy - h / 2, x2: x - w / 6, y2: cy + h / 2, w: WEIGHT.thin, tag: "lc" },
      { t: "line", x1: x + w / 6, y1: cy - h / 2, x2: x + w / 6, y2: cy + h / 2, w: WEIGHT.thin, tag: "lc" },
    ];
  }
  if (kind !== "bnc") {
    return [
      { t: "rect", x: x - w / 2, y: cy - h / 2, w, h, sw: WEIGHT.thin, fill: "#fff", tag: kind },
      { t: "text", x: x + w, y: cy + h / 4, s: kind.toUpperCase(), size: TEXT.body, tag: kind },
    ];
  }
  return [
    { t: "rect", x: x - w / 2, y: cy - h / 2, w, h, sw: WEIGHT.thin, fill: "#fff", tag: "bnc" },
    { t: "line", x1: x - w / 2 + pt(1.5), y1: cy + h * 0.2, x2: x + w / 2 - pt(1.5), y2: cy - h * 0.2, w: WEIGHT.thin, tag: "bnc" },
  ];
}
