import { sameBuilding } from "../closets.ts";
import { cableRun, line, RISER_SMALL_PT, text, type RiserItem } from "./riser-items.ts";
import type { RiserGroup } from "./riser-model.ts";
import { FOOT_IN, HEADER_IN, type RiserPage } from "./riser-pages.ts";
import { cableCountText, floorName } from "./riser-words.ts";
import { drawBackbones } from "./riser-draw-backbones.ts";
import type { DrawInput } from "./riser-draw.ts";

/**
 * The cables on a building Sheet: each group's branch to its home Closet's
 * trunk, each trunk's feed into its Closet with the bundle count, and the
 * backbone cables between Closets. A run whose other end is on another Sheet
 * goes to the Sheet's edge, and the edge says which Sheet it continues on.
 */

export type Spot = { readonly id: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number };
export type Placed = {
  readonly closets: Map<string, Spot>;
  readonly groups: Map<string, { readonly y: number; readonly group: RiserGroup }>;
  readonly floors: readonly number[];
};

export const topEdge = (): number => HEADER_IN + 0.02;
export const bottomEdge = (h: number): number => h - FOOT_IN;

/** The page index holding a floor of a building, or -1. */
export function pageOfFloor(pages: readonly RiserPage[], building: string, floor: number): number {
  return pages.findIndex((page) => page.kind === "building" && sameBuilding(page.building, building) && page.bands.some((band) => band.floor === floor));
}

export function drawLinks(input: DrawInput, page: Extract<RiserPage, { kind: "building" }>, placed: Placed): { items: RiserItem[]; codes: Set<string> } {
  const { model, g, h } = input;
  const out: RiserItem[] = [];
  const codes = new Set<string>();
  const high = Math.max(...placed.floors);
  const low = Math.min(...placed.floors);
  const onPage = [...placed.groups.values()].map((item) => item.group);
  for (const side of ["left", "right"] as const) {
    // A trunk per Closet that has this side's groups here, or sits here and has them elsewhere.
    const homes = model.closets.filter((info) =>
      onPage.some((group) => group.side === side && group.closetId === info.closet.id) ||
      (placed.closets.has(info.closet.id) && info.bundles[side].length > 0),
    );
    homes.forEach((info, index) => {
      const x = side === "left" ? g.leftTrunk - index * g.trunkStep : g.rightTrunk + index * g.trunkStep;
      const trace = { kind: "closet", id: info.closet.id } as const;
      const ys: number[] = [];
      for (const { y, group } of placed.groups.values()) {
        if (group.side !== side || group.closetId !== info.closet.id) continue;
        const from = side === "left" ? g.branchStart : g.rightBranchEnd;
        out.push(...cableRun([[from, y], [x, y]], group.cableText, { kind: "group", key: group.key }));
        group.cables.forEach((item) => codes.add(item.cableTypeId));
        ys.push(y);
      }
      const spot = placed.closets.get(info.closet.id);
      if (spot) {
        const fy = spot.y + 0.62;
        const edge = side === "left" ? spot.x : spot.x + spot.w;
        out.push(...cableRun([[edge, fy], [x, fy]], cableCountText(info.bundles[side], input.cableTypes), trace));
        ys.push(fy);
      }
      // Runs that continue on another Sheet of this building go to the edge.
      const mine = model.groups.filter((group) => group.side === side && group.closetId === info.closet.id && sameBuilding(group.building, page.building));
      const closetFloor = info.closet.buildingFloor;
      const offAbove = mine.some((group) => group.floor > high) || (!spot && closetFloor > high);
      const offBelow = mine.some((group) => group.floor < low) || (!spot && closetFloor < low);
      if (offAbove) ys.push(topEdge());
      if (offBelow) ys.push(bottomEdge(h));
      if (!spot && !sameBuilding(info.closet.building, page.building)) ys.push(topEdge());
      if (ys.length > 1) out.push(line(x, Math.min(...ys), x, Math.max(...ys), trace, "heavy"));
    });
  }
  const back = drawBackbones(input, page, placed);
  out.push(...back.items);
  back.codes.forEach((code) => codes.add(code));
  out.push(...continuationNotes(input, page, high, low));
  return { items: out, codes };
}

function continuationNotes(input: DrawInput, page: Extract<RiserPage, { kind: "building" }>, high: number, low: number): RiserItem[] {
  const out: RiserItem[] = [];
  const above = pageOfFloor(input.pages, page.building, high + 1);
  const below = pageOfFloor(input.pages, page.building, low - 1);
  if (above >= 0) out.push(text(0.4, topEdge() + 0.2, `To ${floorName(high + 1)} (See ${input.numbers[above]} for Continuation)`, { size: RISER_SMALL_PT, bold: true }));
  if (below >= 0) out.push(text(0.4, bottomEdge(input.h) + 0.2, `To ${floorName(low - 1)} (See ${input.numbers[below]} for Continuation)`, { size: RISER_SMALL_PT, bold: true }));
  return out;
}
