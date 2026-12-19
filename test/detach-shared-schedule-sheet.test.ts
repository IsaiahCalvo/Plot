import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets, type Sheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { pageMarks } from "../src/document/recipes/page-marks.ts";
import { canDetach } from "../src/document/recipes/detach.ts";
import { typicalsOnDetailSheet } from "../src/document/detail-sheets.ts";
import { generatedColumn } from "../src/document/typical-drawing.ts";

/** Issue 843: Sample School's G07 prints the Wi-Fi and Camera Schedules. Detached, both stay as Shapes, and the Camera Schedule prints nowhere else. */

let school: PlotDocument;
const sheet = (doc: PlotDocument, id: string): Sheet | undefined => allSheets(doc).find((one) => one.id === id);
const words = (page: Sheet) => page.shapes.flatMap((s) => (s.geom.kind === "text" ? [s.geom.text] : []));
/** Every page Plot draws that prints the Camera Schedule, as its own page or riding another. */
const cameraPages = (doc: PlotDocument) => allSheets(doc).filter((one) => one.generated && (one.sheetTable?.kind === "camera" || (one.alsoSchedules ?? []).includes("camera")));

beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 120_000);

describe("Detach on a Sheet two schedules share", () => {
  it("keeps the Wi-Fi and Camera Schedules on G07 as Shapes, and prints no Camera Schedule elsewhere, through a reopen", () => {
    const g7 = sheet(school, "G7")!;
    expect(g7.generated?.key).toBe("schedule:wifi:1");
    expect(g7.alsoSchedules).toEqual(["camera"]);
    expect(canDetach(g7)).toBe(true);
    expect(cameraPages(school).map((one) => one.id)).toEqual(["G7"]);
    const marks = pageMarks(school, g7);
    const printed = marks.flatMap((m) => (m.k === "text" ? [m.text] : []));
    expect(printed.some((one) => /camera schedule/i.test(one))).toBe(true);

    const detached = applyAction({ document: school, action: { type: "detachPage", sheetId: "G7" } });
    const plain = sheet(detached, "G7")!;
    expect(plain.generated).toBeUndefined();
    expect(plain.detachedFrom).toMatchObject({ key: "schedule:wifi:1", riders: ["camera"] });
    expect(plain.shapes).toHaveLength(marks.length);
    expect(words(plain)).toEqual(printed);
    expect(words(plain).some((one) => /camera schedule/i.test(one))).toBe(true);
    // No N01, and no other page Plot draws, prints the Camera Schedule again.
    expect(cameraPages(detached)).toEqual([]);
    expect(sheet(detached, "N1")).toBeUndefined();
    expect(allSheets(detached).filter((one) => one.generated?.key.startsWith("schedule:wifi:"))).toEqual([]);

    // The same after save and reopen, and after another step.
    const again = parsePlot(serializePlot(detached));
    expect(sheet(again, "G7")!.detachedFrom?.riders).toEqual(["camera"]);
    expect(sheet(again, "G7")!.shapes).toHaveLength(marks.length);
    expect(cameraPages(again)).toEqual([]);
    expect(sheet(again, "N1")).toBeUndefined();
    const renamed = applyAction({ document: again, action: { type: "renameProject", name: "Sample School 2" } });
    expect(cameraPages(renamed)).toEqual([]);
  }, 60_000);

  it("names G07 in Typical N1's printed note on O01, before and after the detach", () => {
    const n1Note = (doc: PlotDocument) => typicalsOnDetailSheet(doc, sheet(doc, "O1")!).find((t) => t.family === "N" && t.number === 1)!.notes;
    expect(n1Note(school)).toContain("Reference to Page G07 for mounting type.");
    // The stored note keeps Schneider's words; only the print names the page, on the drawing too.
    const n1 = typicalsOnDetailSheet(school, sheet(school, "O1")!).find((t) => t.family === "N" && t.number === 1)!;
    expect(school.typicals.find((t) => t.id === n1.id)!.notes).toContain("Reference to SEC-N series drawings for mounting type.");
    expect(JSON.stringify(generatedColumn(n1))).toContain("Reference to Page G07 for mounting type.");
    const detached = parsePlot(serializePlot(applyAction({ document: school, action: { type: "detachPage", sheetId: "G7" } })));
    expect(n1Note(detached)).toContain("Reference to Page G07 for mounting type.");
  }, 60_000);
});
