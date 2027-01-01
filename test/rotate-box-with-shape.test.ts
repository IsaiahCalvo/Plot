import { resizeArrowCursor } from "../src/sheet/arrow-cursor.ts";
import { describe, expect, it } from "vitest";
import { defaultStroke, frameMiddle, frameToPaper, mirrorShapeAbout, parseShape, resizeInFrame, rotateShapeAbout, shapeFrame, shapeTurnDeg, type Shape } from "../src/document/shapes.ts";
import { kitSvg, kitTurnOf } from "../src/sheet/handle-svg.ts";
import { boxHandles } from "../src/sheet/handles.ts";
import { svgForHandles } from "../src/sheet/draw-ui.ts";
import { beginGroupTurn, endGroupTurn, groupTurnFor, setGroupTurn } from "../src/sheet/group-turn.ts";

/**
 * Survey turns the selection box with the Shape (SVGSelectionOverlay's
 * `rotate(angle, cx, cy)`, useSVGInteraction's rotation-aware resize).
 */
const rect = (x: number, y: number, w: number, h: number): Shape => ({
  id: "r",
  layerId: "shapes",
  stroke: defaultStroke(),
  geom: { kind: "rectangle", a: { xIn: x, yIn: y }, b: { xIn: x + w, yIn: y + h } },
});

const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-6);

describe("a turned Shape keeps its own box", () => {
  it("records the turn and keeps the box its upright size", () => {
    const turned = rotateShapeAbout(rect(0, 0, 4, 2), 30);
    expect(turned.turnDeg).toBe(30);
    const frame = shapeFrame(turned);
    near(frame.deg, 30);
    const upright = shapeFrame(rect(0, 0, 4, 2)).box;
    near(frame.box.widthIn, upright.widthIn);
    near(frame.box.heightIn, upright.heightIn);
    near(frameMiddle(frame).xIn, 2);
    near(frameMiddle(frame).yIn, 1);
  });

  it("adds turns up and drops a turn back to upright", () => {
    const shape = rotateShapeAbout(rotateShapeAbout(rect(0, 0, 4, 2), 30), 20);
    expect(shape.turnDeg).toBe(50);
    expect(rotateShapeAbout(shape, -50).turnDeg).toBeUndefined();
  });

  it("saves and reads the turn", () => {
    const shape = rotateShapeAbout(rect(0, 0, 4, 2), 30);
    expect(parseShape(JSON.parse(JSON.stringify(shape))).turnDeg).toBe(30);
  });

  it("a mirror turns the box the mirrored way", () => {
    const shape = rotateShapeAbout(rect(0, 0, 4, 2), 30);
    const flipped = mirrorShapeAbout(shape, { xIn: 0, yIn: 0 }, { xIn: 1, yIn: 0 });
    expect(shapeTurnDeg(flipped)).toBe(-30);
  });
});

describe("resizing a turned Shape (Survey's rotation-aware resize)", () => {
  it("grows along its own sides and keeps its turn", () => {
    const shape = rotateShapeAbout(rect(0, 0, 4, 2), 30);
    const frame = shapeFrame(shape);
    // Pull the right side 1 in out, holding the left side: the new upright box, laid back on the paper.
    const left = frameToPaper(frame, { xIn: frame.box.xIn, yIn: frame.box.yIn + frame.box.heightIn / 2 });
    const pad = (frame.box.widthIn - 4) / 2;
    const w = 5;
    const h = 2;
    const middle = frameToPaper(frame, { xIn: frame.box.xIn + pad + w / 2, yIn: frame.box.yIn + frame.box.heightIn / 2 });
    const grown = resizeInFrame(shape, { xIn: middle.xIn - w / 2, yIn: middle.yIn - h / 2, widthIn: w, heightIn: h });
    expect(grown.turnDeg).toBe(30);
    const after = shapeFrame(grown);
    near(after.box.widthIn - pad * 2, 5);
    near(after.box.heightIn - pad * 2, 2);
    const leftAfter = frameToPaper(after, { xIn: after.box.xIn, yIn: after.box.yIn + after.box.heightIn / 2 });
    near(leftAfter.xIn, left.xIn);
    near(leftAfter.yIn, left.yIn);
  });
});

describe("the handle kit turns as one", () => {
  it("wraps the kit in Survey's rotate about the given point and turns the cursors", () => {
    const box = { xIn: 1, yIn: 1, widthIn: 2, heightIn: 1 };
    const handles = boxHandles({ box, zoom: 1 });
    const svg = kitSvg({ handles, box, px: 96, zoom: 1, own: (h) => `data-handle="${h.id}"`, turn: { deg: 45, xIn: 2, yIn: 1.5 } });
    expect(svg.startsWith(`<g class="kit-turn" data-kit-turn="45" transform="rotate(45 192 144)">`)).toBe(true);
    // The top-left corner pulls straight up once the box turns 45 degrees.
    const cursor = resizeArrowCursor(90, "ns-resize").replaceAll('"', "&quot;");
    expect(svg).toContain(`data-handle="tl" style="cursor:${cursor}"`);
    const group = { getAttribute: () => "45" };
    expect(kitTurnOf({ closest: () => group } as unknown as Element)).toBe(45);
    expect(kitTurnOf(null)).toBe(0);
  });

  it("an upright kit has no turn group", () => {
    const box = { xIn: 1, yIn: 1, widthIn: 2, heightIn: 1 };
    expect(kitSvg({ handles: boxHandles({ box, zoom: 1 }), box, px: 96, zoom: 1, own: () => "" })).not.toContain("kit-turn");
  });

  it("a turned Shape's handles are drawn turned", () => {
    const circle: Shape = { id: "c", layerId: "shapes", stroke: defaultStroke(), geom: { kind: "circle", cx: 2, cy: 2, r: 1, construction: "radius" } };
    expect(svgForHandles(rotateShapeAbout(circle, 30, { xIn: 0, yIn: 0 }), 96, 1)).toContain('data-kit-turn="30"');
  });
});

describe("a group's live turn (Survey's tilted group frame)", () => {
  it("holds the press box and the turn until the drag ends", () => {
    const box = { xIn: 0, yIn: 0, widthIn: 2, heightIn: 2 };
    beginGroupTurn("a|b", box, { xIn: 1, yIn: 1 });
    setGroupTurn(25);
    expect(groupTurnFor("a|b")?.deg).toBe(25);
    expect(groupTurnFor("c")).toBeNull();
    endGroupTurn();
    expect(groupTurnFor("a|b")).toBeNull();
  });
});
