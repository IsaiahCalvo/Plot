import { describe, expect, it } from "vitest";
import type { WallColumn } from "../src/document/wall-fields/columns.ts";
import { wallFieldSet } from "../src/document/wall-fields/columns.ts";
import { laidColumns, wallFieldItems, wallFieldSlots, WALL_MAX_SCALE } from "../src/document/wall-fields/layout.ts";
import { schoolJob } from "./wall-fields-job.ts";

/**
 * Look pass 5 (2026-11-10): tables under a narrow wall made its column half again as tall as the wall, and the
 * Sheet shrank the wall to 5.2 pt beside a 6 pt rack (Avon, South Amboy). The tables go beside the drawing when
 * that prints the Sheet's words larger; an unsurveyed wall alone on its Sheet runs its tables across.
 */

const W = 32.25;
const H = 22.9;
const box = (w: number, h: number) => ({ drawing: { width: 0, height: 0, prims: [], face: "arial" as const }, box: { x: 0, y: 0, w, h }, hash: `${w}x${h}` });
const col = (id: string, kind: WallColumn["kind"], under: [number, number], beside?: [number, number]): WallColumn => ({ id, closetKey: id, kind, title: id, column: box(...under), ...(beside ? { beside: box(...beside) } : {}) });

describe("a wall's tables beside the drawing", () => {
  it("moves them beside a narrow, tall wall, so it prints at full size beside its rack", () => {
    const columns = [col("wall", "wall", [3.8, 9.6], [7.4, 6.4]), col("rack", "rack", [3.2, 4.5], [6.8, 3])];
    const laid = laidColumns(columns, W, H);
    expect(laid.map((c) => c.column.hash)).toEqual(["7.4x6.4", "3.2x4.5"]);
    expect(wallFieldSlots(columns, W, H).scales.every((scale) => Math.abs(scale - WALL_MAX_SCALE) < 1e-9)).toBe(true);
    expect(wallFieldItems(columns, W, H).filter((item) => item.kind === "generated").map((item) => item.kind === "generated" && item.column.box.w)).toEqual([7.4, 3.2]);
  });

  it("leaves them under a wall that already prints at full size, and under one too wide for the Sheet with them beside", () => {
    const fits = [col("wall", "wall", [3.7, 7.9], [7.3, 5])];
    expect(laidColumns(fits, W, H)).toEqual(fits);
    const wide = [col("wall", "wall", [9.8, 10.1], [17, 7]), col("rack", "rack", [3.2, 6.5])];
    expect(laidColumns(wide, W, H).map((c) => c.column.hash)).toEqual(["9.8x10.1", "3.2x6.5"]);
  });

  it("runs a lone unsurveyed wall's tables across the Sheet; two of them stay as columns", () => {
    const one = [col("a", "existing", [3.2, 3.7], [10, 1.6])];
    expect(laidColumns(one, W, H).map((c) => c.column.hash)).toEqual(["10x1.6"]);
    const two = [col("a", "existing", [3.2, 3.7], [10, 1.6]), col("b", "existing", [3.2, 3.7], [10, 1.6])];
    expect(laidColumns(two, W, H)).toEqual(two);
  });

  it("draws both arrangements with the same words", () => {
    const words = (prims: readonly { t: string; s?: string }[]) => prims.flatMap((p) => (p.t === "text" ? [p.s!] : [])).sort();
    const walls = wallFieldSet(schoolJob({ floor2Cameras: 3 })).columns.filter((c) => c.beside);
    expect(walls.length).toBeGreaterThan(0);
    for (const c of walls) expect(words(c.beside!.drawing.prims as never)).toEqual(words(c.column.drawing.prims as never));
  });
});
