import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

/** ClickUp rebuild job 74 (Ladacin Schroth, Verkada cameras) gap 2: the HPE JL809A PoE++ switch. */
describe("rebuild gap 74-2", () => {
  it("JL809A is a catalog switch with Class 6 ports, so a closet on it hangs no PoE++ injectors", async () => {
    const { GEAR } = await import("../src/document/wall-fields/catalog.ts");
    expect(Object.values(GEAR).find((g) => g.partNumber === "JL809A")?.description).toMatch(/Class6/);
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const { saveNewPlot } = await import("../src/document/files.ts");
    const { runCommand } = await import("../src/agent/commands.ts");
    const { parsePlot } = await import("../src/document/model.ts");
    const { wallFieldPlan } = await import("../src/document/wall-fields/columns.ts");
    const root = mkdtempSync(path.join(tmpdir(), "plot-74-"));
    mkdirSync(path.join(root, "School"));
    const file = path.join(root, "School", "School.plt");
    saveNewPlot({ document: sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")), path: file });
    const add = await runCommand(root, ["gear", "add", "School", "MDF", "SW48BT", "--tag", "SW-9"]);
    expect(add.ok, JSON.stringify(add)).toBe(true);
    const mdf = wallFieldPlan(parsePlot(readFileSync(file, "utf8"))).gear.find((g) => g.closet.key === "closet-mdf")!;
    const all = [...mdf.wall, ...(mdf.rack?.items ?? [])];
    expect(all.find((g) => g.tag === "SW-9")?.partNumber).toBe("JL809A");
  }, 60_000);

  it("gap 3: library R21 is the CY63-E on a pole with the YPEND cap, large arm and pole mount", async () => {
    const { builtinTypicalsLibrary } = await import("../src/document/typicals-builtin.ts");
    const r21 = builtinTypicalsLibrary().typicals.find((t) => t.family === "R" && t.number === 21)!;
    expect(r21.parts.map((row) => row.partNumber)).toEqual(["CY63-E", "ACC-MNT-YPEND-1", "ACC-MNT-XLARM-1", "ACC-MNT-POLE-1"]);
  });
});

describe("rebuild gap 74-5", () => {
  it("a closet takes the 4-space Middle Atlantic VPM-4, bought by its part number", async () => {
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const { saveNewPlot } = await import("../src/document/files.ts");
    const { runCommand } = await import("../src/agent/commands.ts");
    const { parsePlot } = await import("../src/document/model.ts");
    const { wallFieldPlan } = await import("../src/document/wall-fields/columns.ts");
    const root = mkdtempSync(path.join(tmpdir(), "plot-74r-"));
    mkdirSync(path.join(root, "School"));
    const file = path.join(root, "School", "School.plt");
    saveNewPlot({ document: sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")), path: file });
    const set = await runCommand(root, ["closet", "wall", "School", "MDF", "--rack", "4"]);
    expect(set.ok, JSON.stringify(set)).toBe(true);
    const mdf = wallFieldPlan(parsePlot(readFileSync(file, "utf8"))).gear.find((g) => g.closet.key === "closet-mdf")!;
    expect(mdf.rack?.frame.partNumber).toBe("VPM-4");
  }, 60_000);
});
