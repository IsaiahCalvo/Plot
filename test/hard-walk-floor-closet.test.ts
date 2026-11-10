import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import type { PlotAction, PlotDocument } from "../src/document/model.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { rehomedWords } from "../src/document/closet-homes.ts";

/** Hard walk 2026-11-10: slips a real user makes on a 40-Device job, and what Plot now says about them. */
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

function twoFloors(): PlotDocument {
  let doc = createProject({ name: "Hard walk" });
  doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 1 });
  doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 2 });
  for (const x of [4, 6, 8]) doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-cr", xIn: x, yIn: 4 } as PlotAction);
  return doc;
}

describe("Devices moved to another floor's plan", () => {
  it("are named at Issue until they are renumbered", () => {
    let doc = twoFloors();
    const floorTags = (d: PlotDocument) => setWarnings(d as never).filter((warning) => warning.kind === "otherFloorTag");
    expect(floorTags(doc)).toEqual([]);
    const ids = doc.devices.slice(0, 2).map((device) => device.id);
    doc = act(doc, { type: "moveDevicesToSheet", sheetId: "B2", deviceIds: ids });
    const found = floorTags(doc);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ sheetId: "B2", floor: 2, from: 1 });
    expect(setWarningText(found[0]!)).toMatch(/on B02 \(floor 2\) carry floor 1 tags .* press Renumber/);
    doc = act(doc, { type: "renumberDevices", deviceIds: ids });
    expect(floorTags(doc)).toEqual([]);
  });
});

describe("a moved closet tag", () => {
  it("says which Devices now run to another closet, and nothing when none do", () => {
    let doc = twoFloors();
    doc = act(doc, { type: "addCloset", closet: { buildingFloor: 1, name: "MDF", room: "" } } as never);
    doc = act(doc, { type: "addCloset", closet: { buildingFloor: 1, name: "IDF 1", room: "" } } as never);
    const [mdf, idf] = doc.closets!;
    doc = act(doc, { type: "placeClosetSpot", closetId: mdf!.id, sheetId: "B1", at: { xIn: 4, yIn: 4 } });
    doc = act(doc, { type: "placeClosetSpot", closetId: idf!.id, sheetId: "B1", at: { xIn: 30, yIn: 4 } });
    const moved = act(doc, { type: "placeClosetSpot", closetId: idf!.id, sheetId: "B1", at: { xIn: 8.2, yIn: 4 } });
    expect(rehomedWords(doc as never, moved as never)).toBe("1 Device now runs to IDF 1");
    const nudged = act(doc, { type: "placeClosetSpot", closetId: idf!.id, sheetId: "B1", at: { xIn: 30.5, yIn: 4 } });
    expect(rehomedWords(doc as never, nudged as never)).toBe("");
  });
});
