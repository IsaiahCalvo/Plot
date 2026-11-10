import { describe, expect, it } from "vitest";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import { findCollisions } from "../src/document/typical-gen/collisions.ts";
import { NQ_HEAD_V17 } from "../src/document/typical-gen/presets/av-nyquist-head.ts";

/**
 * Saddle River V02 (third look pass): the Nyquist head end drew 16.5 x 12 in, so its Sheet
 * printed 4.2 pt words. A switch's cords to units in its own rack need no tag room at the
 * switch, and the keys and notes stand beside the cabinet view when the wiring is wide.
 */
describe("a wide AV head end", () => {
  const out = generateTypical(structuredClone(NQ_HEAD_V17));
  it("draws small enough to print near Schneider's body size alone on a Sheet", () => {
    expect(out.drawing.width).toBeLessThan(13.2);
    expect(out.drawing.height).toBeLessThan(9.6);
  });
  it("stands its notes beside the views, clear of everything", () => {
    const notes = out.drawing.prims.find((p) => p.t === "text" && /^Notes?:/.test(p.s));
    const view = out.drawing.prims.find((p) => p.t === "text" && /Front Elevation/.test(p.s));
    expect(notes && view && notes.t === "text" && view.t === "text" && notes.x > view.x).toBe(true);
    expect(findCollisions(out.drawing)).toEqual([]);
  });
});
