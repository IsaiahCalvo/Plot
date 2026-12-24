import { afterEach, describe, expect, it } from "vitest";
import { bumpInOf, bumpLevel, MAX_BUMP, readBump, withCloudBump } from "../src/document/cloud-bump.ts";
import { cloudBorderPaths } from "../src/document/cloud-border.ts";
import { fillRing } from "../src/document/fill-style.ts";
import { withShapeStyle } from "../src/document/fill-style-actions.ts";
import { setWeightPaper } from "../src/document/line-weight.ts";
import { defaultStroke, parseShape, rotateShapeAbout, shapeTurnDeg, type Shape } from "../src/document/shapes.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { defaultToolSettings, paintForTool, parseToolSettings, withToolPaint } from "../src/document/tool-settings.ts";
import { startsOnBox } from "../src/document/vertex-edit.ts";
import { lineCardBodyHtml } from "../src/shell/line-card.ts";
import { styleKeyOf } from "../src/shell/style-swatch.ts";

/** KAL-1001: a Cloud drawn, sized, picked and turned as Survey's is. */
const TABLOID = 24 / 11;
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const shape = (geom: unknown, more: object = {}): Shape => ({ id: "c", layerId: "layer-shapes", stroke: defaultStroke(), geom, ...more }) as Shape;
const cloud = (more: object = {}): Shape => shape({ kind: "cloud", a: P(2, 2), b: P(14, 8) }, more);
const sheet = (one: Shape): Sheet => ({ id: "B1", shapes: [one], devices: [], layerStates: [] }) as unknown as Sheet;
const bumps = (one: Shape): number => cloudBorderPaths(one).reduce((sum, sub) => sum + sub.segments.length, 0);

afterEach(() => setWeightPaper(1));

describe("a cloud's bump size", () => {
  it("counts in Survey's steps of 14 printed points, up to 80", () => {
    expect(bumpInOf(2)).toBeCloseTo(28 / 72, 9);
    expect(bumpInOf(5)).toBeCloseTo(70 / 72, 9);
    expect(bumpInOf(MAX_BUMP)).toBeCloseTo(80 / 72, 9);
    setWeightPaper(TABLOID);
    expect(bumpInOf(2)).toBeCloseTo((28 / 72) * TABLOID, 9);
    for (let level = 1; level <= MAX_BUMP; level += 1) expect(bumpLevel({ bumpIn: bumpInOf(level) })).toBe(level);
  });

  it("reads whole numbers only, and stops at the widest", () => {
    expect(readBump(" 3 ")).toBe(3);
    expect(readBump("20")).toBe(MAX_BUMP);
    for (const text of ["", "0", "2.5", "big", "-1"]) expect(readBump(text)).toBeNull();
  });

  it("draws fewer, wider bumps as it grows, and the fill follows", () => {
    const small = cloud();
    const large = cloud({ stroke: defaultStroke({ bumpIn: bumpInOf(4) }) });
    expect(bumps(large)).toBeLessThan(bumps(small) * 0.7);
    expect(fillRing(large)!.length).toBeLessThan(fillRing(small)!.length * 0.7);
  });

  it("is kept in the job file, and a cloud from before keeps the bumps it had", () => {
    const wide = cloud({ stroke: defaultStroke({ bumpIn: 1.2 }) });
    expect(parseShape(JSON.parse(JSON.stringify(wide))).stroke.bumpIn).toBe(1.2);
    expect(parseShape(JSON.parse(JSON.stringify(cloud()))).stroke).not.toHaveProperty("bumpIn");
    // The old size is the one a cloud with none draws, so it adds nothing to the file.
    expect(defaultStroke({ bumpIn: 28 / 72 })).not.toHaveProperty("bumpIn");
  });

  it("a new cloud border starts at 2 on this paper, and picking Cloud again leaves a set size alone", () => {
    setWeightPaper(TABLOID);
    const box = shape({ kind: "rectangle", a: P(2, 2), b: P(14, 8) });
    const first = withShapeStyle(sheet(box), ["c"], { border: "cloud" });
    expect(bumpLevel(first.shapes[0]!.stroke)).toBe(2);
    expect(first.shapes[0]!.stroke.bumpIn).toBeCloseTo((28 / 72) * TABLOID, 9);
    const set = withShapeStyle(first, ["c"], { stroke: { bumpIn: bumpInOf(5) } });
    expect(bumpLevel(withShapeStyle(set, ["c"], { border: "cloud" }).shapes[0]!.stroke)).toBe(5);
  });

  it("the tool keeps it in printed size, so it reads the same on another paper and after a reload", () => {
    setWeightPaper(TABLOID);
    const paint = paintForTool(defaultToolSettings(), "cloud");
    expect(bumpLevel(withCloudBump(paint.stroke))).toBe(2);
    const kept = parseToolSettings(JSON.parse(JSON.stringify(withToolPaint(defaultToolSettings(), "cloud", { ...paint, stroke: { ...paint.stroke, bumpIn: bumpInOf(4) } }))));
    expect(bumpLevel(paintForTool(kept, "cloud").stroke)).toBe(4);
    setWeightPaper(1);
    expect(paintForTool(kept, "cloud").stroke.bumpIn).toBeCloseTo(56 / 72, 9);
  });
});

describe("a Cloud's line style and handles", () => {
  it("reads Cloud, not Solid, and lists Cloud in its place", () => {
    expect(styleKeyOf(cloud())).toBe("cloud");
    expect(styleKeyOf(cloud({ stroke: defaultStroke({ dash: [0.08, 0.05] }) }))).not.toBe("cloud");
    const html = lineCardBodyHtml({ pt: 2, pct: 100, style: "cloud", color: "#ff0000", byLayer: { weight: false, dash: false }, canCloud: true, onlyCloud: true }, ["style"]);
    expect(html).toContain('data-line-style="cloud"');
    expect(html).not.toContain('data-line-style="solid"');
  });

  it("picking Cloud takes the dashes off a Cloud", () => {
    const next = withShapeStyle(sheet(cloud({ stroke: defaultStroke({ dash: [0.08, 0.05] }) })), ["c"], { border: "cloud" });
    expect(next.shapes[0]!.stroke.dash).toEqual([]);
    expect(next.shapes[0]).not.toHaveProperty("border");
  });

  it("starts on its box, and turns all four corners with the angle kept", () => {
    expect(startsOnBox(cloud())).toBe(true);
    const turned = rotateShapeAbout(cloud(), 30);
    expect(shapeTurnDeg(turned)).toBeCloseTo(30, 9);
    const ring = turned.geom.kind === "cloud" ? turned.geom.points! : [];
    expect(ring).toHaveLength(4);
    expect(Math.hypot(ring[1]!.xIn - ring[0]!.xIn, ring[1]!.yIn - ring[0]!.yIn)).toBeCloseTo(12, 9);
    expect(Math.atan2(ring[1]!.yIn - ring[0]!.yIn, ring[1]!.xIn - ring[0]!.xIn)).toBeCloseTo(Math.PI / 6, 9);
  });
});
