// Control sweep 3: the Cable Schedule's Lengths pick reached the table but not its printed page.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { setScheduleLayout } from "../src/document/set-schedules/sheets.ts";

const sample = (): PlotDocument => sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));

describe("control sweep 3", () => {
  it("lays the Cable Schedule out again when the job's Lengths pick changes", () => {
    const doc = sample();
    const c = doc.devices.find((d) => d.name === "C-1-01")!;
    const sheetId = c.placement.kind === "placed" ? c.placement.sheetId : "";
    // A hair of drawing error puts C-1-01's 137 ft run just over a foot, so up and nearest differ.
    const hair = [0.003, -0.003]
      .map((dxIn) => applyAction({ document: doc, action: { type: "moveDevices", sheetId, deviceIds: [c.id], dxIn, dyIn: 0 } }))
      .find((moved) => JSON.stringify(setScheduleLayout(moved, "cable")).includes("138 ft"))!;
    expect(hair).toBeDefined();
    const nearest = applyAction({ document: hair, action: { type: "setCableRounding", rounding: "nearest" } });
    // Same Devices and Sheets: only the pick moved, and the printed layout follows it.
    expect(nearest.devices).toBe(hair.devices);
    expect(JSON.stringify(setScheduleLayout(nearest, "cable"))).not.toContain("138 ft");
    // It lays the Cable Schedule out four times: on a busy machine that takes over 5 s.
  }, 60000);
});
