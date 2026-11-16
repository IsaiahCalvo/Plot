import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/index.ts";
import { pt11Of } from "../src/document/paper-tokens.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { allSheets, viewportBoxInches } from "../src/document/sheet.ts";
import { wallColumnsOnSheet, wallSheetItems } from "../src/document/wall-fields/sheets.ts";
import { WALL_MAX_SCALE } from "../src/document/wall-fields/layout.ts";
import { TEXT } from "../src/document/typical-gen/geometry.ts";

/**
 * UI audit 23, round 22's Left 2: G02's wall printed its words at 5.31 pt,
 * its key and two tables stacked under a two-plywood wall. They now sit side
 * by side under the drawing, so the column fits and the words print at 6 pt.
 */

let school: PlotDocument;
beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
});

function wallItems(id: string) {
  const sheet = allSheets(school).find((s) => s.id === id)!;
  const view = viewportBoxInches(sheet);
  const cols = wallColumnsOnSheet(school as never, sheet);
  const items = wallSheetItems(school as never, sheet, view.w, view.h).flatMap((i) => (i.kind === "generated" ? [i] : []));
  return { cols, items };
}

const textOf = (prims: readonly { t: string }[], tag: string) => prims.flatMap((p) => (p.t === "text" && (p as { tag?: string }).tag === tag ? [p as unknown as { x: number; y: number; s: string }] : []));

describe("G02's wall words at Schneider's 6 pt", () => {
  it("prints G02's wall at full size, its body words at 6 pt", () => {
    const { cols, items } = wallItems("G2");
    expect(cols.map((c) => c.kind)).toEqual(["wall", "rack"]);
    const wall = items.find((i) => i.typicalId === cols[0]!.id)!;
    expect(wall.scale).toBeCloseTo(WALL_MAX_SCALE, 6);
    expect(pt11Of(TEXT.body * wall.scale)).toBeCloseTo(6, 2);
  });

  it("sets the key and the tables beside the wall, in order, clear of the rack", () => {
    // Since the 18U rack is the SRW18USDP (35.61 in, job 76), the ACP fits under it and the MDF wall is one plywood:
    // too narrow for the tables side by side under it, so G02 prints them beside the drawing (look pass 5).
    const { cols, items } = wallItems("G2");
    const wall = items.find((i) => i.typicalId === cols[0]!.id)!;
    expect(wall.column.box.w).toBeCloseTo(cols[0]!.beside!.box.w, 6);
    expect(wall.column.box.h).toBeCloseTo(cols[0]!.beside!.box.h, 6);
    const prims = wall.column.drawing.prims;
    const gear = prims.flatMap((p) => (p.t === "rect" && p.tag?.startsWith("gear:") ? [p.x + p.w] : []));
    expect(gear.length).toBeGreaterThan(0);
    const right = Math.max(...gear);
    const key = textOf(prims, "keyHead")[0]!;
    const titles = textOf(prims, "tableTitle");
    expect(titles.map((t) => t.s)).toEqual(["Current (120 VAC)", "Terminations"]);
    for (const t of [key, ...titles]) expect(t.x).toBeGreaterThan(right);
    expect(titles[1]!.y > titles[0]!.y || titles[1]!.x > titles[0]!.x).toBe(true);
    // The wall with its tables ends before the rack begins.
    const rack = items.find((i) => i.typicalId === cols[1]!.id)!;
    expect(wall.x + wall.column.box.w * wall.scale).toBeLessThan(rack.x);
  });

  it("keeps a rack's key and table one under the other", () => {
    const { cols } = wallItems("G2");
    const prims = cols[1]!.column.drawing.prims;
    const key = textOf(prims, "keyHead")[0]!;
    for (const t of textOf(prims, "tableTitle")) {
      expect(t.x).toBeCloseTo(key.x, 6);
      expect(t.y).toBeGreaterThan(key.y);
    }
  });
});
