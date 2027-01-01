import { describe, expect, it } from "vitest";
import { findPattern, nextMatch, replaceIn, replacedWords } from "../src/sheet/schedule-grid-find.ts";

const plain = { matchCase: false, whole: false };

describe("Excel's Find what", () => {
  it("takes ? and * as wildcards and ~ to find them plain", () => {
    expect(findPattern("C?1", plain)!.test("CX1")).toBe(true);
    expect(findPattern("Lob*01", plain)!.test("Lobby (1-01)")).toBe(true);
    expect(findPattern("~*", plain)!.test("a*b")).toBe(true);
    expect(findPattern("~*", plain)!.test("ab")).toBe(false);
    expect(findPattern("(1-01)", plain)!.test("Lobby (1-01)")).toBe(true);
    expect(findPattern("", plain)).toBeNull();
  });

  it("matches case and whole cells only when asked", () => {
    expect(findPattern("lobby", plain)!.test("Lobby")).toBe(true);
    expect(findPattern("lobby", { matchCase: true, whole: false })!.test("Lobby")).toBe(false);
    expect(findPattern("Lobby", { matchCase: false, whole: true })!.test("Lobby 2")).toBe(false);
    expect(findPattern("Lobby*", { matchCase: false, whole: true })!.test("Lobby 2")).toBe(true);
  });
});

describe("Replace", () => {
  it("replaces every match in the cell, or the whole cell", () => {
    expect(replaceIn("Office 101, Office 102", "office", "Room", plain)).toBe("Room 101, Room 102");
    expect(replaceIn("Office 101", "Office*", "Lab", { matchCase: false, whole: true })).toBe("Lab");
    expect(replaceIn("Office 101", "Lab", "x", plain)).toBeNull();
    expect(replaceIn("Cost $5", "Cost", "$1", plain)).toBe("$1 $5");
  });

  it("says what it did in Excel's words", () => {
    expect(replacedWords(0)).toBe("We couldn't find anything to replace.");
    expect(replacedWords(1)).toBe("All done. We made 1 replacement.");
    expect(replacedWords(3)).toBe("All done. We made 3 replacements.");
  });
});

describe("Find Next", () => {
  const grid: Record<string, string> = { "0,0": "A1", "1,0": "x", "0,1": "x", "1,1": "A2" };
  const at = (x: number, y: number): string => grid[`${x},${y}`] ?? "";
  const cells = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }];
  it("goes by rows from the active cell and wraps round", () => {
    expect(nextMatch(cells, at, "A", plain, { x: 0, y: 0 })).toEqual({ x: 1, y: 1 });
    expect(nextMatch(cells, at, "A", plain, { x: 1, y: 1 })).toEqual({ x: 0, y: 0 });
    expect(nextMatch(cells, at, "x", plain, null)).toEqual({ x: 1, y: 0 });
    expect(nextMatch(cells, at, "zz", plain, null)).toBeNull();
  });
});

import { pasteSpecialBlock, transposeBlock } from "../src/sheet/schedule-grid-paste-special.ts";

describe("Paste Special", () => {
  const all = { what: "all" as const, skipBlanks: false, transpose: false };
  it("Transpose turns columns into rows", () => {
    expect(transposeBlock([["a", "b", "c"]])).toEqual([["a"], ["b"], ["c"]]);
    expect(pasteSpecialBlock([["a", "b"], ["c", "d"]], { ...all, transpose: true }, () => "")).toEqual([["a", "c"], ["b", "d"]]);
  });

  it("Skip blanks leaves the cells under blank copied cells as they were", () => {
    const under = (r: number, c: number): string | null => (r < 2 ? `old${r}${c}` : null);
    expect(pasteSpecialBlock([["new", ""], ["", "x"]], { ...all, skipBlanks: true }, under)).toEqual([["new", "old01"], ["old10", "x"]]);
    expect(pasteSpecialBlock([["new", ""]], all, under)).toEqual([["new", ""]]);
    expect(pasteSpecialBlock([[""], [""], [""]], { ...all, skipBlanks: true }, under)).toEqual([["old00"], ["old10"], [""]]);
  });
});
