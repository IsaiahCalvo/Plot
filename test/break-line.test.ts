// A drafter's break line for a plan cut short (hub, Nov 12: St Leos B02 to B06, Calvary B02).
import { describe, expect, it } from "vitest";
import { breakLinePoints } from "../src/document/break-line.ts";
import { historyLabel } from "../src/document/history.ts";
import type { PlotAction } from "../src/document/model.ts";

describe("a break line", () => {
  it("runs end to end with one Z at its middle, a stroke to each side", () => {
    const points = breakLinePoints({ xIn: 2, yIn: 5 }, { xIn: 6, yIn: 5 });
    expect(points).toHaveLength(6);
    expect(points[0]).toEqual({ xIn: 2, yIn: 5 });
    expect(points[5]).toEqual({ xIn: 6, yIn: 5 });
    expect(points[1]!.yIn).toBe(5);
    expect(points[4]!.yIn).toBe(5);
    // The Z crosses the line: one point each side, the same reach, about the middle.
    expect(points[2]!.yIn - 5).toBeCloseTo(-(points[3]!.yIn - 5), 6);
    expect(Math.abs(points[2]!.yIn - 5)).toBeGreaterThan(0.05);
    expect((points[2]!.xIn + points[3]!.xIn) / 2).toBeCloseTo(4, 6);
  });

  it("turns with the line and grows with its size", () => {
    const up = breakLinePoints({ xIn: 3, yIn: 1 }, { xIn: 3, yIn: 4 }, 2);
    expect(up[1]!.xIn).toBe(3);
    expect(Math.abs(up[2]!.xIn - 3)).toBeCloseTo(0.18, 6);
  });

  it("stays a plain line when too short for the Z", () => {
    expect(breakLinePoints({ xIn: 1, yIn: 1 }, { xIn: 1.1, yIn: 1 })).toHaveLength(2);
  });
});

describe("Undo's words for a typed cable length", () => {
  it("says what he did", () => {
    expect(historyLabel({ type: "setRunLength", runId: "r", lengthFt: 85 } as PlotAction)).toBe("Type cable length");
  });
});
