import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, openPlot, savePlot } from "../src/document/index.ts";
import { underlayOriginInView } from "../src/document/sheet-view.ts";

function withSheet() {
  return applyAction({
    document: createProject({ name: "Adelphi Site" }),
    action: { type: "createSheet", section: "B", buildingFloor: 1 },
  });
}

describe("sheet views", () => {
  it("crops the floor plan to the window", () => {
    const origin = underlayOriginInView({
      view: { xIn: 4, yIn: 3 },
      viewportOrigin: { x: 0.28, y: 0.28 },
      placement: { xIn: 1, yIn: 2 },
    });
    expect(origin.xIn).toBeCloseTo(1 - (4 - 0.28));
    expect(origin.yIn).toBeCloseTo(2 - (3 - 0.28));
  });

  it("draws a view window and keeps it in the file", () => {
    const placed = applyAction({
      document: withSheet(),
      action: { type: "drawView", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 8, yIn: 6 } },
    });
    const view = findSheet(placed, "B1")?.views[0];
    expect(view).toMatchObject({ xIn: 2, yIn: 2, widthIn: 6, heightIn: 4, zoom: 1 });

    const folder = mkdtempSync(path.join(tmpdir(), "plot-sheet-view-"));
    try {
      const filePath = savePlot({ document: placed, path: path.join(folder, "Adelphi Site.plt") });
      const opened = openPlot({ path: filePath });
      expect(findSheet(opened, "B1")?.views[0]).toMatchObject({ xIn: 2, yIn: 2, widthIn: 6, heightIn: 4 });
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
