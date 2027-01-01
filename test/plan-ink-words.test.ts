import { describe, expect, it } from "vitest";
import { inkWordBoxes } from "../src/document/plan-ink-words.ts";

// A scanned plan's words, found as ink (Hazlet B02: bubbles landed on room names Plot could not see).
function page(width: number, height: number): { width: number; height: number; rgb: Uint8Array; ink(x: number, y: number, w: number, h: number, tone?: number): void } {
  const rgb = new Uint8Array(width * height * 3).fill(255);
  return {
    width,
    height,
    rgb,
    ink(x, y, w, h, tone = 0) {
      for (let yy = y; yy < y + h; yy += 1) for (let xx = x; xx < x + w; xx += 1) rgb.fill(tone, (yy * width + xx) * 3, (yy * width + xx) * 3 + 3);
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
    p.ink(600, 300, 10, 16); // a digit 0.16 in tall: a "0", ink round paper
    p.ink(602, 302, 6, 12, 255);
    p.ink(800, 300, 16, 16); // a column: a solid square
    p.ink(900, 300, 2, 16); // one dash of a dashed line
    const boxes = inkWordBoxes(p, 10, 8);
    expect(boxes).toHaveLength(1);
    expect(boxes[0]!.u0 * 10).toBeCloseTo(6, 1);
  });

  it("gives nothing for a photo", () => {
    const p = page(400, 300);
    for (let y = 0; y < 300; y += 2) p.ink(0, y, 400, 1);
    expect(inkWordBoxes(p, 10, 7.5)).toEqual([]);
  });

  // A small soft picture set large (Manchester Phase 3): letters run together, gray edges tie names to walls.
  it("takes a whole word run into one blot as a word, and leaves a solid bar of the same size out", () => {
    const p = page(1000, 800);
    // "CLASSROOM" as one mark, 1.2 in wide and 0.14 in tall: letters joined along the foot, gaps above.
    p.ink(300, 212, 120, 2);
    for (let k = 0; k < 9; k += 1) p.ink(300 + k * 13, 200, 9, 12);
    // A wall stub the same size, all ink.
    p.ink(300, 500, 120, 14);
    const boxes = inkWordBoxes(p, 10, 8);
    expect(boxes).toHaveLength(1);
    expect(boxes[0]!.v0 * 8).toBeCloseTo(2, 1);
    expect((boxes[0]!.u1 - boxes[0]!.u0) * 10).toBeCloseTo(1.2, 1);
  });

  it("finds a word that a soft gray edge ties to a long wall", () => {
    const p = page(1000, 800);
    p.ink(100, 240, 700, 8); // the wall, black
    for (let k = 0; k < 5; k += 1) p.ink(300 + k * 14, 200, 9, 14); // black letters above it
    p.ink(300, 214, 70, 26, 120); // the gray smear between the letters and the wall
    for (let k = 0; k < 5; k += 1) p.ink(300 + k * 14, 200, 9, 14);
    const boxes = inkWordBoxes(p, 10, 8);
    expect(boxes).toHaveLength(1);
    expect(boxes[0]!.u0 * 10).toBeCloseTo(3, 1);
    expect(boxes[0]!.v1 * 8).toBeCloseTo(2.14, 1);
  });

  // A drafted label (Alpine B01): the name is underlined and a leader runs from the underline to the wall.
  it("finds an underlined name whose leader joins it to the building", () => {
    const p = page(1000, 800);
    for (let k = 0; k < 5; k += 1) p.ink(300 + k * 14, 200, 9, 14);
    p.ink(295, 214, 80, 2); // the underline, touching every letter
    p.ink(375, 214, 300, 2); // the leader
    p.ink(675, 100, 6, 500); // the wall it runs to
    const boxes = inkWordBoxes(p, 10, 8);
    expect(boxes).toHaveLength(1);
    expect(boxes[0]!.u0 * 10).toBeCloseTo(3, 1);
    expect(boxes[0]!.u1 * 10).toBeCloseTo(3.65, 1);
  });

  it("does not take what is left of a wiped frame or door swing for a word", () => {
    const p = page(1000, 800);
    // A door frame: two long lines with one short jamb between them.
    p.ink(100, 300, 400, 3);
    p.ink(100, 340, 400, 3);
    p.ink(300, 303, 3, 12);
    expect(inkWordBoxes(p, 10, 8)).toEqual([]);
  });
});
