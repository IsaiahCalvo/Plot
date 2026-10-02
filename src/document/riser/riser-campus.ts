import { closetLabel, sameBuilding } from "../closets.ts";
import { backboneText } from "./riser-draw-backbones.ts";
import type { DrawInput } from "./riser-draw.ts";
import { pageOfFloor } from "./riser-draw-links.ts";
import { cableRun, line, RISER_SMALL_PT, text, type RiserItem } from "./riser-items.ts";
import { legendItems } from "./riser-legend.ts";
import { buildingName, HEADER_IN } from "./riser-pages.ts";
import { floorName } from "./riser-words.ts";

/**
 * The campus Sheet: each building a dashed column with its Closets stacked
 * by floor, and every backbone cable between them. Runs between buildings go
 * down to a bus under the buildings and across, so no line crosses a
 * building it does not serve.
 */

const BOX_H = 0.62;
const BOX_GAP = 0.3;

export function drawCampusPage(input: DrawInput): RiserItem[] {
  const { model, g } = input;
  const out: RiserItem[] = [line(0, HEADER_IN, g.w, HEADER_IN)];
  const buildings = model.buildings;
  const n = buildings.length;
  const colW = Math.min(7, (g.w - 0.8 - (n - 1) * 0.6) / n);
  const startX = (g.w - (n * colW + (n - 1) * 0.6)) / 2;
  const spots = new Map<string, { x: number; y: number; w: number; building: number }>();
  let bottom = 0;
  buildings.forEach((building, index) => {
    const x = startX + index * (colW + 0.6);
    const closets = model.closets.filter((info) => sameBuilding(info.closet.building, building.name)).sort((a, b) => b.closet.buildingFloor - a.closet.buildingFloor);
    const top = HEADER_IN + 0.5;
    const h = 0.6 + closets.length * (BOX_H + BOX_GAP);
    out.push({ kind: "box", x, y: top, w: colW, h, dashed: true });
    const at = pageOfFloor(input.pages, building.name, building.floors[building.floors.length - 1] ?? 1);
    out.push(text(x + 0.2, top + 0.32, `${buildingName(building.name)}${at >= 0 ? ` (See ${input.numbers[at]})` : ""}`, { bold: true, size: 11 }));
    closets.forEach((info, row) => {
      const y = top + 0.6 + row * (BOX_H + BOX_GAP);
      const w = colW - 1.5;
      const trace = { kind: "closet", id: info.closet.id } as const;
      out.push({ kind: "box", x: x + 0.25, y, w, h: BOX_H, dashed: false, trace });
      out.push(text(x + 0.37, y + 0.25, `${closetLabel(info.closet)}${info.main ? " · Main" : ""}`, { bold: true, size: 8.5, trace }));
      out.push(text(x + 0.37, y + 0.48, floorName(info.closet.buildingFloor), { size: RISER_SMALL_PT, trace }));
      spots.set(info.closet.id, { x: x + 0.25, y, w, building: index });
    });
    bottom = Math.max(bottom, top + h);
  });
  const codes = new Set<string>();
  const lanes = new Map<number, number>();
  model.backbones.forEach((backbone, index) => {
    const a = spots.get(backbone.fromClosetId);
    const b = spots.get(backbone.toClosetId);
    if (!a || !b) return;
    const laneOf = (spot: typeof a): number => {
      const k = lanes.get(spot.building) ?? 0;
      lanes.set(spot.building, k + 1);
      return spot.x + spot.w + 0.2 + (k % 6) * 0.18;
    };
    const ya = a.y + BOX_H / 2;
    const yb = b.y + BOX_H / 2 + 0.1;
    const la = laneOf(a);
    const points: [number, number][] = [[a.x + a.w, ya], [la, ya]];
    if (a.building === b.building) points.push([la, yb]);
    else {
      const bus = bottom + 0.4 + index * 0.22;
      const lb = laneOf(b);
      points.push([la, bus], [lb, bus], [lb, yb]);
    }
    points.push([b.x + b.w, yb]);
    out.push(...cableRun(points, backboneText(backbone, input), { kind: "backbone", id: backbone.id }));
    backbone.cables.forEach((item) => codes.add(item.cableTypeId));
  });
  out.push(text(0.4, HEADER_IN - 0.15, "Backbone cables between closets", { bold: true }));
  out.push(...legendItems(codes, input.cableTypes, g));
  return out;
}
