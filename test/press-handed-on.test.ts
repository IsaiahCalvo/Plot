import { expect, test } from "vitest";
import { pressCount, samePress } from "../src/sheet/press-count.ts";

const press = (x: number, at: number): PointerEvent => ({ type: "pointerdown", timeStamp: at, clientX: x, clientY: 10, button: 0, detail: 0 }) as unknown as PointerEvent;

test("a press handed on to the plan from the page's margin counts as the same press, not a double-click", () => {
  const first = press(10, 1000);
  expect(pressCount(first)).toBe(1);
  expect(pressCount(samePress(first, press(10, 1001)))).toBe(1);
  expect(pressCount(press(10, 1200))).toBe(2);
});
