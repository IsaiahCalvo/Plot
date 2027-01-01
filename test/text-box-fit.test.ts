import { describe, expect, it } from "vitest";
import { sizedTextGeom } from "../src/document/text-size.ts";
import { shapeTextHeightIn, widestWordBoxIn, wrapShapeText, SHAPE_TEXT_PAD_X_IN } from "../src/document/print-text.ts";
import type { TextGeom } from "../src/document/shapes.ts";

/** Hub, Nov 10 (St Leos): a bigger Text size broke BOILER in two, and a widened box stayed as tall as the wrapped words. */

const box = (text: string, widthIn: number, sizePt: number): TextGeom => ({ kind: "text", origin: { xIn: 5, yIn: 5 }, widthIn, heightIn: shapeTextHeightIn(text, widthIn, sizePt, true), text, sizePt, align: "left", weight: "regular" }) as TextGeom;

describe("a Text box and its words", () => {
  it("widens to its longest word when the size goes up, so no word breaks in two", () => {
    const small = box("BOILER ROOM", widestWordBoxIn("BOILER", 13.7, true), 13.7);
    const big = sizedTextGeom(small, 30);
    const lines = wrapShapeText(big.text, big.widthIn - SHAPE_TEXT_PAD_X_IN * 2, 30, true).map((line) => line.trim());
    expect(lines).toEqual(["BOILER", "ROOM"]);
    expect(big.heightIn).toBeCloseTo(shapeTextHeightIn(big.text, big.widthIn, 30, true), 3);
    expect(big.origin).toEqual(small.origin);
  });

  it("keeps a centered box's middle when it widens", () => {
    const tag = { ...box("MDF (120)", 0.3, 13.7), align: "center" } as TextGeom;
    const big = sizedTextGeom(tag, 30);
    expect(big.origin.xIn + big.widthIn / 2).toBeCloseTo(tag.origin.xIn + tag.widthIn / 2, 6);
  });

  it("leaves a box he drew taller than its words that tall", () => {
    const tall = { ...box("NOTE", 2, 13.7), heightIn: 1.5 } as TextGeom;
    expect(sizedTextGeom(tall, 13.7 * 2).heightIn).toBe(1.5);
    expect(sizedTextGeom(tall, 13.7 / 2).heightIn).toBe(1.5);
  });
});
