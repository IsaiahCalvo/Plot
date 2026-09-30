import { TEXT, WEIGHT, pt, wrap, type Prim } from "./geometry.ts";
import { BUBBLE_R, px, py, type DoorView } from "./door-view.ts";
import { formatHeight, keyNumbers } from "./parts.ts";
import type { TypicalSpec } from "./types.ts";

/** Notes on the elevations: dimensions, callouts, captions, the key list. */

const LINE = pt(TEXT.body) * 1.3;

/** A filled arrowhead pointing from (x0,y0) toward (x1,y1), tip at (x1,y1). */
export function arrowHead(x0: number, y0: number, x1: number, y1: number, len = 0.05): Prim {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const w = len * 0.35;
  const bx = x1 - len * Math.cos(a);
  const by = y1 - len * Math.sin(a);
  const nx = -Math.sin(a) * w;
  const ny = Math.cos(a) * w;
  return { t: "poly", pts: [[x1, y1], [bx + nx, by + ny], [bx - nx, by - ny]], w: WEIGHT.thin, closed: true, fill: "#000" };
}

/** Floor-to-centre dimension beside a part, on its outboard side. */
export function heightDimension(v: DoorView, x: number, y: number, aff: number): Prim[] {
  const mid = px(v, v.totalIn / 2);
  const side = x < mid ? -1 : 1;
  const dx = x + side * (BUBBLE_R + 0.22);
  const out: Prim[] = [
    { t: "line", x1: x + side * (BUBBLE_R + 0.02), y1: y, x2: dx + side * 0.04, y2: y, w: WEIGHT.thin },
    { t: "line", x1: dx, y1: y, x2: dx, y2: v.floorY, w: WEIGHT.thin },
    arrowHead(dx, (y + v.floorY) / 2, dx, y),
    arrowHead(dx, (y + v.floorY) / 2, dx, v.floorY),
  ];
  if (side < 0) out.push({ t: "line", x1: dx - 0.04, y1: v.floorY, x2: px(v, 0), y2: v.floorY, w: WEIGHT.thin });
  const label = formatHeight(aff);
  const tx = dx + side * 0.03;
  out.push({ t: "text", x: tx, y: (y + v.floorY) / 2 + 0.02, s: label, size: TEXT.body, anchor: side < 0 ? "end" : "start" });
  return out;
}

/** `3/4" Conduit` with a leader to each conduit, ending in a small open circle. */
export function conduitCallout(v: DoorView, taps: [number, number][]): Prim[] {
  const label = v.ctx.conduit;
  if (!label || taps.length === 0) return [];
  const ty = py(v, v.ctx.ceilingIn) + 0.12;
  const tx = Math.max(...taps.map(([x]) => x)) + 0.18;
  const out: Prim[] = [{ t: "text", x: tx + 0.05, y: ty + 0.02, s: label, size: TEXT.body }];
  for (const [x, y] of taps) {
    out.push({ t: "line", x1: tx, y1: ty, x2: x + 0.013, y2: y, w: WEIGHT.thin });
    out.push({ t: "circle", cx: x, cy: y, r: 0.013, sw: WEIGHT.thin, fill: "#fff" });
  }
  out.push({ t: "line", x1: tx, y1: ty, x2: tx + 0.04, y2: ty, w: WEIGHT.thin });
  return out;
}

/** The home run out of the junction box, with a slash tick and its destination. */
export function homeRun(spec: TypicalSpec, x: number, y: number, xEnd: number): Prim[] {
  const homes = spec.cables.map((c) => c.home).filter((h): h is string => !!h);
  if (!homes.length) return [];
  const count = new Map<string, number>();
  for (const h of homes) count.set(h, (count.get(h) ?? 0) + 1);
  const home = [...count.entries()].sort((a, b) => b[1] - a[1])[0]![0];
  const top = y - 0.08;
  return [
    { t: "poly", pts: [[x - 0.05, y], [x - 0.05, top], [xEnd, top]], w: WEIGHT.box, tag: "conduit" },
    { t: "line", x1: xEnd - 0.025, y1: top + 0.03, x2: xEnd + 0.01, y2: top - 0.03, w: WEIGHT.box },
    { t: "text", x: xEnd + 0.02, y: top + 0.02, s: home, size: TEXT.body },
  ];
}

/** "Entry (unsecured side)" under the view, bold, wrapped to its width. */
export function viewCaption(v: DoorView): Prim[] {
  const text = v.face === "entry" ? "Entry (unsecured side)" : "Exit (secured side)";
  const cx = px(v, v.totalIn / 2);
  const lines = wrap(text, TEXT.body, (v.totalIn * 0.8) / 80 + 0.2);
  return lines.map((s, i) => ({ t: "text", x: cx, y: v.floorY + 0.1 + i * LINE, s, size: TEXT.body, anchor: "middle", bold: true }) as Prim);
}

/** The keyed list: circled number, then the part's words (and "by others"). */
export function keyList(spec: TypicalSpec, x: number, y: number, width: number): { prims: Prim[]; height: number } {
  const keys = keyNumbers(spec);
  const out: Prim[] = [];
  let cy = y;
  for (const p of spec.parts) {
    const n = keys.get(p.id);
    if (!n) continue;
    const words = [p.keyText ?? p.label, p.byOthers ? "(by others)" : ""].filter(Boolean).join(" ");
    const lines = wrap(words, TEXT.body, width - 0.14);
    out.push({ t: "circle", cx: x + BUBBLE_R, cy, r: BUBBLE_R * 0.85, sw: WEIGHT.thin });
    out.push({ t: "text", x: x + BUBBLE_R, y: cy + 0.022, s: String(n), size: TEXT.body, anchor: "middle" });
    lines.forEach((s, i) => out.push({ t: "text", x: x + 0.13, y: cy + 0.022 + i * LINE, s, size: TEXT.body }));
    cy += Math.max(0.12, lines.length * LINE + 0.05);
  }
  return { prims: out, height: cy - y };
}

/** Left-aligned paragraphs under a bold heading. */
export function notesBlock(heading: string, paragraphs: string[], x: number, y: number, width: number): { prims: Prim[]; height: number } {
  const out: Prim[] = [{ t: "text", x, y, s: heading, size: TEXT.body, bold: true }];
  let cy = y + LINE * 2.2;
  for (const para of paragraphs) {
    for (const s of wrap(para, TEXT.body, width)) {
      out.push({ t: "text", x, y: cy, s, size: TEXT.body });
      cy += LINE;
    }
    cy += LINE * 1.1;
  }
  return { prims: out, height: cy - y };
}

