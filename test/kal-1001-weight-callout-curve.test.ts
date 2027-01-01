import { afterEach, describe, expect, it } from "vitest";
import { asPrinted, commonPt, weightInOf, weightLabel } from "../src/document/line-weight.ts";
import { applyAction, createProject, type PlotDocument } from "../src/document/model.ts";
import { savePreset, usePreset } from "../src/document/tool-sets.ts";
import { defaultToolSettings, paintForTool, parseToolSettings, withToolPaint } from "../src/document/tool-settings.ts";
import { boxTurnCorners, defaultStroke, distanceToShape, geomPoints, lineRun, shapeFrame, shapeTurnDeg, textBoxOf, type ArrowGeom, type CalloutGeom, type Shape, type TextGeom } from "../src/document/shapes.ts";
import { findSheet } from "../src/document/sheet.ts";
import { eraseRadiusIn, setErasePt } from "../src/shell/chrome-state.ts";
import { setRealSize } from "../src/shell/real-size.ts";

const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const job = (): PlotDocument => applyAction({ document: createProject({ name: "Tools" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
const act = (document: PlotDocument, action: unknown): PlotDocument => applyAction({ document, action: action as never });
const only = (document: PlotDocument): Shape => findSheet(document, "B1")!.shapes[0]!;

afterEach(() => setRealSize(undefined));

describe("a line's thickness is what it prints (KAL-1001)", () => {
  it("prints Survey's 2 pt line at 2 pt on 11x17 and on Arch D", () => {
    for (const paper of ["ansiB", undefined] as const) {
      setRealSize(paper);
      const { stroke } = paintForTool(defaultToolSettings(), "line");
      expect(asPrinted(stroke.weightIn) * 72).toBeCloseTo(2, 9);
      expect(weightLabel(stroke.weightIn)).toBe("2 pt");
      expect(commonPt([stroke])).toBe(2);
    }
    setRealSize("ansiB");
    expect(paintForTool(defaultToolSettings(), "line").stroke.weightIn).toBeCloseTo((2 / 72) * (24 / 11), 9);
  });

  it("keeps a picked thickness as printed points from one paper to the next", () => {
    setRealSize("ansiB");
    const picked = withToolPaint(defaultToolSettings(), "arrow", { stroke: defaultStroke({ weightIn: weightInOf(50) }) });
    const saved = parseToolSettings(JSON.parse(JSON.stringify(picked)));
    expect(weightLabel(paintForTool(saved, "arrow").stroke.weightIn)).toBe("50 pt");
    setRealSize(undefined);
    expect(weightLabel(paintForTool(saved, "arrow").stroke.weightIn)).toBe("50 pt");
  });

  it("keeps a Tool set's thickness the same way, and spots the same tool twice", () => {
    setRealSize("ansiB");
    const paint = paintForTool(defaultToolSettings(), "pen");
    const kept = savePreset(defaultToolSettings(), "pen", paint, "Pen");
    expect(() => savePreset(kept, "pen", paint, "Pen")).toThrow();
    setRealSize(undefined);
    const { settings } = usePreset(kept, kept.toolSets[0]!.presets[0]!.id);
    expect(weightLabel(paintForTool(settings, "pen").stroke.weightIn)).toBe("3 pt");
  });

  it("measures the eraser on the printed page", () => {
    setErasePt("36");
    expect(eraseRadiusIn()).toBeCloseTo(0.25, 9);
    setRealSize("ansiB");
    expect(eraseRadiusIn()).toBeCloseTo(0.25 * (24 / 11), 9);
    setErasePt("20");
  });
});

describe("a Callout's words and arrow (KAL-1001)", () => {
  const drawn = (): PlotDocument => act(job(), { type: "drawCallout", sheetId: "B1", tip: P(4, 8), knee: P(5, 7), origin: P(6, 4), widthIn: 2, heightIn: 1, text: "Check" });

  it("keeps the tip where it points when its words move or change size", () => {
    const before = only(drawn()).geom as CalloutGeom;
    let doc = drawn();
    doc = act(doc, { type: "moveShapes", sheetId: "B1", shapeIds: [only(doc).id], dxIn: 3, dyIn: 1, holdTips: true });
    const words = only(doc).geom as CalloutGeom;
    expect(words.tip).toEqual(before.tip);
    expect(textBoxOf(words)).toMatchObject({ xIn: 9, yIn: 5 });
    doc = act(doc, { type: "resizeShape", sheetId: "B1", shapeId: only(doc).id, box: { xIn: 9, yIn: 5, widthIn: 4, heightIn: 2 }, words: true });
    expect((only(doc).geom as CalloutGeom).tip).toEqual(before.tip);
    expect(textBoxOf(only(doc).geom as CalloutGeom)).toEqual({ xIn: 9, yIn: 5, widthIn: 4, heightIn: 2 });
  });

  it("moves whole when its arrow is dragged", () => {
    let doc = drawn();
    const { tip } = only(doc).geom as CalloutGeom;
    doc = act(doc, { type: "moveShapes", sheetId: "B1", shapeIds: [only(doc).id], dxIn: 3, dyIn: 1 });
    expect((only(doc).geom as CalloutGeom).tip).toEqual({ xIn: tip.xIn + 3, yIn: tip.yIn + 1 });
  });
});

describe("a bent Arrow (KAL-1001)", () => {
  const drawn = (): PlotDocument => act(job(), { type: "drawArrow", sheetId: "B1", a: P(2, 4), b: P(8, 4) });
  const op = (doc: PlotDocument, edit: unknown): PlotDocument => act(doc, { type: "editShapeVertex", sheetId: "B1", shapeId: only(doc).id, op: edit });

  it("curves through its middle dot, and goes straight again when the dot goes", () => {
    let doc = op(drawn(), { op: "insert", after: 0, point: P(5, 2), curve: true });
    const bent = only(doc).geom as ArrowGeom;
    expect(bent).toMatchObject({ curved: true, mid: P(5, 2) });
    const run = lineRun(bent);
    expect(run[0]).toEqual(bent.a);
    expect(run.at(-1)).toEqual(bent.b);
    expect(run.some((p) => Math.hypot(p.xIn - 5, p.yIn - 2) < 1e-6)).toBe(true);
    // No corner: each piece turns a little from the last.
    for (let i = 2; i < run.length; i += 1) {
      const turn = Math.atan2(run[i]!.yIn - run[i - 1]!.yIn, run[i]!.xIn - run[i - 1]!.xIn) - Math.atan2(run[i - 1]!.yIn - run[i - 2]!.yIn, run[i - 1]!.xIn - run[i - 2]!.xIn);
      expect(Math.abs(turn)).toBeLessThan(0.2);
    }
    expect(Math.min(...geomPoints(bent).map((p) => p.yIn))).toBeCloseTo(2, 6);
    doc = op(doc, { op: "remove", index: 1 });
    expect(only(doc).geom).not.toHaveProperty("curved");
    expect(lineRun(only(doc).geom as ArrowGeom)).toEqual([P(2, 4), P(8, 4)]);
  });

  it("keeps a plain corner from an older job a corner", () => {
    const corner = only(op(drawn(), { op: "insert", after: 0, point: P(5, 2) })).geom as ArrowGeom;
    expect(corner).not.toHaveProperty("curved");
    expect(lineRun(corner)).toEqual([P(2, 4), P(5, 2), P(8, 4)]);
  });
});

describe("a turned Text box (KAL-1001)", () => {
  const drawn = (): PlotDocument => act(job(), { type: "drawText", sheetId: "B1", origin: P(4, 4), widthIn: 2, heightIn: 1, text: "Check" });
  const turn = (doc: PlotDocument, deg: number): PlotDocument => act(doc, { type: "rotateShape", sheetId: "B1", shapeId: only(doc).id, deg });

  it("turns about its middle by its handle, keeps its box and its words, and turns back level", () => {
    const before = only(drawn());
    const turned = only(turn(drawn(), 90));
    expect(turned.geom).toEqual(before.geom);
    expect(shapeTurnDeg(turned)).toBe(90);
    const g = before.geom as TextGeom;
    const middle = P(g.origin.xIn + g.widthIn / 2, g.origin.yIn + g.heightIn / 2);
    const ys = boxTurnCorners(turned).map((p) => p.yIn);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(g.widthIn, 6);
    // It is picked where it stands, not where it stood.
    expect(distanceToShape(P(middle.xIn, middle.yIn + g.widthIn / 2 - 0.05), turned)).toBe(0);
    expect(distanceToShape(P(middle.xIn + g.widthIn / 2 - 0.02, middle.yIn), turned)).toBeGreaterThan(0);
    expect(shapeFrame(turned)).toMatchObject({ deg: 90 });
    const level = only(turn(turn(drawn(), 90), -90));
    expect(level.turnDeg).toBeUndefined();
    expect(level.geom).toEqual(before.geom);
  });

  it("grows along its own sides and keeps its turn", () => {
    let doc = turn(drawn(), 30);
    const { box } = shapeFrame(only(doc));
    doc = act(doc, { type: "resizeShape", sheetId: "B1", shapeId: only(doc).id, box: { ...box, widthIn: 4 } });
    expect(shapeTurnDeg(only(doc))).toBeCloseTo(30, 6);
    expect((only(doc).geom as TextGeom).widthIn).toBeCloseTo(4, 6);
  });
});
