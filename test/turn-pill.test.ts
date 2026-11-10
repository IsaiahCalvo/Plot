import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { TURN_PILL, TURN_PILL_GRACE_MS, TURN_PILL_HOVER_MS, TURN_PILL_STEP_DEG, turnPillClearOf, turnPillSpot, typedDegrees } from "../src/sheet/turn-pill.ts";

/**
 * The degree box at the turn handle is Survey's (RotationInputField.jsx, rotationInputHelpers.js):
 * the same size, timings, keys and spot. These numbers are Survey's own; change them there first.
 */

const bounds = { width: 1440, height: 900 };
const handle = { left: 692, top: 392, width: 16, height: 16 };

describe("a typed turn", () => {
  it("is whole degrees from 0 to 359", () => {
    expect(typedDegrees("30")).toBe(30);
    expect(typedDegrees(" 45.6 ")).toBe(46);
    expect(typedDegrees("400")).toBe(40);
    expect(typedDegrees("-90")).toBe(270);
    expect(typedDegrees("360")).toBe(0);
    expect(typedDegrees("90°")).toBe(90);
  });

  it("is nothing when it is not a number", () => {
    for (const raw of ["", "   ", "abc", "1e999", null, undefined]) expect(typedDegrees(raw)).toBeNull();
  });
});

describe("where the box sits", () => {
  it("keeps Survey's size and timings", () => {
    expect(TURN_PILL).toEqual({ width: 60, height: 28, gap: 16 });
    expect([TURN_PILL_HOVER_MS, TURN_PILL_GRACE_MS, TURN_PILL_STEP_DEG]).toEqual([150, 500, 15]);
  });

  it("is outside the handle, away from the pick's middle, the same distance out at every turn", () => {
    // Survey: half the handle, the gap, the box's longer half = 8 + 16 + 30.
    const out = 54;
    const mid = (spot: { left: number; top: number }) => ({ x: spot.left + 30, y: spot.top + 14 });
    expect(mid(turnPillSpot(handle, { x: 700, y: 500 }, bounds))).toEqual({ x: 700, y: 400 - out });
    expect(mid(turnPillSpot(handle, { x: 600, y: 400 }, bounds))).toEqual({ x: 700 + out, y: 400 });
    expect(mid(turnPillSpot(handle, { x: 700, y: 300 }, bounds))).toEqual({ x: 700, y: 400 + out });
    const slant = mid(turnPillSpot(handle, { x: 640, y: 480 }, bounds));
    expect(Math.hypot(slant.x - 700, slant.y - 400)).toBeCloseTo(out, 6);
  });

  it("goes above the handle when the pick has no middle to read, and stays on the screen", () => {
    expect(turnPillSpot(handle, null, bounds)).toEqual({ left: 670, top: 332 });
    const top = turnPillSpot({ left: 692, top: 10, width: 16, height: 16 }, { x: 700, y: 200 }, bounds);
    expect(top.top).toBe(4);
    const right = turnPillSpot({ left: 1420, top: 392, width: 16, height: 16 }, { x: 1300, y: 400 }, bounds);
    expect(right.left).toBe(1440 - 60 - 4);
  });

  it("moves the least way that clears the selection bar, and never onto its handle", () => {
    const spot = { left: 670, top: 332 };
    expect(turnPillClearOf(spot, null, handle, bounds)).toBe(spot);
    expect(turnPillClearOf(spot, { left: 100, top: 100, width: 200, height: 36 }, handle, bounds)).toBe(spot);
    // A bar across the box: 8 px up clears it, less than any way sideways.
    const bar = { left: 560, top: 346, width: 260, height: 36 };
    expect(turnPillClearOf(spot, bar, handle, bounds)).toEqual({ left: 670, top: 346 - 6 - 28 });
    // A bar that reaches down to the handle: the spot under it would cover the handle, so the box goes up.
    const low = { left: 560, top: 330, width: 260, height: 60 };
    const moved = turnPillClearOf(spot, low, handle, bounds);
    expect(moved).toEqual({ left: 670, top: 330 - 6 - 28 });
  });
});

describe("the box in the app", () => {
  const source = readFileSync("src/sheet/turn-pill.ts", "utf8");
  const tools = readFileSync("src/sheet/desk-tools.ts", "utf8");

  it("is a degrees field, so a letter is refused as typed", () => {
    expect(source).toContain('data-kind="degrees"');
  });

  it("shows for one Shape or one Device, not for a pick of several", () => {
    const bind = tools.slice(tools.indexOf("bindTurnPill({"), tools.indexOf("unbindTurnPill();"));
    expect(bind).toContain("if (items.length !== 1) return null;");
    expect(bind).toContain("input.onRotateShape?.(shapeId, deg - at.deg");
    expect(bind).toContain('verb: "rotate", deg: deg - (live.rotationDeg ?? 0)');
  });
});
