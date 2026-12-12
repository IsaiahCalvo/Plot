import { describe, expect, it } from "vitest";
import { devicesAtPlanChanges, planChangeBoxIn, planChanges, planShift } from "../src/document/plan-diff.ts";

const W = 600;
const H = 400;

/** A white page with black lines: each [x0, y0, x1, y1] is a filled run of pixels. */
function page(lines: readonly (readonly [number, number, number, number])[]): Uint8Array {
  const luma = new Uint8Array(W * H).fill(255);
  for (const [x0, y0, x1, y1] of lines) {
    for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) luma[y * W + x] = 0;
  }
  return luma;
}

const ROOM = [[50, 50, 550, 51], [50, 350, 550, 351], [50, 50, 51, 350], [549, 50, 550, 350]] as const;

describe("what changed in a replaced plan", () => {
  it("finds nothing between a page and itself, or the same page re-plotted two pixels off", () => {
    expect(planChanges(page(ROOM), page(ROOM), W, H).boxes).toEqual([]);
    const shifted = ROOM.map(([x0, y0, x1, y1]) => [x0 + 2, y0 + 1, x1 + 2, y1 + 1] as const);
    const off = planChanges(page(ROOM), page(shifted), W, H);
    expect(off.boxes).toEqual([]);
    expect(off.share).toBeLessThan(0.02);
  });

  it("boxes a wall that moved: where it was and where it went, as one change each", () => {
    const before = page([...ROOM, [300, 50, 301, 350]]);
    const after = page([...ROOM, [380, 50, 381, 350]]);
    const { boxes, share } = planChanges(before, after, W, H);
    expect(boxes).toHaveLength(2);
    const xs = boxes.map((box) => Math.round(((box.x0 + box.x1) / 2) * W)).sort((a, b) => a - b);
    expect(Math.abs(xs[0]! - 300)).toBeLessThan(12);
    expect(Math.abs(xs[1]! - 380)).toBeLessThan(12);
    expect(share).toBeGreaterThan(0.1);
    expect(share).toBeLessThan(0.5);
  });

  it("drops a stray dot, and says another drawing is another drawing", () => {
    expect(planChanges(page(ROOM), page([...ROOM, [200, 200, 201, 201]]), W, H).boxes).toEqual([]);
    const other = planChanges(page(ROOM), page([[100, 100, 500, 101], [100, 300, 500, 301], [100, 200, 500, 201]]), W, H);
    expect(other.share).toBeGreaterThan(0.6);
  });

  it("names the Devices beside a change, not the ones across the room", () => {
    const before = page([...ROOM, [300, 50, 301, 350]]);
    const after = page(ROOM);
    const { boxes } = planChanges(before, after, W, H);
    const placement = { xIn: 2, yIn: 1, widthIn: 12, heightIn: 8 };
    const box = planChangeBoxIn(boxes[0]!, placement);
    expect(box.x).toBeGreaterThan(2 + 5.5);
    expect(box.x + box.w).toBeLessThan(2 + 6.5);
    const at = (xIn: number, yIn: number, id: string) => ({ id, placement: { xIn, yIn } });
    const hit = devicesAtPlanChanges([at(8.1, 4, "on the wall"), at(8.3, 4, "beside it"), at(4, 4, "across the room")], boxes, placement);
    expect(hit.map((device) => device.id)).toEqual(["on the wall", "beside it"]);
  });

  it("says which changes are gone, which are new, and which moved", () => {
    const before = page([...ROOM, [150, 50, 151, 350]]);
    const after = page([...ROOM, [450, 100, 451, 300]]);
    const { boxes, removed, added } = planChanges(before, after, W, H);
    const byX = [...boxes].sort((p, q) => p.x0 - q.x0);
    expect(byX.map((box) => box.kind)).toEqual(["removed", "added"]);
    expect(removed?.[200 * W + 150]).toBe(1);
    expect(added?.[200 * W + 450]).toBe(1);
    expect(added?.[200 * W + 150]).toBe(0);
  });

  it("finds how far a re-plot moved the whole drawing, and compares it lined up", () => {
    const plan = [...ROOM, [300, 50, 301, 350], [50, 200, 300, 201]] as const;
    const moved = plan.map(([x0, y0, x1, y1]) => [x0 + 23, y0 - 11, x1 + 23, y1 - 11] as const);
    const shift = planShift(page(plan), page(moved), W, H);
    expect(shift).toEqual({ dx: 23, dy: -11 });
    expect(planChanges(page(plan), page(moved), W, H).boxes.length).toBeGreaterThan(0);
    expect(planChanges(page(plan), page(moved), W, H, shift).boxes).toEqual([]);
  });

  it("does not slide a revised plan to fit its edits, nor a jitter the compare forgives", () => {
    const before = page([...ROOM, [300, 50, 301, 350]]);
    expect(planShift(before, page([...ROOM, [380, 50, 381, 350]]), W, H)).toEqual({ dx: 0, dy: 0 });
    const jitter = ROOM.map(([x0, y0, x1, y1]) => [x0 + 1, y0 + 1, x1 + 1, y1 + 1] as const);
    expect(planShift(page(ROOM), page(jitter), W, H)).toEqual({ dx: 0, dy: 0 });
    expect(planShift(page(ROOM), new Uint8Array(W * H).fill(255), W, H)).toEqual({ dx: 0, dy: 0 });
  });
});
