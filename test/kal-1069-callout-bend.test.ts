import { describe, expect, it } from "vitest";
import { calloutFollowing, calloutKneeFor } from "../src/document/callout-bend.ts";
import { moveCalloutArrowTip } from "../src/document/callout-arrows.ts";
import { calloutLeaderRuns, calloutWithBox, scaleShapeAbout, type CalloutGeom, type Shape } from "../src/document/shapes.ts";
import { fitTextGeom } from "../src/document/print-text.ts";
import { sizedTextGeom } from "../src/document/text-size.ts";
import { textGeomWithLook } from "../src/document/text-look.ts";
import { applyVertexOp } from "../src/document/vertex-edit.ts";

const LEG = 18 / 72;
const BOX = { origin: { xIn: 5, yIn: 4 }, widthIn: 120 / 72, heightIn: 32 / 72 };
const LONG = "RELOCATE THIS CAMERA TO THE NORTH WALL AND PATCH IT TO THE CLOSET ON THE SECOND FLOOR";

function callout(tip: { xIn: number; yIn: number }, more: Partial<CalloutGeom> = {}): CalloutGeom {
  return { kind: "callout", tip, ...calloutKneeFor(tip, BOX), ...BOX, text: "", ...more };
}
/** The line leaves the middle of a side, straight out. */
function leavesMiddle(geom: CalloutGeom): void {
  const [, knee, from] = calloutLeaderRuns(geom)[0]!;
  const middleX = geom.origin.xIn + geom.widthIn / 2;
  const middleY = geom.origin.yIn + geom.heightIn / 2;
  const sideways = Math.abs(from!.yIn - middleY) < 1e-9 && Math.abs(knee!.yIn - middleY) < 1e-9;
  const upright = Math.abs(from!.xIn - middleX) < 1e-9 && Math.abs(knee!.xIn - middleX) < 1e-9;
  expect(sideways || upright).toBe(true);
}

describe("a Callout's bend (KAL-1069)", () => {
  it("leaves the middle of the side that faces the tip, by a short leg", () => {
    expect(callout({ xIn: 2, yIn: 6 }).knee).toEqual({ xIn: 5 - LEG, yIn: 4 + BOX.heightIn / 2 });
    expect(callout({ xIn: 6, yIn: 1 }).knee).toEqual({ xIn: 5 + BOX.widthIn / 2, yIn: 4 - LEG });
    for (const tip of [{ xIn: 2, yIn: 2 }, { xIn: 9, yIn: 7 }, { xIn: 6, yIn: 8 }, { xIn: 9, yIn: 4.2 }]) leavesMiddle(callout(tip));
  });

  it("goes with the box as the words make it taller, by typing, size or bold", () => {
    const geom = callout({ xIn: 2, yIn: 6 });
    for (const next of [fitTextGeom({ ...geom, text: LONG }), sizedTextGeom({ ...geom, text: LONG }, 18), textGeomWithLook({ ...geom, text: LONG }, { weight: "regular" })]) {
      expect(next.heightIn).toBeGreaterThan(geom.heightIn);
      leavesMiddle(next);
    }
  });

  it("goes with the box when he moves it, to another side too, and with the tip", () => {
    const geom = callout({ xIn: 2, yIn: 6 });
    const over = calloutWithBox(geom, { xIn: 1.5, yIn: 1, widthIn: 2, heightIn: 0.5 });
    expect(over.knee).toEqual({ xIn: 2.5, yIn: 1.5 + LEG });
    leavesMiddle(moveCalloutArrowTip(geom, 0, { xIn: 9, yIn: 4 }));
    const dragged = applyVertexOp(geom, { op: "move", index: 0, point: { xIn: 9, yIn: 4 } }) as CalloutGeom;
    expect(dragged.knee!.xIn).toBeCloseTo(5 + BOX.widthIn + LEG, 9);
  });

  it("comes back after the box passes over the tip in one drag", () => {
    let geom = callout({ xIn: 2, yIn: 4.2 });
    for (let step = 0; step < 60; step += 1) geom = calloutWithBox(geom, { xIn: geom.origin.xIn - 0.1, yIn: geom.origin.yIn, widthIn: geom.widthIn, heightIn: geom.heightIn });
    expect(geom.knee!.xIn).toBeCloseTo(geom.origin.xIn + geom.widthIn + LEG, 6);
    leavesMiddle(geom);
  });

  it("stays where he put it, and an older Callout's bend stays too", () => {
    const geom = callout({ xIn: 2, yIn: 6 });
    const his = applyVertexOp(geom, { op: "move", index: 1, point: { xIn: 3, yIn: 5 } }) as CalloutGeom;
    expect(his.knee).toEqual({ xIn: 3, yIn: 5 });
    expect(calloutWithBox(his, { xIn: 6, yIn: 5, widthIn: 2, heightIn: 1 }).knee).toEqual({ xIn: 3, yIn: 5 });
    expect(fitTextGeom({ ...his, text: LONG }).knee).toEqual({ xIn: 3, yIn: 5 });
    expect((applyVertexOp(his, { op: "move", index: 0, point: { xIn: 1, yIn: 1 } }) as CalloutGeom).knee).toEqual({ xIn: 3, yIn: 5 });
    const { knee: _none, ...straight } = geom;
    expect(calloutFollowing(straight, { ...straight, heightIn: 2 }).knee).toBeUndefined();
  });

  it("keeps its leg when the whole Callout is scaled", () => {
    const shape = { id: "a", layerId: "layer-shapes", stroke: { color: "#000000", weightIn: 0.01 }, geom: callout({ xIn: 2, yIn: 6 }) } as Shape;
    const next = scaleShapeAbout(shape, 2, { xIn: 0, yIn: 0 }).geom as CalloutGeom;
    expect(next.origin.xIn - next.knee!.xIn).toBeCloseTo(LEG, 9);
    leavesMiddle(next);
  });
});
