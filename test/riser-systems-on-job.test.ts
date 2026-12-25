import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RISER_SYSTEMS } from "../src/document/closets.ts";
import { applyAction } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { buildRiserModel, riserSystemsOnJob } from "../src/document/riser/riser-model.ts";

// Control sweep 2 (2026-10-06): the riser's "shows these systems" boxes listed all
// seven on every job; on the Sample School Intercom, Paging, LENS and Clock changed nothing.
describe("the riser's system boxes", () => {
  const doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  const drawn = (hidden: readonly string[]) => {
    const next = applyAction({ document: doc, action: { type: "setRiserSystems", hidden } as never });
    const model = buildRiserModel(next);
    return JSON.stringify([model.groups, model.closets]);
  };
  const all = drawn([]);
  const onJob = riserSystemsOnJob(doc);

  it("lists a system only when hiding it changes the riser", () => {
    expect(onJob.length).toBeGreaterThan(0);
    for (const system of RISER_SYSTEMS) {
      expect(drawn([system]) !== all, system).toBe(onJob.includes(system));
    }
  });
});
