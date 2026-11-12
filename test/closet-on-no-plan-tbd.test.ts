import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { cableRunsOf, cableSchedule, LENGTH_TBD } from "../src/document/set-schedules/cable.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";

/**
 * A cabling request that names no closet (Rahway Franklin gap 4): the closet is in the job and on no plan.
 * Each plan Sheet warned that its cables print no length, five times over, and the Length cells were blank.
 * Now the cells read TBD and Issue says so once.
 */

describe("a closet that is on no plan yet", () => {
  const doc = parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
  // The demo job has scaled plans and no closet. One is added and never put on a plan.
  const spotless = (job: PlotDocument): PlotDocument => applyAction({ document: job, action: { type: "addCloset", closet: { buildingFloor: 1, name: "MDF", room: "Verify in field" } } as PlotAction });

  it("prints TBD in the Length cell and warns once for the job", () => {
    const job = spotless(doc);
    const runs = cableRunsOf(job as never).filter((run) => run.tbd);
    expect(runs.length).toBeGreaterThan(0);
    expect(runs.every((run) => run.length === "" && run.feet === null)).toBe(true);
    const table = cableSchedule(job as never);
    const length = table.columns.findIndex((column) => column.key === "length");
    expect(length).toBeGreaterThanOrEqual(0);
    expect(table.groups.flatMap((group) => group.rows).some((row) => row.cells[length] === LENGTH_TBD)).toBe(true);
    const warnings = setWarnings(job).filter((warning) => warning.kind === "noLength" && warning.noSpot);
    expect(warnings).toHaveLength(1);
    expect(setWarningText(warnings[0]!)).toMatch(/TBD for length on the Cable Schedule: .* is on no plan yet/);
    // No second warning for the same cables, Sheet by Sheet.
    const tbd = new Set(runs.map((run) => run.tag));
    expect(setWarnings(job).filter((warning) => warning.kind === "noLength" && !warning.noSpot).flatMap((warning) => (warning.kind === "noLength" ? warning.tags : [])).filter((tag) => tbd.has(tag))).toEqual([]);
  });

  it("leaves a job whose closets are on its plans as it was", () => {
    expect(cableRunsOf(doc as never).filter((run) => run.tbd)).toEqual([]);
  });

  it("is what the real job shows", () => {
    const file = "/mnt/project-files/clickup-rebuilds/jobs/Rahway Franklin ES/Franklin Elementary School, Pre-K Conversion.plt";
    if (!existsSync(file)) return;
    const job = parsePlot(readFileSync(file, "utf8"));
    // The shared job changes as it is rebuilt: once its closet has a tag there is nothing to say. Never more than once a job.
    expect(setWarnings(job).filter((warning) => warning.kind === "noLength").length).toBeLessThanOrEqual(1);
  });
});
