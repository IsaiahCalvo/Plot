import { describe, expect, it } from "vitest";
import { caretAtX, fillEdits, fillSeries, stepInBox } from "../src/sheet/schedule-grid-excel.ts";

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
    expect(fillSeries(["1", "2", "4"], 2)).toEqual(["1", "2"]);
    expect(fillSeries(["Item1", "Box2"], 2)).toEqual(["Item1", "Box2"]);
  });

  it("counts down when dragged up, never below zero", () => {
    expect(fillSeries(["Item1"], 2)).toEqual(["Item2", "Item3"]);
    expect(fillEdits({ x1: 0, y1: 5, x2: 0, y2: 5 }, { x1: 0, y1: 3, x2: 0, y2: 4 }, () => "T2")).toEqual([
      { x: 0, y: 4, value: "T3" },
      { x: 0, y: 3, value: "T4" },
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
