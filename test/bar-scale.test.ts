import { describe, expect, it } from "vitest";
import { barScale } from "../src/document/plan-furniture.ts";

type Text = { t: "text"; x: number; s: string };
type Rect = { t: "rect"; x: number; w: number };

describe("a plan Sheet's bar scale", () => {
  it("draws 0, a half, one and two round units of feet, true to the Sheet's scale", () => {
    // 1/16" = 1'-0" on 11x17 is (1/16) * (24/11) canvas inches a foot.
    const perFoot = (1 / 16) * (24 / 11);
    const prims = barScale(10, 5, perFoot / 12);
    const labels = prims.filter((p): p is Text & typeof p => p.t === "text") as unknown as Text[];
    expect(labels.map((label) => label.s)).toEqual(["0", "4'", "8'", "16'"]);
    expect(labels[3]!.x).toBeCloseTo(10, 5);
    expect(labels[3]!.x - labels[0]!.x).toBeCloseTo(16 * perFoot, 5);
    const boxes = prims.filter((p) => p.t === "rect" && (p as { tag?: string }).tag !== "barBack") as unknown as Rect[];
    expect(boxes.reduce((sum, box) => sum + box.w, 0)).toBeCloseTo(16 * perFoot, 5);
  });

  it("picks a longer unit for a site plan and a shorter one for an enlarged plan", () => {
    const words = (canvasPerFoot: number): string => (barScale(10, 5, canvasPerFoot / 12).filter((p) => p.t === "text") as unknown as Text[]).map((label) => label.s).join(" ");
    expect(words((1 / 40) * (24 / 11))).toBe("0 10' 20' 40'");
    expect(words((1 / 8) * (24 / 11))).toBe("0 2' 4' 8'");
    expect(words((1 / 20 / 12) * 12 * (24 / 11))).toBe("0 5' 10' 20'");
    expect(words((1 / 2) * (24 / 11))).toBe("0 6\" 1' 2'");
  });

  it("draws nothing for a scale too small to read", () => {
    expect(barScale(10, 5, 1 / 12 / 100000)).toEqual([]);
  });
});
