import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { formatArea, formatDimensionLength } from "../src/document/dimension-format.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";
import { findViewport, planToPaper } from "../src/document/viewports.ts";
import { frameArea, frameInches, frameInchesPerPaperInch, frameLength, frameReadsPlan, frameWhere, measureFrameAt, printShare } from "../src/document/measure-frame.ts";
import { makePng } from "./underlay-fixtures.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const K = 24 / 11;
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);

/** B01 at 1/8" = 1'-0", with an enlarged plan "MDF (120)" at 1/4" = 1'-0" (twice as big). */
function job(scaled = true): PlotDocument {
  const base = apply(
    createProject({ name: "Measure" }),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    {
      type: "placeUnderlay", sheetId: S, fileName: "plan.png", mimeType: "image/png",
      bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })), sourceWidth: 48, sourceHeight: 32,
    },
  );
  const withScale = scaled ? apply(base, { type: "calibrateDrawingScale", sheetId: S, a: { xIn: 1, yIn: 1 }, b: { xIn: 2, yIn: 1 }, length: "8'", apply: { kind: "thisPage" }, snapTo: K / 96 }) : base;
  return apply(withScale, { type: "enlargedPlan", sheetId: S, op: "add", id: "v2", title: "MDF (120)", crop: { xIn: 8, yIn: 4, widthIn: 4, heightIn: 2 }, paperInPerWorldIn: K / 48 });
}

const sheetOf = (document: PlotDocument) => findSheet(document, S)!;

describe("the frame a Measure run reads", () => {
  it("is the view under the first click, the floor plan, or the paper", () => {
    const sheet = sheetOf(job());
    const vp = findViewport(sheet, "v2")!;
    const inView = planToPaper(vp, { xIn: 10, yIn: 5 });
    const frame = measureFrameAt(sheet, inView, "ansiB");
    expect(frame).toMatchObject({ kind: "view", viewId: "v2", name: "MDF (120)" });
    expect(frame.kind === "view" && frame.k).toBeCloseTo(2, 9);
    expect(frameWhere(frame)).toBe(' in MDF (120) (1/4" = 1\'-0")');

    const box = viewportBoxInches(sheet);
    const onPlan = { xIn: box.x + 0.5, yIn: box.y + box.h - 0.5 };
    expect(measureFrameAt(sheet, onPlan).kind).toBe("plan");
    expect(frameWhere(measureFrameAt(sheet, onPlan))).toBe("");

    const offPlan = { xIn: box.x + box.w + 0.2, yIn: box.y + 0.2 };
    expect(measureFrameAt(sheet, offPlan, "ansiB")).toEqual({ kind: "paper", share: 11 / 24 });
    expect(frameReadsPlan(measureFrameAt(sheet, offPlan))).toBe(false);
  });

  it("turns a click in a view into the plan point it shows", () => {
    const sheet = sheetOf(job());
    const vp = findViewport(sheet, "v2")!;
    const frame = measureFrameAt(sheet, planToPaper(vp, { xIn: 10, yIn: 5 }));
    const back = frameInches(sheet, frame, planToPaper(vp, { xIn: 9.25, yIn: 4.5 }));
    expect(back.xIn).toBeCloseTo(9.25, 9);
    expect(back.yIn).toBeCloseTo(4.5, 9);
    expect(frameInchesPerPaperInch(frame)).toBeCloseTo(0.5, 9);
  });
});

describe("what Measure reads in each frame", () => {
  it("reads a view at its own scale: one paper inch at 1/4\" is 1'-10\"", () => {
    const sheet = sheetOf(job());
    const frame = measureFrameAt(sheet, planToPaper(findViewport(sheet, "v2")!, { xIn: 10, yIn: 5 }));
    // Half a plan inch draws one paper inch in a view twice as big.
    expect(frameLength(frame, 0.5, K / 96)).toBe(formatDimensionLength(1, K / 48));
    expect(frameLength(frame, 0.5, K / 96)).toBe("1'-10\"");
    // The same run on the floor plan is the same real length.
    expect(frameLength({ kind: "plan" }, 0.5, K / 96)).toBe("1'-10\"");
    expect(frameArea(frame, 0.25, K / 96)).toBe(formatArea(1, K / 48));
  });

  it("reads the paper as printed inches, on 11x17 or Arch D", () => {
    expect(printShare("ansiB")).toBeCloseTo(11 / 24, 9);
    expect(printShare(undefined)).toBe(1);
    expect(frameLength({ kind: "paper", share: 11 / 24 }, 2.4, K / 96)).toBe('1.10"');
    expect(frameLength({ kind: "paper", share: 1 }, 2.4, K / 96)).toBe('2.40"');
    expect(frameArea({ kind: "paper", share: 1 }, 6, null)).toBe("6.00 sq in");
    expect(frameWhere({ kind: "paper", share: 1 })).toBe(" on paper");
  });

  it("reads a view with no scale as paper inches, and says so", () => {
    const sheet = sheetOf(job(false));
    const frame = measureFrameAt(sheet, planToPaper(findViewport(sheet, "v2")!, { xIn: 10, yIn: 5 }), "archD");
    expect(frame.kind === "view" && frame.scale).toBeNull();
    const k = frame.kind === "view" ? frame.k : 0;
    expect(frameLength(frame, 1, null)).toBe(`${k.toFixed(2)}"`);
    expect(frameWhere(frame)).toBe(" on paper in MDF (120)");
  });
});
