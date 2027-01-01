import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { sheetFloorLabel } from "../src/document/floor-label.ts";
import { allSheets } from "../src/document/sheet.ts";
import { planWalkImport, type WalkPlan } from "../src/document/walk-import.ts";
import { renderWalkReviewHtml } from "../src/sheet/walk-review.ts";
import { landed, walkOf, type KitNode } from "./walk-kit.ts";

/** KAL-1055: a Building, Wing or Floor typed in Walkthru after the first send never reached Plot's page. */
type Place = { building?: string; wing?: string; floor?: string };
const nodes: KitNode[] = [{ id: "c1", tag: "Lobby cam", category: "Camera", x: 0.2, y: 0.3 }];
const walk = (place: Place, more: KitNode[] = []) => walkOf({ pages: [{ id: "page-1", floor: "", ...place }], nodes: [...nodes, ...more] });
const took = async (place: Place) => parsePlot(serializePlot((await landed(createProject({ name: "Places" }), await walk(place))).document));
const page = (document: PlotDocument) => allSheets(document).find((one) => one.suitePage === "walkthru:page-1")!;
const place = (document: PlotDocument) => [page(document).building ?? "", page(document).wing ?? "", sheetFloorLabel(page(document))];
const rows = (plan: WalkPlan) => (plan.changes ?? []).map((one) => [one.words, one.ticked]);

describe("a page's place typed in Walkthru after the first send", () => {
  it("fills in Building, Wing and Floor, and a new device takes them", async () => {
    const before = await took({});
    const { plan, document } = await landed(before, await walk({ building: "East", wing: "North", floor: "2" }, [{ id: "c2", tag: "Hall cam", category: "Camera", x: 0.5, y: 0.5 }]));
    expect(rows(plan)).toEqual([['B01 Building: blank to "East"', true], ['B01 Wing: blank to "North"', true], ['B01 Floor: "1" to "2"', true]]);
    expect(renderWalkReviewHtml({ plan, source: "Oak walk" })).toContain("makes 3 changes");
    expect(place(document)).toEqual(["East", "North", "2"]);
    expect(document.devices.map((one) => [one.name, one.wing])).toEqual([["Lobby cam", undefined], ["Hall cam", undefined]]);
    expect((await planWalkImport(document, await walk({ building: "East", wing: "North", floor: "2" }))).changes).toBeUndefined();
  });

  it("changes a place the walk gave, takes a Building off, and keeps the walk's floor words", async () => {
    const before = await took({ building: "East", wing: "North", floor: "2" });
    const { document } = await landed(before, await walk({ wing: "South", floor: "Mezzanine level" }));
    expect(place(document)).toEqual(["", "South", "Mezzanine level"]);
    // A floor taken off leaves the page on the one it has.
    expect((await planWalkImport(before, await walk({ building: "East", wing: "North" }))).changes).toBeUndefined();
  });

  it("does not tick a place the designer changed here, and says nothing of one only the designer changed", async () => {
    let before = await took({ building: "East", floor: "2" });
    before = applyAction({ document: before, action: { type: "setSheetBuilding", sheetId: page(before).id, building: "Main hall" } });
    expect((await planWalkImport(before, await walk({ building: "East", floor: "2" }))).changes).toBeUndefined();
    const plan = await planWalkImport(before, await walk({ building: "West", floor: "2" }));
    expect(plan.changes).toMatchObject([{ id: "building:walkthru:page-1", ticked: false, why: "You changed this here." }]);
    expect(plan.actions).toEqual([]);
    const { document } = await landed(before, await walk({ building: "West", floor: "2" }), {}, { ticks: { "building:walkthru:page-1": true } });
    expect(place(document)).toEqual(["West", "", "2"]);
  });

  it("fills in blanks on a job from before Plot kept the places", async () => {
    const before = await took({});
    const old = { ...before, walks: before.walks!.map(({ places: _places, ...one }) => one) } as PlotDocument;
    expect(rows(await planWalkImport(old, await walk({ building: "East" })))).toEqual([['B01 Building: blank to "East"', true]]);
  });
});

describe("a tag that is a name", () => {
  it("stays when Plot renumbers after a delete, and Plot's own tags close the gap", () => {
    let doc = createProject({ name: "Names" });
    doc = applyAction({ document: doc, action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    for (const x of [3, 4, 5]) doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: x, yIn: 4 } });
    doc = applyAction({ document: doc, action: { type: "editScheduleField", deviceId: doc.devices[1]!.id, field: "tag", value: "Lobby cam" } });
    doc = applyAction({ document: doc, action: { type: "deleteDevice", deviceId: doc.devices[0]!.id, mode: "resequence" } });
    expect(doc.devices.map((one) => one.name)).toEqual(["Lobby cam", "C-1-02"]);
  });
});

describe("a page's name changed in Walkthru after the first send", () => {
  type Named = Place & { title: string };
  const named = (place: Named) => walkOf({ pages: [{ id: "page-1", floor: "", ...place }], nodes });
  const had = async (place: Named) => parsePlot(serializePlot((await landed(createProject({ name: "Names" }), await named(place))).document));
  it("goes to the Sheet, with the walk's floor words", async () => {
    const before = await had({ title: "Plans", floor: "Level 1" });
    expect(page(before).name).toBe("Plans — Level 1");
    const { plan, document } = await landed(before, await named({ title: "East wing", floor: "Level 1" }));
    expect(rows(plan)).toEqual([['B01 Name: "Plans — Level 1" to "East wing — Level 1"', true]]);
    expect([page(document).name, page(document).titleBlock.drawingTitle]).toEqual(["East wing — Level 1", "East wing — Level 1"]);
    expect((await planWalkImport(document, await named({ title: "East wing", floor: "Level 1" }))).changes).toBeUndefined();
  });

  it("is not ticked when the designer named the Sheet, and says nothing when only the designer did", async () => {
    let before = await had({ title: "Plans" });
    before = applyAction({ document: before, action: { type: "editTitleBlockField", sheetId: page(before).id, edit: { field: "drawingTitle", value: "First Floor" } } });
    expect((await planWalkImport(before, await named({ title: "Plans" }))).changes).toBeUndefined();
    const { plan, document } = await landed(before, await named({ title: "East wing" }));
    expect(plan.changes).toMatchObject([{ id: "name:walkthru:page-1", ticked: false, why: "You changed this here." }]);
    expect(page(document).name).toBe("First Floor");
    const took = await landed(before, await named({ title: "East wing" }), {}, { ticks: { "name:walkthru:page-1": true } });
    expect(page(took.document).name).toBe("East wing");
  });

  it("is left alone on a job from before Plot kept the walk's names", async () => {
    const before = await had({ title: "Plans" });
    const old = { ...before, walks: before.walks!.map((one) => ({ ...one, places: { "walkthru:page-1": {} } })) } as PlotDocument;
    expect((await planWalkImport(old, await named({ title: "East wing" }))).changes).toBeUndefined();
  });
});
