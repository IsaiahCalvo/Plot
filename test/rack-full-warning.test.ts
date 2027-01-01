import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";

/** Rocket Sports gap 2 (Nov 15): a 6U rack held 7U of gear, the cable manager drawn at "6-7", and Issue said nothing. */
let school: PlotDocument;
beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 120_000);

describe("a rack too small for its gear", () => {
  it("is in the Issue box's warnings, named with the units", () => {
    expect(setWarnings(school as never).filter((w) => w.kind === "rackFull")).toEqual([]);
    const small = applyAction({ document: school, action: { type: "setClosetSetting", closetKey: "closet-mdf", rack: "4" } });
    const mdf = wallFieldPlan(small as never).gear.find((g) => g.closet.key === "closet-mdf")!;
    expect(mdf.rack?.frame.units).toBe(4);
    const full = setWarnings(small as never).filter((w) => w.kind === "rackFull");
    expect(full).toHaveLength(1);
    expect(setWarningText(full[0]!)).toMatch(/gear takes \d+U and its 4U rack holds 4U.*--rack auto/);
  });
});
