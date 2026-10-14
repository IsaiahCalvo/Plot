// Bughunt 35: bughunt 34's left items 2 and 3 (Set scale typos), then a fresh workflow (docs/ui/build-v4/BUGHUNT-35.md).
import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { parsePlot, serializePlot } from "../src/document/model.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { parseWorldInches } from "../src/document/scale.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { parseTypedLength } from "../src/sheet/canvas-feedback.ts";
import { printedNote, type CalibrateSession } from "../src/sheet/calibrate-ui.ts";
import { makePdfPage } from "./underlay-fixtures.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument =>
  actions.reduce((doc, action) => applyAction({ document: doc, action }), document);

/** A 34 x 22 in architect's page that says 1/4" = 1'-0", fit to the Viewport ("Fit the page"). */
function job(): PlotDocument {
  return apply(
    createProject({ name: "Maple Clinic" }),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    {
      type: "placeUnderlay", sheetId: S, fileName: "plan.pdf", mimeType: "application/pdf",
      bytesBase64: encodeUnderlayBytes(makePdfPage({ text: "FIRST FLOOR PLAN SCALE: 1/4\" = 1'-0\"" })),
      sourceWidth: 34 * 72, sourceHeight: 22 * 72, printed: 1 / 48,
    } as Action,
  );
}

/** The two ends of the plan's 120'-0" dimension line, in Viewport inches: 30 in on the architect's page. */
function line(document: PlotDocument): { a: { xIn: number; yIn: number }; b: { xIn: number; yIn: number } } {
  const placement = findSheet(document, S)!.viewport.underlay!.placement;
  const k = placement.widthIn / 34;
  const a = { xIn: placement.xIn + 2 * k, yIn: placement.yIn + 20 * k };
  return { a, b: { xIn: a.xIn + 30 * k, yIn: a.yIn } };
}

const calibrated = (length: string): PlotDocument => {
  const document = job();
  return apply(document, { type: "calibrateDrawingScale", sheetId: S, ...line(document), length, apply: { kind: "thisPage" } });
};

const offPlan = (document: PlotDocument) => setWarnings(document).filter((item) => item.kind === "scaleOffPlan");

describe("a comma in a long length (bughunt 34 left 3)", () => {
  it("reads 1,200' as twelve hundred feet in Set scale", () => {
    expect(parseWorldInches("1,200'")).toBe(14_400);
    expect(parseWorldInches("1,200'-6\"")).toBe(14_406);
    expect(parseWorldInches("1,200")).toBe(14_400);
  });

  it("reads 1,200' in the Distance pill and the wall fields", () => {
    expect(parseTypedLength("1,200'", 1 / 96)).toBeCloseTo(150);
    expect(parseTypedLength("1,200", null)).toBe(1200);
  });

  it("still refuses a comma that is not a thousands mark", () => {
    expect(() => parseWorldInches("1,5'")).toThrow("Type a length such as 20' or 10'-6\"");
    expect(parseTypedLength("12,5'", 1 / 96)).toBeNull();
  });
});

describe("a typo in Set scale against the plan's own scale note (bughunt 34 left 2)", () => {
  it("keeps the plan's printed scale on the floor plan, through a save", () => {
    const reopened = parsePlot(serializePlot(job()));
    expect(findSheet(reopened, S)!.viewport.underlay!.source.printed).toBeCloseTo(1 / 48);
  });

  it("warns at Issue when the typed length is twelve times off the plan's note", () => {
    const found = offPlan(calibrated("10'"));
    expect(found).toHaveLength(1);
    expect(setWarningText(found[0]!)).toBe(
      "B01's floor plan says 1/4\" = 1'-0\", which makes the line you set the scale on about 120', not 10'. Set the scale again.",
    );
  });

  it("says nothing when the typed length is within a tenth of the note", () => {
    expect(offPlan(calibrated("120'-0\""))).toHaveLength(0);
    expect(offPlan(calibrated("125'"))).toHaveLength(0);
  });

  it("shows the plan's own scale on the Calibrate card, and marks a typo", () => {
    const document = job();
    const sheet = findSheet(document, S)!;
    const session = (length: string): CalibrateSession => ({ sheetId: S, step: "length", ...line(document), length, applyKind: "thisPage", rangeFrom: "1", rangeTo: "1", error: "" });
    expect(printedNote(sheet, session("10'"))).toEqual({ text: "The plan says 1/4\" = 1'-0\", so this line is about 120'.", off: true });
    expect(printedNote(sheet, session("120'"))?.off).toBe(false);
  });
});
