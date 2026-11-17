import { describe, expect, it } from "vitest";
import { clipOf, pasteClip, pasteShift } from "../src/document/edit-arrange.ts";
import { LAYER_SHAPES } from "../src/document/layers.ts";
import type { Shape } from "../src/document/shapes.ts";
import type { Sheet } from "../src/document/sheet.ts";
import type { Stencil } from "../src/document/device.ts";

const stroke: Shape["stroke"] = { color: "#111111", weightIn: 0.01, dash: [] };
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const line: Shape = { id: "l1", layerId: LAYER_SHAPES, stroke, geom: { kind: "line", a: P(2, 2), b: P(6, 2) } } as Shape;
const sheet = { shapes: [line], markers: [], pathways: [], layerStates: [] } as unknown as Sheet;
const stencil = { blocks: [] } as unknown as Stencil;

describe("Copy with base point (AutoCAD's COPYBASE)", () => {
  it("moves the clip so its base point lands on the click", () => {
    const clip = { ...clipOf({ shapes: [line], devices: [] }), base: P(2, 2) };
    expect(pasteShift(clip, P(4, 2), P(10, 5))).toEqual({ dxIn: 8, dyIn: 3 });
    const { dxIn, dyIn } = pasteShift(clip, P(4, 2), P(10, 5));
    const done = pasteClip({ sheet, devices: [], stencil, clip, dxIn, dyIn });
    const copy = done.sheet.shapes.find((shape) => shape.id !== "l1")!;
    expect(copy.geom).toMatchObject({ kind: "line", a: P(10, 5), b: P(14, 5) });
    expect(done.sheet.shapes.find((shape) => shape.id === "l1")!.geom).toEqual(line.geom);
  });

  it("falls back to the middle of the clip with no base point, as a plain Paste does", () => {
    const clip = clipOf({ shapes: [line], devices: [] });
    expect(pasteShift(clip, P(4, 2), P(10, 5))).toEqual({ dxIn: 6, dyIn: 3 });
  });
});
