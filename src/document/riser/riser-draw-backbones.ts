import { closetLabel, sameBuilding, type Backbone } from "../closets.ts";
import type { BuildingPage, DrawInput, Placed } from "./riser-draw.ts";
import { bottomEdgeU, pageOfFloor, TOP_EDGE_U } from "./riser-draw-links.ts";
import { U } from "./riser-geom.ts";
import { line, roundedPath, text, type RiserItem, type RiserTrace } from "./riser-items.ts";
import { buildingName } from "./riser-pages.ts";
import { addCables, cableCountText, floorName } from "./riser-words.ts";

/**
 * Backbone cables between closets (IDF to MDF fiber), drawn as Schneider
 * draws a riser trunk: one shared lane per column, just right of the boxes,
 * where no other box sits. Each closet steps into the lane once, and its tick
 * counts every backbone cable it sends: "(1) N1" at an IDF, "(6) N1" at the
 * MDF. Between columns the lanes meet at the foot of the lower band, under
 * every box. A lane that goes on to another Sheet says where, once per edge.
 */

export function backboneText(backbone: Backbone, input: Pick<DrawInput, "cableTypes">): string {
  return backbone.cables.length > 0 ? cableCountText(backbone.cables, input.cableTypes) : "Cable not set";
}

type Lane = { x: number; ys: number[]; top: string[]; bottom: string[]; ids: Set<string> };
export type EdgeNote = { readonly x: number; readonly top: boolean; readonly lines: readonly string[] };

const LANE_GAP = 12;

export function drawBackbones(input: DrawInput, page: BuildingPage, placed: Placed): { items: RiserItem[]; notes: EdgeNote[] } {
  const { u, model } = input;
  const out: RiserItem[] = [];
  const high = Math.max(...placed.floors);
  const low = Math.min(...placed.floors);
  const byId = new Map(model.closets.map((info) => [info.closet.id, info.closet]));
  const lanes = new Map<number, Lane>();
  const laneOf = (col: number): Lane => {
    const geom = page.columns[col]!;
    const lane = lanes.get(col) ?? { x: geom.boxX + geom.boxW + LANE_GAP, ys: [], top: [], bottom: [], ids: new Set() };
    lanes.set(col, lane);
    return lane;
  };
  const stubs = new Map<string, { backbones: Backbone[] }>();
  const bridges = new Set<string>();
  const continuation = (floor: number): string[] => {
    const at = pageOfFloor(input.pages, page.building, floor);
    return at >= 0 ? [`To ${floorName(floor)}`, `(See ${input.numbers[at]}`, "for Continuation)"] : [`To ${floorName(floor)}`];
  };
  for (const backbone of model.backbones) {
    const a = byId.get(backbone.fromClosetId);
    const b = byId.get(backbone.toClosetId);
    if (!a || !b) continue;
    const ends = [a, b].filter((closet) => sameBuilding(closet.building, page.building));
    if (ends.length === 0) continue;
    const boxes = [a, b].map((closet) => placed.boxes.get(closet.id));
    // Neither end here: draw it only when it runs through this Sheet's floors.
    if (!boxes[0] && !boxes[1] && !(ends.length === 2 && Math.max(a.buildingFloor, b.buildingFloor) > high && Math.min(a.buildingFloor, b.buildingFloor) < low)) continue;
    const col = page.columnOf.get((boxes[0] ? a : b).id) ?? 0;
    const lane = laneOf(boxes[0]?.col ?? boxes[1]?.col ?? col);
    lane.ids.add(backbone.id);
    [a, b].forEach((closet, index) => {
      const box = boxes[index];
      if (box) {
        const stub = stubs.get(closet.id) ?? { backbones: [] };
        stub.backbones.push(backbone);
        stubs.set(closet.id, stub);
        return;
      }
      if (!sameBuilding(closet.building, page.building)) {
        const at = pageOfFloor(input.pages, closet.building, closet.buildingFloor);
        lane.top.push(`To ${closetLabel(closet)}, ${floorName(closet.buildingFloor)}, ${buildingName(closet.building)}${at >= 0 ? ` (See ${input.numbers[at]})` : ""}`);
      } else if (closet.buildingFloor > high) lane.top.push(...continuation(high + 1));
      else if (closet.buildingFloor < low) lane.bottom.push(...continuation(low - 1));
    });
    const [pa, pb] = boxes;
    if (pa && pb && pa.col !== pb.col) {
      const key = [pa.col, pb.col].sort().join("|");
      const foot = placed.bands.get(Math.min(a.buildingFloor, b.buildingFloor))!.bottom - 2.5;
      const la = laneOf(pa.col);
      const lb = laneOf(pb.col);
      la.ys.push(foot);
      lb.ys.push(foot);
      lb.ids.add(backbone.id);
      if (!bridges.has(key)) out.push(line(u.x(la.x), u.x(foot), u.x(lb.x), u.x(foot), u.pt(U.lineW), { kind: "backbone", id: backbone.id }));
      bridges.add(key);
    }
  }
  for (const [closetId, stub] of stubs) {
    const box = placed.boxes.get(closetId)!;
    const lane = laneOf(box.col);
    const y = box.y + box.h - 8;
    lane.ys.push(y);
    const trace: RiserTrace = { kind: "backbone", id: stub.backbones[0]!.id };
    out.push(line(u.x(box.x + box.w), u.x(y), u.x(lane.x), u.x(y), u.pt(U.lineW), trace));
    const cables = stub.backbones.reduce((sum, backbone) => addCables(sum, backbone.cables), [] as Backbone["cables"][number][]);
    const words = cables.length > 0 ? cableCountText(cables, input.cableTypes) : "Cable not set";
    const tx = box.x + box.w + LANE_GAP / 2;
    out.push({ kind: "tick", cx: u.x(tx), cy: u.x(y), rx: u.x(U.tickRx), ry: u.x(U.tickRy), widthPt: u.pt(U.lineW), trace });
    out.push(roundedPath([[u.x(tx), u.x(y + U.tickRy)], [u.x(tx + U.hookUp), u.x(y + U.tickRy + U.hookUp)], [u.x(tx + U.hookUp + U.hookOver), u.x(y + U.tickRy + U.hookUp)]], 0, u.pt(U.lineW), trace));
    out.push(text(u.x(tx + U.codeGap), u.x(y + U.tickRy + U.hookUp + 1.8), words, { size: u.pt(U.textPt), trace, bold: cables.length === 0 }));
  }
  const notes: EdgeNote[] = [];
  const edgeBottom = bottomEdgeU(placed);
  for (const lane of lanes.values()) {
    const ys = [...lane.ys, ...(lane.top.length ? [TOP_EDGE_U] : []), ...(lane.bottom.length ? [edgeBottom] : [])];
    const trace: RiserTrace = { kind: "backbone", id: [...lane.ids][0]! };
    if (ys.length > 1) out.push(line(u.x(lane.x), u.x(Math.min(...ys)), u.x(lane.x), u.x(Math.max(...ys)), u.pt(U.lineW), trace));
    if (lane.top.length) notes.push({ x: lane.x, top: true, lines: [...new Set(lane.top)] });
    if (lane.bottom.length) notes.push({ x: lane.x, top: false, lines: [...new Set(lane.bottom)] });
  }
  return { items: out, notes };
}
