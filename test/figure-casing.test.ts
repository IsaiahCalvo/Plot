import { describe, expect, it } from "vitest";
import { figureCasingSvg } from "../src/sheet/figure-casing.ts";
import { figureElements } from "../src/document/print-figures.ts";

describe("a Device glyph's white casing on the desk", () => {
  it("is the symbol's own shapes, each outline grown as the PDF grows it, and no filter", () => {
    const svg = figureCasingSvg("camera", "edc", 0, 0.25, 0.25, 0.03);
    const shapes = figureElements("camera", "edc", 0).filter(({ paint }) => paint.fill || paint.stroke);
    expect((svg.match(/<path /g) ?? []).length).toBe(shapes.length);
    expect(svg).not.toContain("filter");
    // 0.03 in each side on a 0.25 in glyph is 5.76 of its 24 units in all (print-figures.ts casingIn).
    const first = shapes[0]!;
    const width = Number(svg.match(/stroke-width="([\d.]+)"/)?.[1]);
    expect(width).toBeCloseTo((first.paint.stroke ? first.paint.width : 0) + (0.03 * 2 * 24) / 0.25, 3);
  });

  it("turns with its glyph and draws nothing without a size", () => {
    expect(figureCasingSvg("camera", "edc", 90, 0.25, 0.25, 0.03, 'style="transform:rotate(90deg)"')).toContain("rotate(90deg)");
    expect(figureCasingSvg("camera", "edc", 0, 0, 0.25, 0.03)).toBe("");
  });
});
