import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { allSheets, type Sheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { pageMarks } from "../src/document/recipes/page-marks.ts";
import { plainStepName } from "../src/document/plain-step-names.ts";

/**
 * Duplicate on a page Plot draws (Visio's page tab Duplicate, "Copy pages and
 * shapes in a Visio drawing"): a plain copy in Shapes right after it, while the
 * page itself stays live. It used to reply ok and do nothing (risers.md gap 1).
 */

let school: PlotDocument;
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const sheet = (doc: PlotDocument, id: string): Sheet | undefined => allSheets(doc).find((one) => one.id === id);
const sectionIds = (doc: PlotDocument, letter: string) => doc.sections.find((s) => s.letter === letter)!.sheets.map((one) => one.id);

beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 120_000);

describe("Duplicate a page Plot draws", { timeout: 60_000 }, () => {
  it("copies the riser as grouped Shapes onto a new Sheet after it, and C01 stays live", () => {
    const before = sectionIds(school, "C");
    const next = act(school, { type: "duplicatePage", sheetId: "C1" } as PlotAction);
    const ids = sectionIds(next, "C");
    const copyId = ids.find((id) => !before.includes(id))!;
    expect(ids.length).toBe(before.length + 1);
    expect(before).not.toContain(copyId);
    const copy = sheet(next, copyId)!;
    expect(copy.generated).toBeUndefined();
    expect(copy.detachedFrom).toBeUndefined();
    expect(copy.kind).toBe("plan");
    expect(copy.titleBlock.drawingTitle).toMatch(/\(copy\)$/);
    expect(copy.shapes.length).toBe(pageMarks(school, sheet(school, "C1")!).length);
    expect(next.groups.filter((group) => group.sheetId === copyId).length).toBeGreaterThan(0);
    // The riser is still Plot's, drawn from the job.
    expect(sheet(next, "C1")!.generated?.recipe).toBe(sheet(school, "C1")!.generated?.recipe);
    expect(plainStepName({ type: "duplicatePage", sheetId: "C1" } as PlotAction, school, next)).toBe("Duplicate C01");
  });

  it("keeps the copy and the live riser through save and open", () => {
    const next = act(school, { type: "duplicatePage", sheetId: "C1" } as PlotAction);
    const reopened = parsePlot(serializePlot(next));
    expect(sectionIds(reopened, "C")).toEqual(sectionIds(next, "C"));
    expect(sheet(reopened, "C1")!.generated).toBeTruthy();
  });

  it("copies his own Shapes on the page with new ids", () => {
    const drawn = act(school, { type: "dropTestShape", sheetId: "C1", xIn: 2, yIn: 2 } as PlotAction);
    const own = sheet(drawn, "C1")!.shapes;
    expect(own.length).toBeGreaterThan(0);
    const next = act(drawn, { type: "duplicatePage", sheetId: "C1" } as PlotAction);
    const was = sectionIds(drawn, "C");
    const copy = sheet(next, sectionIds(next, "C").find((id) => !was.includes(id))!)!;
    const ownIds = new Set(own.map((shape) => shape.id));
    expect(copy.shapes.some((shape) => ownIds.has(shape.id))).toBe(false);
    expect(copy.shapes.length).toBe(pageMarks(drawn, sheet(drawn, "C1")!).length + own.length);
    expect(sheet(next, "C1")!.shapes.map((s) => s.id)).toEqual(own.map((s) => s.id));
  });

  it("refuses a Sheet he draws: that one has its own Duplicate…", () => {
    expect(() => act(school, { type: "duplicatePage", sheetId: "B1" } as PlotAction)).toThrow(/your own Sheet/);
  });
});
