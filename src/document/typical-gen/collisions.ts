import { pt, textWidth, type Box, type Drawing, type Face, type Prim } from "./geometry.ts";
import { FONT_METRICS } from "./fonts/metrics.ts";
import { findCrossings, segmentEntersBox, segmentsCross } from "./check.ts";
import type { Segment } from "./wiring.ts";

/**
 * Collision checker for a whole generated typical (elevations, notes and
 * wiring), on the final primitives:
 *  - no two pieces of text overlap;
 *  - no line runs through text, except words Schneider deliberately writes on
 *    a wire with a white halo (colour names, the dimension), and words that sit
 *    on a white-filled shape covering the lines under it (key digits, labels);
 *  - no cable label box touches a dashed boundary, nor any wire but its own cable;
 *  - wires of different cables never cross or run on top of each other;
 *  - a callout leader never crosses a conduit (SE-011 G1: one leader per side, clear of every run).
 */

export interface Collision {
  kind: "text/text" | "text/line" | "label/boundary" | "label/wire" | "wire/wire" | "leader/conduit";
  a: string;
  b: string;
  /** Where, paper inches. */
  x: number;
  y: number;
}

type Seg = Segment & { tag: string; dashed: boolean };

/** Text extent, paper inches: real advance widths, cap height above the baseline, 0.21 em below. */
export function textBox(p: Extract<Prim, { t: "text" }>, face: Face): Box {
  const font = p.font ?? face;
  const w = p.len ?? textWidth(p.s, p.size, { font, bold: p.bold, italic: p.italic }) + (p.tail ? textWidth(p.tail.s, p.size, { font: p.tail.font, bold: p.bold, italic: p.italic }) : 0);
  const cap = ((FONT_METRICS[font]?.cap ?? 700) / 1000) * pt(p.size);
  const desc = 0.21 * pt(p.size);
  const a = p.anchor === "middle" ? -w / 2 : p.anchor === "end" ? -w : 0;
  if (p.rot === -90) return { x: p.x - cap, y: p.y - a - w, w: cap + desc, h: w };
  if (p.rot && Math.abs(p.rot) > 0.01) {
    // Any other turn (lifted scene words): the box of the turned extent.
    const r = (p.rot * Math.PI) / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    const pts = [[a, -cap], [a + w, -cap], [a + w, desc], [a, desc]].map(([u, v]) => [p.x + u! * c - v! * s, p.y + u! * s + v! * c] as const);
    const xs = pts.map((q) => q[0]);
    const ys = pts.map((q) => q[1]);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  }
  return { x: p.x + a, y: p.y - cap, w, h: cap + desc };
}

export function segmentsOf(p: Prim): Seg[] {
  const tag = p.tag ?? "";
  const out: Seg[] = [];
  const dashed = "dash" in p && !!p.dash;
  const net = tag.startsWith("net:") ? tag.slice(4) : "";
  const add = (x1: number, y1: number, x2: number, y2: number) => out.push({ net, x1, y1, x2, y2, tag, dashed });
  const ring = (pts: [number, number][], closed: boolean) => {
    for (let i = 1; i < pts.length; i++) add(pts[i - 1]![0], pts[i - 1]![1], pts[i]![0], pts[i]![1]);
    if (closed && pts.length > 2) add(pts[pts.length - 1]![0], pts[pts.length - 1]![1], pts[0]![0], pts[0]![1]);
  };
  if (p.t === "line") add(p.x1, p.y1, p.x2, p.y2);
  else if (p.t === "poly") ring(p.pts, !!p.closed || !!p.fill);
  else if (p.t === "rect") ring([[p.x, p.y], [p.x + p.w, p.y], [p.x + p.w, p.y + p.h], [p.x, p.y + p.h]], true);
  else if (p.t === "circle" || p.t === "ellipse") {
    const rx = p.t === "circle" ? p.r : p.rx;
    const ry = p.t === "circle" ? p.r : p.ry;
    ring(Array.from({ length: 16 }, (_, i) => [p.cx + rx * Math.cos((i * Math.PI) / 8), p.cy + ry * Math.sin((i * Math.PI) / 8)] as [number, number]), true);
  } else if (p.t === "path" && p.w > 0) {
    let cur: [number, number] = [0, 0];
    let start = cur;
    for (const sg of p.segs) {
      if (sg[0] === "M") cur = start = [sg[1], sg[2]];
      else if (sg[0] === "L") { add(cur[0], cur[1], sg[1], sg[2]); cur = [sg[1], sg[2]]; }
      else if (sg[0] === "Z") { add(cur[0], cur[1], start[0], start[1]); cur = start; }
      else {
        const [x0, y0] = cur;
        let prev = cur;
        for (let k = 1; k <= 6; k++) {
          const t = k / 6, u = 1 - t;
          const q: [number, number] = [u * u * u * x0 + 3 * u * u * t * sg[1] + 3 * u * t * t * sg[3] + t * t * t * sg[5], u * u * u * y0 + 3 * u * u * t * sg[2] + 3 * u * t * t * sg[4] + t * t * t * sg[6]];
          add(prev[0], prev[1], q[0], q[1]);
          prev = q;
        }
        cur = [sg[5], sg[6]];
      }
    }
  }
  return out;
}

/** Bounding box of a filled shape (white fill covers what is under it). */
function filledBox(p: Prim): Box | null {
  if (!("fill" in p) || !p.fill || p.fill === "none" || p.fill === "#000" || p.fill === "#000000") return null;
  const xs: number[] = [];
  const ys: number[] = [];
  for (const s of segmentsOf({ ...p, ...(p.t === "path" ? { w: 1 } : {}) } as Prim)) xs.push(s.x1, s.x2), ys.push(s.y1, s.y2);
  if (!xs.length) return null;
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

const inside = (a: Box, b: Box, e = 1e-4) => a.x >= b.x - e && a.y >= b.y - e && a.x + a.w <= b.x + b.w + e && a.y + a.h <= b.y + b.h + e;
const overlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const shrink = (b: Box, d: number): Box => ({ x: b.x + d, y: b.y + d, w: b.w - 2 * d, h: b.h - 2 * d });
const grow = (b: Box, d: number): Box => shrink(b, -d);

export function findCollisions(d: Drawing): Collision[] {
  const face = d.face ?? "calibri";
  const hits: Collision[] = [];
  // A lifted scene (Drawing.lifted) is Schneider's own sheet: only Plot-set prims are checked against it.
  const lifted = new Set(d.prims.slice(0, d.lifted ?? 0));
  const texts = d.prims.filter((p): p is Extract<Prim, { t: "text" }> => p.t === "text").map((p) => ({ p, box: textBox(p, face), scene: lifted.has(p) }));
  const segs = d.prims.flatMap((p) => segmentsOf(p).map((s) => ({ ...s, scene: lifted.has(p) })));

  const covers = d.prims.map(filledBox).filter((b): b is Box => !!b);
  const name = (p: Prim) => (p.t === "text" ? `"${p.s}"` : p.tag ?? p.t);

  // Text on text (0.1 pt of anti-aliasing allowed).
  for (let i = 0; i < texts.length; i++)
    for (let j = i + 1; j < texts.length; j++)
      if (!(texts[i]!.scene && texts[j]!.scene) && overlap(shrink(texts[i]!.box, pt(0.1)), shrink(texts[j]!.box, pt(0.1))))
        hits.push({ kind: "text/text", a: name(texts[i]!.p), b: name(texts[j]!.p), x: texts[i]!.box.x, y: texts[i]!.box.y });

  // Lines through text.
  for (const { p, box, scene } of texts) {
    if (p.halo) continue;
    if (covers.some((c) => inside(box, c))) continue;
    // A terminal's words may graze its own box edge by half a point, as SE-011's "Door Switch (GND): 7" does.
    const hit = segs.find((s) => !(scene && s.scene) && segmentEntersBox(s, shrink(box, pt(p.tag === "terminalName" ? 0.5 : 0.15))));
    if (hit) hits.push({ kind: "text/line", a: name(p), b: hit.tag || "line", x: hit.x1, y: hit.y1 });
  }

  // Label boxes: 1 pt clear of dashed boundaries; only their own cable passes under them.
  const wires = segs.filter((s) => s.net);
  for (const lb of d.prims.filter((p) => p.tag === "labelBox")) {
    const box = filledBox(lb)!;
    const cx = box.x + box.w / 2;
    const dash = segs.find((s) => s.dashed && segmentEntersBox(s, grow(box, pt(1))));
    if (dash) hits.push({ kind: "label/boundary", a: "labelBox", b: dash.tag, x: box.x, y: box.y });
    const own = (s: Seg) => Math.abs(s.x1 - cx) < pt(0.6) && Math.abs(s.x2 - cx) < pt(0.6);
    const wire = wires.find((s) => !own(s) && segmentEntersBox(s, grow(box, pt(0.5))));
    if (wire) hits.push({ kind: "label/wire", a: "labelBox", b: wire.net, x: box.x, y: box.y });
  }

  for (const [a, b] of findCrossings(wires)) hits.push({ kind: "wire/wire", a: a.net, b: b.net, x: a.x1, y: a.y1 });

  const leaders = segs.filter((s) => s.tag === "conduitLeader");
  const conduits = segs.filter((s) => s.tag === "conduit");
  for (const l of leaders) {
    const c = conduits.find((s) => segmentsCross(l, s));
    if (c) hits.push({ kind: "leader/conduit", a: "conduitLeader", b: "conduit", x: l.x1, y: l.y1 });
  }
  return hits;
}
