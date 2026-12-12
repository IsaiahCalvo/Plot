import { TEXT, WEIGHT, pt, type Prim } from "./geometry.ts";
import { placeSymbol } from "./symbols/index.ts";
import { floorDim, dimWordsW, type ViewOut } from "./av-view-parts.ts";
import type { Callout } from "./camera-callouts.ts";
import { caption, finish, keysFor, rect } from "./net-draw.ts";
import type { NetContext, NetView, PartSpec } from "./types.ts";

/**
 * A wall data outlet: the front view of the wall with the faceplate at its
 * height (1:24, center dimensioned from the floor, as SE-011 K2A's front
 * view), and beside it an enlarged section through the wall at the outlet
 * (1:4): the 4 in square box in the stud cavity, the single-gang mud ring
 * through the board, the faceplate and its jacks, the conduit up to above
 * the ceiling with the horizontal cables, and the patch cord out to the user's
 * device.
 */

const F = 1 / 24;
const E = 1 / 4;
type C = Callout & { dy?: number; knee?: number };

export function netWall(view: NetView, ctx: NetContext, parts: PartSpec[], aff: Record<string, number>, keys: Map<string, number>, x0: number, top: number, cord = "CAT6 Patch Cord", device?: PartSpec): ViewOut {
  const out: Prim[] = [];
  const callouts: C[] = [];
  const keyed: { id: string; x: number; y: number; dx?: number; dy?: number }[] = [];
  const plate = parts.find((p) => p.id === "FP");
  const jack = parts.find((p) => p.id === "JK1");
  const boxP = parts.find((p) => p.kind === "junctionBox");
  const ring = parts.find((p) => p.id === "MR");
  const jacks = parts.filter((p) => /^JK\d+$/.test(p.id)).length || 1;
  const h = (plate && aff[plate.id]) ?? 18;

  // Front view: 30 in of wall, floor to 54 in.
  const fx = x0 + dimWordsW(h) + pt(12);
  const fw = 30 * F;
  const floorY = top + pt(24) + 54 * F;
  out.push(caption(fx + fw / 2, top + pt(8), "Front View", "view:front"));
  out.push({ t: "line", x1: fx - pt(6), y1: floorY, x2: fx + fw + pt(6), y2: floorY, w: WEIGHT.box, tag: "floor" });
  for (let k = 0; k < 9; k++) out.push({ t: "line", x1: fx - pt(4) + k * pt(4.5), y1: floorY + pt(4.5), x2: fx + k * pt(4.5), y2: floorY, w: WEIGHT.thin, tag: "hatch" });
  out.push({ t: "text", x: fx + pt(2), y: floorY - pt(2.5), s: "Floor", size: TEXT.body, bold: true, italic: true });
  const pcx = fx + fw / 2;
  const pcy = floorY - h * F;
  const art = plate?.art ?? `netPlate${jacks >= 4 ? 4 : jacks === 1 ? 1 : 2}`;
  out.push(...placeSymbol(art, pcx - (2.78 / 2) * F, pcy - (4.54 / 2) * F, { scale: F, tag: "plateFront" }));
  out.push(...floorDim(fx - pt(8), pcx - (2.78 / 2) * F, pcy, floorY, h));
  if (plate) keyed.push({ id: plate.id, x: pcx + (2.78 / 2) * F, y: pcy, dx: pt(12), dy: -pt(8) });

  // Enlarged section through the wall: the room on the left, the cavity on the right.
  const sx = fx + fw + pt(60);
  const wallX = sx + 3 * E; // room face of the board
  const yTop = top + pt(24);
  const yBot = yTop + 13 * E;
  const cy = yTop + 7 * E;
  out.push(caption(wallX + 1.5 * E, top + pt(8), "Section at Outlet", "view:section"));
  const boardT = 0.625 * E;
  const studD = 3.625 * E;
  // Board each side of the stud cavity, cut for the ring on the room side.
  const ringH = 4 * E;
  out.push(rect(wallX, yTop, boardT, cy - ringH / 2 - yTop, "gypsum", WEIGHT.thin, "#f2f2f2"));
  out.push(rect(wallX, cy + ringH / 2, boardT, yBot - cy - ringH / 2, "gypsum", WEIGHT.thin, "#f2f2f2"));
  out.push(rect(wallX + boardT + studD, yTop, boardT, yBot - yTop, "gypsum", WEIGHT.thin, "#f2f2f2"));
  // Box behind the board, mud ring through it, plate on the ring, jacks through the plate.
  const bx = wallX + boardT;
  const bh = 4 * E;
  out.push(rect(bx, cy - bh / 2, 2.125 * E, bh, "outletBox", WEIGHT.box));
  out.push(rect(wallX, cy - 1.9 * E, boardT, 3.8 * E, "mudRing", WEIGHT.thin));
  const ph = 4.54 * E;
  out.push(rect(wallX - 0.2 * E, cy - ph / 2, 0.2 * E, ph, "faceplate", WEIGHT.box));
  const rows = Math.max(1, Math.ceil(jacks / 2));
  const jy = (k: number) => cy - ((rows - 1) / 2) * 1.1 * E + k * 1.1 * E;
  for (let k = 0; k < rows; k++) out.push(rect(wallX - 0.45 * E, jy(k) - 0.33 * E, 1.3 * E, 0.66 * E, "jack", WEIGHT.thin));
  // Conduit up from the box top to above the ceiling, the horizontal cables in it.
  const cx = bx + 1.06 * E;
  out.push({ t: "line", x1: cx - 0.45 * E, y1: cy - bh / 2, x2: cx - 0.45 * E, y2: yTop, w: WEIGHT.thin, tag: "conduit" });
  out.push({ t: "line", x1: cx + 0.45 * E, y1: cy - bh / 2, x2: cx + 0.45 * E, y2: yTop, w: WEIGHT.thin, tag: "conduit" });
  out.push({ t: "line", x1: cx, y1: cy - bh / 2 + 0.3 * E, x2: cx, y2: yTop, w: WEIGHT.cable, tag: "fieldCable" });
  callouts.push({ lines: ["3/4\" Conduit to above", "Accessible Ceiling"], target: [cx + 0.45 * E, yTop + 1.2 * E], side: 1, end: "arrow", dy: -pt(4) });
  if (ctx.cableCallout) callouts.push({ lines: ctx.cableCallout, target: [cx, yTop + 2.4 * E], side: 1, end: "tap", dy: pt(8) });
  // Patch cord from the lowest jack out into the room and down.
  const j0: [number, number] = [wallX - 0.45 * E, jy(rows - 1)];
  out.push({ t: "path", segs: [["M", ...j0], ["C", j0[0] - 1.5 * E, j0[1], j0[0] - 1.6 * E, j0[1] + 1.2 * E, j0[0] - 1.6 * E, yBot]], w: WEIGHT.thin, tag: "patchCord" });
  // The device the cord feeds: the user's (by others), or one EDC furnishes and keys (J5's VX52 viewing station).
  // The device is a remote part, left out of the drawn parts: J5's VX52 read "User Device (by others)".
  const dev = device ?? parts.find((p) => p.id === "DEV");
  const devWords = dev && !dev.byOthers ? `to ${dev.label}` : "to User Device (by others)";
  callouts.push({ lines: [cord, devWords], target: [j0[0] - 1.58 * E, cy + 3.6 * E], side: -1, end: "tap", dy: pt(4) });
  if (jack) keyed.push({ id: jack.id, x: wallX - 0.45 * E, y: jy(0) - 0.33 * E, dx: -pt(14), dy: -pt(10) });
  if (plate) keyed.push({ id: plate.id, x: wallX - 0.2 * E, y: cy - ph / 2 + 0.2 * E, dx: -pt(14), dy: -pt(8) });
  if (boxP) keyed.push({ id: boxP.id, x: bx + 2.125 * E, y: cy + bh / 2 - 0.3 * E, dx: pt(18), dy: pt(4) });
  if (ring) keyed.push({ id: ring.id, x: wallX + boardT / 2, y: cy + 1.9 * E, dx: pt(10), dy: pt(16) });
  out.push({ t: "text", x: wallX + boardT + studD / 2, y: yBot + pt(8), s: "Stud Wall", size: TEXT.body, anchor: "middle", bold: true, italic: true });
  out.push(...keysFor(keyed, keys));
  return finish(out, callouts, x0, wallX - 3.4 * E, wallX + boardT * 2 + studD + pt(10), 0, Math.max(floorY + pt(12), yBot + pt(12)) - top);
}
