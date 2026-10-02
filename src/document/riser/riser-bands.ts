import { sameBuilding } from "../closets.ts";
import { LINE_IN, RISER_SMALL_PT, textWidth, wrapLabel } from "./riser-items.ts";
import type { RiserClosetInfo, RiserGroup, RiserModel } from "./riser-model.ts";

/**
 * Floor bands (Schneider's anatomy): one full-width band per floor, highest
 * at the top, its height set by what it holds. Closets sit in three slots
 * across the middle; the hub (the Closet most backbones run to) takes the
 * middle slot and the others alternate left and right.
 */

export type Geometry = {
  readonly w: number;
  readonly textEnd: number;
  readonly branchStart: number;
  readonly leftTrunk: number;
  readonly rightTrunk: number;
  readonly trunkStep: number;
  readonly slotX: readonly [number, number, number];
  readonly boxW: number;
  readonly rightBranchEnd: number;
  readonly rightText: number;
};

export function geometryFor(w: number): Geometry {
  const k = w / 32.6;
  return {
    w,
    textEnd: 8.4 * k,
    branchStart: 8.5 * k,
    leftTrunk: 10.6 * k,
    rightTrunk: 22 * k,
    trunkStep: 0.25,
    slotX: [11.2 * k, 14.9 * k, 18.6 * k],
    boxW: 2.8 * k,
    rightBranchEnd: 24.2 * k,
    rightText: 24.3 * k,
  };
}

export type GroupRow = { readonly group: RiserGroup; readonly lines: readonly string[]; readonly h: number };
export type ClosetBox = { readonly info: RiserClosetInfo; readonly slot: 0 | 1 | 2; readonly rows: readonly (readonly string[])[]; readonly h: number };
export type Band = {
  readonly building: string;
  readonly floor: number;
  readonly left: readonly GroupRow[];
  readonly right: readonly GroupRow[];
  readonly closets: readonly ClosetBox[];
  readonly h: number;
};

const ROW_GAP = 0.16;
const BAND_TOP = 0.3;
const BAND_FOOT = 0.38;
const ITEM_H = 0.26;
const BOX_HEAD = 0.36;

function rows(groups: readonly RiserGroup[], widthIn: number): GroupRow[] {
  return groups.map((group) => {
    const lines = wrapLabel(group.label, widthIn);
    return { group, lines, h: lines.length * LINE_IN + ROW_GAP };
  });
}

/** The labeled parts inside a Closet box, packed into rows that fit its width. */
function packContents(items: readonly string[], widthIn: number): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let used = 0;
  for (const item of items) {
    const w = textWidth(item, RISER_SMALL_PT) + 0.2;
    if (row.length > 0 && used + w > widthIn) {
      out.push(row);
      row = [];
      used = 0;
    }
    row.push(item);
    used += w + 0.08;
  }
  if (row.length > 0) out.push(row);
  return out;
}

export function closetBoxHeight(rowCount: number): number {
  return BOX_HEAD + rowCount * (ITEM_H + 0.08) + 0.1;
}

/** Hub in the middle; the rest alternate left and right, low floors first. */
export function closetSlots(model: RiserModel, building: string): Map<string, 0 | 1 | 2> {
  const here = model.closets.filter((info) => sameBuilding(info.closet.building, building));
  const incoming = (id: string): number => model.backbones.filter((item) => item.toClosetId === id).length;
  const hub = [...here].sort((a, b) => incoming(b.closet.id) - incoming(a.closet.id) || Number(b.main) - Number(a.main) || a.closet.buildingFloor - b.closet.buildingFloor)[0];
  const slots = new Map<string, 0 | 1 | 2>();
  let next: 0 | 2 = 0;
  for (const info of [...here].sort((a, b) => a.closet.buildingFloor - b.closet.buildingFloor)) {
    if (info === hub) slots.set(info.closet.id, 1);
    else {
      slots.set(info.closet.id, next);
      next = next === 0 ? 2 : 0;
    }
  }
  return slots;
}

export function buildBands(model: RiserModel, building: string, g: Geometry): Band[] {
  const entry = model.buildings.find((item) => sameBuilding(item.name, building));
  if (!entry) return [];
  const slots = closetSlots(model, building);
  return entry.floors.map((floor): Band => {
    const groups = model.groups.filter((group) => sameBuilding(group.building, building) && group.floor === floor);
    const left = rows(groups.filter((group) => group.side === "left"), g.textEnd - 0.4);
    const right = rows(groups.filter((group) => group.side === "right"), g.w - 0.4 - g.rightText);
    const closets = model.closets
      .filter((info) => sameBuilding(info.closet.building, building) && info.closet.buildingFloor === floor)
      .map((info): ClosetBox => {
        const packed = packContents([...info.closet.contents, ...info.headEnd], g.boxW - 0.2);
        return { info, slot: slots.get(info.closet.id) ?? 0, rows: packed, h: closetBoxHeight(packed.length) };
      });
    const stack = ([0, 1, 2] as const).map((slot) => closets.filter((box) => box.slot === slot).reduce((sum, box) => sum + box.h + 0.25, 0));
    const body = Math.max(
      left.reduce((sum, row) => sum + row.h, 0),
      right.reduce((sum, row) => sum + row.h, 0),
      ...stack,
      0.5,
    );
    return { building, floor, left, right, closets, h: BAND_TOP + body + BAND_FOOT };
  });
}

export const BAND_TOP_IN = BAND_TOP;
export const ITEM_H_IN = ITEM_H;
export const BOX_HEAD_IN = BOX_HEAD;
