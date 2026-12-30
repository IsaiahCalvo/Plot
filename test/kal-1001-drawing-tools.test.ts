import { describe, expect, it, vi } from "vitest";
import { ellipseInBox, ellipseRing, isEllipse, squareBoxEnd } from "../src/document/ellipse.ts";
import { canCloud, cloudBorderPaths } from "../src/document/cloud-border.ts";
import { commonPt, MAX_WEIGHT_PT, readWeightPt, sliderAtPt, sliderPtAt, stepPt, weightInOf, weightLabel, WEIGHTS_PT } from "../src/document/line-weight.ts";
import { applyAction, createProject } from "../src/document/model.ts";
import { findSheet } from "../src/document/sheet.ts";
import { shapePrintPaths } from "../src/document/print-shape-geometry.ts";
import { defaultStroke, type Shape } from "../src/document/shapes.ts";
import { defaultToolSettings, parseToolSettings, paintForTool, quickColorsFor, withToolPaint } from "../src/document/tool-settings.ts";
import { LINE_STYLES, lineCardBodyHtml, type LineFacts } from "../src/shell/line-card.ts";
import { showWordsRow, styleRowHtml } from "../src/shell/style-row.ts";
import { DOCK_GROUPS } from "../src/shell/tool-bar.ts";

vi.mock("../src/sheet/pdfjs.ts", () => ({}));

const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const job = () => applyAction({ document: createProject({ name: "Tools" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });

describe("line widths in points (KAL-1001)", () => {
  it("offers Survey's twelve and says each as Survey does", () => {
    expect(WEIGHTS_PT).toEqual([1, 2, 3, 4, 6, 8, 10, 12, 16, 20, 32, 50]);
    for (const pt of WEIGHTS_PT) expect(weightLabel(weightInOf(pt))).toBe(`${pt} pt`);
    expect(weightLabel(0.015)).toBe("1.1 pt");
  });

  it("reads a typed width, holds it in range, and refuses words", () => {
    expect(readWeightPt(" 2.5 pt ")).toBe(2.5);
    expect(readWeightPt("999")).toBe(MAX_WEIGHT_PT);
    expect(readWeightPt("0")).toBe(0.5);
    for (const bad of ["", "thick", "-2", "1.2.3", "."]) expect(readWeightPt(bad), bad).toBeNull();
  });

  it("puts every pick on the slider where the slider reads it back", () => {
    for (const pt of WEIGHTS_PT) expect(sliderPtAt(sliderAtPt(pt))).toBe(pt);
    expect(sliderPtAt(-1)).toBe(1);
    expect(sliderPtAt(2)).toBe(50);
    // Each round number is one even step on (KAL-1064).
    [1, 2, 5, 10, 20, 50].forEach((pt, i) => expect(sliderAtPt(pt)).toBeCloseTo(i / 5, 9));
    expect([stepPt(1, 1), stepPt(10, 1), stepPt(10, -1), stepPt(0.5, -1), stepPt(50, 1)]).toEqual([1.5, 11, 9.5, 0.5, 50]);
  });

  it("shows one width for a pick only when all agree", () => {
    const s = (pt: number) => defaultStroke({ weightIn: weightInOf(pt) });
    expect(commonPt([s(2), s(2)])).toBe(2);
    expect(commonPt([s(2), s(3)])).toBeNull();
  });

  it("draws and keeps a 50 pt line, and refuses one thicker than 50 pt on 11x17", () => {
    let doc = job();
    doc = applyAction({ document: doc, action: { type: "drawLine", sheetId: "B1", a: P(2, 2), b: P(8, 2) } as never });
    const id = findSheet(doc, "B1")!.shapes[0]!.id;
    const style = (weightIn: number) => ({ type: "setShapeStyle", sheetId: "B1", shapeIds: [id], style: { stroke: { weightIn } } }) as never;
    expect(findSheet(applyAction({ document: doc, action: style(50 / 72) }), "B1")!.shapes[0]!.stroke.weightIn).toBeCloseTo(50 / 72, 6);
    expect(() => applyAction({ document: doc, action: style(110 / 72) })).toThrow();
  });
});

describe("the ellipse fills its box (KAL-1001)", () => {
  it("touches all four sides, whichever corner the drag began at", () => {
    for (const geom of [ellipseInBox(P(1, 1), P(5, 3)), ellipseInBox(P(5, 3), P(1, 1))]) {
      expect(isEllipse(geom)).toBe(true);
      const ring = ellipseRing(geom);
      const xs = ring.map((p) => p.xIn);
      const ys = ring.map((p) => p.yIn);
      expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([1, 5, 1, 3].map((v) => expect.closeTo(v, 6)));
      expect(ring[0]).not.toEqual(ring.at(-1));
    }
  });

  it("is a circle under Shift, growing the way of the drag", () => {
    expect(squareBoxEnd(P(4, 4), P(1, 5))).toEqual(P(1, 7));
    expect(squareBoxEnd(P(4, 4), P(5, 1))).toEqual(P(7, 1));
  });

  it("takes a cloud border, and prints one", () => {
    const shape = { id: "e", layerId: "shapes", stroke: defaultStroke(), geom: ellipseInBox(P(1, 1), P(5, 3)), border: "cloud" } as unknown as Shape;
    expect(canCloud(shape)).toBe(true);
    expect(cloudBorderPaths(shape).length).toBeGreaterThan(0);
    expect(JSON.stringify(shapePrintPaths(shape))).not.toBe(JSON.stringify(shapePrintPaths({ ...shape, border: undefined })));
  });
});

describe("the next mark's cloud border (KAL-1001)", () => {
  it("is on the mark just drawn and on no other", () => {
    let doc = job();
    doc = applyAction({ document: doc, action: { type: "drawRectangle", sheetId: "B1", a: P(1, 1), b: P(3, 3) } as never });
    doc = applyAction({ document: doc, action: { type: "drawRectangle", sheetId: "B1", a: P(4, 1), b: P(6, 3), border: "cloud" } as never });
    expect(findSheet(doc, "B1")!.shapes.map((shape) => shape.border)).toEqual([undefined, "cloud"]);
  });

  it("is kept with the tool's other settings, and anything else in the file is not a border", () => {
    const kept = withToolPaint(defaultToolSettings(), "rectangle", { ...paintForTool(defaultToolSettings(), "rectangle"), border: "cloud" });
    expect(paintForTool(parseToolSettings(JSON.parse(JSON.stringify(kept))), "rectangle").border).toBe("cloud");
    const odd = JSON.parse(JSON.stringify(kept));
    odd.paint.rectangle.border = "zigzag";
    expect(paintForTool(parseToolSettings(odd), "rectangle")).not.toHaveProperty("border");
  });
});

describe("the settings row over the tools (KAL-1001)", () => {
  const openers = (tool: string) => [...styleRowHtml(tool).matchAll(/data-line-open="([^"]+)"/g)].map((m) => m[1]);

  it("has Survey's settings in Survey's order for each tool", () => {
    expect(openers("rectangle")).toEqual(["weight", "opacity", "style"]);
    expect(openers("arrow")).toEqual(["weight", "opacity", "style", "ends"]);
    expect(openers("line")).toEqual(["weight", "opacity", "style", "ends"]);
    expect(openers("pen")).toEqual(["pen", "weight", "opacity"]);
    expect(openers("callout")).toEqual(["weight", "opacity", "style", "head"]);
    expect(openers("text")).toEqual(["weight", "opacity", "style"]);
    showWordsRow(true);
    expect(styleRowHtml("text")).toContain('aria-label="Text size"');
    showWordsRow(false);
    expect(styleRowHtml("text")).not.toContain('aria-label="Text size"');
    for (const tool of ["select", "move", "hatch", "wall"]) expect(styleRowHtml(tool), tool).toBe("");
  });

  it("gives a one-color tool three discs and Custom color, and the others one ring", () => {
    for (const tool of ["pen", "highlighter", "line", "arrow", "polyline"]) {
      const html = styleRowHtml(tool);
      expect([...html.matchAll(/role="radio"[^>]*data-value="([^"]+)"/g)].map((m) => m[1])).toEqual(quickColorsFor(tool)!.map((c) => c.value));
      expect(html).toContain('aria-label="Custom color"');
      expect(html).not.toContain("style-ring");
    }
    for (const tool of ["rectangle", "circle", "polygon", "text", "callout"]) {
      expect(quickColorsFor(tool)).toBeNull();
      expect(styleRowHtml(tool).match(/class="style-ring/g)).toHaveLength(1);
    }
    expect(quickColorsFor("highlighter")!.map((c) => c.label)).toEqual(["Yellow", "Green", "Pink"]);
  });

  it("offers Cloud only where a mark can have it", () => {
    const facts: LineFacts = { pt: 2, pct: 100, style: "solid", color: "#ff0000", byLayer: { weight: false, dash: false }, canCloud: true };
    expect(LINE_STYLES.at(-1)!.label).toBe("Cloud");
    expect(lineCardBodyHtml(facts, ["style"])).toContain('data-line-style="cloud"');
    expect(lineCardBodyHtml({ ...facts, canCloud: false }, ["style"])).not.toContain('data-line-style="cloud"');
  });
});

describe("the tool groups (KAL-1001)", () => {
  it("are Survey's five in its order, then Plot's own, with each tool in one group", () => {
    expect(DOCK_GROUPS.map((group) => group.title)).toEqual(["Draw", "Shapes", "Text", "Measure", "Insert", "Elements", "Modify", "Edit"]);
    const names = DOCK_GROUPS.flatMap((group) => group.menu.map((entry) => (entry.kind === "tool" ? entry.tool : entry.label)));
    expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
    // What the closed bar shows is always in its own menu too.
    for (const group of DOCK_GROUPS) for (const face of group.faces) expect(group.menu).toContainEqual(face);
  });
});
