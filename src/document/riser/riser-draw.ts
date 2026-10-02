import type { CableType } from "../cable-types.ts";
import { closetLabel } from "../closets.ts";
import { BAND_TOP_IN, BOX_HEAD_IN, ITEM_H_IN, type Band, type Geometry } from "./riser-bands.ts";
import { drawLinks, type Placed } from "./riser-draw-links.ts";
import { legendItems } from "./riser-legend.ts";
import { line, LINE_IN, RISER_SMALL_PT, text, textWidth, type RiserItem } from "./riser-items.ts";
import type { RiserModel } from "./riser-model.ts";
import { HEADER_IN, type RiserPage } from "./riser-pages.ts";
import { floorName } from "./riser-words.ts";

/** One building riser Sheet as items: bands, closet boxes, groups, then the cables that tie them. */

export type DrawInput = {
  readonly model: RiserModel;
  readonly pages: readonly RiserPage[];
  readonly pageIndex: number;
  /** Drawing number per page, for "See C02". */
  readonly numbers: readonly string[];
  readonly cableTypes: readonly CableType[];
  readonly g: Geometry;
  readonly h: number;
};

function closetBoxItems(placed: Placed["closets"] extends Map<string, infer B> ? B : never, label: string, rows: readonly (readonly string[])[]): RiserItem[] {
  const trace = { kind: "closet", id: placed.id } as const;
  const out: RiserItem[] = [{ kind: "box", x: placed.x, y: placed.y, w: placed.w, h: placed.h, dashed: true, trace }];
  out.push(text(placed.x + 0.12, placed.y + 0.24, label, { size: 8.5, bold: true, trace }));
  rows.forEach((row, index) => {
    let x = placed.x + 0.12;
    const y = placed.y + BOX_HEAD_IN + index * (ITEM_H_IN + 0.08);
    for (const item of row) {
      const w = textWidth(item, RISER_SMALL_PT) + 0.2;
      out.push({ kind: "box", x, y, w, h: ITEM_H_IN, dashed: false, trace });
      out.push(text(x + w / 2, y + ITEM_H_IN - 0.08, item, { size: RISER_SMALL_PT, anchor: "middle", trace }));
      x += w + 0.08;
    }
  });
  return out;
}

function bandItems(band: Band, top: number, input: DrawInput, placed: Placed): RiserItem[] {
  const { g } = input;
  const out: RiserItem[] = [];
  const bottom = top + band.h;
  out.push(line(0, bottom, g.w, bottom));
  out.push(text(g.w - 0.3, bottom - 0.13, floorName(band.floor), { bold: true, anchor: "end" }));
  const stacks = [0, 0, 0];
  for (const box of band.closets) {
    const y = top + BAND_TOP_IN + stacks[box.slot]!;
    stacks[box.slot]! += box.h + 0.25;
    const spot = { id: box.info.closet.id, x: g.slotX[box.slot], y, w: g.boxW, h: box.h };
    placed.closets.set(box.info.closet.id, spot);
    out.push(...closetBoxItems(spot, `${closetLabel(box.info.closet)}${box.info.main ? " · Main" : ""}`, box.rows));
  }
  for (const side of ["left", "right"] as const) {
    let y = top + BAND_TOP_IN;
    for (const row of band[side]) {
      const trace = { kind: "group", key: row.group.key } as const;
      row.lines.forEach((value, index) => {
        const x = side === "left" ? g.textEnd : g.rightText;
        out.push(text(x, y + LINE_IN * (index + 1) - 0.04, value, { anchor: side === "left" ? "end" : "start", trace }));
      });
      placed.groups.set(row.group.key, { y: y + LINE_IN * 0.62, group: row.group });
      y += row.h;
    }
  }
  return out;
}

export function drawBuildingPage(input: DrawInput): RiserItem[] {
  const page = input.pages[input.pageIndex];
  if (!page || page.kind !== "building") return [];
  const { g } = input;
  const out: RiserItem[] = [];
  const placed: Placed = { closets: new Map(), groups: new Map(), floors: page.bands.map((band) => band.floor) };
  out.push(text(g.textEnd, HEADER_IN - 0.15, "Network and IP devices", { bold: true, anchor: "end" }));
  out.push(text(g.rightText, HEADER_IN - 0.15, "Access control", { bold: true }));
  out.push(line(0, HEADER_IN, g.w, HEADER_IN));
  let y = HEADER_IN;
  for (const band of page.bands) {
    out.push(...bandItems(band, y, input, placed));
    y += band.h;
  }
  const links = drawLinks(input, page, placed);
  out.push(...links.items);
  out.push(...legendItems(links.codes, input.cableTypes, g));
  return out;
}
