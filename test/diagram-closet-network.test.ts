import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction } from "../src/document/model.ts";
import { switchByOthers } from "../src/document/system-page/diagram-model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";

/**
 * Content check, Cape May Community Center, 2026-11-10: the closet was set to EDC's network and the System
 * Diagram went on printing "Network Switch (By Others)", read off the switch's first setting.
 */
describe("whose switch the System Diagram says it is", () => {
  it("follows the closet's own Network choice, either way", () => {
    const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    const closet = school.closets![0]!.id;
    // No choice made on the card: the switch goes by its own record, as does one in no closet.
    expect(switchByOthers(school as never, { closetId: closet, byOthers: true })).toBe(true);
    expect(switchByOthers(school as never, { closetId: closet })).toBe(false);
    expect(switchByOthers(school as never, { closetId: null, byOthers: true } as never)).toBe(true);
    // The card set to EDC wins over the switch's stale record.
    const edc = applyAction({ document: school, action: { type: "setClosetSetting", closetKey: closet, by: "cli", network: "edc" } as PlotAction });
    expect(switchByOthers(edc as never, { closetId: closet, byOthers: true })).toBe(false);
  });
});
