import { describe, expect, it } from "vitest";
import { kvjobPackage } from "../src/document/kvjob.ts";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { landed, walkOf } from "./walk-kit.ts";

const nodes = [
  { id: "n-cam", tag: "C-1-01", category: "Cameras", x: 0.2, y: 0.2 },
  { id: "n-d1", tag: "D-1-01", category: "Network drop", x: 0.3, y: 0.3 },
  { id: "n-d2", tag: "D-1-02", category: "Network drop", x: 0.4, y: 0.3 },
];
const land = async (list = nodes) => (await landed(createProject({ name: "Alias" }), await walkOf({ nodes: list }))).document;

const plans = (document: PlotDocument) => allSheets(document).filter((one) => one.kind === "plan" || one.viewport.underlay);
const libraries = (document: PlotDocument): Record<string, unknown> => {
  const pkg = kvjobPackage(document, plans(document).map((one) => ({ title: `${drawingNumber(one.id)} ${one.name}`, widthPt: 1224, heightPt: 792 })), "2026-12-24T12:00:00Z");
  return Object.fromEntries(pkg.items.map((item) => [item.tag, item.library]));
};

describe("the walk's own Category name goes back out as library.aliases (KAL-1005)", () => {
  it("is on each Device whose Category Plot calls something else, and lives through a save", async () => {
    const saved = parsePlot(serializePlot(await land()));
    expect(saved.devices.find((one) => one.name === "D-1-01")?.walkCategory).toEqual({ name: "Network drop", categoryId: "data" });
    const out = libraries(saved);
    expect(out["D-1-01"]).toEqual({ categoryName: "Data outlets", typeName: "Data outlet", aliases: ["Network drop"] });
    expect(out["C-1-01"]).toEqual({ categoryName: "Cameras", typeName: "C" });
  });

  it("a copy keeps it, and so does a duplicated Page", async () => {
    const document = await land();
    const sheet = allSheets(document).find((one) => one.suitePage)!;
    const doubled = applyAction({ document, action: { type: "duplicateSheet", sheetId: sheet.id, buildingFloor: 2, bringDevices: true } });
    const copies = doubled.devices.filter((one) => one.walkCategory?.name === "Network drop");
    expect(copies).toHaveLength(4);
  });

  it("a Device added in Plot takes the name its Category shares, and none when the walk used two", async () => {
    const add = (document: PlotDocument) => applyAction({ document, action: { type: "dropDevice", sheetId: allSheets(document).find((one) => one.suitePage)!.id, blockId: "block-do", xIn: 8, yIn: 8, tag: "NEW-1" } });
    expect(libraries(add(await land()))["NEW-1"]).toMatchObject({ aliases: ["Network drop"] });
    const two = await land([...nodes, { id: "n-d3", tag: "D-1-03", category: "Data", x: 0.5, y: 0.3 }]);
    expect(libraries(add(two))["NEW-1"]).not.toHaveProperty("aliases");
    expect(libraries(two)["D-1-03"]).toMatchObject({ aliases: ["Data"] });
  });

  it("a Device moved to a Block of another Category leaves the name behind", async () => {
    const document = await land();
    const id = document.devices.find((one) => one.name === "D-1-01")!.id;
    const swapped = applyAction({ document, action: { type: "setDeviceBlock", deviceIds: [id], blockId: "block-cr" } });
    expect(libraries(swapped)["D-1-01"]).toEqual({ categoryName: "Doors", typeName: "CR" });
  });

  it("an old job file with no such field opens, and a wrong one is dropped", async () => {
    const raw = JSON.parse(serializePlot(await land()));
    raw.devices[0].walkCategory = "Camera";
    raw.devices[1].walkCategory = { name: 7 };
    delete raw.devices[2].walkCategory;
    expect(parsePlot(JSON.stringify(raw)).devices.map((one) => one.walkCategory)).toEqual([undefined, undefined, undefined]);
  });
});
