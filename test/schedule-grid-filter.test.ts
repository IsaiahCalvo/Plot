import { describe, expect, it } from "vitest";
import { filterEntries, filterKey, filterWords, rowPasses } from "../src/sheet/schedule-grid-filter.ts";
import { dataEdge, shownRow } from "../src/sheet/schedule-grid-keys.ts";

describe("AutoFilter helpers", () => {
  it("passes a row only when every filtered column shows its value; blanks are (Blanks)", () => {
    const row = ["C-1-01", "B01", "  "];
    const filters = new Map([[1, new Set(["B01"])], [2, new Set([""])]]);
    expect(rowPasses(filters, (x) => row[x]!)).toBe(true);
    expect(rowPasses(new Map([[1, new Set(["B02"])]]), (x) => row[x]!)).toBe(false);
    expect(filterKey("  Lobby ")).toBe("Lobby");
  });

  it("lists each value once, A to Z in number order, with blanks apart", () => {
    expect(filterEntries(["B10", "B2", "", "B2", "a"])).toEqual({ entries: ["a", "B2", "B10"], blanks: true });
    expect(filterEntries(["x"]).blanks).toBe(false);
  });

  it("gives the count right after a filter, then Filter Mode", () => {
    expect(filterWords(3, 11, true)).toBe("3 of 11 records found");
    expect(filterWords(3, 11, false)).toBe("Filter Mode");
  });
});

describe("Ctrl+Arrow over a filtered list (dataEdge)", () => {
  const size = { cols: 1, rows: 6 };
  const filledRows = new Set([0, 1, 2, 4]);
  const filled = (_x: number, y: number): boolean => filledRows.has(y);
  it("keeps Excel's edge rule with nothing hidden", () => {
    expect(dataEdge({ x: 0, y: 0 }, [0, 1], size, filled)).toEqual({ x: 0, y: 2 });
    expect(dataEdge({ x: 0, y: 2 }, [0, 1], size, filled)).toEqual({ x: 0, y: 4 });
    expect(dataEdge({ x: 0, y: 4 }, [0, 1], size, filled)).toEqual({ x: 0, y: 5 });
  });
  it("passes over hidden rows", () => {
    const hidden = (y: number): boolean => y === 3;
    expect(dataEdge({ x: 0, y: 0 }, [0, 1], size, filled, (y) => y === 1)).toEqual({ x: 0, y: 2 });
    expect(dataEdge({ x: 0, y: 2 }, [0, 1], size, filled, hidden)).toEqual({ x: 0, y: 4 });
    expect(dataEdge({ x: 0, y: 4 }, [0, 1], size, filled, (y) => y === 5)).toEqual({ x: 0, y: 4 });
  });
  it("finds the nearest row that shows", () => {
    const hidden = (y: number): boolean => y >= 3;
    expect(shownRow(4, 1, 6, hidden)).toBe(2);
    expect(shownRow(1, 1, 6, hidden)).toBe(1);
  });
});

import { meets, rulePasses } from "../src/sheet/schedule-grid-filter.ts";

describe("Text Filters", () => {
  it("checks each operator, ignoring case, with ? and * as wildcards", () => {
    expect(meets("Lobby (1-01)", { op: "contains", text: "lob" })).toBe(true);
    expect(meets("Lobby (1-01)", { op: "notContains", text: "lob" })).toBe(false);
    expect(meets("Lobby (1-01)", { op: "begins", text: "Lob" })).toBe(true);
    expect(meets("Lobby (1-01)", { op: "ends", text: "01)" })).toBe(true);
    expect(meets("Lobby (1-01)", { op: "notEnds", text: "01)" })).toBe(false);
    expect(meets("B02", { op: "equals", text: "b02" })).toBe(true);
    expect(meets("B02", { op: "equals", text: "B0?" })).toBe(true);
    expect(meets("B02", { op: "notEquals", text: "B01" })).toBe(true);
    expect(meets("", { op: "notBegins", text: "B" })).toBe(true);
  });

  it("joins two conditions with And or Or", () => {
    const first = { op: "begins" as const, text: "C" };
    const second = { op: "contains" as const, text: "Room" };
    expect(rulePasses({ first, join: "and", second }, "Copy Room")).toBe(true);
    expect(rulePasses({ first, join: "and", second }, "Corridor")).toBe(false);
    expect(rulePasses({ first, join: "or", second }, "Corridor")).toBe(true);
    expect(rulePasses({ first, join: "and", second: null }, "Lobby")).toBe(false);
  });
});
