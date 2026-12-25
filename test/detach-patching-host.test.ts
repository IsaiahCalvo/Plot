import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { isPatchingSheet } from "../src/document/patching.ts";
import { allSheets, type Sheet } from "../src/document/sheet.ts";
import { carriesPatching, patchingRide } from "../src/document/set-schedules/sheets.ts";

/** Issue 846: detach the Sheet the short Patching Schedule rides, and it prints once, on the detached Shapes, not again on D01 or another page. */

type Action = Parameters<typeof applyAction>[0]["action"];
const step = (document: PlotDocument, action: Action): PlotDocument => applyAction({ document, action });
const sheet = (doc: PlotDocument, id: string): Sheet => allSheets(doc).find((one) => one.id === id)!;
const words = (page: Sheet) => page.shapes.flatMap((s) => (s.geom.kind === "text" ? [s.geom.text] : []));
/** Pages Plot draws that print the Patching Schedule: its own D pages, or a page it rides. */
const patchingPages = (doc: PlotDocument) => allSheets(doc).filter((one) => one.generated && (isPatchingSheet(one) || carriesPatching(doc, one))).map((one) => one.id);

describe("Detach the page the Patching Schedule rides", () => {
  it("keeps it on the detached Shapes and prints it nowhere else, through a reopen and another step", () => {
    const job = step(createProject({ name: "Patching" }), { type: "createSheet", section: "B", buildingFloor: 1 });
    const doc = step(job, { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 4, yIn: 3 });
    expect(patchingPages(doc)).toEqual(["G1"]);
    expect(sheet(doc, "G1").alsoSchedules).toContain("patching");

    const detached = step(doc, { type: "detachPage", sheetId: "G1" });
    const g1 = sheet(detached, "G1");
    expect(g1.generated).toBeUndefined();
    expect(g1.detachedFrom?.riders).toContain("patching");
    expect(words(g1)).toContain("Patching Schedule");
    expect(patchingRide(detached)).toBeNull();
    expect(patchingPages(detached)).toEqual([]);

    const again = parsePlot(serializePlot(detached));
    expect(patchingPages(again)).toEqual([]);
    const next = step(again, { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 6, yIn: 3 });
    expect(patchingPages(next)).toEqual([]);
  }, 60_000);
});
