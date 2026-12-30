import { describe, expect, it } from "vitest";
import { pickClearScroll } from "../src/sheet/pick-clear-of-bars.ts";

const view = { left: 48, top: 32, right: 1128, bottom: 900 };
const tabs = { left: 55, top: 40, right: 1117, bottom: 71 };
const dock = { left: 261, top: 845, right: 793, bottom: 885 };
const at = (left: number, top: number, width = 90, height = 60) => ({ left, top, right: left + width, bottom: top + height });

describe("a mark picked low on the Sheet clears the tool bar (KAL-1065)", () => {
  it("glides up by just what it takes, Rotate and all", () => {
    expect(pickClearScroll([at(545, 787), at(580, 878, 18, 18)], view, [tabs], [dock])).toEqual({ left: 0, top: 896 + 6 - 845 });
  });
  it("glides down from under the Sheet tabs", () => {
    expect(pickClearScroll([at(545, 60)], view, [tabs], [dock]).top).toBe(60 - 71 - 6);
  });
  it("stays put when no handle lies under a bar, low or not", () => {
    expect(pickClearScroll([at(545, 400)], view, [tabs], [dock]).top).toBe(0);
    expect(pickClearScroll([at(60, 830)], view, [tabs], [dock]).top).toBe(0);
  });
  it("stays put when the mark is too tall to clear both", () => {
    expect(pickClearScroll([at(545, 50, 90, 840)], view, [tabs], [dock]).top).toBe(0);
  });
});
