import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { allSheets, applyAction, createProject, type PlotDocument } from "../src/document/index.ts";
import { planWalkImport, readWalkFile, settleWalkOnLatest } from "../src/document/walk-import.ts";

// A walk reviewed just after a job opened was refused ("The Project changed while the walk was open"), because Plot
// had noted where the Tags settled, or a save had stamped the view, while the review was up.

const walk = readWalkFile(readFileSync(new URL("./fixtures/kvjob/walk-large.kvjob", import.meta.url)));
const start = createProject({ name: "Job" });
const picks = { Camera: start.stencil.blocks.find((block) => block.name === "Verkada CD43")!.id };
const replan = (document: PlotDocument) => planWalkImport(document, walk, picks);
const renamed = (document: PlotDocument, name: string) => applyAction({ document, action: { type: "renameProject", name } });

it("lands on the job as it stands, whether it moved during the review or while the plans were measured", async () => {
  const plan = await replan(start);
  let open = renamed(start, "During the review");
  const measure = vi.fn(async () => {
    if (measure.mock.calls.length === 1) open = renamed(open, "While measuring");
    return null;
  });
  const landed = await settleWalkOnLatest({ before: start, plan, latest: () => open, replan, measure });

  expect(landed.before).toBe(open);
  expect(landed.after.project.name).toBe("While measuring");
  expect(landed.after.devices.length).toBe(plan.after!.devices.length);
  expect(allSheets(landed.after).length).toBe(allSheets(plan.after!).length);
  // The second pass reads no plan twice.
  const plans = allSheets(landed.after).filter((sheet) => sheet.viewport.underlay).length;
  expect(measure.mock.calls.length).toBeLessThanOrEqual(plans);
}, 30_000);

it("keeps the reviewed import when nothing moved, and stops when another job is open", async () => {
  const plan = await replan(start);
  const again = vi.fn(replan);
  const landed = await settleWalkOnLatest({ before: start, plan, latest: () => start, replan: again, measure: async () => null });
  expect(landed.plan).toBe(plan);
  expect(again).not.toHaveBeenCalled();
  const other = () => { throw new Error("another job"); };
  await expect(settleWalkOnLatest({ before: start, plan, latest: other, replan, measure: async () => null })).rejects.toThrow("another job");
}, 30_000);
