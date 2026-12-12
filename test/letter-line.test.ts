import { describe, expect, it } from "vitest";
import { cleanLetters, layoutLetters, letterLayoutOf, LETTER_PT } from "../src/document/letter-line.ts";
import { withShapeStyle } from "../src/document/fill-style-actions.ts";
import { regularWidthIn } from "../src/document/print-text.ts";
import { defaultStroke, type Shape } from "../src/document/shapes.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { svgForShape } from "../src/sheet/draw-ui.ts";

const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function line(a = P(0, 0), b = P(6, 0), letters?: string): Shape {
  return { id: "l1", layerId: "layer-shapes", stroke: defaultStroke({ letters }), geom: { kind: "line", a, b } } as unknown as Shape;
}

function runLength(run: readonly { xIn: number; yIn: number }[]): number {
  let total = 0;
  for (let i = 1; i < run.length; i += 1) total += Math.hypot(run[i]!.xIn - run[i - 1]!.xIn, run[i]!.yIn - run[i - 1]!.yIn);
  return total;
}

describe("line styles with letters", () => {
  it("cleans what you type and keeps a plain line plain", () => {
    expect(cleanLetters("  FO ")).toBe("FO");
    expect(cleanLetters("ABCDEFGHIJ")).toBe("ABCDEFGH");
    expect(cleanLetters(7)).toBe("");
    expect(defaultStroke({ letters: "  " })).not.toHaveProperty("letters");
    expect(defaultStroke({ letters: "C" }).letters).toBe("C");
    expect(letterLayoutOf(line())).toBeNull();
  });

  it("breaks a 6 in line three times, one gap per 2 in, with the letters centred in each gap", () => {
    const layout = letterLayoutOf(line(P(0, 0), P(6, 0), "C"))!;
    expect(layout.labels).toHaveLength(3);
    expect(layout.runs).toHaveLength(4);
    expect(layout.labels.map((l) => l.at.xIn)).toEqual([1, 3, 5]);
    expect(layout.labels.every((l) => l.angleDeg === 0)).toBe(true);
    // Each gap is the letters' width plus a margin; the runs add up to the rest.
    const gap = regularWidthIn("C", LETTER_PT) + (LETTER_PT / 72) * 0.7;
    const drawn = layout.runs.reduce((sum, run) => sum + runLength(run), 0);
    expect(drawn).toBeCloseTo(6 - 3 * gap, 6);
    // The baseline starts left of the middle by half the width and sits below it.
    const label = layout.labels[0]!;
    expect(label.start.xIn).toBeCloseTo(1 - regularWidthIn("C", LETTER_PT) / 2, 6);
    expect(label.start.yIn).toBeGreaterThan(0);
  });

  it("keeps the letters upright on a line drawn right to left or upward", () => {
    expect(letterLayoutOf(line(P(6, 0), P(0, 0), "FO"))!.labels[0]!.angleDeg).toBe(0);
    expect(letterLayoutOf(line(P(0, 4), P(0, 0), "FO"))!.labels[0]!.angleDeg).toBe(90);
    expect(letterLayoutOf(line(P(0, 0), P(3, 3), "FO"))!.labels[0]!.angleDeg).toBe(45);
    expect(letterLayoutOf(line(P(3, 3), P(0, 0), "FO"))!.labels[0]!.angleDeg).toBe(45);
  });

  it("never sets letters across a corner, and a short line still gets one", () => {
    const corner = layoutLetters([P(0, 0), P(2, 0), P(2, 2)], false, "C");
    for (const label of corner.labels) expect(label.at.xIn === 2 || label.at.yIn === 0).toBe(true);
    expect(corner.labels.every((l) => (l.at.yIn === 0 ? l.at.xIn < 2 : l.at.yIn > 0))).toBe(true);
    const short = layoutLetters([P(0, 0), P(0.6, 0)], false, "C");
    expect(short.labels).toHaveLength(1);
    expect(short.runs).toHaveLength(2);
    // Too short for the letters: the line stays whole.
    const tiny = layoutLetters([P(0, 0), P(0.05, 0)], false, "FO");
    expect(tiny.labels).toHaveLength(0);
    expect(tiny.runs).toHaveLength(1);
  });

  it("goes round a closed polyline and back to its start", () => {
    const ring = layoutLetters([P(0, 0), P(4, 0), P(4, 4), P(0, 4)], true, "C");
    expect(ring.labels.length).toBe(8);
    const ends = ring.runs.flatMap((run) => [run[0]!, run[run.length - 1]!]);
    expect(ends[0]).toEqual(P(0, 0));
    expect(ends[ends.length - 1]).toEqual(P(0, 0));
  });

  it("sets and takes off letters as a style edit, and the desk draws the letters in the gaps", () => {
    const sheet = { id: "B1", shapes: [line()], layerStates: [] } as unknown as Sheet;
    const lettered = withShapeStyle(sheet, ["l1"], { stroke: { letters: "FO" } });
    expect(lettered.shapes[0]!.stroke.letters).toBe("FO");
    // Another outline edit keeps the letters.
    const heavier = withShapeStyle(lettered, ["l1"], { stroke: { weightIn: 0.03 } });
    expect(heavier.shapes[0]!.stroke.letters).toBe("FO");
    const svg = svgForShape(heavier.shapes[0]!, 96, false);
    expect(svg.match(/class="shape-letters"/g)).toHaveLength(3);
    expect(svg).toContain(">FO</text>");
    const plain = withShapeStyle(heavier, ["l1"], { stroke: { letters: "" } });
    expect(plain.shapes[0]!.stroke).not.toHaveProperty("letters");
    expect(svgForShape(plain.shapes[0]!, 96, false)).not.toContain("shape-letters");
  });
});

describe("printing a lettered line", () => {
  it("prints the runs with gaps and the letters turned with the line", async () => {
    const { applyAction, createProject, findSheet } = await import("../src/document/index.ts");
    const { PdfPageBuilder } = await import("../src/document/pdf-write.ts");
    const { drawShapes } = await import("../src/document/print-shapes.ts");
    let doc = applyAction({ document: createProject({ name: "Letters" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    doc = applyAction({ document: doc, action: { type: "drawLine", sheetId: "B1", a: P(2, 2), b: P(2, 6) } as never });
    const id = findSheet(doc, "B1")!.shapes[0]!.id;
    doc = applyAction({ document: doc, action: { type: "setShapeStyle", sheetId: "B1", shapeIds: [id], style: { stroke: { letters: "FO" } } } });
    const page = new PdfPageBuilder();
    drawShapes(page, findSheet(doc, "B1")!);
    const ops = page.build().operators;
    expect(ops.match(/\(FO\) Tj/g)).toHaveLength(2);
    // Upright and turned 90 degrees on the page: cos 0, sin 1 flipped for PDF's y up.
    expect(ops).toMatch(/0 -1 1 0 [\d.]+ [\d.]+ Tm/);
  });
});
