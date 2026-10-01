import { TEXT, WEIGHT, bounds, pt, type Prim } from "./geometry.ts";
import { placeCallouts, type Callout } from "./camera-callouts.ts";
import { dimWordsW, floorDim, keyAt, partSide, type ViewOut } from "./av-view-parts.ts";
import type { AvContext, AvView, PartSpec } from "./types.ts";

/**
 * Wall views for AV parts, drawn as SE-011 draws its wall devices (SEC-M01
 * M2 and M3, SEC-O01 N2): the wall in section, the box in the wall with its
 * conduit to above the finished ceiling, the device standing off the wall
 * face, a key bubble on the device only, and words on leaders for the box,
 * conduit, outlet and cable. The floor is drawn so each device carries one
 * floor-to-centre dimension, its height written beside the line. Outdoors the
 * wall is an exterior wall to finished grade; the conduit runs on its face
 * into the terminal cover and goes into the building through the wall.
 */

/** Paper inches per real inch: 1:40. */
export const AV_WALL = 1 / 40;
const S = AV_WALL;
/** Wall shown above the ceiling line, inches. */
const ABOVE = 14;
const WALL_T = 5;
const DIM_STEP = pt(22);
const bi = { bold: true, italic: true } as const;

export function wallView(view: AvView, ctx: AvContext, parts: PartSpec[], aff: Record<string, number>, keys: Map<string, number>, x0: number, top: number): ViewOut {
  const out: Prim[] = [];
  const callouts: Callout[] = [];
  const outdoor = view.mount === "outdoor";
  const devices = parts.filter((p) => !p.art);
  const boxes = parts.filter((p) => p.art === "backBox" || p.art === "weatherBox");
  // The lowest device dimensions closest to the wall, so a taller one's words never sit on a lower one's extension line.
  const dims = devices.filter((p) => p.dimension).sort((a, b) => (aff[a.id] ?? 0) - (aff[b.id] ?? 0));
  const deep = Math.max(4, ...devices.map((p) => p.size.d + (outdoor ? 3 : 0))) * S;
  const words = Math.max(0, ...dims.map((p) => dimWordsW(aff[p.id] ?? 0)));
  const wallX = x0 + words + pt(14) + dims.length * DIM_STEP + deep;
  const y0 = top + pt(16);
  const floorY = y0 + (ctx.ceilingIn + ABOVE) * S;
  const yAt = (inches: number) => floorY - inches * S;
  const ceilY = yAt(ctx.ceilingIn);
  const T = WALL_T * S;
  const roomL = x0;
  out.push({ t: "text", x: wallX, y: top + pt(8), s: view.caption, size: TEXT.body, anchor: "middle", bold: true, tag: `view:${view.mount}` });
  // The wall in section: plain faces indoors, hatched masonry outdoors.
  out.push({ t: "line", x1: wallX, y1: y0, x2: wallX, y2: floorY, w: WEIGHT.box, tag: "wall" }, { t: "line", x1: wallX + T, y1: y0, x2: wallX + T, y2: floorY, w: WEIGHT.box, tag: "wall" });
  if (outdoor) for (let y = y0 + pt(4); y < floorY - pt(44); y += pt(5)) out.push({ t: "line", x1: wallX, y1: y + T, x2: wallX + T, y2: y, w: WEIGHT.thin, tag: "hatch" });
  out.push({ t: "text", x: wallX + T / 2 + pt(1.8), y: floorY - pt(3), s: outdoor ? "Exterior Wall" : "Wall", size: TEXT.body, rot: -90, ...bi, tag: "wallLabel" });
  out.push({ t: "line", x1: roomL, y1: floorY, x2: wallX, y2: floorY, w: WEIGHT.frame, tag: "floor" });
  out.push({ t: "text", x: roomL, y: floorY + pt(7), s: outdoor ? "Finished Grade" : "Finished Floor", size: TEXT.body, ...bi, tag: "floorLabel" });
  if (!outdoor) {
    out.push({ t: "rect", x: roomL, y: ceilY - 0.625 * S, w: wallX - roomL, h: 0.625 * S, sw: WEIGHT.thin, fill: "#f2f2f2", tag: "ceiling" });
    out.push({ t: "text", x: roomL, y: ceilY - 0.625 * S - pt(2.5), s: "Finished Ceiling", size: TEXT.body, ...bi, tag: "ceilingLabel" });
  }
  // Boxes in the wall (indoors) or on its face (outdoors), conduit from each box up to the next and from the top one to above the ceiling.
  const sorted = [...boxes].sort((a, b) => (aff[a.id] ?? 0) - (aff[b.id] ?? 0));
  const cx = wallX + (outdoor ? -0.5 * S : T / 2);
  sorted.forEach((b, i) => {
    const h = b.size.h * S;
    const d = b.size.d * S;
    const y = yAt(aff[b.id] ?? 0) - h / 2;
    const bx = outdoor ? wallX - d : wallX;
    out.push({ t: "rect", x: bx, y, w: d, h, sw: WEIGHT.box, fill: "#fff", tag: `box:${b.id}` });
    callouts.push({ lines: [b.label], target: [bx + d, y + h * 0.7], side: 1, end: "arrow", what: b.id });
    const next = sorted[i + 1];
    const yEnd = next ? yAt(aff[next.id] ?? 0) + (next.size.h * S) / 2 : outdoor ? y0 + pt(6) : ceilY - 6 * S;
    const xc = outdoor ? wallX - 0.6 * S : wallX + d * 0.5;
    for (const o of [-0.5, 0.5]) out.push({ t: "line", x1: xc + o * S, y1: y, x2: xc + o * S, y2: yEnd, w: WEIGHT.thin, tag: "conduit" });
    if (!next) {
      const conduitWords = outdoor ? ["3/4\" Conduit, wet location", "fittings, into the building"] : ["3/4\" Conduit to", "above finished ceiling"];
      callouts.push({ lines: conduitWords, target: [xc + 0.5 * S, (y + yEnd) / 2], side: 1, end: "arrow" });
      if (outdoor) out.push({ t: "line", x1: xc - 0.5 * S, y1: yEnd, x2: wallX + T + 2 * S, y2: yEnd, w: WEIGHT.thin, tag: "conduit" }, { t: "line", x1: xc + 0.5 * S, y1: yEnd + 1 * S, x2: wallX + T + 2 * S, y2: yEnd + 1 * S, w: WEIGHT.thin, tag: "conduit" });
      else {
        const cyTop = yEnd - 4 * S;
        out.push({ t: "path", segs: [["M", xc, yEnd], ["C", xc, cyTop, xc - 6 * S, cyTop + 2 * S, xc - 12 * S, cyTop]], w: WEIGHT.box, tag: "fieldCable" });
        callouts.push({ lines: ctx.cableCallout ?? [], target: [xc - 3.2 * S, cyTop + 1.1 * S], side: 1, end: "tap" });
      }
    } else callouts.push({ lines: ["3/4\" Conduit"], target: [xc + 0.5 * S, (y + yEnd) / 2], side: 1, end: "arrow" });
  });
  devices.forEach((p) => {
    const y = yAt(aff[p.id] ?? 0);
    const face = outdoor ? wallX - (boxes[0]?.size.d ?? 0) * S : wallX;
    out.push(...partSide(p, face, y, S));
    if (p.terminals.some((t) => t.jack)) {
      // PoE: telecom outlet in the box, patch cord out to the device (N2).
      callouts.push({ lines: ["Telecom Outlet"], target: [wallX + 0.4 * S, y - 0.8 * S], side: 1, end: "arrow" });
      callouts.push({ lines: ["CAT6 Patch Cord"], target: [wallX - 0.2 * S, y + 0.6 * S], side: 1, end: "tap" });
    }
    if (outdoor && p.kind === "horn") {
      // The TCSPT1 cover on the horn's terminals, against the weatherproof box; the conduit lands on it through the box.
      const cy = y + p.size.h * S * 0.3;
      out.push({ t: "rect", x: face - 1.5 * S, y: cy - 1.5 * S, w: 1.5 * S, h: 3 * S, sw: WEIGHT.box, fill: "#fff", tag: "terminalCover" });
      callouts.push({ lines: ["Bogen TCSPT1 Terminal Cover"], target: [face - 0.75 * S, cy + 1.5 * S], side: 1, end: "arrow" });
    }
  });
  dims.forEach((p, i) => {
    const at = aff[p.id] ?? 0;
    const face = outdoor ? wallX - (boxes[0]?.size.d ?? 0) * S : wallX;
    const dx = wallX - deep - pt(10) - i * DIM_STEP;
    out.push(...floorDim(dx, face - p.size.d * S, yAt(at), floorY, at));
  });
  for (const p of devices) {
    const k = keys.get(p.id);
    if (!k) continue;
    const face = outdoor ? wallX - (boxes[0]?.size.d ?? 0) * S : wallX;
    const y = yAt(aff[p.id] ?? 0);
    const small = p.size.h * S < pt(8) || p.size.d * S < pt(7);
    out.push(...(small ? keyAt(face - p.size.d * S, y, k, -pt(7), -pt(6)) : keyAt(face - (p.size.d * S) / 2, y, k)));
  }
  const art = bounds(out);
  out.push(...placeCallouts(out, { ...art, x: wallX - deep, w: T + deep + pt(2) }, callouts, { top: y0, bottom: floorY - pt(4) }));
  const all = bounds(out);
  return { prims: out, w: all.x + all.w - x0 + pt(4), h: floorY + pt(10) - top };
}

