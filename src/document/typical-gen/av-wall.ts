import { TEXT, WEIGHT, bounds, pt, shift, type Prim } from "./geometry.ts";
import type { Callout } from "./camera-callouts.ts";
import { keyAt, partSide, stackCallouts, type ViewOut, inkBounds } from "./av-view-parts.ts";
import type { AvContext, AvView, PartSpec } from "./types.ts";

/**
 * Wall sections for AV parts, drawn as SE-011 draws its wall devices: a
 * section cropped round the devices and drawn large (SEC-M01 M3, SEC-O01 N2),
 * with no floor and no dimension; the mounting height is in the notes, as M3
 * puts it. The wall is N2's narrow gray wall with "Wall" bold italic up its
 * foot, or M3's hatched wall with "Wall" in italic under it (an exterior wall
 * is always hatched). The finished ceiling dies into the wall face. Each box
 * sits in the wall with its conduit up to above the finished ceiling, the
 * device stands off the wall face, its key bubble on it, and words on angled
 * leaders name the box, conduit, outlet, patch cord and cable.
 */

/** Largest scale (paper inches per real inch) and the tallest section, paper inches. */
const MAX_S = 1 / 10;
const MAX_H = 3.6;
/** Wall shown above the finished ceiling, and below the lowest box or device, inches. */
const ABOVE = 10;
const BELOW = 8;
const bi = { bold: true, italic: true } as const;
const GRAY = "#d9d9d9";

export function wallView(view: AvView, ctx: AvContext, parts: PartSpec[], aff: Record<string, number>, keys: Map<string, number>, x0: number, top: number): ViewOut {
  const out: Prim[] = [];
  const callouts: (Callout & { dy?: number })[] = [];
  const outdoor = view.mount === "outdoor";
  const hatched = outdoor || view.wall === "hatched";
  const devices = parts.filter((p) => !p.art);
  const boxes = parts.filter((p) => p.art === "backBox" || p.art === "weatherBox");
  const lowest = Math.min(...[...devices, ...boxes].map((p) => (aff[p.id] ?? 0) - p.size.h / 2));
  const topIn = ctx.ceilingIn + ABOVE;
  const botIn = lowest - BELOW;
  const S = Math.min(MAX_S, MAX_H / (topIn - botIn));
  const T = Math.min(pt(14), Math.max(pt(8), 4.5 * S));
  const deep = Math.max(4, ...devices.map((p) => p.size.d + (outdoor ? 3 : 0))) * S;
  const wallX = x0 + pt(70) + deep;
  const y0 = top + pt(16);
  const yAt = (inches: number) => y0 + (topIn - inches) * S;
  const yBot = yAt(botIn);
  const ceilY = yAt(ctx.ceilingIn);
  out.push({ t: "text", x: wallX, y: top + pt(8), s: view.caption, size: TEXT.body, anchor: "middle", bold: true, tag: `view:${view.mount}` });
  // The wall in section, cropped top and bottom.
  if (hatched) {
    out.push({ t: "line", x1: wallX, y1: y0, x2: wallX, y2: yBot, w: WEIGHT.box, tag: "wall" }, { t: "line", x1: wallX + T, y1: y0, x2: wallX + T, y2: yBot, w: WEIGHT.box, tag: "wall" });
    for (let y = y0 + pt(1); y + T < yBot; y += pt(3)) out.push({ t: "line", x1: wallX, y1: y + T, x2: wallX + T, y2: y, w: WEIGHT.thin, tag: "hatch" });
    out.push({ t: "text", x: wallX + T / 2, y: yBot + pt(7), s: outdoor ? "Exterior Wall" : "Wall", size: TEXT.body, anchor: "middle", italic: true, tag: "wallLabel" });
  } else {
    out.push({ t: "rect", x: wallX, y: y0, w: T, h: yBot - y0, sw: WEIGHT.thin, fill: GRAY, tag: "wall" });
    out.push({ t: "text", x: wallX + T / 2 + pt(1.8), y: yBot - pt(2), s: "Wall", size: TEXT.body, rot: -90, ...bi, tag: "wallLabel" });
  }
  // The finished ceiling dies into the wall face (N2), named under the board.
  if (!outdoor) {
    const board = Math.max(0.625 * S, pt(2.5));
    out.push({ t: "rect", x: x0, y: ceilY - board, w: wallX - x0, h: board, sw: WEIGHT.thin, fill: GRAY, tag: "ceiling" });
    out.push({ t: "text", x: x0, y: ceilY + pt(7), s: "Finished Ceiling", size: TEXT.body, ...bi, tag: "ceilingLabel" });
  }
  // Boxes in the wall (indoors) or on its face (outdoors), conduit from each box up to the next and from the top one to above the ceiling.
  const sorted = [...boxes].sort((a, b) => (aff[a.id] ?? 0) - (aff[b.id] ?? 0));
  sorted.forEach((b, i) => {
    const h = b.size.h * S;
    const d = b.size.d * S;
    const y = yAt(aff[b.id] ?? 0) - h / 2;
    const bx = outdoor ? wallX - d : wallX;
    out.push({ t: "rect", x: bx, y, w: d, h, sw: WEIGHT.box, fill: "#fff", tag: `box:${b.id}` });
    callouts.push({ lines: [b.label], target: [bx + d, y + h * 0.75], side: 1, end: "arrow", what: b.id });
    const next = sorted[i + 1];
    const yEnd = next ? yAt(aff[next.id] ?? 0) + (next.size.h * S) / 2 : outdoor ? y0 + pt(6) : ceilY - 5 * S - pt(4);
    const xc = outdoor ? wallX - 0.6 * S : wallX + Math.min(d, T) * 0.5;
    const half = Math.max(0.5 * S, pt(1.2));
    for (const o of [-half, half]) out.push({ t: "line", x1: xc + o, y1: y, x2: xc + o, y2: yEnd, w: WEIGHT.thin, tag: "conduit" });
    if (!next) {
      const conduitWords = outdoor ? ["3/4\" Conduit, wet location", "fittings, into the building"] : ["3/4\" Conduit to", "above finished ceiling"];
      callouts.push({ lines: conduitWords, target: [xc + half, (y + Math.max(yEnd, ceilY)) / 2], side: 1, end: "arrow" });
      if (outdoor) out.push({ t: "line", x1: xc - half, y1: yEnd, x2: wallX + T + pt(6), y2: yEnd, w: WEIGHT.thin, tag: "conduit" }, { t: "line", x1: xc + half, y1: yEnd + 2 * half, x2: wallX + T + pt(6), y2: yEnd + 2 * half, w: WEIGHT.thin, tag: "conduit" });
      else {
        // The field cable comes out of the conduit and over to its J-hooks.
        const cyTop = yEnd - pt(8);
        out.push({ t: "path", segs: [["M", xc, yEnd], ["C", xc, cyTop, xc - pt(12), cyTop + pt(4), xc - pt(26), cyTop]], w: WEIGHT.box, tag: "fieldCable" });
        callouts.push({ lines: ctx.cableCallout ?? [], target: [xc, yEnd - pt(3)], side: 1, end: "tap", dy: -pt(6) });
      }
    } else callouts.push({ lines: ["3/4\" Conduit"], target: [xc + half, (y + yEnd) / 2], side: 1, end: "arrow" });
  });
  const face = outdoor ? wallX - (boxes[0]?.size.d ?? 0) * S : wallX;
  devices.forEach((p) => {
    const y = yAt(aff[p.id] ?? 0);
    out.push(...partSide(p, face, y, S));
    if (p.terminals.some((t) => t.jack === "rj45")) {
      // PoE: telecom outlet in the box, patch cord out to the device (N2).
      callouts.push({ lines: ["Telecom Outlet"], target: [wallX + pt(1), y - pt(3)], side: 1, end: "arrow" });
      callouts.push({ lines: ["CAT6 Patch Cord"], target: [wallX - pt(1), y + pt(3)], side: 1, end: "tap" });
      out.push({ t: "line", x1: wallX + pt(1), y1: y - pt(5), x2: wallX + pt(1), y2: y - pt(1), w: WEIGHT.box, tag: "telecomOutlet" });
    }
    if (outdoor && p.kind === "horn") {
      // The TCSPT1 cover on the horn's terminals, against the weatherproof box; the conduit lands on it through the box.
      const cy = y + p.size.h * S * 0.3;
      out.push({ t: "rect", x: face - 1.5 * S, y: cy - 1.5 * S, w: 1.5 * S, h: 3 * S, sw: WEIGHT.box, fill: "#fff", tag: "terminalCover" });
      callouts.push({ lines: ["Bogen TCSPT1", "Terminal Cover"], target: [face - 0.75 * S, cy + 1.5 * S], side: -1, end: "arrow", dy: pt(16) });
    }
    const k = keys.get(p.id);
    if (k) out.push(...(p.size.h * S < pt(12) ? keyAt(face - p.size.d * S, y, k, -pt(8), -pt(7)) : keyAt(face - (p.size.d * S) / 2, y, k)));
  });
  // Words in one column right of the wall, spaced as N2 spaces them.
  const art = bounds(out);
  out.push(...stackCallouts(callouts.filter((c) => c.side > 0), Math.max(art.x + art.w, wallX + T) + pt(22)));
  out.push(...stackCallouts(callouts.filter((c) => c.side < 0), art.x - pt(10)));
  const all = inkBounds(out);
  const dx = Math.max(0, x0 - all.x);
  return { prims: dx ? shift(out, dx, 0) : out, w: all.x + all.w - x0 + dx + pt(4), h: all.y + all.h - top + pt(4) };
}
