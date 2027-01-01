import { expect, test } from "vitest";
import { lostLift, missedMove } from "../src/shell/lift-move.ts";

const at = { x: 100, y: 50 };
const mouse = (clientX: number, clientY: number, buttons: number, pointerType = "mouse") => ({ clientX, clientY, buttons, pointerType });

test("a mouse that comes back with no button down has let go", () => {
  expect(lostLift(at, mouse(400, 50, 0))).toBe(true);
  expect(lostLift(at, mouse(400, 50, 0, "pen"))).toBe(true);
});

test("a held mouse, a still mouse, a finger and no press at all have not", () => {
  expect(lostLift(at, mouse(400, 50, 1))).toBe(false);
  expect(lostLift(at, mouse(100, 50, 0))).toBe(false);
  expect(lostLift(at, mouse(400, 50, 0, "touch"))).toBe(false);
  expect(lostLift(undefined, mouse(400, 50, 0))).toBe(false);
});

test("a lift past the last move is told as a move, a tap is not", () => {
  expect(missedMove({ ...at, moved: true }, { clientX: 130, clientY: 50 })).toBe(true);
  expect(missedMove({ ...at, moved: false }, { clientX: 130, clientY: 50 })).toBe(false);
});
