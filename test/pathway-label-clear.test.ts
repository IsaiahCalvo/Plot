import { describe, expect, it } from "vitest";
import { pathwayScene } from "../src/document/pathway-scene.ts";

/** No cable line prints through a boxed label: a closet's tag or any framed Text box (Saddle River B02, Nov 9 look pass). */

const sheetWith = (points: [number, number][], rotDeg?: number) =>
  ({
    id: "B1",
    layerStates: [],
    viewport: {},
    pathways: [{ id: "p1", kind: "conduit", layerId: "pathways", points: points.map(([xIn, yIn]) => ({ xIn, yIn })) }],
    shapes: [{ id: "tag", layerId: "annotations", geom: { kind: "text", origin: { xIn: 4, yIn: 4 }, widthIn: 2, heightIn: 0.5, text: "MDF (120)", ...(rotDeg ? { rotDeg } : {}) } }],
  }) as never;

describe("a pathway at a boxed label", () => {
  it("stops at the frame and goes on past it", () => {
    const [drawing] = pathwayScene(sheetWith([[1, 4.25], [9, 4.25]]));
    expect(drawing!.strokes.map((stroke) => stroke.points.map((p) => [p.xIn, p.yIn]))).toEqual([
      [[1, 4.25], [4, 4.25]],
      [[6, 4.25], [9, 4.25]],
    ]);
  });

  it("ends at the frame when the run ends inside the box", () => {
    const [drawing] = pathwayScene(sheetWith([[1, 1], [5, 1], [5, 4.25]]));
    expect(drawing!.strokes).toHaveLength(1);
    expect(drawing!.strokes[0]!.points.at(-1)).toEqual({ xIn: 5, yIn: 4 });
  });

  it("leaves a run that misses the box as it was", () => {
    const sheet = sheetWith([[1, 1], [9, 1]]);
    const [drawing] = pathwayScene(sheet);
    expect(drawing!.strokes[0]!.points).toHaveLength(2);
  });
});
