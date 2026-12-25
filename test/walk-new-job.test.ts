import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { newProjectDocument } from "../src/document/new-project.ts";
import { inspectPlot, writePlot } from "../src/document/plot-store.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { landed, walkOf } from "./walk-kit.ts";

it("a new job from a walk holds the walk's plans only, from B01 (KAL-1005)", async () => {
  const before = newProjectDocument({ name: "From a walk", firstPlan: false });
  const { document } = await landed(before, await walkOf({ pages: [{ id: "p1", title: "Ground" }, { id: "p2", title: "Upper" }], nodes: [{ id: "c1", tag: "C1", x: 0.5, y: 0.5 }] }));
  const plans = allSheets(document).filter((sheet) => drawingNumber(sheet.id).startsWith("B"));
  expect(plans.map((sheet) => [drawingNumber(sheet.id), sheet.suitePage, Boolean(sheet.viewport.underlay)])).toEqual([["B01", "walkthru:p1", true], ["B02", "walkthru:p2", true]]);
  expect(plans[0]!.name).toContain("Ground");
  // The front of the set is there, and a new Project made by hand still starts with its first plan.
  expect(allSheets(document).map((sheet) => drawingNumber(sheet.id)).slice(0, 3)).toEqual(["A01", "A02", "A03"]);
  expect(allSheets(newProjectDocument({ name: "By hand" })).map((sheet) => drawingNumber(sheet.id))).toContain("B01");
});

it("the job list says which walks a job came from, so Home finds the job a walk already has (KAL-1005)", async () => {
  const file = path.join(mkdtempSync(path.join(tmpdir(), "plot-walk-ids-")), "Oak.plt");
  const made = newProjectDocument({ name: "Oak", firstPlan: false });
  await writePlot({ path: file, document: made });
  expect(inspectPlot(file).share).not.toHaveProperty("walkIds");
  const { document } = await landed(made, await walkOf({ id: "walk-oak", nodes: [{ id: "c1", tag: "C1", x: 0.5, y: 0.5 }] }));
  await writePlot({ path: file, document });
  expect(inspectPlot(file).share?.walkIds).toEqual(["walk-oak"]);
});
