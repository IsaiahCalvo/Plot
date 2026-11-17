import { describe, expect, it } from "vitest";
import { layoutSchedule } from "../src/document/set-schedules/layout.ts";
import type { SetTable } from "../src/document/set-schedules/table.ts";

/**
 * A column never breaks a word in the middle while every column's longest word fits across the page.
 * Del Campo N01 (blind test round 3, KAL-738): the Camera Schedule's Page column printed "Unplace" on one
 * line and "d" on the next, because a long Location took the room and the Page column got only its weight.
 */

const BOX = { w: 32.6, h: 23.44 };
const LONG = "Exterior wall by the loading dock canopy, north side";
const table = (): SetTable => ({
  title: "Camera Schedule",
  deviceList: true,
  columns: [
    ...Array.from({ length: 24 }, (_, n) => ({ key: `c${n}`, header: `Column ${n}`, weight: 1 })),
    { key: "page", header: "Page", weight: 0.2 },
  ],
  groups: [{ heading: "", rows: Array.from({ length: 6 }, () => ({ deviceIds: [], cells: [...Array.from({ length: 24 }, () => LONG), "Unplaced"] })) }],
});

describe("schedule column widths", () => {
  it("keep a short word whole when the long columns wrap", () => {
    const layout = layoutSchedule(table(), BOX);
    const rows = layout.pages.flatMap((page) => page.lines).filter((line) => line.kind === "row");
    expect(rows.length).toBe(6);
    for (const row of rows) expect(row.cells[24]).toEqual(["Unplaced"]);
    // The long columns still wrap at spaces to make the room.
    expect(rows[0]!.cells[0]!.length).toBeGreaterThan(1);
  });

  it("still fit the page", () => {
    const layout = layoutSchedule(table(), BOX);
    const total = layout.widths.reduce((sum, width) => sum + width, 0);
    expect(total).toBeLessThanOrEqual(BOX.w);
  });
});
