import { describe, expect, it } from "vitest";
import { chooseNotesCorner, emptyOccupancy, markBusy } from "../src/document/notes-spot.ts";

/** Shared gap S15-16 (River Edge): notes that fit beside a view to a hundredth stay in the corner, on the desk as in the Issue. */
describe("notes that only graze ink at their edge keep the corner", () => {
  it("puts the list in the top right beside a view it all but touches, not out on the plan", () => {
    const grid = emptyOccupancy({ xIn: 1.34, yIn: 0.8, widthIn: 31.77, heightIn: 22.4 });
    // The enlarged view, ending 0.01 in short of the list's left edge.
    markBusy(grid, { xIn: 12, yIn: 0.8, widthIn: 14.7, heightIn: 9 });
    // The site plan everywhere else: left of the view, and the parking lot below it, faint stall lines.
    markBusy(grid, { xIn: 1.34, yIn: 0.8, widthIn: 10.6, heightIn: 22.4 }, 0.5);
    markBusy(grid, { xIn: 1.34, yIn: 10, widthIn: 31.77, heightIn: 13.2 }, 0.03);
    const pick = chooseNotesCorner(grid, { widthIn: 6.4, heightIn: 5.4 });
    expect(pick.corner).toBe("tr");
    expect(pick.box.xIn).toBeCloseTo(1.34 + 31.77 - 6.4, 6);
  });

  it("still moves off a corner the plan really fills", () => {
    const grid = emptyOccupancy({ xIn: 0, yIn: 0, widthIn: 30, heightIn: 20 });
    markBusy(grid, { xIn: 20, yIn: 0, widthIn: 10, heightIn: 10 });
    expect(chooseNotesCorner(grid, { widthIn: 6, heightIn: 5 }).corner).not.toBe("tr");
  });
});
