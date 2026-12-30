import { describe, expect, it } from "vitest";
import { sameOrder } from "../src/shell/keep-scroll.ts";

/** KAL-1016: a file that arrives above the one he reads must not push the list down; a new sort may. */
describe("Home's list keeps its place", () => {
  it("knows a list that only gained or lost files", () => {
    expect(sameOrder(["a", "b", "c"], ["new", "a", "b", "c"])).toBe(true);
    expect(sameOrder(["a", "b", "c"], ["a", "c"])).toBe(true);
    expect(sameOrder([], ["a"])).toBe(true);
  });
  it("knows a list sorted anew", () => {
    expect(sameOrder(["a", "b", "c"], ["c", "b", "a"])).toBe(false);
    expect(sameOrder(["a", "b", "c"], ["b", "a", "c", "d"])).toBe(false);
  });
});
