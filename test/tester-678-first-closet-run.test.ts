import { describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import { pathwayLabel } from "../src/document/pathways.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { allSheets } from "../src/document/sheet.ts";
import { act, schoolJob } from "./riser-helpers.ts";

// Tester report #678 (Cursor): a home run drawn before any closet says "TO IDF-1"; once the main closet was added as MDF the
// Cable Schedule ended the cable at MDF while its Pathway still said "Home run to IDF-1".

const p = (xIn: number, yIn: number) => ({ xIn, yIn });
const onB1 = (doc: PlotDocument) => doc.devices.filter((d) => d.placement.kind === "placed" && d.placement.sheetId === "B1").map((d) => d.id);
const run = (doc: PlotDocument) => allSheets(doc).find((sheet) => sheet.id === "B1")!.pathways![0]!;
const homeRun = (doc: PlotDocument, toLabel?: string) =>
  act(doc, { type: "drawPathway", sheetId: "B1", id: "hr", kind: "homeRun", points: [p(1, 9), p(9, 9)], deviceIds: onB1(doc), ...(toLabel ? { toLabel } : {}) });
const addCloset = (doc: PlotDocument, name: string, id = name.toLowerCase().replace(/\W/g, "")) =>
  act(doc, { type: "addCloset", closet: { id, name, buildingFloor: 1, room: "", building: "" } });

function cableRow(doc: PlotDocument): { closet: string; pathway: string } {
  const table = setScheduleOf(doc as never, "cable");
  const headers = table.columns.map((c) => c.header);
  const row = table.groups.flatMap((g) => g.rows).find((r) => r.cells[headers.indexOf("Pathway")])!;
  return { closet: row.cells[headers.indexOf("Termination Location")]!, pathway: row.cells[headers.indexOf("Pathway")]! };
}

describe("tester #678: the first closet takes over a home run's stock IDF-1", () => {
  it("renames the run to the new main closet, and the Cable Schedule agrees with it", () => {
    let doc = homeRun(schoolJob(1, { cameras: 2, doors: 0 }));
    expect(run(doc).toLabel).toBe("IDF-1");
    doc = addCloset(doc, "MDF");
    expect(run(doc).toLabel).toBe("MDF");
    expect(pathwayLabel(run(doc))).toBe("Home run to MDF");
    const row = cableRow(doc);
    expect(row.closet).toBe("MDF");
    expect(row.pathway).toContain("Home run to MDF");
    expect(row.pathway).not.toContain("IDF-1");
  });

  it("leaves the words alone when the first closet is IDF-1, or the run names another closet", () => {
    expect(run(addCloset(homeRun(schoolJob(1, { cameras: 1, doors: 0 })), "IDF-1")).toLabel).toBe("IDF-1");
    expect(run(addCloset(homeRun(schoolJob(1, { cameras: 1, doors: 0 }), "IT Room"), "MDF")).toLabel).toBe("IT Room");
  });

  it("only the first closet: a second closet keeps the runs' words", () => {
    let doc = addCloset(schoolJob(1, { cameras: 1, doors: 0 }), "MDF");
    doc = homeRun(doc, "IDF-1");
    doc = addCloset(doc, "IDF 2");
    expect(run(doc).toLabel).toBe("IDF-1");
  });

  it("one undo-able step: the add before it still holds the stock words", () => {
    const before = homeRun(schoolJob(1, { cameras: 1, doors: 0 }));
    addCloset(before, "MDF");
    expect(run(before).toLabel).toBe("IDF-1");
  });
});
