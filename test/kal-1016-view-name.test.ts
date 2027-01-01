import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { closetsOf } from "../src/document/links/types.ts";
import { closetPointOn } from "../src/document/set-schedules/route-estimate.ts";
import { closetForView } from "../src/document/view-closet.ts";

const around = (at: { xIn: number; yIn: number }) => ({ xIn: at.xIn - 0.5, yIn: at.yIn - 0.5, widthIn: 1, heightIn: 1 });

describe("a new view takes the name of the closet it shows (KAL-1016)", () => {
  const doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  const sheet = doc.sections.flatMap((s) => s.sheets).find((s) => s.kind === "plan" && closetsOf(doc).some((c) => closetPointOn(doc, c, s)))!;
  const shown = closetsOf(doc).find((c) => closetPointOn(doc, c, sheet))!;
  const at = closetPointOn(doc, shown, sheet)!;

  it("names it for the closet inside the box", () => {
    expect(closetForView(doc, sheet, around(at))?.id).toBe(shown.id);
  });
  it("names it for none when the floor's closet is elsewhere on the Page", () => {
    expect(closetForView(doc, sheet, around({ xIn: at.xIn - 4, yIn: at.yIn - 4 }))).toBeUndefined();
  });
  it("still offers the floor's closet when the Page doesn't show where it is", () => {
    const bare = { ...sheet, pathways: [], shapes: [] };
    const host = { ...doc, equipment: [], closets: closetsOf(doc).map(({ spot: _spot, moreSpots: _more, ...rest }) => rest) };
    expect(closetForView(host, bare, around(at))?.buildingFloor).toBe(sheet.buildingFloor);
  });
});
