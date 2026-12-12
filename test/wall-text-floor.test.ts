import { describe, expect, it } from "vitest";
import { wallFieldSet } from "../src/document/wall-fields/columns.ts";
import { printedPt, wallFieldItems, WALL_MIN_TEXT_PT } from "../src/document/wall-fields/layout.ts";
import { schoolJob } from "./wall-fields-job.ts";

/** No word on a wall or rack Sheet prints under 4.5 pt on 11x17 (Kent Place G02: rack unit numbers at 4.43 pt beside a wall with its tables). */

function smallest(w: number, h: number): { pt: number; shrunk: boolean } {
  const columns = wallFieldSet(schoolJob({ floor2Cameras: 3 })).columns;
  let pt = Infinity;
  let shrunk = false;
  for (const item of wallFieldItems(columns, w, h)) {
    if (item.kind !== "generated") continue;
    for (const p of item.column.drawing.prims) {
      if (p.t !== "text" || !p.s.trim()) continue;
      pt = Math.min(pt, printedPt(p.size, item.scale));
    }
    const before = columns.find((c) => c.id === item.typicalId)!;
    if (item.column.drawing.prims.some((p, k) => p.t === "text" && p.size !== (before.column.drawing.prims[k] as { size?: number }).size)) shrunk = true;
  }
  return { pt, shrunk };
}

describe("wall and rack words keep a floor", () => {
  it("prints every word at 4.5 pt or more on a full Sheet", () => {
    expect(smallest(32.25, 22.9).pt).toBeGreaterThanOrEqual(WALL_MIN_TEXT_PT - 1e-6);
  });

  it("holds the floor when the Sheet is so crowded the columns shrink", () => {
    for (const [w, h] of [[20, 12], [14, 9], [10, 6]] as const) {
      expect(smallest(w, h).pt, `${w} x ${h}`).toBeGreaterThanOrEqual(WALL_MIN_TEXT_PT - 1e-6);
    }
    expect(smallest(10, 6).shrunk).toBe(true);
  });
});
