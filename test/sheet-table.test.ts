import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, openPlot, savePlot } from "../src/document/index.ts";

function withSheet() {
  return applyAction({
    document: createProject({ name: "Adelphi Site" }),
    action: { type: "createSheet", section: "B", buildingFloor: 2 },
  });
}

describe("sheet table", () => {
  it("puts the camera schedule on the sheet and keeps it in the file", () => {
    const placed = applyAction({
      document: withSheet(),
      action: { type: "placeSheetTable", sheetId: "B1", kind: "camera" },
    });
    expect(findSheet(placed, "B1")?.sheetTable?.kind).toBe("camera");

    const folder = mkdtempSync(path.join(tmpdir(), "plot-sheet-table-"));
    try {
      const filePath = savePlot({ document: placed, path: path.join(folder, "Adelphi Site.plt") });
      const opened = openPlot({ path: filePath });
      expect(findSheet(opened, "B1")?.sheetTable?.kind).toBe("camera");
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
