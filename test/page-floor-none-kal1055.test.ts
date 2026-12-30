import { expect, it } from "vitest";
import { kvjobPackage } from "../src/document/kvjob.ts";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { landed, walkOf } from "./walk-kit.ts";

/** KAL-1055: a walk's page with no Floor stands on floor 1 here, but Survey is not told a floor nobody said. */
const sent = (document: PlotDocument) => {
  const sheets = allSheets(document).filter((sheet) => sheet.suitePage);
  const pkg = kvjobPackage(document, sheets.map((sheet) => ({ title: drawingNumber(sheet.id), widthPt: 1224, heightPt: 792 })), "2026-12-30T00:00:00Z");
  return { pages: pkg.pages.map((page) => page.floor), items: pkg.items.map((item) => item.floor) };
};
const nodes = [{ id: "c1", tag: "C1", page: "a", x: 0.2, y: 0.3 }, { id: "c2", tag: "C2", page: "b", x: 0.2, y: 0.3 }];

it("says no floor for a page the walk gave none, and the floor of one it did", async () => {
  const { document } = await landed(createProject({ name: "Walk" }), await walkOf({ pages: [{ id: "a", floor: "", building: "Main" }, { id: "b", floor: "1" }], nodes }));
  const out = sent(parsePlot(serializePlot(document)));
  expect(out).toEqual({ pages: [undefined, "1"], items: [undefined, "1"] });
});

it("says the floor once someone gives the sheet one here", async () => {
  const { document } = await landed(createProject({ name: "Walk" }), await walkOf({ pages: [{ id: "a", floor: "" }], nodes: nodes.slice(0, 1) }));
  const sheet = allSheets(document).find((one) => one.suitePage)!;
  const after = applyAction({ document, action: { type: "setSheetBuildingFloor", sheetId: sheet.id, buildingFloor: 3 } });
  expect(sent(after)).toEqual({ pages: ["3"], items: ["3"] });
});
