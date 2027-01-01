import { describe, expect, it } from "vitest";
import { inkCrossings, inkMaskOf, roomInSight } from "../src/sheet/room-sight.ts";

/** A 100 x 60 white plan with a wall (two 1 px faces) down x = 50 and x = 52. */
function plan() {
  const width = 100;
  const height = 60;
  const rgba = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let y = 0; y < height; y += 1) {
    for (const x of [50, 52]) {
      rgba.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 3);
    }
  }
  return inkMaskOf(rgba, width, height);
}

describe("room names read inside the same walls", () => {
  it("counts the wall between a Device and a label", () => {
    const mask = plan();
    expect(inkCrossings(mask, 40, 30, 20, 30, () => false)).toBe(0);
    expect(inkCrossings(mask, 40, 30, 70, 30, () => false)).toBe(2);
    // The label's own letters are skipped.
    expect(inkCrossings(mask, 40, 30, 70, 30, (x) => x >= 49)).toBe(0);
  });

  it("picks the label with no wall in the way over a nearer one behind a wall", () => {
    const mask = plan();
    const labels = [
      { text: "RESTROOM", xIn: 56, yIn: 30 },
      { text: "BREAK ROOM", xIn: 20, yIn: 30 },
    ];
    const at = { x: 45, y: 30 };
    const lines = (label: { xIn: number; yIn: number }) => inkCrossings(mask, at.x, at.y, label.xIn, label.yIn, () => false);
    expect(roomInSight(labels, at.x, at.y, 40, lines)?.text).toBe("BREAK ROOM");
    // Nothing in reach is no answer.
    expect(roomInSight(labels, at.x, at.y, 5, lines)).toBeNull();
  });
});
