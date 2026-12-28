import { describe, expect, it } from "vitest";
import { nextToSpill } from "../src/shell/rail-fit.ts";

// 2026-12-28: aiming a point-to-point radio added two lines, and the Coverage section just used went into More.
const rail = [
  { key: "coverage", order: 1 },
  { key: "panel", order: 1 },
  { key: "links", order: 2 },
];

describe("what leaves the Properties panel when it runs out of room", () => {
  it("sends the highest number first, then the lower of two equals", () => {
    expect(nextToSpill(rail, null)?.key).toBe("links");
    expect(nextToSpill(rail.slice(0, 2), null)?.key).toBe("panel");
  });

  it("never sends the section in use, even when it is the last one left", () => {
    expect(nextToSpill(rail.slice(0, 2), "panel")?.key).toBe("coverage");
    expect(nextToSpill(rail.slice(0, 1), "coverage")).toBeNull();
    expect(nextToSpill([], null)).toBeNull();
  });
});
