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
  it("prints G02's wall near full size, its body words no smaller than 5.8 pt", () => {
    const { cols, items } = wallItems("G2");
    expect(cols.map((c) => c.kind)).toEqual(["wall", "rack"]);
    const wall = items.find((i) => i.typicalId === cols[0]!.id)!;
    const rack = items.find((i) => i.typicalId === cols[1]!.id)!;
    // The MDF also hangs three ACC-POE-90W-NA injectors now (C-1-09, C-1-11 and C-1-12 are 802.3bt multisensors
    // on an 802.3at switch): one more Current row and one more Terminations row make the column 0.24 in taller,
    // so the wall prints at 97.6% (5.85 pt) while the rack stays at full size.
    expect(wall.scale).toBeLessThanOrEqual(WALL_MAX_SCALE);
    expect(pt11Of(TEXT.body * wall.scale)).toBeGreaterThanOrEqual(5.8);
    expect(rack.scale).toBeCloseTo(WALL_MAX_SCALE, 6);
  });

  it("sets the key on the left and the tables beside it, in order, under the wall", () => {
    const { cols } = wallItems("G2");
    const prims = cols[0]!.column.drawing.prims;
    const key = textOf(prims, "keyHead")[0]!;
    const titles = textOf(prims, "tableTitle");
    expect(titles.map((t) => t.s)).toEqual(["Current (120 VAC)", "Terminations"]);
    // The key heads the left column; the current table starts level with it on the right, the terminations under that.
    expect(titles[0]!.x).toBeGreaterThan(key.x + 2);
    expect(titles[0]!.y).toBeCloseTo(key.y, 6);
    expect(titles[1]!.x).toBeCloseTo(titles[0]!.x, 6);
    expect(titles[1]!.y).toBeGreaterThan(titles[0]!.y);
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
