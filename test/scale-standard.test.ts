import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, titleBlockScaleLabel } from "../src/document/index.ts";
import { largestFittingScale, printedScalesIn } from "../src/document/printed-scale.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";

/** Critique 3, finding 5: a standard scale, printed as one, and NTS for none. */

const B = (document: ReturnType<typeof createProject>) => findSheet(document, "B1")!;

function withSheet() {
  return applyAction({ document: createProject({ name: "Scales" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
}

describe("the scale an architect printed", () => {
  it("reads the plan's scale note, the repeated one first", () => {
    expect(printedScalesIn(`FLOOR PLAN SCALE: 1/4" = 1'-0"`)).toEqual([1 / 48]);
    expect(printedScalesIn(`DETAIL 1/2"=1'-0" PLAN 1/8" = 1'-0" KEY 1/8" = 1'-0"`)[0]).toBeCloseTo(1 / 96, 12);
    expect(printedScalesIn(`SITE PLAN 1" = 20'-0"`)).toEqual([1 / 240]);
    expect(printedScalesIn(`1 1/2" = 1'-0"`)).toEqual([1.5 / 12]);
    expect(printedScalesIn(`OFFICE 104 CONFERENCE 110`)).toEqual([]);
  });

  it("offers the largest standard scale that fits the Viewport", () => {
    const view = viewportBoxInches(B(withSheet()));
    // A 42 x 30 in sheet drawn at 1/4" is 168 x 120 ft: 3/16" fits a 36 in Arch D Viewport, 1/4" does not.
    const fit = largestFittingScale({ pageWidthIn: 42, pageHeightIn: 30, native: 1 / 48, view });
    expect(fit?.label).toBe(`3/16" = 1'-0"`);
    const site = largestFittingScale({ pageWidthIn: 42, pageHeightIn: 30, native: 1 / 240, view });
    expect(site?.label).toBe(`1" = 30'-0"`);
  });
});

describe("placing a PDF at a standard scale", () => {
  it("sizes the page to the scale, centers it, and the title block prints the scale", () => {
    const pdf = btoa("%PDF-1.4 stub");
    const document = applyAction({
      document: withSheet(),
      action: {
        type: "placeUnderlay", sheetId: "B1", fileName: "plan.pdf", mimeType: "application/pdf", bytesBase64: pdf,
        sourceWidth: 3024, sourceHeight: 2160, placeAt: { native: 1 / 48, target: 3 / 16 / 12, label: `3/16" = 1'-0"` },
      },
    });
    const sheet = B(document);
    const place = sheet.viewport.underlay!.placement;
    expect(place.widthIn).toBeCloseTo(31.5, 9);
    expect(place.heightIn).toBeCloseTo(22.5, 9);
    expect(titleBlockScaleLabel(sheet)).toBe(`3/16" = 1'-0"`);
    expect(sheet.viewport.underlay!.pageScales[0]!.paperInPerWorldIn).toBeCloseTo(3 / 16 / 12, 12);
  });

  it("prints NTS for a plan with no scale, and None on a Schedule Sheet, as Schneider's schedules do", () => {
    expect(titleBlockScaleLabel(B(withSheet()))).toBe("NTS");
    let document = applyAction({ document: withSheet(), action: { type: "createUnplacedDevice", blockId: "block-c", buildingFloor: 1 } });
    document = applyAction({ document, action: { type: "buildPatchingSchedule" } });
    const patching = document.sections.flatMap((section) => section.sheets).find((sheet) => sheet.kind === "schedule");
    expect(patching).toBeDefined();
    expect(titleBlockScaleLabel(patching!)).toBe("None");
  });
});
