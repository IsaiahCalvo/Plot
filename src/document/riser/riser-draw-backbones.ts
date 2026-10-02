import { closetLabel, sameBuilding, type Backbone, type Closet } from "../closets.ts";
import { cableRun, RISER_SMALL_PT, text, type RiserItem } from "./riser-items.ts";
import { closetSlots } from "./riser-bands.ts";
import { bottomEdge, pageOfFloor, topEdge, type Placed } from "./riser-draw-links.ts";
import type { DrawInput } from "./riser-draw.ts";
import { buildingName, type RiserPage } from "./riser-pages.ts";
import { cableCountText, floorName } from "./riser-words.ts";

/**
 * Backbone cables on a building Sheet. Each runs in a lane in the gap
 * between Closet slots: out of the Closet's side, along the lane, into the
 * other Closet's side. An end on another Sheet, or in another building,
 * stops at the Sheet's edge with a note saying where it goes.
 */

type End = { readonly closet: Closet; readonly x?: number; readonly y: number; readonly here: boolean };

export function backboneText(backbone: Backbone, input: Pick<DrawInput, "cableTypes">): string {
  return backbone.cables.length > 0 ? cableCountText(backbone.cables, input.cableTypes) : "Cable not set";
}

export function drawBackbones(input: DrawInput, page: Extract<RiserPage, { kind: "building" }>, placed: Placed): { items: RiserItem[]; codes: Set<string> } {
  const { model, g, h } = input;
  const out: RiserItem[] = [];
  const codes = new Set<string>();
  const slots = closetSlots(model, page.building);
  const high = Math.max(...placed.floors);
  const lanes = [0, 0];
  const byId = new Map(model.closets.map((info) => [info.closet.id, info.closet]));
  for (const backbone of model.backbones) {
    const a = byId.get(backbone.fromClosetId);
    const b = byId.get(backbone.toClosetId);
    if (!a || !b) continue;
    const inA = sameBuilding(a.building, page.building);
    const inB = sameBuilding(b.building, page.building);
    if (!inA && !inB) continue;
    const spotA = placed.closets.get(a.id);
    const spotB = placed.closets.get(b.id);
    const edgeY = (closet: Closet, inBuilding: boolean): number => (!inBuilding || closet.buildingFloor > high ? topEdge() : bottomEdge(h));
    // A run through this Sheet with neither end on it: only when it crosses its floors.
    if (!spotA && !spotB) {
      if (!inA || !inB || edgeY(a, true) === edgeY(b, true)) continue;
    }
    const slotA = slots.get(a.id);
    const slotB = slots.get(b.id);
    const pair = [slotA, slotB].filter((slot): slot is 0 | 1 | 2 => slot !== undefined);
    const gap = pair.length === 2 && pair[0] !== pair[1] ? (Math.min(...pair) === 1 ? 1 : 0) : (pair[0] ?? 0) === 0 ? 0 : 1;
    const gapStart = g.slotX[gap as 0 | 1] + g.boxW;
    const k = lanes[gap]!++;
    const laneX = gapStart + 0.18 + (k % 4) * 0.18;
    const end = (closet: Closet, spot: typeof spotA, inBuilding: boolean): End => {
      if (!spot) return { closet, y: edgeY(closet, inBuilding), here: false };
      const x = laneX > spot.x + spot.w / 2 ? spot.x + spot.w : spot.x;
      return { closet, x, y: spot.y + spot.h - 0.1 - (k % 3) * 0.08, here: true };
    };
    const ea = end(a, spotA, inA);
    const eb = end(b, spotB, inB);
    const [first, second] = ea.here ? [ea, eb] : [eb, ea];
    const points: [number, number][] = [];
    if (first.here) points.push([first.x!, first.y]);
    points.push([laneX, first.y], [laneX, second.y]);
    if (second.here) points.push([second.x!, second.y]);
    const trace = { kind: "backbone", id: backbone.id } as const;
    const label = backboneText(backbone, input);
    out.push(...cableRun(points, label, trace, "start"));
    backbone.cables.forEach((item) => codes.add(item.cableTypeId));
    for (const far of [ea, eb]) {
      if (far.here) continue;
      const building = sameBuilding(far.closet.building, page.building) ? "" : `, ${buildingName(far.closet.building)}`;
      const at = pageOfFloor(input.pages, far.closet.building, far.closet.buildingFloor);
      const see = at >= 0 ? ` (See ${input.numbers[at]})` : "";
      const y = far.y === topEdge() ? far.y + 0.38 + (k % 3) * 0.16 : far.y - 0.1 - (k % 3) * 0.16;
      out.push(text(laneX + 0.08, y, `To ${closetLabel(far.closet)}, ${floorName(far.closet.buildingFloor)}${building}${see}`, { size: RISER_SMALL_PT, trace }));
    }
  }
  return { items: out, codes };
}
