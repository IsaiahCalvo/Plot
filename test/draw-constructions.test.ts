import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { defaultStroke } from "../src/document/shapes.ts";
import { turnedRectangleCorners } from "../src/document/draw.ts";
import type { Point } from "../src/document/geom.ts";
import {
  addDrawPoint,
  cancelDraw,
  clearDrawPoints,
  commandPrompt,
  commitTypedSpan,
  drawsByDragOut,
  ensureDrawSession,
  finishDraw,
  hasWaitingPoint,
  resetDrawSession,
} from "../src/sheet/draw-ui.ts";
import { installShapeCommands, polygonDraft, rectangleDraft, shapeArgsCardHtml, shapeDistanceLabel, shapeModesHtml } from "../src/sheet/shape-command.ts";
import { exactShortName, searchCommands } from "../src/shell/command-registry.ts";

const p = (xIn: number, yIn: number): Point => ({ xIn, yIn });

function arm(tool: "rectangle" | "polygon") {
  return ensureDrawSession({ sheetId: "S1", tool, circle: "radius", arc: "3point", stroke: defaultStroke() });
}

beforeEach(() => {
  resetDrawSession();
});

afterEach(() => {
  rectangleDraft.by = "corners";
  polygonDraft.by = "free";
  polygonDraft.sides = 6;
});

describe("Rectangle by 3 points", () => {
  beforeEach(() => {
    rectangleDraft.by = "3point";
  });

  it("is drawn by clicks, not one drag, and waits for the third point", () => {
    expect(drawsByDragOut("rectangle")).toBe(false);
    arm("rectangle");
    expect(addDrawPoint(p(1, 1))).toBe("pending");
    expect(hasWaitingPoint()).toBe(true);
    expect(addDrawPoint(p(4, 1))).toBe("pending");
    expect(hasWaitingPoint()).toBe(true);
    expect(commandPrompt("rectangle", 2)).toBe("Set the height, or type it");
  });

  it("commits a plain Rectangle when the side is level", () => {
    arm("rectangle");
    addDrawPoint(p(1, 1));
    addDrawPoint(p(4, 1));
    expect(addDrawPoint(p(2, 3))).toEqual({ type: "drawRectangle", a: p(1, 1), b: p(4, 3), stroke: defaultStroke() });
  });

  it("commits a turned Rectangle whose corners are the three clicks' box", () => {
    arm("rectangle");
    const rad = Math.PI / 6;
    addDrawPoint(p(1, 1));
    addDrawPoint(p(1 + 3 * Math.cos(rad), 1 + 3 * Math.sin(rad)));
    const commit = addDrawPoint(p(0, 4));
    expect(commit && typeof commit === "object" && commit.type).toBe("drawRectangle");
    if (!commit || typeof commit !== "object" || commit.type !== "drawRectangle") return;
    expect(commit.turnDeg).toBeCloseTo(30, 9);
    const corners = turnedRectangleCorners(commit.a, commit.b, commit.turnDeg!);
    expect(corners[0]).toEqual(p(1, 1));
    expect(Math.hypot(corners[1]!.xIn - 1 - 3 * Math.cos(rad), corners[1]!.yIn - 1 - 3 * Math.sin(rad))).toBeLessThan(1e-9);
  });

  it("ignores a third click on the side's own line", () => {
    arm("rectangle");
    addDrawPoint(p(0, 0));
    addDrawPoint(p(2, 0));
    expect(addDrawPoint(p(5, 0))).toBe("pending");
  });

  it("takes a typed length and angle for the side, then a typed height toward the pointer", () => {
    const live = arm("rectangle");
    addDrawPoint(p(1, 1));
    expect(commitTypedSpan(2, 0)).toBeNull();
    expect(live.points[1]!.xIn).toBeCloseTo(3, 9);
    expect(live.points[1]!.yIn).toBeCloseTo(1, 9);
    live.cursor = p(2, 0);
    const commit = commitTypedSpan(0.5, null);
    expect(commit).toMatchObject({ type: "drawRectangle", a: p(1, 1) });
    if (!commit || commit.type !== "drawRectangle") return;
    expect(commit.b.xIn).toBeCloseTo(3, 9);
    expect(commit.b.yIn).toBeCloseTo(0.5, 9);
  });

  it("Esc drops the points and keeps the tool; Done with two points draws nothing", () => {
    arm("rectangle");
    addDrawPoint(p(0, 0));
    addDrawPoint(p(2, 0));
    expect(finishDraw()).toBeNull();
    arm("rectangle");
    addDrawPoint(p(0, 0));
    expect(cancelDraw()).toBe(true);
    expect(hasWaitingPoint()).toBe(false);
  });

  it("2 corners stays a drag-out tool", () => {
    rectangleDraft.by = "corners";
    expect(drawsByDragOut("rectangle")).toBe(true);
  });
});

describe("Regular polygon", () => {
  it("a center and a corner make a hexagon (Inscribed)", () => {
    polygonDraft.by = "inscribed";
    arm("polygon");
    expect(commandPrompt("polygon", 0)).toBe("Set the center");
    expect(addDrawPoint(p(5, 5))).toBe("pending");
    const commit = addDrawPoint(p(7, 5));
    expect(commit).toMatchObject({ type: "drawPolygon" });
    if (!commit || typeof commit !== "object" || commit.type !== "drawPolygon") return;
    expect(commit.points).toHaveLength(6);
    expect(commit.points[0]).toEqual(p(7, 5));
  });

  it("Circumscribed puts the click on the middle of a side", () => {
    polygonDraft.by = "circumscribed";
    polygonDraft.sides = 4;
    arm("polygon");
    addDrawPoint(p(0, 0));
    const commit = addDrawPoint(p(1, 0));
    if (!commit || typeof commit !== "object" || commit.type !== "drawPolygon") throw new Error("no polygon");
    expect(commit.points).toHaveLength(4);
    const [a, b] = [commit.points[3]!, commit.points[0]!];
    expect((a.xIn + b.xIn) / 2).toBeCloseTo(1, 9);
    expect((a.yIn + b.yIn) / 2).toBeCloseTo(0, 9);
  });

  it("a typed radius finishes it at that size", () => {
    polygonDraft.by = "inscribed";
    polygonDraft.sides = 3;
    const live = arm("polygon");
    addDrawPoint(p(2, 2));
    live.cursor = p(2, 0);
    const commit = commitTypedSpan(1, null);
    if (!commit || commit.type !== "drawPolygon") throw new Error("no polygon");
    expect(commit.points).toHaveLength(3);
    expect(commit.points[0]!.xIn).toBeCloseTo(2, 9);
    expect(commit.points[0]!.yIn).toBeCloseTo(1, 9);
  });

  it("a new choice drops what was placed but keeps the tool armed", () => {
    arm("polygon");
    addDrawPoint(p(0, 0));
    polygonDraft.by = "inscribed";
    clearDrawPoints();
    expect(addDrawPoint(p(3, 3))).toBe("pending");
    expect(addDrawPoint(p(4, 3))).toMatchObject({ type: "drawPolygon" });
  });

  it("Free still draws click by click", () => {
    arm("polygon");
    addDrawPoint(p(0, 0));
    expect(addDrawPoint(p(1, 0))).toBe("pending");
    expect(addDrawPoint(p(1, 1))).toBe("pending");
  });
});

describe("the command bar and the command line", () => {
  it("shows each tool's choices and the Sides pill only for a regular polygon", () => {
    expect(shapeModesHtml("rectangle")).toContain('data-rectangle-by="3point"');
    expect(shapeModesHtml("polygon")).toContain('data-polygon-by="circumscribed"');
    expect(shapeArgsCardHtml("polygon", 0, false)).toBeNull();
    polygonDraft.by = "inscribed";
    expect(shapeArgsCardHtml("polygon", 0, false)).toContain("data-polygon-sides");
    expect(shapeDistanceLabel("polygon", 1)).toBe("Radius");
    rectangleDraft.by = "3point";
    expect(shapeDistanceLabel("rectangle", 1)).toBe("Length");
    expect(shapeDistanceLabel("rectangle", 2)).toBe("Height");
  });

  it("answers RECTANG, REC, POL and POLYGON", () => {
    installShapeCommands();
    expect(exactShortName("RECTANG")?.id).toBe("tool:rectangle");
    expect(exactShortName("REC")?.id).toBe("tool:rectangle");
    expect(exactShortName("POL")?.id).toBe("tool:polygon");
    expect(exactShortName("POLYGON")?.id).toBe("tool:polygon-regular");
    expect(searchCommands("hexagon").map((c) => c.id)).toContain("tool:polygon-regular");
    expect(searchCommands("rectangle 3").map((c) => c.id)).toContain("tool:rectangle-3point");
  });
});
