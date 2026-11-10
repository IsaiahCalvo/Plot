import { describe, expect, it } from "vitest";
import { applyAction, createProject, encodeUnderlayBytes } from "../src/document/index.ts";
import { nearestStandardScale, pageScaleOf, paperDistanceInches, scaleLabelOnPaper, scaleOfLabel, standardScales, underlayToViewport } from "../src/document/scale.ts";
import { makePng } from "./underlay-fixtures.ts";
import { snapSuggestion, type CalibrateSession } from "../src/sheet/calibrate-ui.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";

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

  it("resizes about the plan's own middle when the desk asks, so a centred plan stays centred", () => {
    const document = placed();
    const before = document.sections.find((section) => section.letter === "B")!.sheets[0]!.viewport.underlay!.placement;
    const a = { xIn: before.xIn + 1, yIn: before.yIn + 1 };
    const b = { xIn: before.xIn + 6, yIn: before.yIn + 1 };
    const snapAbout = { xIn: before.xIn + before.widthIn / 2, yIn: before.yIn + before.heightIn / 2 };
    const next = applyAction({ document, action: { type: "calibrateDrawingScale", sheetId: "B1", a, b, length: "26'-8\"", apply: { kind: "thisPage" }, snapTo: (3 / 16 / 12) * K, snapAbout } });
    const after = next.sections.find((section) => section.letter === "B")!.sheets[0]!.viewport.underlay!.placement;
    expect(after.widthIn).not.toBeCloseTo(before.widthIn, 3);
    expect(after.xIn + after.widthIn / 2).toBeCloseTo(snapAbout.xIn, 9);
    expect(after.yIn + after.heightIn / 2).toBeCloseTo(snapAbout.yIn, 9);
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

/** Hard walk 2026-11-10: a picture fitted to the page measured 1" = 17'-3 5/8", and Enter printed that in the title block. */
describe("the standard scale Set goes to", () => {
  const sheetOf = (document: ReturnType<typeof placed>) => document.sections.find((section) => section.letter === "B")!.sheets[0]!;
  const session = (sheet: ReturnType<typeof sheetOf>, paperIn: number, length: string): CalibrateSession => {
    const at = sheet.viewport.underlay!.placement;
    return { sheetId: "B1", step: "length", a: { xIn: at.xIn + 1, yIn: at.yIn + 1 }, b: { xIn: at.xIn + 1 + paperIn, yIn: at.yIn + 1 }, length, applyKind: "thisPage", rangeFrom: "1", rangeTo: "1", error: "" };
  };

  it("is the near one when the plan still fits, and the next smaller one when it would not or none is near", () => {
    const sheet = sheetOf(placed());
    const box = viewportBoxInches(sheet);
    const at = sheet.viewport.underlay!.placement;
    // The plan fills most of its Viewport, as a fitted picture does.
    const room = Math.min(box.w / at.widthIn, box.h / at.heightIn);
    const measured = 5 / 320;
    const got = snapSuggestion(session(sheet, 5, "26'-8\""), sheet)!;
    const nearest = nearestStandardScale(measured)!;
    expect(got.paperInPerWorldIn / measured).toBeLessThanOrEqual(room + 1e-6);
    if (nearest.paperInPerWorldIn / measured <= room) expect(got.label).toBe(nearest.label);
    else expect(got.paperInPerWorldIn).toBeLessThan(measured);
    // Nowhere near a standard scale: the next smaller one, so the plan only shrinks.
    const far = snapSuggestion(session(sheet, 5, "42'-4\""), sheet)!;
    expect(far).not.toBeNull();
    expect(far.paperInPerWorldIn).toBeLessThan(5 / 508);
    expect(nearestStandardScale(5 / 508)).toBeNull();
    // Already standard: nothing to go to.
    expect(snapSuggestion(session(sheet, 5, `${(5 / ((1 / 8 / 12) * K) / 12).toFixed(6)}'`), sheet)).toBeNull();
  });

  it("keeps every length true: the plan is resized, not relabeled", () => {
    const document = placed();
    const sheet = sheetOf(document);
    const s = session(sheet, 5, "42'-4\"");
    const snap = snapSuggestion(s, sheet)!;
    const next = applyAction({ document, action: { type: "calibrateDrawingScale", sheetId: "B1", a: s.a!, b: s.b!, length: s.length, apply: { kind: "thisPage" }, snapTo: snap.paperInPerWorldIn } });
    const underlay = sheetOf(next).viewport.underlay!;
    const scale = pageScaleOf(underlay)!;
    const apart = paperDistanceInches(underlayToViewport(scale.a, underlay.placement), underlayToViewport(scale.b, underlay.placement));
    // The two picked points are still 508 real inches apart at the scale the title block prints.
    expect(apart / scale.paperInPerWorldIn).toBeCloseTo(508, 4);
    expect(sheetOf(next).viewport.drawingScale).toBe(snap.label);
  });

  it("goes to an engineer's scale when the plan is too big for the smallest architect's one", () => {
    const sheet = sheetOf(placed());
    // 5 canvas inches for 82'-6": 1" = 36'-0" on 11x17, under 3/64" = 1'-0" (1" = 21'-4").
    const got = snapSuggestion(session(sheet, 5, "82'-6\""), sheet)!;
    expect(got.label).toBe(`1" = 40'-0"`);
  });
});

/** 2026-11-10: only scales from a source are offered (LANL CSM200 207.2; 3/64" from Schneider's 11x17 sets). */
describe("the scales Plot offers", () => {
  it("offers no 1/32 in scale, and still names one an old job has", () => {
    const labels = [...standardScales("architectural"), ...standardScales("engineering")].map((scale) => scale.label);
    expect(labels).not.toContain(`1/32" = 1'-0"`);
    expect(labels.slice(0, 7)).toEqual([`3/64" = 1'-0"`, `1/16" = 1'-0"`, `3/32" = 1'-0"`, `1/8" = 1'-0"`, `3/16" = 1'-0"`, `1/4" = 1'-0"`, `3/8" = 1'-0"`]);
    for (const feet of [10, 20, 30, 40, 50, 60, 100]) expect(labels).toContain(`1" = ${feet}'-0"`);
    const old = scaleOfLabel(`1/32" = 1'-0"`)!;
    expect(old).toBeCloseTo((1 / 32 / 12) * K, 12);
    expect(scaleLabelOnPaper(old, "half")).toBe(`1/32" = 1'-0"`);
  });
});
