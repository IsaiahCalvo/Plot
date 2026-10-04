import { describe, expect, it } from "vitest";
import { applyAction, createProject, encodeUnderlayBytes } from "../src/document/index.ts";
import { nearestStandardScale, pageScaleOf, paperDistanceInches, underlayToViewport } from "../src/document/scale.ts";
import { makePng } from "./underlay-fixtures.ts";

/** Workflow audit 10: a calibration near a standard scale snaps to it in one click. */
/** Canvas inches per printed 11x17 inch: a standard scale reads true on 11x17 (2026-10-04). */
const K = 24 / 11;

function placed() {
  const withSheet = applyAction({ document: createProject({ name: "Maple" }), action: { type: "createSheet", section: "B" } });
  return applyAction({
    document: withSheet,
    action: {
      type: "placeUnderlay",
      sheetId: "B1",
      fileName: "plan.png",
      mimeType: "image/png",
      bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })),
      sourceWidth: 48,
      sourceHeight: 32,
    },
  });
}

describe("nearest standard scale", () => {
  it("offers the architectural scale a near-miss calibration was drawn at", () => {
    // The audit's 1" = 5'-1 3/4" is 3.6% off 3/16" = 1'-0".
    expect(nearestStandardScale((1 / 61.75) * K)?.label).toBe(`3/16" = 1'-0"`);
    expect(nearestStandardScale(((1 / 4 / 12) * 1.05) * K)?.label).toBe(`1/4" = 1'-0"`);
    expect(nearestStandardScale(((1 / 8 / 12) * 0.93) * K)?.label).toBe(`1/8" = 1'-0"`);
  });

  it("offers nothing when the scale is already standard or nowhere near one", () => {
    expect(nearestStandardScale((1 / 4 / 12) * K)).toBeNull();
    expect(nearestStandardScale(((1 / 8 / 12) * 1.25) * K)).toBeNull();
    expect(nearestStandardScale(0)).toBeNull();
    expect(nearestStandardScale(Number.NaN)).toBeNull();
  });
});

describe("calibrate with snapTo", () => {
  it("resizes the Underlay about the picked line so the length reads at the standard scale", () => {
    const document = placed();
    const sheet = document.sections.find((section) => section.letter === "B")!.sheets[0]!;
    const before = sheet.viewport.underlay!.placement;
    const a = { xIn: before.xIn + 1, yIn: before.yIn + 1 };
    const b = { xIn: before.xIn + 6, yIn: before.yIn + 1 };
    // 5 paper inches measured as 26'-8": 1" = 5'-4", about 6% off 3/16" = 1'-0".
    const target = (3 / 16 / 12) * K;
    const next = applyAction({
      document,
      action: { type: "calibrateDrawingScale", sheetId: "B1", a, b, length: "26'-8\"", apply: { kind: "thisPage" }, snapTo: target },
    });
    const after = next.sections.find((section) => section.letter === "B")!.sheets[0]!;
    const underlay = after.viewport.underlay!;
    expect(after.viewport.drawingScale).toBe(`3/16" = 1'-0"`);
    const scale = pageScaleOf(underlay)!;
    expect(scale.paperInPerWorldIn).toBeCloseTo(target, 12);
    // The picked points, carried by the resized plan, now sit target * 320" apart.
    const pa = underlayToViewport(scale.a, underlay.placement);
    const pb = underlayToViewport(scale.b, underlay.placement);
    expect(paperDistanceInches(pa, pb)).toBeCloseTo(target * 320, 6);
    // The middle of the picked line stays put.
    expect((pa.xIn + pb.xIn) / 2).toBeCloseTo((a.xIn + b.xIn) / 2, 6);
    expect((pa.yIn + pb.yIn) / 2).toBeCloseTo((a.yIn + b.yIn) / 2, 6);
    expect(underlay.placement.widthIn / before.widthIn).toBeCloseTo((target * 320) / 5, 6);
  });

  it("leaves the Underlay alone without snapTo", () => {
    const document = placed();
    const before = document.sections.find((section) => section.letter === "B")!.sheets[0]!.viewport.underlay!.placement;
    const a = { xIn: before.xIn + 1, yIn: before.yIn + 1 };
    const b = { xIn: before.xIn + 6, yIn: before.yIn + 1 };
    const next = applyAction({ document, action: { type: "calibrateDrawingScale", sheetId: "B1", a, b, length: "26'-8\"", apply: { kind: "thisPage" } } });
    expect(next.sections.find((section) => section.letter === "B")!.sheets[0]!.viewport.underlay!.placement).toEqual(before);
  });
});
