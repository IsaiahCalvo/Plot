import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { scrollToSee } from "../src/sheet/schedule-grid-map.ts";

/** KAL-973: arrowing past the last row on screen left the picked cell out of sight. */

const read = (path: string): string => readFileSync(path, "utf8");

describe("the keys keep the picked schedule cell on screen", () => {
  const seen = { left: 100, top: 50, right: 500, bottom: 250 };

  it("leaves the table where it is when the cell shows whole", () => {
    expect(scrollToSee({ left: 100, top: 50, right: 200, bottom: 82 }, seen)).toEqual({ x: 0, y: 0 });
  });

  it("scrolls by just enough on each side, clear of the header and the frozen column", () => {
    expect(scrollToSee({ left: 450, top: 240, right: 560, bottom: 272 }, seen)).toEqual({ x: 60, y: 22 });
    expect(scrollToSee({ left: 40, top: 20, right: 140, bottom: 52 }, seen)).toEqual({ x: -60, y: -30 });
  });

  it("shows the start of a cell wider than the table", () => {
    expect(scrollToSee({ left: 300, top: 60, right: 900, bottom: 92 }, seen)).toEqual({ x: 200, y: 0 });
  });

  it("is asked on every move by key", () => {
    expect(read("src/sheet/schedule-grid.ts")).toContain("if (state && movingByKey && !state.syncing) showCell(state, x2, y2);");
  });

  it("Shift+Space picks the row on a locked cell too: it is not typing", () => {
    expect(read("src/sheet/schedule-grid.ts")).toContain('!(event.key === " " && event.shiftKey)');
  });
});
