import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { deviceField } from "../src/document/device.ts";
import type { PlotDocument } from "../src/document/model.ts";
import { withPlanRoomsCli } from "../src/agent/plan-rooms-cli.ts";

/** ClickUp rebuilds (Nov 2026): `page render` and `job issue` print the plan's room in a blank Location, as the desk's Issue does. */

let school: PlotDocument;
beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 120_000);

describe("rooms from the plan on the command line", () => {
  it("fills blank Locations from the plan's room labels and keeps typed ones", async () => {
    const blanked: PlotDocument = { ...school, devices: school.devices.map((d, i) => (i === 0 ? d : { ...d, fields: { ...d.fields, location: "" } })) };
    const filled = await withPlanRoomsCli(blanked);
    const placed = filled.devices.filter((d) => d.placement.kind === "placed");
    const named = placed.filter((d) => deviceField(d, "location"));
    // The demo plan is an office floor: its labels (Office 102, Lobby, Open Office) name the rooms, the site and exterior Devices stay blank.
    expect(named.length).toBeGreaterThan(placed.length / 3);
    expect(named.map((d) => deviceField(d, "location"))).toContain("Office 102");
    expect(deviceField(filled.devices[0]!, "location")).toBe(deviceField(school.devices[0]!, "location"));
    // A copy for printing: the job itself is not changed.
    expect(blanked.devices.slice(1).every((d) => !deviceField(d, "location"))).toBe(true);
  }, 60_000);
});
