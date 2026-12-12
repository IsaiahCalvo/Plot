import { describe, expect, it } from "vitest";
import { closetBoxSize, HEAD_COL_MAX, headColumns } from "../src/document/riser/riser-bands.ts";
import type { RiserClosetInfo } from "../src/document/riser/riser-model.ts";

/**
 * A closet with more head-end gear than one column holds stands it in columns side by side (third look pass,
 * Nov 9: Cape May PD's 23 panels ran one column down the Sheet and on to a blank second Sheet).
 */

const info = (heads: number): RiserClosetInfo =>
  ({
    closet: { id: "mdf", name: "MDF", floor: 1, room: "1-03", contents: [] },
    main: true,
    headEnd: Array.from({ length: heads }, (_, i) => ({ id: `acp${i}`, name: `ACP-1-${String(i + 1).padStart(2, "0")}`, codes: "" })),
    bundles: { left: [], right: [] },
  }) as unknown as RiserClosetInfo;

describe("head-end gear in columns", () => {
  it("keeps one column to eight, then columns of equal height", () => {
    expect(headColumns(0)).toEqual({ cols: 1, rows: 0 });
    expect(headColumns(HEAD_COL_MAX)).toEqual({ cols: 1, rows: 8 });
    expect(headColumns(9)).toEqual({ cols: 2, rows: 5 });
    expect(headColumns(23)).toEqual({ cols: 3, rows: 8 });
  });

  it("makes a 23-panel closet wider and far shorter than one column", () => {
    const one = closetBoxSize(info(8), 1);
    const many = closetBoxSize(info(23), 1);
    expect(one.headCols).toBeUndefined();
    expect(many.headCols).toBe(3);
    expect(many.w).toBeGreaterThan(one.w * 1.5);
    // Eight rows and the feed run under them: a little taller than eight in one column, nowhere near 23.
    expect(many.h).toBeLessThan(one.h * 1.2);
  });

  it("falls back to one column where the columns do not fit the closet's room", () => {
    const many = closetBoxSize(info(23), 1);
    const tight = closetBoxSize(info(23), 1, many.w - 10);
    expect(tight.headCols).toBeUndefined();
    expect(tight.h).toBeGreaterThan(many.h * 2);
  });
});
