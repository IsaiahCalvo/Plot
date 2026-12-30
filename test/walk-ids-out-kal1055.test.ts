import { expect, it } from "vitest";
import { kvjobPackage } from "../src/document/kvjob.ts";
import { createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { landed, walkOf } from "./walk-kit.ts";

/** KAL-1055: Survey needs the walk's id to know a mark it drew itself before the drawing went to Walkthru. */
const jobOf = (document: PlotDocument) => kvjobPackage(document, [], "2026-12-30T00:00:00Z").job;

it("a job made from a walk names the walk in its job file, and a job with none says nothing", async () => {
  const walk = await walkOf({ nodes: [{ id: "c1", tag: "C1", category: "Camera", x: 0.2, y: 0.3 }] });
  const { document } = await landed(createProject({ name: "Walk" }), walk);
  expect(jobOf(parsePlot(serializePlot(document))).walkIds).toEqual([walk.pkg.job!.suiteJobId]);
  expect(jobOf(createProject({ name: "None" }))).not.toHaveProperty("walkIds");
});
