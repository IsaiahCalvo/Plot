import { closetOwnLabel, sameBuilding } from "../closets.ts";
import { backboneText, backboneWordLines, EXISTING_WORDS, WIRELESS_DASH } from "./riser-draw-backbones.ts";
import type { DrawInput } from "./riser-draw.ts";
import { pageOfFloor } from "./riser-draw-links.ts";
import { U } from "./riser-geom.ts";
import { roundedPath, text, type RiserItem } from "./riser-items.ts";
import { buildingName, CAMPUS, campusExtent, campusPart } from "./riser-pages.ts";
import { floorNameIn, supOf } from "./riser-words.ts";

/**
 * The campus Sheet: each building a dashed column with its closets stacked
 * by floor, and every backbone cable between them, in the riser's own pen
 * and type. Runs between buildings go down to a bus under the buildings and
 * across, so no line crosses a building it does not serve.
 */

const BOX_H = CAMPUS.boxH;
const BOX_GAP = CAMPUS.boxGap;
const GAP = CAMPUS.gap;
/** The heading stands this far over the buildings (u). */
const HEADING_U = 30;

export function drawCampusPage(input: DrawInput): RiserItem[] {
  const { u } = input;
  const model = campusPart(input.model);
  const W = u.w / u.k;
  const size = u.pt(U.textPt);
  const lw = u.pt(U.lineW);
  const out: RiserItem[] = [];
  const buildings = model.buildings;
  const n = buildings.length;
  const colW = Math.min(CAMPUS.colMax, (W - 60 - (n - 1) * GAP) / n);
  const startX = (W - (n * colW + (n - 1) * GAP)) / 2;
  const spots = new Map<string, { x: number; y: number; w: number; building: number }>();
  let bottom = 0;
  // The drawing stands in the middle of the Sheet's height, its heading over it: a campus of a few closets is a
  // wide strip, and at the top it left the Sheet reading blank (CPC C01, fourth look pass).
  const tall = campusExtent(model, W).bottom - CAMPUS.top;
  const top = Math.max(CAMPUS.top, (u.h / u.k - tall - HEADING_U) / 2 + HEADING_U);
  buildings.forEach((building, index) => {
    const x = startX + index * (colW + GAP);
    const closets = model.closets.filter((info) => sameBuilding(info.closet.building, building.name)).sort((a, b) => b.closet.buildingFloor - a.closet.buildingFloor);
    const h = 26 + closets.length * (BOX_H + BOX_GAP);
    out.push({ kind: "box", x: u.x(x), y: u.x(top), w: u.x(colW), h: u.x(h), widthPt: u.pt(U.closetW), dash: [u.x(U.closetDash[0]), u.x(U.closetDash[1])] });
    const at = pageOfFloor(input.pages, building.name, building.floors[building.floors.length - 1] ?? 1);
    out.push(text(u.x(x), u.x(top + h + U.closetLabel), `${buildingName(building.name)}${at >= 0 ? ` (See ${input.numbers[at]})` : ""}`, { bold: true, size }));
    closets.forEach((info, row) => {
      const y = top + 16 + row * (BOX_H + BOX_GAP);
      const w = colW - CAMPUS.side;
      const trace = { kind: "closet", id: info.closet.id } as const;
      out.push({ kind: "box", x: u.x(x + 8), y: u.x(y), w: u.x(w), h: u.x(BOX_H), widthPt: u.pt(U.boxW), trace });
      out.push(text(u.x(x + 12), u.x(y + 12), `${closetOwnLabel(info.closet)}${info.main ? " · Main" : ""}`, { bold: true, size, trace }));
      const floor = floorNameIn(model.floorNames, info.closet.building, info.closet.buildingFloor);
      out.push(text(u.x(x + 12), u.x(y + 21), floor, { size, italic: true, trace, sup: supOf(floor) }));
      spots.set(info.closet.id, { x: x + 8, y, w, building: index });
    });
    bottom = Math.max(bottom, top + h + 14);
  });
  const lanes = new Map<number, number>();
  model.backbones.forEach((backbone, index) => {
    const a = spots.get(backbone.fromClosetId);
    const b = spots.get(backbone.toClosetId);
    if (!a || !b) return;
    const laneOf = (spot: typeof a): number => {
      const k = lanes.get(spot.building) ?? 0;
      lanes.set(spot.building, k + 1);
      return spot.x + spot.w + 8 + (k % 6) * 8;
    };
    const ya = a.y + BOX_H / 2;
    const yb = b.y + BOX_H / 2 + 3;
    const la = laneOf(a);
    const points: [number, number][] = [[a.x + a.w, ya], [la, ya]];
    if (a.building === b.building) points.push([la, yb]);
    else {
      const bus = bottom + 8 + index * CAMPUS.busPitch;
      const lb = laneOf(b);
      points.push([la, bus], [lb, bus], [lb, yb]);
    }
    points.push([b.x + b.w, yb]);
    const trace = { kind: "backbone", id: backbone.id } as const;
    const run = roundedPath(points.map(([px, py]) => [u.x(px), u.x(py)] as [number, number]), u.x(U.bend / 2), lw, trace);
    // A wireless link: dashed, and no tick, since no cable runs (riser-wireless.ts).
    out.push(backbone.wireless ? ({ ...run, dash: [u.x(WIRELESS_DASH[0]), u.x(WIRELESS_DASH[1])] } as RiserItem) : run);
    const tx = a.x + a.w + 4;
    if (!backbone.wireless) out.push({ kind: "tick", cx: u.x(tx), cy: u.x(ya), rx: u.x(U.tickRx), ry: u.x(U.tickRy), widthPt: lw, trace });
    // The owner's cable says so on a second line, under the run, so the words stay inside the building's box (S21-6).
    const words = backboneText({ ...backbone, existing: undefined }, input);
    // A lane that leaves upward would run through words set by the tick: they start past the lane (South Amboy, look pass nine).
    const up = (a.building === b.building ? yb : bottom) < ya - 1;
    // The words stay inside the building's box: a long run ("Wireless Link: PTP-1-01 to PTP-1-02") breaks onto
    // lines stacked over the run (riser walk, Nov 14: Paramus's radio words ran through the box's dashed edge).
    const wx = up ? la + 3 : tx + 3;
    const lines = backboneWordLines(words, a.x + a.w + CAMPUS.side - 8 - 3 - wx);
    if (!backbone.existing || backbone.cables.length > 0) lines.forEach((line, k) => out.push(text(u.x(wx), u.x(ya - 5.1 - (lines.length - 1 - k) * U.linePitch), line, { size, trace })));
    if (backbone.existing) out.push(text(u.x(backbone.cables.length > 0 ? la + 3 : tx + 3), u.x(backbone.cables.length > 0 ? ya + 9 : ya - 5.1), EXISTING_WORDS, { size, trace, italic: true }));
  });
  out.push(text(u.x(U.floorInset), u.x(top - HEADING_U), "Backbone cables between closets", { bold: true, size }));
  return out;
}
