import { describe, expect, it } from "vitest";
import { homeRunCloset } from "../src/document/home-run-closet.ts";
import type { PlotDocument } from "../src/document/model.ts";
import { pathwayLabel } from "../src/document/pathways.ts";
import { allSheets } from "../src/document/sheet.ts";
import { draftFields, pathwayDraft } from "../src/sheet/pathway-command.ts";
import { act, schoolJob, withClosets } from "./riser-helpers.ts";

const p = (xIn: number, yIn: number) => ({ xIn, yIn });
const onSheet = (doc: PlotDocument, sheetId: string) =>
  doc.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheetId).map((device) => device.id);
const route = (doc: PlotDocument, sheetId: string) => allSheets(doc).find((sheet) => sheet.id === sheetId)!.pathways![0]!;

function homeRun(doc: PlotDocument, sheetId: string, toLabel?: string): PlotDocument {
  const deviceIds = onSheet(doc, sheetId);
  return act(doc, { type: "drawPathway", sheetId, id: "hr", kind: "homeRun", points: [p(1, 9), p(9, 9)], deviceIds, ...(toLabel ? { toLabel } : {}) });
}

function twoClosets(): PlotDocument {
  return withClosets(schoolJob(2, { cameras: 2, doors: 0 }), [
    { id: "mdf", name: "MDF", floor: 1, room: "1-03" },
    { id: "idf2", name: "IDF 2", floor: 2 },
  ]);
}

describe("a home run's closet", () => {
  it("goes to its Devices' home closet, not IDF-1", () => {
    const doc = homeRun(twoClosets(), "B2");
    expect(route(doc, "B2").toLabel).toBe("IDF 2");
    expect(pathwayLabel(route(doc, "B2"))).toBe("Home run to IDF 2");
    expect(route(homeRun(twoClosets(), "B1"), "B1").toLabel).toBe("MDF");
  });

  it("follows a Device sent to another closet by hand", () => {
    let doc = twoClosets();
    doc = act(doc, { type: "setHomeCloset", deviceIds: onSheet(doc, "B2"), closetId: "mdf" });
    expect(route(homeRun(doc, "B2"), "B2").toLabel).toBe("MDF");
  });

  it("uses the main closet when it serves no Devices yet", () => {
    const doc = twoClosets();
    expect(homeRunCloset(doc, [])).toBe("MDF");
  });

  it("keeps IDF-1 on a job with no closets, and keeps a closet he typed", () => {
    const bare = schoolJob(1, { cameras: 1, doors: 0 });
    expect(route(homeRun(bare, "B1"), "B1").toLabel).toBe("IDF-1");
    expect(route(homeRun(twoClosets(), "B2", "IT Room"), "B2").toLabel).toBe("IT Room");
  });

  it("gets a closet when a conduit becomes a home run", () => {
    let doc = twoClosets();
    doc = act(doc, { type: "drawPathway", sheetId: "B2", id: "hr", kind: "conduit", points: [p(1, 9), p(9, 9)], deviceIds: onSheet(doc, "B2") });
    expect(route(doc, "B2").toLabel).toBeUndefined();
    doc = act(doc, { type: "editPathway", sheetId: "B2", pathwayId: "hr", patch: { kind: "homeRun" } });
    expect(route(doc, "B2").toLabel).toBe("IDF 2");
  });

  it("goes to the closet whose tag it ends on, drawn or dragged there (KAL-972)", () => {
    let doc = withClosets(schoolJob(1, { cameras: 1, doors: 0 }), [{ id: "mdf", name: "MDF", floor: 1 }, { id: "idf1", name: "IDF 1", floor: 1 }]);
    doc = act(doc, { type: "placeClosetSpot", closetId: "mdf", sheetId: "B1", at: p(20, 9) });
    doc = act(doc, { type: "placeClosetSpot", closetId: "idf1", sheetId: "B1", at: p(4, 9) });
    doc = act(doc, { type: "drawPathway", sheetId: "B1", id: "hr", kind: "homeRun", points: [p(2.2, 3.2), p(20, 9)], deviceIds: onSheet(doc, "B1") });
    // The camera sits by IDF 1, but the run was drawn into the MDF.
    expect(route(doc, "B1").toLabel).toBe("MDF");
    doc = act(doc, { type: "editPathway", sheetId: "B1", pathwayId: "hr", patch: { points: [p(2.2, 3.2), p(12, 6), p(20, 9)] } });
    expect(route(doc, "B1").toLabel).toBe("MDF");
    doc = act(doc, { type: "editPathway", sheetId: "B1", pathwayId: "hr", patch: { points: [p(2.2, 3.2), p(4, 9)] } });
    expect(route(doc, "B1").toLabel).toBe("IDF 1");
    // An end let go on bare paper keeps the closet it had.
    doc = act(doc, { type: "editPathway", sheetId: "B1", pathwayId: "hr", patch: { points: [p(2.2, 3.2), p(8, 12)] } });
    expect(route(doc, "B1").toLabel).toBe("IDF 1");
  });

  it("keeps its closet end on the closet's tag when the tag moves (KAL-972)", () => {
    let doc = withClosets(schoolJob(1, { cameras: 1, doors: 0 }), [{ id: "mdf", name: "MDF", floor: 1 }]);
    doc = act(doc, { type: "placeClosetSpot", closetId: "mdf", sheetId: "B1", at: p(20, 9) });
    doc = act(doc, { type: "drawPathway", sheetId: "B1", id: "hr", kind: "homeRun", points: [p(2.2, 3.2), p(20, 9)], deviceIds: onSheet(doc, "B1") });
    const tag = allSheets(doc).find((sheet) => sheet.id === "B1")!.shapes[0]!.id;
    doc = act(doc, { type: "moveShapes", sheetId: "B1", shapeIds: [tag], dxIn: 2, dyIn: -1 });
    expect(route(doc, "B1").points[1]).toEqual(p(22, 8));
    expect(route(doc, "B1").points[0]).toEqual(p(2.2, 3.2));
    // Placed again from the Closets panel (Move on this plan).
    doc = act(doc, { type: "placeClosetSpot", closetId: "mdf", sheetId: "B1", at: p(10, 12) });
    expect(route(doc, "B1").points[1]!.xIn).toBeCloseTo(10);
    expect(route(doc, "B1").points[1]!.yIn).toBeCloseTo(12);
  });

  it("leaves the command bar's closet blank until he types one", () => {
    expect(draftFields()).toEqual({ kind: "homeRun" });
    pathwayDraft.closet = "IDF 3";
    expect(draftFields()).toEqual({ kind: "homeRun", toLabel: "IDF 3" });
    pathwayDraft.closet = "";
  });
});
