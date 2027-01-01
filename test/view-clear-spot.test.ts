import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { fittingScale, viewScalesToTry } from "../src/document/enlarged-plan-actions.ts";
import { planScaleOf } from "../src/document/enlarged-plans.ts";
import { emptyOccupancy, markBusy } from "../src/document/notes-spot.ts";
import { clearViewSpot } from "../src/document/view-spot.ts";
import { makePng } from "./underlay-fixtures.ts";

/**
 * Full job walk, 2026-10-21: the dock's View tool makes the same framed,
 * scaled view as "Add a view", and a view whose scale finds no clear paper
 * tries the next smaller standard scale instead of landing on the plan.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const K = 24 / 11;

function plan(): PlotDocument {
  const actions: Action[] = [
    { type: "createSheet", section: "B", buildingFloor: 1 },
    {
      type: "placeUnderlay", sheetId: "B1", fileName: "plan.png", mimeType: "image/png",
      bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })), sourceWidth: 48, sourceHeight: 32,
    },
    { type: "calibrateDrawingScale", sheetId: "B1", a: { xIn: 1, yIn: 1 }, b: { xIn: 2, yIn: 1 }, length: "8'", apply: { kind: "thisPage" }, snapTo: K / 96 },
  ];
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), createProject({ name: "Views" }));
}

describe("a new view's scale and clear paper", () => {
  it("tries the fitting scale first, then each smaller standard scale still larger than the plan's", () => {
    const sheet = findSheet(plan(), "B1")!;
    const crop = { xIn: 9, yIn: 4, widthIn: 2, heightIn: 1.5 };
    const scales = viewScalesToTry(sheet, crop);
    expect(scales[0]).toBeCloseTo(fittingScale(sheet, crop), 9);
    for (let i = 1; i < scales.length; i += 1) expect(scales[i]!).toBeLessThan(scales[i - 1]!);
    expect(scales.at(-1)!).toBeGreaterThan(planScaleOf(sheet)!);
  });

  it("finds no clear spot on full paper, and one on bare paper", () => {
    const area = { xIn: 0, yIn: 0, widthIn: 30, heightIn: 20 };
    const full = emptyOccupancy(area);
    markBusy(full, area);
    expect(clearViewSpot(full, { widthIn: 6, heightIn: 4 })).toBeNull();
    const bare = emptyOccupancy(area);
    markBusy(bare, { xIn: 0, yIn: 0, widthIn: 20, heightIn: 20 });
    const spot = clearViewSpot(bare, { widthIn: 6, heightIn: 4 });
    expect(spot).not.toBeNull();
    expect(spot!.xIn).toBeGreaterThanOrEqual(20);
    expect(clearViewSpot(bare, { widthIn: 12, heightIn: 4 })).toBeNull();
  });
});
