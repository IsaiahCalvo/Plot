import { describe, expect, it } from "vitest";
import { wordMeasurer, type Word } from "../src/sheet/grid-measure.ts";

/**
 * Control sweep 6: opening the Cable Schedule froze the page 3 to 20 s. The
 * grid read one hidden span's width per header and cell, a forced layout each.
 * Now all new words are read in one pass, and a word read once is kept.
 */
describe("the grid's word widths", () => {
  const counting = () => {
    const passes: (readonly Word[])[] = [];
    const m = wordMeasurer((list) => {
      passes.push(list);
      return list.map((word) => word.text.length * (word.medium ? 7 : 6));
    });
    return { m, passes };
  };

  it("reads every new word of a table in one pass", () => {
    const { m, passes } = counting();
    const rows = Array.from({ length: 300 }, (_, i) => `CR-1-${String(i % 40).padStart(2, "0")}`);
    m.measure([{ text: "Cable Tag", medium: false }, ...rows.map((text) => ({ text, medium: true }))]);
    expect(passes).toHaveLength(1);
    // 300 cells, 40 different tags: each read once.
    expect(passes[0]).toHaveLength(41);
    expect(m.width("CR-1-07", true)).toBe(49);
    expect(m.width("Cable Tag")).toBe(54);
    expect(passes).toHaveLength(1);
  });

  it("keeps the weights apart and reads a word it never saw on its own", () => {
    const { m, passes } = counting();
    m.measure([{ text: "MDF", medium: false }]);
    expect(m.width("MDF", true)).toBe(21);
    expect(m.width("MDF")).toBe(18);
    expect(passes).toHaveLength(2);
  });

  it("starts over past its limit instead of growing without end", () => {
    const { m, passes } = counting();
    const keep = wordMeasurer((list) => list.map(() => 1), 3);
    keep.measure(["a", "b", "c"].map((text) => ({ text, medium: false })));
    keep.measure([{ text: "d", medium: false }]);
    expect(keep.width("d")).toBe(1);
    expect(passes).toHaveLength(0);
    expect(m.width("x")).toBe(6);
  });
});
