import { describe, expect, it } from "vitest";
import { placeBubbles, type BubbleInput } from "../src/document/bubble-place.ts";
import { parseTagKept } from "../src/document/device.ts";

const D = 0.25;
const glyph = (cx: number, cy: number, w = 0.2): BubbleInput => ({ cx, cy, w, h: w });

describe("bubbles keep their last spot (Isaiah, 2026-11-03: nothing moves that he didn't touch)", () => {
  // A tight row: each bubble's best spot depends on its neighbours.
  const row = [glyph(1, 1), glyph(1.45, 1), glyph(1.9, 1), glyph(1.45, 1.4)];

  it("lays out the same again when every spot is kept", () => {
    const first = placeBubbles(row, D);
    const again = placeBubbles(row.map((item, i) => ({ ...item, kept: { dxIn: first[i]!.dx, dyIn: first[i]!.dy } })), D);
    expect(again.map((p) => [p.dx, p.dy])).toEqual(first.map((p) => [p.dx, p.dy]));
  });

  it("moves only the bubble a grown symbol now covers", () => {
    const first = placeBubbles(row, D);
    const kept = row.map((item, i) => ({ ...item, kept: { dxIn: first[i]!.dx, dyIn: first[i]!.dy } }));
    // The middle symbol grows: it has no kept spot (its size changed), the rest keep theirs where clear.
    const grown = kept.map((item, i) => (i === 1 ? { cx: item.cx, cy: item.cy, w: 0.5, h: 0.5 } : item));
    const after = placeBubbles(grown, D);
    const fresh = placeBubbles(grown.map((item) => ({ cx: item.cx, cy: item.cy, w: item.w, h: item.h })), D);
    const covered = (i: number): boolean => {
      const x = grown[i]!.cx + first[i]!.dx;
      const y = grown[i]!.cy + first[i]!.dy;
      return Math.abs(x - 1.45) < 0.25 + D / 2 && Math.abs(y - 1) < 0.25 + D / 2;
    };
    for (const i of [0, 2, 3]) {
      if (covered(i)) continue;
      expect([after[i]!.dx, after[i]!.dy]).toEqual([first[i]!.dx, first[i]!.dy]);
    }
    // Without kept spots, the same edit is free to shuffle the neighbours; with them it never does more.
    const movedKept = [0, 2, 3].filter((i) => after[i]!.dx !== first[i]!.dx || after[i]!.dy !== first[i]!.dy).length;
    const movedFresh = [0, 2, 3].filter((i) => fresh[i]!.dx !== first[i]!.dx || fresh[i]!.dy !== first[i]!.dy).length;
    expect(movedKept).toBeLessThanOrEqual(movedFresh);
  });

  it("gives up a kept spot that now sits on a glyph", () => {
    const lone = [glyph(1, 1)];
    const [first] = placeBubbles(lone, D);
    // A new symbol lands right on the old bubble.
    const crowded = [{ ...lone[0]!, kept: { dxIn: first!.dx, dyIn: first!.dy } }, glyph(1 + first!.dx, 1 + first!.dy)];
    const [after] = placeBubbles(crowded, D);
    expect([after!.dx, after!.dy]).not.toEqual([first!.dx, first!.dy]);
  });

  it("reads a kept spot only when it is whole", () => {
    expect(parseTagKept({ dxIn: 0.2, dyIn: -0.1, wIn: 0.2, hIn: 0.2, rIn: 0.125 })).toEqual({ dxIn: 0.2, dyIn: -0.1, wIn: 0.2, hIn: 0.2, rIn: 0.125 });
    expect(parseTagKept({ dxIn: 0.2, dyIn: -0.1 })).toBeUndefined();
    expect(parseTagKept({ dxIn: 0.2, dyIn: -0.1, wIn: 0, hIn: 0.2, rIn: 0.125 })).toBeUndefined();
  });
});
