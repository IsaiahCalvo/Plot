// Bughunt 32: bughunt 31's left item 2, then a fresh workflow (docs/ui/build-v4/BUGHUNT-32.md).
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/index.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { applyAction, type PlotAction } from "../src/document/model.ts";
import { jobDoors } from "../src/document/panel-layout/doors.ts";
import { accessDoors } from "../src/document/set-schedules/access.ts";
import { tagsChangedSinceIssue } from "../src/document/cable-tag-changes.ts";

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));

beforeAll(() => {
  sample();
}, 180000);

/** A new card reader dropped beside CR-1-02 on B01, as Ctrl V or the Blocks panel adds one. */
function withNewReader(document: PlotDocument): PlotDocument {
  const cr = document.devices.find((device) => device.name === "CR-1-02")!;
  if (cr.placement.kind !== "placed") throw new Error("CR-1-02 is not placed");
  const action = { type: "dropDevice", sheetId: cr.placement.sheetId, blockId: "block-cr", xIn: cr.placement.xIn + 3, yIn: cr.placement.yIn } as PlotAction;
  return applyAction({ document, action });
}

const doorNames = (document: PlotDocument): Record<string, string> =>
  Object.fromEntries(jobDoors(document as never).map((door) => [door.lead.name, door.name]));

describe("bughunt 32: a new door after an issue", { timeout: 60000 }, () => {
  it("gives a door added after an issue the next free number, so the intercom door keeps D-1-07", () => {
    expect(doorNames(sample())["IC-1-01"]).toBe("D-1-07");
    const next = withNewReader(sample());
    const names = doorNames(next);
    expect(names["CR-1-07"]).toBe("D-1-08");
    expect(names["IC-1-01"]).toBe("D-1-07");
  });

  it("leaves Issue no cable labels to replace", () => {
    const next = withNewReader(sample());
    expect(tagsChangedSinceIssue(next as never).changes).toEqual([]);
  });

  it("prints one name per door on the Access Control Point Schedule", () => {
    const doors = accessDoors(withNewReader(sample()) as never);
    const byLead = Object.fromEntries(doors.map((door) => [door.lead.name, door.door]));
    expect(byLead["CR-1-07"]).toBe("D-1-08");
    expect(byLead["IC-1-01"]).toBe("D-1-07");
    expect(new Set(doors.map((door) => door.door)).size).toBe(doors.length);
  });

  it("numbers doors as before when the set has not gone out", () => {
    const names = doorNames(withNewReader({ ...sample(), issues: [] } as PlotDocument));
    expect(names["CR-1-07"]).toBe("D-1-07");
    expect(names["IC-1-01"]).toBe("D-1-08");
  });
});
