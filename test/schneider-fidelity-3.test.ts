import { describe, expect, it } from "vitest";
import { supplyLayout } from "../src/document/panel-layout/draw-enclosure.ts";
import { bubbleDiameterIn, bubbleWordsIn, longTagFloorPt, sheetWordPt } from "../src/document/tag-bubble.ts";
import { splitColumn } from "../src/document/detail-bands.ts";
import { detailItems } from "../src/document/detail-layout.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalByCode } from "../src/document/typicals.ts";
import type { GeneratedColumn } from "../src/document/typical-drawing.ts";

describe("a detail alone on its Sheet stands its halves side by side", () => {
  const rect = (y: number, h: number) => ({ t: "rect" as const, x: 0, y, w: 2, h, sw: 0.01 });
  const column = (prims: GeneratedColumn["drawing"]["prims"]): GeneratedColumn => ({ drawing: { width: 4, height: 10, prims }, box: { x: 0, y: 0, w: 2, h: 10 }, hash: "t" });

  it("cuts a column at its widest clear band across", () => {
    const halves = splitColumn(column([rect(0, 3), rect(3.2, 0.5), rect(6, 4)]))!;
    expect(halves).not.toBeNull();
    expect(halves[0].drawing.prims).toHaveLength(2);
    expect(halves[1].box.y).toBe(6);
  });

  it("never makes a half of a sliver at either end", () => {
    expect(splitColumn(column([rect(0, 9), rect(9.6, 0.4)]))).toBeNull();
  });

  const words = (x: number, y: number, s: string, rot?: number) => ({ t: "text" as const, x, y, s, size: 7, ...(rot ? { rot } : {}) });

  it("keeps a heading and its notes in one half, though the widest gap lies between two notes", () => {
    // Saint James O1 (print read 2026-11-10): notes 2 and 3 printed beside the wiring, away from "Note:" and note 1.
    const prims = [rect(0, 3), words(0.5, 3.12, "Note:"), words(0.5, 3.29, "1. One."), words(0.5, 3.57, "2. Two."), rect(4.05, 5)];
    const halves = splitColumn(column(prims))!;
    expect(halves[0].drawing.prims).toHaveLength(4);
    expect(halves[1].drawing.prims).toEqual([prims[4]]);
  });

  it("sends wiring words that start beside the last note with the wiring they touch", () => {
    // The lifted camera wiring stands where Schneider drew it; a note Plot adds reaches down beside its top label.
    const label = words(1, 4.02, "To Surge", -90);
    const prims = [rect(0, 3), words(0.5, 3.12, "Note:"), words(0.5, 3.29, "1. One."), words(0.5, 3.57, "2. Two."), label, rect(4.06, 5)];
    const halves = splitColumn(column(prims))!;
    expect(halves[0].drawing.prims).toHaveLength(4);
    expect(halves[1].drawing.prims).toEqual([label, prims[5]]);
  });

  it("puts V18's cabinet beside its wiring on a Sheet of its own, and keeps the stack in a column", () => {
    const v18 = typicalByCode(builtinTypicalsLibrary().typicals, "V18")!;
    const alone = detailItems({ typicals: [v18], cableTypes: [], columns: 1, w: 32.6, h: 21.4 }).filter((i) => i.kind === "generated");
    expect(alone).toHaveLength(2);
    expect(alone[1]!.x).toBeGreaterThan(alone[0]!.x);
    expect(alone[1]!.y).toBe(alone[0]!.y);
    const shared = detailItems({ typicals: [v18, v18, v18], cableTypes: [], columns: 3, w: 32.6, h: 21.4 }).filter((i) => i.kind === "generated");
    expect(shared).toHaveLength(3);
  });
});

/** Schneider fidelity, round 3 (docs/ui/build-v4/SCHNEIDER-FIDELITY.md, round 3). */

describe("H views keep the layout that draws largest", () => {
  // A Trove2M2 (21.5 x 27.25 in) with two supplies in their own boxes, in the zone H02 leaves.
  const enc = { w: 21.5, h: 27.25 };
  const boxes = [{ w: 12.36, h: 15.5 }, { w: 12.37, h: 15.5 }];
  const zone = { x: 0.4, y: 1.15, w: 23.7, h: 18.1 };

  it("stacks the supplies beside the enclosure when a row would leave a band at the bottom", () => {
    const row = Math.min(zone.w / (enc.w + 12.36 + 12.37 + 8), (zone.h - 0.6) / enc.h, 0.5);
    const lay = supplyLayout(enc, 1, 1, boxes, zone);
    expect(lay.kind).toBe("column");
    expect(lay.s).toBeGreaterThan(row * 1.1);
    // The column still fits the zone's height.
    expect(15.5 * 2 * lay.s + 4 * lay.s + 0.25).toBeLessThanOrEqual(zone.h - 0.6 + 1e-9);
  });

  it("puts them under the enclosure on a wide, tall zone where that draws larger", () => {
    const lay = supplyLayout(enc, 1, 1, boxes, { x: 0, y: 0, w: 14, h: 60 });
    expect(lay.kind).toBe("under");
  });

  it("keeps the row when there is nothing to move or the row already fills the view", () => {
    expect(supplyLayout(enc, 1, 1, [], zone).kind).toBe("row");
    expect(supplyLayout(enc, 1, 1, boxes, { x: 0, y: 0, w: 80, h: 18 }).kind).toBe("row");
  });
});

describe("a long tag no longer grows every bubble on its Sheet", () => {
  const short = (n: number) => ({ name: `C-1-0${n}`, cable: "A1", typical: "N1" });
  const plain = [1, 2, 3, 4, 5, 6].map(short);
  const lens = { name: "LENS-1-01", cable: "S1", typical: "X7" };
  const strobe = { name: "ST-E-1-01", cable: "S1", typical: "X6" };

  it("keeps the ring Schneider's whatever the tags, words a quarter of it", () => {
    const d = bubbleDiameterIn(9);
    // Schneider's 27 pt ring round 6.29 pt words is 23 percent (UI audit 21).
    expect(9 / (d * 72)).toBeGreaterThan(0.22);
    expect(sheetWordPt(plain, d, 9)).toBe(9);
    expect(sheetWordPt([...plain, lens], d, 9)).toBe(9);
  });

  it("prints a long tag's words pressed or smaller, never under the floor, and inside the ring", () => {
    const d = bubbleDiameterIn(9);
    for (const long of [lens, strobe, { name: "LENS-EXP-1-01", cable: "S1", typical: "X7" }]) {
      const words = bubbleWordsIn(long, d, 9);
      const pt = words.sizePt ?? 9;
      expect(pt).toBeGreaterThanOrEqual(longTagFloorPt(9));
      expect(words.squeeze?.name !== undefined || pt < 9).toBe(true);
    }
    expect(bubbleWordsIn(short(1), d, 9)).toEqual(short(1));
  });
});
