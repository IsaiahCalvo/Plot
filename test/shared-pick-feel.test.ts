import { describe, expect, it } from "vitest";
import { joinPicks } from "../src/sheet/area-select.ts";
import { resizeArrowCursor } from "../src/sheet/arrow-cursor.ts";
import { pickBoxClass, pickDash } from "../src/sheet/marquee-flip.ts";
import { inMoveZone, moveZone } from "../src/sheet/move-zone.ts";
import { turnSide } from "../src/sheet/turn-side.ts";

/** The rules Plot's Select shares with Survey (KAL-989). */
describe("the pick box says what it takes", () => {
  it("is solid blue left to right and dashed green right to left", () => {
    expect(pickBoxClass("window")).toBe("pick-rect is-window");
    expect(pickBoxClass("crossing")).toBe("pick-rect is-crossing");
    expect(pickDash("window", 1)).toBe("");
    expect(pickDash("crossing", 2)).toBe("2.5 2.5");
  });

  it("starts a new pick, adds with Shift and takes away with Alt", () => {
    const had = ["a", "b"];
    expect(joinPicks(had, ["b", "c"], { adding: false, removing: false })).toEqual(["b", "c"]);
    expect(joinPicks(had, ["b", "c"], { adding: true, removing: false })).toEqual(["a", "b", "c"]);
    expect(joinPicks(had, ["b", "c"], { adding: false, removing: true })).toEqual(["a"]);
  });
});

describe("the move zone round a pick", () => {
  it("pads the box 4 px and is never under 24 px a side", () => {
    const wide = moveZone({ xIn: 1, yIn: 1, widthIn: 2, heightIn: 0 }, 1);
    expect(wide.widthIn * 96).toBeCloseTo(200, 6);
    expect(wide.heightIn * 96).toBeCloseTo(24, 6);
    expect(inMoveZone({ xIn: 1, yIn: 1, widthIn: 2, heightIn: 0 }, { xIn: 2, yIn: 1.1 }, 1)).toBe(true);
    expect(inMoveZone({ xIn: 1, yIn: 1, widthIn: 2, heightIn: 0 }, { xIn: 2, yIn: 1.1 }, 4)).toBe(false);
  });
});

describe("the resize arrow", () => {
  it("turns with the box, and looks the same half a turn on", () => {
    expect(resizeArrowCursor(210, "ew-resize")).toBe(resizeArrowCursor(30, "ew-resize"));
    expect(resizeArrowCursor(-60, "ns-resize")).toBe(resizeArrowCursor(120, "ns-resize"));
    expect(resizeArrowCursor(30, "ew-resize").endsWith("9 9, ew-resize")).toBe(true);
  });
});

describe("the side the rotate handle hangs on", () => {
  const side = (above: boolean, below: boolean, up: boolean) => turnSide({ above, belowFree: () => below, aboveFree: () => up });
  it("hangs below, goes above when below is taken, and stays put when both are", () => {
    expect(side(true, true, true)).toBe(false);
    expect(side(false, false, true)).toBe(true);
    expect(side(true, false, false)).toBe(true);
    expect(side(false, false, false)).toBe(false);
  });
});
