import { describe, expect, it } from "vitest";
import { listsThatGrew, sameOrder } from "../src/shell/list-glide.ts";

const rows = (name: string, n: number): string => Array.from({ length: n }, (_, i) => `<li ${name}="r${i}"></li>`).join("");
const names = (before: string, after: string): string[] => listsThatGrew(new Map([["list", before]]), new Map([["list", after]])).map((list) => list.name);

describe("rows that glide when one is added or taken out", () => {
  it("names the list that grew or shrank", () => {
    expect(names(rows("data-home-doc", 3), rows("data-home-doc", 4))).toEqual(["data-home-doc"]);
    expect(names(rows("data-sheet-row", 9), rows("data-sheet-row", 8))).toEqual(["data-sheet-row"]);
  });

  it("leaves a list alone that opened, shut, stayed as long, or became another list", () => {
    expect(names("", rows("data-sheet-row", 9))).toEqual([]);
    expect(names(rows("data-sheet-row", 9), "")).toEqual([]);
    expect(names(rows("data-home-doc", 3), `${rows("data-home-doc", 3)} `)).toEqual([]);
    expect(names(rows("data-home-doc", 3), rows("data-home-doc", 40))).toEqual([]);
  });

  it("does not take data-markup-kind for a row of Annotations", () => {
    expect(names(rows("data-markup-kind", 3), rows("data-markup-kind", 4))).toEqual([]);
  });

  it("tells a row that came or went from a list sorted anew", () => {
    expect(sameOrder(["a", "b", "c"], ["a", "x", "b", "c"])).toBe(true);
    expect(sameOrder(["a", "b", "c"], ["a", "c"])).toBe(true);
    expect(sameOrder(["a", "b", "c"], ["c", "b", "a", "x"])).toBe(false);
    expect(sameOrder(["a"], ["b"])).toBe(false);
  });
});
