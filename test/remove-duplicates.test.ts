import { describe, expect, it } from "vitest";
import { duplicateRows, duplicatesWords, NO_DUPLICATES } from "../src/sheet/schedule-grid-dupes.ts";

describe("Remove Duplicates (Excel's, for a table he makes)", () => {
  const rows = [
    ["OE-1", "TV", "Lobby"],
    ["OE-2", "TV", "Office"],
    ["oe-1", "tv", "Hall"],
    ["OE-1", "TV", "Lobby"],
  ];
  it("keeps the first row and takes out later ones that match on every ticked column, ignoring case", () => {
    expect(duplicateRows(rows, [0, 1, 2])).toEqual([3]);
    expect(duplicateRows(rows, [0, 1])).toEqual([2, 3]);
    expect(duplicateRows(rows, [1])).toEqual([1, 2, 3]);
  });
  it("answers in Excel's words", () => {
    expect(duplicatesWords(482, 81)).toBe("482 duplicate values found and removed; 81 unique values remain.");
    expect(duplicatesWords(1, 1)).toBe("1 duplicate value found and removed; 1 unique value remains.");
    expect(duplicatesWords(0, 4)).toBe(NO_DUPLICATES);
  });
});
