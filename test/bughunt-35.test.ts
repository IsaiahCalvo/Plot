// Bughunt 35: bughunt 34's left items 2 and 3 (Set scale typos), then a fresh workflow (docs/ui/build-v4/BUGHUNT-35.md).
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { onePanel } from "./sample-one-panel.ts";
import { type PlotAction } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { estimateOverText, estimatesOver, runsOverOn } from "../src/document/max-run.ts";
import { cableRunsOf } from "../src/document/set-schedules/cable.ts";
import type { SetScheduleHost } from "../src/document/set-schedules/table.ts";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { parsePlot, serializePlot } from "../src/document/model.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { parseWorldInches } from "../src/document/scale.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { parseTypedLength } from "../src/sheet/canvas-feedback.ts";
import { printedNote, type CalibrateSession } from "../src/sheet/calibrate-ui.ts";
import { deviceCableSection, pathwayPanelBody } from "../src/sheet/pathway-panel.ts";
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
    expect(() => parseWorldInches("1,5'")).toThrow("Type a length such as 20', 10'-6\" or 6 m");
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

// Part 2: cable lengths after editing home runs, on the Sample School.
let school: PlotDocument | null = null;
// The Sample School with one ACP, as bughunt 35 found it (test/sample-one-panel.ts).
const sample = (): PlotDocument => (school ??= onePanel(sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"))));

/** B01's home run to IDF 1 (path-wing), with its route or its To changed. */
function editWing(document: PlotDocument, patch: Record<string, unknown>): PlotDocument {
  const sheet = allSheets(document).find((item) => item.pathways?.some((run) => run.id === "path-wing"))!;
  return applyAction({ document, action: { type: "editPathway", sheetId: sheet.id, pathwayId: "path-wing", patch } as PlotAction });
}

// The reader pair as Wiegand: the Sample School's A1 readers are OSDP on L1, and an OSDP reader on a Mercury panel now
// runs to 1,500 ft (HID Signo guide PLT-03704; Mercury LP1502 RS-485 2,000 ft; Baxter ES E002 C33-1 at 352 ft; owner OK
// 2026-12-02). Wiegand keeps 250 ft on 22 AWG (HID Signo guide: Wiegand 300 ft on 20 AWG), so these tests still hold the
// limit check to G04's lengths.
const wiegand = (document: PlotDocument): PlotDocument => ({ ...document, cableTypes: document.cableTypes.map((type) => (type.code === "L1" ? { ...type, application: "Card Reader (Wiegand)" } : type)) });

const feetOf = (document: PlotDocument, tag: string): number | null => cableRunsOf(document as unknown as SetScheduleHost).find((row) => row.tag === tag)!.feet;

describe("cable limits read the lengths G04 prints (bughunt 35)", () => {
  beforeAll(() => {
    sample();
  }, 180000);

  it("holds a reader homed to IDF 1 that lands in the MDF to its whole length, backbone and all", () => {
    // A longer home run: CR-1-06 runs about 260 ft to IDF 1, then the backbone on to its panel in the MDF.
    const document = editWing(wiegand(sample()), { points: [{ xIn: 4.886, yIn: 12.58 }, { xIn: 16.75, yIn: 12.58 }, { xIn: 16.75, yIn: 3 }, { xIn: 20, yIn: 3 }, { xIn: 20, yIn: 11.628 }, { xIn: 16.75, yIn: 11.628 }] });
    const host = document as unknown as SetScheduleHost;
    const sheet = allSheets(document).find((item) => item.pathways?.some((run) => run.id === "path-wing"))!;
    const over = runsOverOn(host, sheet).find((item) => item.tag === "CR-1-06")!;
    expect(over).toBeDefined();
    expect(over.lengthFt).toBe(feetOf(document, "CR-D-01-06"));
    expect(over.lengthFt).toBeGreaterThan(380);
    // The Device card's Cable run reads the same length, so "ft over" adds up.
    const reader = document.devices.find((device) => device.name === "CR-1-06")!;
    expect(deviceCableSection(document, reader)).toContain(`${over.lengthFt} ft · ${over.overFt} ft over`);
    // On the picked route, Remove stands beside the length: only the feet, the red line below says the rest (KAL-972).
    const body = pathwayPanelBody(document, sheet, [{ kind: "pathway", id: "path-wing" }])!;
    expect(body).toMatch(new RegExp(`data-run-over="${reader.id}">${over.lengthFt} ft</span>`));
    expect(body).toContain("ft over.</p>");
  });

  it("warns about an estimate along a home run past the limit, not only one with no route", () => {
    const found = estimatesOver(wiegand(sample()) as unknown as SetScheduleHost).find((item) => item.cableTag === "CR-D-01-02");
    expect(found?.lengthFt).toBe(270);
    expect(estimateOverText(found!)).toBe("CR-D-01-02 (CR-1-02) on B01 is about 270 ft by Plot's estimate. A card reader on 22 AWG stops at 250 ft. Land CR-1-02 on a panel nearer the door, or draw its route to measure it.");
  });

  it("warns when a home run goes to a closet the job does not have", () => {
    const typo = setWarnings(editWing(sample(), { toLabel: "IDF 2" })).filter((item) => item.kind === "runNoCloset");
    expect(typo.map(setWarningText)).toEqual([
      "A home run on B01 goes to \"IDF 2\", and no closet has that name, so its cables measure only to where it ends. Type a closet's name in its To field.",
    ]);
    expect(setWarnings(editWing(sample(), { toLabel: "idf-1" })).some((item) => item.kind === "runNoCloset")).toBe(false);
    expect(setWarnings(sample()).some((item) => item.kind === "runNoCloset")).toBe(false);
  });
});
