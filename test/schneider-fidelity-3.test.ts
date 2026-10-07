import { describe, expect, it } from "vitest";
import { supplyLayout } from "../src/document/panel-layout/draw-enclosure.ts";
import { bubbleDiameterIn, bubbleWordsFit, bubbleWordsIn, longTagFloorPt } from "../src/document/tag-bubble.ts";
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

  it("keeps the short tags' size, words a quarter of the ring", () => {
    const d = bubbleDiameterIn([...plain, lens, strobe], 9);
    expect(d).toBe(bubbleDiameterIn(plain, 9));
    // Schneider's 27 pt ring round 6.29 pt words is 23 percent (UI audit 21).
    expect(9 / (d * 72)).toBeGreaterThan(0.22);
  });

  it("prints a long tag's words smaller, never under three quarters of the type", () => {
    const d = bubbleDiameterIn([...plain, lens, strobe], 9);
    for (const long of [lens, strobe]) {
      const words = bubbleWordsIn(long, d, 9);
      expect(words.sizePt).toBeDefined();
      expect(words.sizePt!).toBeGreaterThanOrEqual(longTagFloorPt(9));
      expect(bubbleWordsFit(words, d / 2, words.sizePt!)).toBe(true);
    }
    expect(bubbleWordsIn(short(1), d, 9).sizePt).toBeUndefined();
  });

  it("grows the bubble only for a tag too long even at that floor", () => {
    const huge = { name: "LENS-EXP-1-01", cable: "S1", typical: "X7" };
    const d = bubbleDiameterIn([...plain, huge], 9);
    expect(d).toBeGreaterThan(bubbleDiameterIn(plain, 9));
    expect(bubbleWordsFit(bubbleWordsIn(huge, d, 9), d / 2, longTagFloorPt(9))).toBe(true);
  });
});
