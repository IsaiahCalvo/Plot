import { describe, expect, it } from "vitest";
import { paperRise } from "../src/sheet/desk.ts";

// KAL-1076: a Schedule opened under a plan at Fit stood over its foot while the desk above the plan was empty.
describe("the plan slides up when a table opens under it", () => {
  it("shows all of the paper when the empty desk above it is enough", () => {
    // An upright tablet: 768 px of paper from 379, a table from 1200 on.
    const rise = paperRise({ top: 379, height: 768 }, { top: 80, bottom: 1010 });
    expect(379 - rise + 768).toBe(1010 - 24);
  });

  it("goes no higher than Fit's own gap under the top bars when there is not room for all of it", () => {
    const rise = paperRise({ top: 203, height: 467 }, { top: 59, bottom: 400 });
    expect(203 - rise).toBe(59 + 24);
  });

  it("holds still when the table covers none of it, or nothing above it is empty", () => {
    expect(paperRise({ top: 100, height: 200 }, { top: 59, bottom: 700 })).toBe(0);
    expect(paperRise({ top: 83, height: 900 }, { top: 59, bottom: 500 })).toBe(0);
  });
});
