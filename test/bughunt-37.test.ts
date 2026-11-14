// Bughunt 37: bughunt 36's left item 1, then a fresh workflow (docs/ui/build-v4/BUGHUNT-37.md).
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { demoSchedule } from "../src/document/set-schedules/demo.ts";
import type { SetScheduleHost } from "../src/document/set-schedules/table.ts";
import { panelSection } from "../src/sheet/panel-fields.ts";
import { closetsOf, type WallFieldHost } from "../src/document/wall-fields/closets.ts";
import { closetGear } from "../src/document/wall-fields/gear.ts";

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));
const wallHost = (document: PlotDocument) => document as unknown as WallFieldHost;

/** Every tag a closet's wall layout prints, on the plywood and in the rack. */
function closetTags(document: PlotDocument): Map<string, string[]> {
  const all = closetsOf(wallHost(document));
  return new Map(all.map((closet) => {
    const gear = closetGear(wallHost(document), closet, all.length, all);
    return [closet.name, [...gear.wall, ...(gear.rack?.items ?? [])].map((item) => item.tag).filter(Boolean)];
  }));
}

describe("bughunt 36's left item 1: one NVR tag per closet", () => {
  beforeAll(() => {
    sample();
  }, 180000);

  it("keeps one recorder per building, in the MDF, so no two wall layouts print NVR-1 (Wildwood, hub job 71)", () => {
    const tags = closetTags(sample());
    const nvrs = [...tags.values()].flatMap((list) => list.filter((tag) => tag.startsWith("NVR")));
    expect(nvrs).toEqual(["NVR-1"]);
    expect(tags.get("MDF (120)")).toContain("NVR-1");
    expect(tags.get("IDF 1 (110)")).not.toContain("NVR-2");
  });
});

// Part 2: the Demolition List across two revisions.
const idsOf = (document: PlotDocument, ...names: string[]) => names.map((name) => document.devices.find((device) => device.name === name)!.id);
const mark = (document: PlotDocument, status: string, ...names: string[]) =>
  applyAction({ document, action: { type: "setDeviceStatus", deviceIds: idsOf(document, ...names), status } as PlotAction });
const demoRows = (document: PlotDocument) => demoSchedule(document as unknown as SetScheduleHost).groups.flatMap((group) => group.rows.map((row) => row.cells));
const statusOf = (document: PlotDocument, name: string) => document.devices.find((device) => device.name === name)!.status;

describe("the Demolition List on a renovation", () => {
  beforeAll(() => {
    sample();
  }, 180000);

  it("takes a reader door's contact along when only its reader is marked Remove", () => {
    const removed = mark(sample(), "remove", "CR-1-04");
    expect(demoRows(removed).map((cells) => cells[0])).toEqual(["CR-1-04", "DC-1-04"]);
    expect(statusOf(removed, "DC-1-04")).toBe("remove");
    // Back to New brings the contact back too; Relocate moves the reader alone.
    expect(statusOf(mark(removed, "new", "CR-1-04"), "DC-1-04")).toBeUndefined();
    expect(statusOf(mark(sample(), "relocate", "CR-1-04"), "DC-1-04")).toBeUndefined();
  });

  it("tells the installer to take a panel out of the closet, not to pull its cable back to the closet", () => {
    const rows = demoRows(mark(sample(), "remove", "ACP-1-02", "C-1-12"));
    expect(rows.find((cells) => cells[0] === "ACP-1-02")![5]).toBe("Remove the Device from the closet. Turn it over to the owner.");
    expect(rows.find((cells) => cells[0] === "C-1-12")![5]).toBe("Remove the Device and its cable back to the closet. Turn it over to the owner.");
  });

  it("says on the Device card that a removed door lands nowhere because you marked it, not that the job has no ACP", () => {
    const removed = mark(sample(), "remove", "CR-1-04");
    const card = panelSection(removed, removed.devices.find((device) => device.name === "CR-1-04")!);
    expect(card).toContain("None: you marked it Remove");
    expect(card).not.toContain("No ACP on this job yet");
  });
});
