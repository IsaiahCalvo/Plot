import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { isPatchingSheet, patchingPageIndex, rowsOnPatchingSheet } from "../src/document/patching.ts";
import { setScheduleKindOfSheet } from "../src/document/set-schedules/sheets.ts";

/**
 * Slice 12 migration: a job saved before schedules were automatic opens
 * unchanged, and its Patching Sheets PS1, PS2 open as the Patching Schedule's
 * D pages with the same rows, notes and title block.
 */

function bigJob(): PlotDocument {
  let doc = applyAction({ document: createProject({ name: "Old Job" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  doc = applyAction({ document: doc, action: { type: "createSheet", section: "D", buildingFloor: 1 } });
  for (let index = 0; index < 30; index += 1) {
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 2 + (index % 10) * 1.5, yIn: 2 + Math.floor(index / 10) * 2 } });
  }
  return applyAction({ document: doc, action: { type: "addNotes", sheetId: "D1" } });
}

/** The same job as a PLT from before slice 12 wrote it: PS numbers, no marks on them, no schedulesOff, nothing printed but Patching. */
function asOldPlt(doc: PlotDocument): string {
  const raw = JSON.parse(serializePlot(doc)) as Record<string, unknown> & { sections: { letter: string; sheets: Record<string, unknown>[] }[] };
  delete raw.schedulesOff;
  let n = 0;
  for (const section of raw.sections) {
    section.sheets = section.sheets.filter((sheet) => !(sheet.kind === "schedule" && (sheet.generated as { key?: string } | undefined)?.key?.startsWith("schedule:") && !(sheet.generated as { key: string }).key.startsWith("schedule:patching:")));
    for (const sheet of section.sheets) {
      const key = (sheet.generated as { key?: string } | undefined)?.key ?? "";
      if (key.startsWith("schedule:patching:")) {
        n += 1;
        sheet.id = `PS${key.split(":")[2]}`;
        delete sheet.generated;
      }
    }
  }
  expect(n).toBe(2);
  raw.lastOpenSheetId = "PS2";
  return JSON.stringify(raw);
}

describe("an old job's Patching Sheets", () => {
  it("open as D pages after his own Sheet, with the rows, notes and titles they had", () => {
    const now = bigJob();
    const pages = allSheets(now).filter(isPatchingSheet);
    expect(pages.map((sheet) => sheet.id)).toEqual(["D2", "D3"]);
    const rowsBefore = pages.map((sheet) => rowsOnPatchingSheet(now, patchingPageIndex(sheet)).map((row) => row.tag));
    const old = parsePlot(asOldPlt(now));
    const opened = allSheets(old).filter(isPatchingSheet);
    expect(opened.map((sheet) => sheet.id)).toEqual(["D2", "D3"]);
    expect(opened.map((sheet) => sheet.generated?.key)).toEqual(["schedule:patching:1", "schedule:patching:2"]);
    expect(opened.map((sheet) => rowsOnPatchingSheet(old, patchingPageIndex(sheet)).map((row) => row.tag))).toEqual(rowsBefore);
    expect(opened.map((sheet) => sheet.titleBlock.drawingTitle)).toEqual(pages.map((sheet) => sheet.titleBlock.drawingTitle));
    expect(old.lastOpenSheetId).toBe("D3");
    // His own D Sheet keeps its number and its notes.
    expect(old.sections.find((section) => section.letter === "D")!.sheets.map((sheet) => sheet.id)).toEqual(["D1", "D2", "D3"]);
  });

  it("opens unchanged: a schedule with rows it never printed stays off the set, even after an edit", () => {
    const old = parsePlot(asOldPlt(bigJob()));
    expect(old.schedulesOff).toEqual(expect.arrayContaining(["camera"]));
    expect(old.schedulesOff).not.toContain("patching");
    expect(allSheets(old).some((sheet) => setScheduleKindOfSheet(sheet) === "camera")).toBe(false);
    const edited = applyAction({ document: old, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 20, yIn: 10 } });
    expect(allSheets(edited).some((sheet) => setScheduleKindOfSheet(sheet) === "camera")).toBe(false);
    expect(allSheets(edited).filter(isPatchingSheet).map((sheet) => sheet.id)).toEqual(["D2", "D3"]);
    // Saved again, it carries its schedulesOff and opens the same.
    expect(parsePlot(serializePlot(edited)).schedulesOff).toEqual(edited.schedulesOff);
  });

  it("keeps a typed title on an old Patching page as his", () => {
    const now = bigJob();
    const raw = JSON.parse(asOldPlt(now)) as { sections: { letter: string; sheets: { id: string; titleBlock: { drawingTitle: string } }[] }[] };
    raw.sections.find((section) => section.letter === "D")!.sheets.find((sheet) => sheet.id === "PS1")!.titleBlock.drawingTitle = "Network Ports";
    const old = parsePlot(JSON.stringify(raw));
    const edited = applyAction({ document: old, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 20, yIn: 10 } });
    expect(allSheets(edited).filter(isPatchingSheet)[0]!.titleBlock.drawingTitle).toBe("Network Ports");
  });
});
