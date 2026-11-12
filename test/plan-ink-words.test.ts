import { describe, expect, it } from "vitest";
import { inkWordBoxes } from "../src/document/plan-ink-words.ts";

// A scanned plan's words, found as ink (Hazlet B02: bubbles landed on room names Plot could not see).
function page(width: number, height: number): { width: number; height: number; rgb: Uint8Array; ink(x: number, y: number, w: number, h: number): void } {
  const rgb = new Uint8Array(width * height * 3).fill(255);
  return {
    width,
    height,
    rgb,
    ink(x, y, w, h) {
      for (let yy = y; yy < y + h; yy += 1) for (let xx = x; xx < x + w; xx += 1) rgb.fill(0, (yy * width + xx) * 3, (yy * width + xx) * 3 + 3);
    },
  };
}

describe("words on a scanned plan", () => {
  it("joins a row of letter-size marks into one box and leaves a wall out", () => {
    // 100 px per inch: a 10 x 8 in plan.
    const p = page(1000, 800);
    // Five letters 0.12 in tall, 0.04 in apart, at 3,2 in.
    for (let k = 0; k < 5; k += 1) p.ink(300 + k * 12, 200, 8, 12);
    // A wall: 6 in long, 0.06 in thick.
    p.ink(100, 500, 600, 6);
    const boxes = inkWordBoxes(p, 10, 8);
    expect(boxes).toHaveLength(1);
    const box = boxes[0]!;
    expect(box.u0 * 10).toBeCloseTo(3, 1);
    expect(box.u1 * 10).toBeCloseTo(3.56, 1);
    expect(box.v0 * 8).toBeCloseTo(2, 1);
    expect(box.v1 * 8).toBeCloseTo(2.12, 1);
  });

  it("drops lone specks and keeps a lone room number", () => {
    const p = page(1000, 800);
    p.ink(200, 200, 5, 6); // a speck
    p.ink(600, 300, 10, 16); // a digit 0.16 in tall
    const boxes = inkWordBoxes(p, 10, 8);
    expect(boxes).toHaveLength(1);
    expect(boxes[0]!.u0 * 10).toBeCloseTo(6, 1);
  });

  it("gives nothing for a photo", () => {
    const p = page(400, 300);
    for (let y = 0; y < 300; y += 2) p.ink(0, y, 400, 1);
    expect(inkWordBoxes(p, 10, 7.5)).toEqual([]);
  });
});
