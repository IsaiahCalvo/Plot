import { describe, expect, it } from "vitest";
import { bestFit, caretAtX, pickStats, pickSummary, cellsReplaced, completeFrom, copyBlock, fillEdits, fillSeries, moveEdits, stepInBox } from "../src/sheet/schedule-grid-excel.ts";

describe("Excel's fill handle", () => {
  it("counts on text that ends in a number, as Item1 fills Item2, Item3", () => {
    expect(fillSeries(["Item1"], 3)).toEqual(["Item2", "Item3", "Item4"]);
    expect(fillSeries(["CAM-09"], 2)).toEqual(["CAM-10", "CAM-11"]);
    expect(fillSeries(["Room 101A"], 2)).toEqual(["Room 102A", "Room 103A"]);
  });

  it("copies one plain number and steps two", () => {
    expect(fillSeries(["2"], 3)).toEqual(["2", "2", "2"]);
    expect(fillSeries(["2", "4"], 3)).toEqual(["6", "8", "10"]);
    expect(fillSeries(["1.5", "2"], 2)).toEqual(["2.5", "3"]);
  });

  it("keeps a text-and-number step, and repeats what has no pattern", () => {
    expect(fillSeries(["Item1", "Item3"], 2)).toEqual(["Item5", "Item7"]);
    expect(fillSeries(["North", "South"], 3)).toEqual(["North", "South", "North"]);
    // Uneven numbers are a pattern too: their best-fit line (Microsoft, "Project values in a series").
    expect(fillSeries(["1", "2", "4"], 2)).toEqual(["5.333333333", "6.833333333"]);
    expect(fillSeries(["Item1", "Box2"], 2)).toEqual(["Item1", "Box2"]);
  });

  it("counts down when dragged up or left, never below zero", () => {
    // Excel's help: "To fill in decreasing order, drag up or to the left."
    expect(fillSeries(["Item1"], 2)).toEqual(["Item2", "Item3"]);
    expect(fillSeries(["Item1"], 3, { back: true })).toEqual(["Item0", "Item1", "Item2"]);
    expect(fillEdits({ x1: 0, y1: 5, x2: 0, y2: 5 }, { x1: 0, y1: 3, x2: 0, y2: 4 }, () => "T2")).toEqual([
      { x: 0, y: 4, value: "T1" },
      { x: 0, y: 3, value: "T0" },
    ]);
    expect(fillEdits({ x1: 2, y1: 0, x2: 2, y2: 0 }, { x1: 1, y1: 0, x2: 1, y2: 0 }, () => "CAM-07")).toEqual([{ x: 1, y: 0, value: "CAM-06" }]);
  });

  it("does the opposite with Ctrl held: a series copies, one number counts", () => {
    expect(fillSeries(["2"], 3, { flip: true })).toEqual(["3", "4", "5"]);
    expect(fillSeries(["2"], 2, { flip: true, back: true })).toEqual(["1", "0"]);
    expect(fillSeries(["2", "4"], 3, { flip: true })).toEqual(["2", "4", "2"]);
    expect(fillSeries(["CAM-09"], 2, { flip: true })).toEqual(["CAM-09", "CAM-09"]);
    expect(fillSeries(["North"], 2, { flip: true })).toEqual(["North", "North"]);
    expect(fillEdits({ x1: 0, y1: 0, x2: 0, y2: 0 }, { x1: 0, y1: 1, x2: 0, y2: 2 }, () => "7", true)).toEqual([
      { x: 0, y: 1, value: "8" },
      { x: 0, y: 2, value: "9" },
    ]);
  });

  it("fills each column of a block down, and each row of a block sideways", () => {
    const cells: Record<string, string> = { "0,0": "A1", "1,0": "x", "0,1": "A2", "1,1": "y" };
    const at = (x: number, y: number): string => cells[`${x},${y}`] ?? "";
    expect(fillEdits({ x1: 0, y1: 0, x2: 1, y2: 1 }, { x1: 0, y1: 2, x2: 1, y2: 3 }, at)).toEqual([
      { x: 0, y: 2, value: "A3" },
      { x: 0, y: 3, value: "A4" },
      { x: 1, y: 2, value: "x" },
      { x: 1, y: 3, value: "y" },
    ]);
    expect(fillEdits({ x1: 0, y1: 0, x2: 0, y2: 0 }, { x1: 1, y1: 0, x2: 2, y2: 0 }, at)).toEqual([
      { x: 1, y: 0, value: "A2" },
      { x: 2, y: 0, value: "A3" },
    ]);
  });
});

describe("Excel's Enter and Tab inside a picked range", () => {
  const box = { x1: 2, y1: 1, x2: 3, y2: 2 };
  it("Enter runs down a column, then to the top of the next, then wraps", () => {
    expect(stepInBox(box, { x: 2, y: 1 }, "Enter", false)).toEqual({ x: 2, y: 2 });
    expect(stepInBox(box, { x: 2, y: 2 }, "Enter", false)).toEqual({ x: 3, y: 1 });
    expect(stepInBox(box, { x: 3, y: 2 }, "Enter", false)).toEqual({ x: 2, y: 1 });
    expect(stepInBox(box, { x: 2, y: 1 }, "Enter", true)).toEqual({ x: 3, y: 2 });
  });

  it("Tab runs along a row, then to the start of the next", () => {
    expect(stepInBox(box, { x: 2, y: 1 }, "Tab", false)).toEqual({ x: 3, y: 1 });
    expect(stepInBox(box, { x: 3, y: 1 }, "Tab", false)).toEqual({ x: 2, y: 2 });
    expect(stepInBox(box, { x: 2, y: 2 }, "Tab", true)).toEqual({ x: 3, y: 1 });
  });
});

describe("The insertion point a double-click leaves", () => {
  it("lands between the letters nearest the click", () => {
    const width = (prefix: string): number => prefix.length * 10;
    expect(caretAtX("Corridor", -3, width)).toBe(0);
    expect(caretAtX("Corridor", 24, width)).toBe(2);
    expect(caretAtX("Corridor", 500, width)).toBe(8);
  });
});

describe("Excel's nonadjacent pick and moving cells by their border", () => {
  const grid: Record<string, string> = { "0,0": "a", "0,1": "b", "0,3": "c", "1,0": "x", "2,2": "z" };
  const at = (x: number, y: number): string => grid[`${x},${y}`] ?? "";

  it("copies ranges that share columns stacked, and ranges that share rows side by side", () => {
    expect(copyBlock([{ x1: 0, y1: 3, x2: 0, y2: 3 }, { x1: 0, y1: 0, x2: 0, y2: 1 }], at)).toEqual([["a"], ["b"], ["c"]]);
    expect(copyBlock([{ x1: 1, y1: 0, x2: 1, y2: 0 }, { x1: 0, y1: 0, x2: 0, y2: 0 }], at)).toEqual([["a", "x"]]);
    expect(copyBlock([{ x1: 0, y1: 0, x2: 0, y2: 0 }, { x1: 1, y1: 3, x2: 1, y2: 3 }], at)).toBeNull();
  });

  it("moves a range, emptying what it leaves, and copies it with Ctrl", () => {
    const from = { x1: 0, y1: 0, x2: 0, y2: 1 };
    expect(moveEdits(from, { x: 0, y: 1 }, at, false)).toEqual([
      { x: 0, y: 0, value: "" },
      { x: 0, y: 1, value: "a" },
      { x: 0, y: 2, value: "b" },
    ]);
    expect(moveEdits(from, { x: 2, y: 0 }, at, true)).toEqual([
      { x: 2, y: 0, value: "a" },
      { x: 2, y: 1, value: "b" },
    ]);
  });

  it("counts the cells with words a move would replace, not the ones it leaves", () => {
    expect(cellsReplaced({ x1: 0, y1: 0, x2: 0, y2: 1 }, { x: 0, y: 1 }, at)).toBe(0);
    expect(cellsReplaced({ x1: 0, y1: 0, x2: 0, y2: 1 }, { x: 0, y: 3 }, at)).toBe(1);
    expect(cellsReplaced({ x1: 0, y1: 0, x2: 0, y2: 0 }, { x: 2, y: 2 }, at)).toBe(1);
  });
});

describe("AutoComplete (completeFrom)", () => {
  it("completes only when the letters name one text entry", () => {
    expect(completeFrom("lo", ["Lobby (1-01)", "Corridor"])).toBe("Lobby (1-01)");
    expect(completeFrom("co", ["Corridor", "Copy Room"])).toBeNull();
    expect(completeFrom("cor", ["Corridor", "Copy Room"])).toBe("Corridor");
    expect(completeFrom("co", ["Corridor", "corridor"])).toBe("Corridor");
    expect(completeFrom("1", ["101", "102"])).toBeNull();
    expect(completeFrom("Lobby", ["Lobby"])).toBeNull();
    expect(completeFrom("lobby", ["Lobby", "Lobby 2"])).toBeNull();
    expect(completeFrom("", ["Lobby"])).toBeNull();
  });
});

describe("best-fit fill and the status bar summary", () => {
  it("carries uneven numbers along their best-fit line (Microsoft's 1, 3, 4)", () => {
    expect(bestFit([1, 3, 4], 3).map((v) => Number(v).toFixed(2))).toEqual(["5.67", "7.17", "8.67"]);
    expect(fillSeries(["1", "3", "4"], 1, { flip: true })).toEqual(["1"]);
  });

  it("counts filled cells and sums numbers, as Excel's status bar does", () => {
    expect(pickSummary(["5"])).toBeNull();
    expect(pickSummary(["", ""])).toBeNull();
    expect(pickSummary(["Lobby", "", "Hall"])).toBe("Count: 2");
    expect(pickSummary(["2", "4", "Hall", ""])).toBe("Average: 3   Count: 3   Sum: 6");
    expect(pickSummary(["0.1", "0.2"])).toBe("Average: 0.15   Count: 2   Sum: 0.3");
    expect(pickSummary(["1", "3", "4"])).toBe("Average: 2.666666667   Count: 3   Sum: 8");
    // Numerical Count, Min and Max, for the viewer who turns them on (Microsoft, "Excel status bar options").
    expect(pickStats(["2", "9", "Hall", "4"])?.map((stat) => `${stat.label}: ${stat.value}`)).toEqual(["Average: 5", "Count: 4", "Numerical Count: 3", "Min: 2", "Max: 9", "Sum: 15"]);
    expect(pickStats(["Lobby", "Hall"])?.map((stat) => stat.id)).toEqual(["count"]);
  });
});

describe("Auto Fill Options", () => {
  it("Copy Cells repeats and Fill Series counts, whatever the default was", () => {
    expect(fillSeries(["Item1"], 2, { mode: "copy" })).toEqual(["Item1", "Item1"]);
    expect(fillSeries(["7"], 2, { mode: "series" })).toEqual(["8", "9"]);
    expect(fillSeries(["7"], 2, { mode: "series", back: true })).toEqual(["6", "5"]);
    expect(fillSeries(["Item1"], 2, { mode: "series" })).toEqual(["Item2", "Item3"]);
    expect(fillSeries(["2", "4"], 2, { mode: "series" })).toEqual(["6", "8"]);
    expect(fillSeries(["North"], 2, { mode: "series" })).toEqual(["North", "North"]);
  });
});

import { matchingRuns } from "../src/sheet/schedule-grid-excel.ts";

describe("Go To Special's pick", () => {
  it("makes a range of each run of matching rows, joining columns that match alike", () => {
    const blank = new Set(["0,0", "1,0", "0,2", "0,3"]);
    const runs = matchingRuns({ x1: 0, y1: 0, x2: 1, y2: 3 }, (x, y) => blank.has(`${x},${y}`));
    expect(runs).toEqual([{ x1: 0, y1: 0, x2: 1, y2: 0 }, { x1: 0, y1: 2, x2: 0, y2: 3 }]);
    expect(matchingRuns({ x1: 0, y1: 0, x2: 0, y2: 3 }, () => true, (y) => y === 1)).toEqual([{ x1: 0, y1: 0, x2: 0, y2: 0 }, { x1: 0, y1: 2, x2: 0, y2: 3 }]);
    expect(matchingRuns({ x1: 0, y1: 0, x2: 0, y2: 1 }, () => false)).toEqual([]);
  });
});

import { orderedRows } from "../src/sheet/schedule-link.ts";
import { cleanLevels } from "../src/sheet/schedule-grid-sort.ts";

describe("Excel's Sort box", () => {
  const view = { ids: ["a", "b", "c", "d"], cells: [["B02", "C-2"], ["B01", "C-9"], ["B02", "C-1"], ["", "C-0"]] };
  it("sorts by the first level, then by the next where it ties, blanks last", () => {
    expect(orderedRows(view, [{ col: 0, dir: 0 }, { col: 1, dir: 0 }]).ids).toEqual(["b", "c", "a", "d"]);
    expect(orderedRows(view, [{ col: 0, dir: 1 }, { col: 1, dir: 1 }]).ids).toEqual(["a", "c", "b", "d"]);
    expect(orderedRows(view, { col: 1, dir: 0 }).ids).toEqual(["d", "c", "a", "b"]);
  });

  it("keeps each column once", () => {
    expect(cleanLevels([{ col: 0, dir: 0 }, { col: 0, dir: 1 }, { col: 2, dir: 1 }])).toEqual([{ col: 0, dir: 0 }, { col: 2, dir: 1 }]);
  });
});

import { keptRows } from "../src/sheet/schedule-link.ts";

describe("keptRows: a sort holds until the next sort, as Excel's does", () => {
  it("keeps the rows where they show after an edit, drops gone rows and slots in new ones after their neighbor", () => {
    const fresh = { ids: ["b", "c", "a", "n"], cells: [["B"], ["C"], ["Z"], ["N"]] };
    const kept = keptRows(fresh, ["a", "b", "c", "gone"]);
    // n follows a in the fresh order, so it goes in after a.
    expect(kept.ids).toEqual(["a", "n", "b", "c"]);
    expect(kept.cells).toEqual([["Z"], ["N"], ["B"], ["C"]]);
    expect(keptRows({ ids: ["x", "a"], cells: [["X"], ["A"]] }, ["a"]).ids).toEqual(["x", "a"]);
  });
});

