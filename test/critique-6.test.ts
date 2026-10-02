import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { historyLabel, nameTheStep } from "../src/document/history.ts";
import { validateJobFolderName, validatePlotName } from "../src/document/names.ts";
import { assertSafeRelativeName } from "../src/document/jobs-root.ts";
import { inspectPlot, writePlot } from "../src/document/plot-store.ts";
import { formatRunLength } from "../src/sheet/wall-units.ts";

/**
 * The sixth review's fixes that do not need a browser. The browser half is in
 * `test/critique-6-walk.test.ts`.
 */

function doc(name = "Riverside Clinic"): PlotDocument {
  return applyAction({ document: createProject({ name }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
}

describe("names Windows cannot hold (finding 4)", () => {
  it("refuses the device names, with or without an extension, in any case", () => {
    for (const name of ["CON", "con", "Prn", "AUX", "NUL", "COM1", "lpt9", "CON.plt", "nul.txt"]) {
      expect(() => validatePlotName(name, "Project name"), name).toThrow(/Windows keeps that name/);
    }
  });

  it("keeps names that only start like one", () => {
    for (const name of ["Con Edison", "Console Room", "COM10", "Auxiliary Building", "Null Island"]) {
      expect(validatePlotName(name, "Project name")).toBe(name);
    }
  });

  it("refuses a job folder ending in a dot, but not a Project name", () => {
    expect(() => validateJobFolderName("Trailing. ")).toThrow(/can.t end with a dot/);
    expect(() => assertSafeRelativeName("Smith Co.", "Job folder")).toThrow(/can.t end with a dot/);
    expect(validatePlotName("Smith Co.", "Project name")).toBe("Smith Co.");
    expect(validateJobFolderName("Riverside Clinic")).toBe("Riverside Clinic");
  });
});

describe("the Open list reads each file (leftover a)", () => {
  it("marks a truncated and an empty file with a reason, and names a good one", () => {
    const folder = mkdtempSync(path.join(tmpdir(), "plot-c6-"));
    const good = path.join(folder, "Riverside Clinic.plt");
    writePlot({ document: doc(), path: good, create: true, baseRevision: null });
    const truncated = path.join(folder, "Broken Copy.plt");
    writeFileSync(truncated, '{"kind":"plot","version":');
    const empty = path.join(folder, "Empty.plt");
    writeFileSync(empty, "");

    const fine = inspectPlot(good);
    expect(fine.damage).toBeNull();
    expect(fine.projectName).toBe("Riverside Clinic");
    expect(Number.isNaN(Date.parse(fine.modifiedAt))).toBe(false);

    expect(inspectPlot(truncated).damage).toBe("Plot can't open Broken Copy.plt. The file is damaged: its text is garbled or cut short. There is no backup of it yet. Open an older copy of the file if you have one.");
    expect(inspectPlot(empty).damage).toMatch(/^Plot can't open Empty\.plt\./);
    expect(inspectPlot(empty).projectName).toBeNull();
  });

  it("reads a file again once it changes", () => {
    const folder = mkdtempSync(path.join(tmpdir(), "plot-c6-"));
    const file = path.join(folder, "Job.plt");
    writeFileSync(file, "garbage");
    expect(inspectPlot(file).damage).not.toBeNull();
    writePlot({ document: doc("Job"), path: file, create: false, baseRevision: null });
    expect(inspectPlot(file).damage).toBeNull();
  });
});

describe("History names what a step made or changed", () => {
  const step = (document: PlotDocument, action: PlotAction): [string, PlotDocument] => {
    const next = applyAction({ document, action });
    return [nameTheStep(historyLabel(action) ?? "", action, document, next), next];
  };

  it("names the Device placed and deleted, the Sheet added, the title block field typed", () => {
    let document = doc();
    let label: string;
    [label, document] = step(document, { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 3, yIn: 3 });
    expect(label).toBe("Place Device C-1-01");
    [label, document] = step(document, { type: "createSheet", section: "B", buildingFloor: 2 });
    expect(label).toBe("Add Sheet B02");
    [label] = step(document, { type: "editTitleBlockField", sheetId: "B1", edit: { field: "site", value: "North Campus" } });
    expect(label).toBe("Edit the title block: Site");
    const camera = document.devices[0]!;
    document = applyAction({ document, action: { type: "selectItems", sheetId: "B1", items: [{ kind: "device", id: camera.id }] } });
    [label] = step(document, { type: "deleteSelection" });
    expect(label).toBe("Delete C-1-01");
  });
});

describe("a Shape's length on a scaled Sheet (finding 10)", () => {
  it("says the building run first, then the paper", () => {
    // 3/16" = 1'-0": 0.1875 paper inches for 12 building inches.
    expect(formatRunLength(8.2031, 0.1875 / 12)).toBe(`43'-9" (8.2 in)`);
    expect(formatRunLength(8.21, null)).toBe("8.21 in");
  });
});
