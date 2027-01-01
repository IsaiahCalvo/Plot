import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { closetPlanOf } from "../src/document/closets.ts";
import { cableTypeByCode } from "../src/document/cable-types.ts";
import { closetSpotsOf, closetsOf } from "../src/document/links/types.ts";
import { modelFindings } from "../src/document/links/document.ts";
import { allSheets } from "../src/document/sheet.ts";
import { closetPointOn } from "../src/document/set-schedules/route-estimate.ts";
import { pendingTypicalCode } from "../src/document/block-defaults.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { backboneText } from "../src/document/riser/riser-draw-backbones.ts";
import { campusFold, floorsHtml, sheetsHtml } from "../src/sheet/closets-pane-parts.ts";
import { buildRiserModel, type RiserHost } from "../src/document/riser/riser-model.ts";

/** Campus and closet gaps from the ClickUp rebuilds (shared.md S17-3, S17-4, S21-2, S21-6, S21-7). */

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const drop = (blockId: string, xIn: number, sheetId = "B1"): PlotAction => ({ type: "dropDevice", sheetId, blockId, xIn, yIn: 5 }) as PlotAction;
const closet = (name: string, building = ""): PlotAction => ({ type: "addCloset", closet: { buildingFloor: 1, name, room: "", ...(building ? { building } : {}) } }) as PlotAction;
const code = (doc: PlotDocument, id: string): string => doc.cableTypes.find((type) => type.id === id)?.code ?? "?";

describe("S17-3: a camera's run swapped to outdoor CAT6 (A7)", () => {
  it("lands where the Typical's own CAT6 does, so Issue raises no No terminal", () => {
    let doc = act(newProjectDocument({ name: "Camp" }), drop("block-vk-cd43", 3), closet("MDF"));
    const camera = doc.devices[0]!;
    const a7 = cableTypeByCode(doc.cableTypes, "A7")!;
    doc = act(doc, { type: "setDeviceCable", deviceIds: [camera.id], value: { kind: "list", items: [{ cableTypeId: a7.id, count: 1 }] } } as PlotAction);
    const words = modelFindings(doc).map((finding) => finding.text);
    expect(words.some((text) => /not in Typical/.test(text))).toBe(false);
  });
});

describe("S17-4: two buildings on one aerial", () => {
  it("a closet sent to another building turns Plot's CAT6 uplink into fiber; a hand-typed one stays", () => {
    let doc = act(newProjectDocument({ name: "Camp" }), closet("MDF"), closet("IDF 1"));
    const backbone = () => closetPlanOf(doc).backbones[0]!;
    expect(backbone().cables.map((item) => code(doc, item.cableTypeId))).toEqual(["A1"]);
    const idf = closetsOf(doc).find((item) => item.name === "IDF 1")!;
    doc = act(doc, { type: "editCloset", closetId: idf.id, patch: { building: "Dining Hall" } } as PlotAction);
    expect(backbone().cables.map((item) => code(doc, item.cableTypeId))).toEqual(["N1"]);
    // Back in one building: CAT6 again.
    doc = act(doc, { type: "editCloset", closetId: idf.id, patch: { building: "" } } as PlotAction);
    expect(backbone().cables.map((item) => code(doc, item.cableTypeId))).toEqual(["A1"]);
    // His own pick (single mode) is his: a move leaves it.
    const n2 = cableTypeByCode(doc.cableTypes, "N2")!;
    doc = act(doc, { type: "editBackbone", backboneId: backbone().id, cables: [{ cableTypeId: n2.id, count: 1 }] } as PlotAction);
    doc = act(doc, { type: "editCloset", closetId: idf.id, patch: { building: "Barn" } } as PlotAction);
    expect(backbone().cables.map((item) => code(doc, item.cableTypeId))).toEqual(["N2"]);
  });
});

describe("S21-6: a backbone that is the owner's existing cable", () => {
  it("says Existing (By Others), survives a save, and can be made EDC's again", () => {
    let doc = act(newProjectDocument({ name: "Varisco" }), closet("MDF", "Main"), closet("IDF 1", "Cafe"));
    const id = closetPlanOf(doc).backbones[0]!.id;
    doc = act(doc, { type: "editBackbone", backboneId: id, existing: true } as PlotAction);
    doc = parsePlot(serializePlot(doc));
    const line = closetPlanOf(doc).backbones[0]!;
    expect(line.existing).toBe(true);
    expect(backboneText(line, doc)).toBe("(1) N1, Existing (By Others)");
    expect(backboneText({ ...line, cables: [] }, doc)).toBe("Existing (By Others)");
    doc = act(doc, { type: "editBackbone", backboneId: id, existing: false } as PlotAction);
    expect(closetPlanOf(doc).backbones[0]!.existing).toBeUndefined();
  });
});

describe("S21-7: a closet's tag on more than one plan", () => {
  it("keeps a tag on each Sheet, measures from each, and a deleted tag lets go of that Sheet only", () => {
    let doc = act(newProjectDocument({ name: "Varisco" }), { type: "createSheet", section: "B", name: "Cafe", buildingFloor: 1 } as PlotAction, closet("IDF 1"));
    const second = allSheets(doc).filter((sheet) => sheet.id.startsWith("B"))[1]!.id;
    const id = closetsOf(doc)[0]!.id;
    doc = act(doc, { type: "placeClosetSpot", closetId: id, sheetId: "B1" }, { type: "placeClosetSpot", closetId: id, sheetId: second } as PlotAction);
    const idf = () => closetsOf(doc)[0]!;
    expect(closetSpotsOf(idf()).map((spot) => spot.sheetId)).toEqual(["B1", second]);
    const sheetOf = (sheetId: string) => allSheets(doc).find((sheet) => sheet.id === sheetId)!;
    expect(closetPointOn(doc as never, idf(), sheetOf("B1"))).not.toBeNull();
    expect(closetPointOn(doc as never, idf(), sheetOf(second))).not.toBeNull();
    // Again on B1 moves that tag; B02's stays.
    doc = act(doc, { type: "placeClosetSpot", closetId: id, sheetId: "B1", at: { xIn: 2, yIn: 2 } } as PlotAction);
    expect(closetSpotsOf(idf()).map((spot) => spot.sheetId)).toEqual(["B1", second]);
    expect(sheetOf("B1").shapes.filter((shape) => shape.geom.kind === "text" && shape.geom.text === "IDF 1")).toHaveLength(1);
    // Saved and opened again.
    doc = parsePlot(serializePlot(doc));
    expect(closetSpotsOf(idf()).map((spot) => spot.sheetId)).toEqual(["B1", second]);
    // He deletes B1's tag: the closet keeps B02's.
    const tag = idf().spot!;
    doc = act(doc, { type: "selectItems", sheetId: "B1", items: [{ kind: "shape", id: tag.shapeId }] } as PlotAction, { type: "deleteSelection" } as PlotAction);
    expect(closetSpotsOf(idf()).map((spot) => spot.sheetId)).toEqual([second]);
    // --only: one tag, here.
    doc = act(doc, { type: "placeClosetSpot", closetId: id, sheetId: "B1", only: true } as PlotAction);
    expect(closetSpotsOf(idf()).map((spot) => spot.sheetId)).toEqual(["B1"]);
    expect(sheetOf(second).shapes.some((shape) => shape.geom.kind === "text" && shape.geom.text === "IDF 1")).toBe(false);
  });
});

describe("S21-2: a Block's library default when the job's own Typical took its code", () => {
  it("names the code the copy will take, not the job's other Typical", () => {
    let doc = act(newProjectDocument({ name: "Varisco" }), drop("block-vk-cd43", 3));
    const n1 = doc.typicals.find((item) => typicalCode(item) === "N1")!;
    expect(n1).toBeDefined();
    // The job's N1 is its own now (a hand-built Typical with no library tie), and the Block points back at the library.
    doc = { ...doc, typicals: doc.typicals.map((item) => (item.id === n1.id ? (({ library: _l, ...rest }) => rest)(item) : item)) } as PlotDocument;
    const libraryId = n1.library!.id;
    expect(pendingTypicalCode(libraryId, doc.typicals)).not.toBe("N1");
    expect(pendingTypicalCode(libraryId, doc.typicals)).toMatch(/^N\d+$/);
  });
});

describe("S21-10: a cover for a campus with several addresses", () => {
  it("prints the site once, then every address", async () => {
    const { coverFacts } = await import("../src/document/front-data.ts");
    const { coverLines } = await import("../src/document/front-layout-cover.ts");
    let doc = newProjectDocument({ name: "Varisco" });
    for (const [field, value] of [["projectName", "Varisco School"], ["site", "Varisco School"], ["address", "233 Woodside Ave."]] as const) {
      doc = act(doc, { type: "editTitleBlockField", sheetId: "B1", edit: { field, value } } as PlotAction);
    }
    doc = act(doc, { type: "editFront", edit: { field: "addresses", value: "231 Woodside Ave.; 233 woodside ave ; 381 Woodside Ave." } } as PlotAction);
    doc = parsePlot(serializePlot(doc));
    const words = coverLines(coverFacts(doc as never)).map((line) => line.value);
    expect(words.slice(0, 4)).toEqual(["Varisco School", "233 Woodside Ave.", "231 Woodside Ave.", "381 Woodside Ave."]);
    doc = act(doc, { type: "editFront", edit: { field: "addresses", value: "" } } as PlotAction);
    expect(coverFacts(doc as never).moreAddresses).toEqual([]);
  });
});

describe("S21-3: an AC12 hangs at its door", () => {
  it("counts as at the door only when placed on a plan with Model AC12", async () => {
    const { panelAtDoor } = await import("../src/document/panel-at-door.ts");
    const placed = { kind: "placed", sheetId: "B1", xIn: 1, yIn: 1, widthIn: 0.3, heightIn: 0.3, rotationDeg: 0 } as never;
    expect(panelAtDoor({ placement: placed, fields: { model: "AC12" } } as never)).toBe(true);
    expect(panelAtDoor({ placement: placed, fields: { model: "Verkada AC-12" } } as never)).toBe(true);
    expect(panelAtDoor({ placement: placed, fields: { model: "AC42" } } as never)).toBe(false);
    expect(panelAtDoor({ placement: { kind: "unplaced" }, fields: { model: "AC12" } } as never)).toBe(false);
    // Placed on the plan at its closet (Hillsdale's IDF AC12s, Avon's MDF ones): closet gear, not at a door.
    expect(panelAtDoor({ placement: placed, fields: { model: "AC12", location: "IDF 1" } } as never)).toBe(false);
    expect(panelAtDoor({ placement: placed, fields: { model: "AC12", location: "MDF (201A)" } } as never)).toBe(false);
    expect(panelAtDoor({ placement: placed, fields: { model: "AC12", location: "Gym, above the door, in the exit sign cage" } } as never)).toBe(true);
    expect(panelAtDoor({ placement: placed, fields: { model: "AC12", location: "Main Office Corridor" } } as never)).toBe(true);
    // On the schedules only, an AC12 whose Location names its gate or door hangs there too (Adelphi, job 40 gap 7).
    expect(panelAtDoor({ placement: { kind: "unplaced" }, fields: { model: "AC12", location: "Public Safety / Gate 02, at the gate" } } as never)).toBe(true);
    expect(panelAtDoor({ placement: { kind: "unplaced" }, fields: { model: "AC12", location: "Main Office Corridor" } } as never)).toBe(false);
    expect(panelAtDoor({ placement: { kind: "unplaced" }, fields: { model: "AC12", location: "IDF 1, by the door" } } as never)).toBe(false);
  });
});

describe("S27: Cape May's campus riser", () => {
  it("a building plan's name goes to the unnamed closets tagged on it, and no campus page without a backbone", async () => {
    const { buildRiserModel } = await import("../src/document/riser/riser-model.ts");
    let doc = act(newProjectDocument({ name: "Cape May" }), closet("MDF"), closet("IDF 1", "Welcome Center"));
    const mdf = closetsOf(doc).find((item) => item.name === "MDF")!;
    doc = act(doc, { type: "placeClosetSpot", closetId: mdf.id, sheetId: "B1" } as PlotAction, { type: "setSheetBuilding", sheetId: "B1", building: "Police Department" } as PlotAction);
    expect(closetsOf(doc).find((item) => item.id === mdf.id)!.building).toBe("Police Department");
    // No backbone between the two: each building gets its own riser page, and no empty campus page.
    doc = act(doc, { type: "deleteBackbone", backboneId: closetPlanOf(doc).backbones[0]!.id } as PlotAction);
    const model = buildRiserModel(doc as never);
    expect(model.buildings.map((building) => building.name).sort()).toEqual(["Police Department", "Welcome Center"]);
    expect(allSheets(doc).some((sheet) => /Campus Backbone Riser/.test(sheet.titleBlock.drawingTitle ?? ""))).toBe(false);
  });
});

describe("S24-3: Kent's MDF fills its first switch", () => {
  it("Land all goes on to SW-2 on the wall, then a new switch", async () => {
    const { landAllPlans } = await import("../src/document/land-all.ts");
    const { equipmentOf, devicePortView } = await import("../src/document/links/index.ts");
    let doc = act(newProjectDocument({ name: "Kent" }), closet("MDF"));
    const closetId = closetsOf(doc)[0]!.id;
    doc = act(doc,
      { type: "addEquipment", equipment: { id: "sw1", kind: "switch", name: "SW-MDF", closetId, portCount: 3 } } as PlotAction,
      { type: "addEquipment", equipment: { id: "sw2", kind: "switch", name: "SW-2", closetId, portCount: 2 } } as PlotAction,
      ...[1, 2, 3, 4, 5, 6, 7].map((n) => drop("block-vk-cd43", n)));
    const plan = landAllPlans(doc)[0]!;
    // Placing fills SW-MDF and then SW-2 by itself; Land all puts the last two on a new SW-3.
    expect([plan.count, plan.switchName]).toEqual([2, "SW-3"]);
    doc = act(doc, plan.action as PlotAction);
    const on = doc.devices.map((device) => { const view = devicePortView(doc, device.id); return `${view.switch} ${view.switchPort}`; });
    expect(on).toEqual(["SW-MDF 1", "SW-MDF 2", "SW-MDF 3", "SW-2 1", "SW-2 2", "SW-3 1", "SW-3 2"]);
    expect(equipmentOf(doc).filter((item) => item.kind === "switch").map((item) => item.name)).toEqual(["SW-MDF", "SW-2", "SW-3"]);
    expect(landAllPlans(doc)).toEqual([]);
  });
});

describe("Mt Vernon gap 3: Land all with no switch yet fills SW-MDF, then SW-2, in one pass", { timeout: 60000 }, () => {
  it("lands the 49th camera on a new SW-2", async () => {
    const { landAllPlans } = await import("../src/document/land-all.ts");
    const { equipmentOf, devicePortView } = await import("../src/document/links/index.ts");
    let doc = act(newProjectDocument({ name: "Mt Vernon" }), closet("MDF"), ...Array.from({ length: 49 }, (_, i) => drop("block-vk-cd43", 1 + i * 0.2)));
    const plan = landAllPlans(doc)[0]!;
    expect([plan.count, plan.switchName, plan.isNew]).toEqual([49, "SW-MDF and SW-2", true]);
    const { renderLinksListHtml } = await import("../src/sheet/links-panel.ts");
    expect(renderLinksListHtml(doc).replace(/<[^>]+>/g, "")).toContain("Land 49 cables on a new SW-MDF and SW-2");
    doc = act(doc, plan.action as PlotAction);
    expect(equipmentOf(doc).filter((item) => item.kind === "switch").map((item) => item.name)).toEqual(["SW-MDF", "SW-2"]);
    const last = devicePortView(doc, doc.devices.find((device) => device.name === "C-1-49")!.id);
    expect(`${last.switch} ${last.switchPort}`).toBe("SW-2 1");
    expect(landAllPlans(doc)).toEqual([]);
  });

  it("a camera placed after the first switch is full lands on SW-2 by itself", async () => {
    const { devicePortView } = await import("../src/document/links/index.ts");
    let doc = act(newProjectDocument({ name: "Mt Vernon" }), closet("MDF"));
    const closetId = closetsOf(doc)[0]!.id;
    doc = act(doc,
      { type: "addEquipment", equipment: { id: "sw1", kind: "switch", name: "SW-MDF", closetId, portCount: 1 } } as PlotAction,
      { type: "addEquipment", equipment: { id: "sw2", kind: "switch", name: "SW-2", closetId, portCount: 4 } } as PlotAction,
      drop("block-vk-cd43", 1), drop("block-vk-cd43", 2));
    const on = doc.devices.map((device) => { const view = devicePortView(doc, device.id); return `${view.switch} ${view.switchPort}`; });
    expect(on).toEqual(["SW-MDF 1", "SW-2 1"]);
  });
});

describe("St John's gap 1: the closet's switches at the size the wall layout gives them", () => {
  it("a typed 24-port model holds 24, and Land all goes on to the switch added on the wall, SW-1", async () => {
    const { landAllPlans } = await import("../src/document/land-all.ts");
    const { equipmentOf, devicePortView, portCountOf } = await import("../src/document/links/index.ts");
    const { withOverride } = await import("../src/document/overrides.ts");
    let doc = act(newProjectDocument({ name: "St John's" }), closet("MDF"));
    const closetId = closetsOf(doc)[0]!.id;
    doc = act(doc, { type: "addEquipment", equipment: { id: "sw1", kind: "switch", name: "SW-MDF", closetId } } as PlotAction);
    doc = withOverride(doc, `wall/${closetId}/sw1/model`, { partNumber: "JL684B", maker: "HPE Aruba", description: "Instant On 1930 24G Class4 PoE 4SFP/SFP+ 370W Switch" }, "cli");
    doc = withOverride(doc, `wall/${closetId}/add#1/box`, { id: "SW24" }, "cli");
    expect(portCountOf(doc, equipmentOf(doc)[0]!)).toBe(24);
    doc = act(doc, ...Array.from({ length: 26 }, (_, i) => drop("block-vk-cd43", 1 + i * 0.3)));
    const plans = landAllPlans(doc);
    expect(plans.map((plan) => plan.switchName)).toEqual(["SW-1"]);
    doc = act(doc, plans[0]!.action as PlotAction);
    const last = devicePortView(doc, doc.devices.find((device) => device.name === "C-1-26")!.id);
    expect(`${last.switch} ${last.switchPort}`).toBe("SW-1 2");
    expect(equipmentOf(doc).filter((item) => item.kind === "switch").map((item) => [item.name, portCountOf(doc, item)])).toEqual([["SW-MDF", 24], ["SW-1", 24]]);
  });
});

describe("S24-4: the PoE check reads the switch on the wall", () => {
  it("SW-MDF (River Edge 18 names it before Land all) in the MDF's rack is a JL675A (370 W), not a TL-SG1016PE", async () => {
    const { poeChecks } = await import("../src/document/systems/poe-check.ts");
    const build = (count: number) => {
      let doc = act(newProjectDocument({ name: "Kent" }), closet("MDF"), ...Array.from({ length: count }, (_, i) => drop("block-ldb", 1 + i * 0.5)));
      for (const d of doc.devices) doc = act(doc, { type: "editPatchingField", deviceId: d.id, field: "switch", value: "SW-MDF" } as PlotAction);
      return doc;
    };
    expect(poeChecks(build(10))).toEqual([]);
    expect(poeChecks(build(24))[0]!.text).toMatch(/budget is 370 W \(JL675A\)/);
  });
});

describe("S25-1: gear set and gear hide on a pole enclosure", () => {
  it("swap the NetWay's model and hide a surge protector", async () => {
    const { wallFieldPlan } = await import("../src/document/wall-fields/columns.ts");
    const { findBox, hideActions, modelActions } = await import("../src/document/wall-fields/gear-actions.ts");
    let doc = act(newProjectDocument({ name: "Englewood" }), drop("block-vk-cd43", 3), { type: "addCloset", closet: { buildingFloor: 1, name: "Pole 1", room: "", kind: "pole" } } as PlotAction);
    const pole = () => wallFieldPlan(doc).gear.find((gear) => gear.closet.name.startsWith("Pole 1"))!;
    expect(pole().wall.map((item) => item.partNumber)).toEqual(["NetWaySP4BTWPX", "DTK-MRJPOE"]);
    doc = act(doc, ...(modelActions(pole(), findBox(pole(), "netway:1"), { partNumber: "GS2-000-4", maker: "Gridless" }, "cli") as PlotAction[]));
    doc = act(doc, ...(hideActions(doc, pole(), findBox(pole(), "SP-1"), true, "cli") as PlotAction[]));
    expect(pole().wall.map((item) => item.partNumber)).toEqual(["GS2-000-4"]);
    expect(pole().hidden?.map((item) => item.tag)).toEqual(["SP-1"]);
  });
});

describe("S26-11: Hillsdale's JCT pulls every cable", () => {
  it("the rack's patch panels, fiber box and managers are by others once every drop's cable is", async () => {
    const { wallFieldPlan } = await import("../src/document/wall-fields/columns.ts");
    // Five drops, past the small-site wall mount (hub job 155 gap 1).
    let doc = act(newProjectDocument({ name: "Hillsdale" }), drop("block-vk-cd43", 3), drop("block-vk-cd43", 5), drop("block-vk-cd43", 6), drop("block-vk-cd43", 7), drop("block-wap", 4), closet("MDF"), closet("IDF 1"));
    const rack = () => wallFieldPlan(doc).gear.find((gear) => gear.closet.name === "MDF")!.rack!.items;
    const cabling = (items: ReturnType<typeof rack>) => items.filter((item) => ["patchPanel", "fiberEnclosure", "cableManager"].includes(item.kind)).map((item) => item.byOthers);
    expect(cabling(rack()).every((by) => by === false)).toBe(true);
    doc = { ...doc, cableTypes: doc.cableTypes.map((type) => (/^A\d+$/.test(type.code) ? { ...type, byOthers: true } : type)) } as PlotDocument;
    expect(cabling(rack()).length).toBeGreaterThan(1);
    expect(cabling(rack()).every((by) => by === true)).toBe(true);
  });
});

describe("S33-3: four schools under one job", () => {
  it("riser sites separate: no backbone between schools, a school's IDF backs up to its own MDF, each school has a main closet", async () => {
    const { buildRiserModel } = await import("../src/document/riser/riser-model.ts");
    let doc = act(newProjectDocument({ name: "Hazlet" }), closet("MDF", "Lillian Drive"), closet("MDF 2", "Raritan Valley"));
    expect(closetPlanOf(doc).backbones).toHaveLength(1);
    doc = act(doc, { type: "setSeparateSites", on: true } as PlotAction);
    expect(closetPlanOf(doc).backbones).toHaveLength(0);
    doc = act(doc, closet("IDF 1", "Raritan Valley"), closet("MDF 3", "Middle Road"));
    const name = (id: string) => closetsOf(doc).find((item) => item.id === id)!.name;
    expect(closetPlanOf(doc).backbones.map((item) => [name(item.fromClosetId), name(item.toClosetId), code(doc, item.cables[0]!.cableTypeId)])).toEqual([["IDF 1", "MDF 2", "A1"]]);
    doc = parsePlot(serializePlot(doc));
    expect(doc.riser?.separateSites).toBe(true);
    expect(buildRiserModel(doc as never).closets.filter((info) => info.main).map((info) => info.closet.name).sort()).toEqual(["MDF", "MDF 2", "MDF 3"]);
  });
});

describe("S36: a riser page gone from the front", () => {
  it("leaves his typed titles on their buildings and no blank page behind", async () => {
    let doc = act(newProjectDocument({ name: "Englewood" }), drop("block-vk-cd43", 3), closet("MDF", "Ice Rink"), closet("IDF 1", "Field House"));
    const riser = () => allSheets(doc).filter((sheet) => sheet.id.startsWith("C") && sheet.kind !== "diagram");
    expect(riser().map((sheet) => sheet.titleBlock.drawingTitle)).toEqual(expect.arrayContaining(["Campus Backbone Riser"]));
    // The two one-closet buildings share the Sheet after the campus page (riser-pages.ts sharedPage).
    const house = riser().find((sheet) => !/Campus/.test(sheet.titleBlock.drawingTitle ?? ""));
    expect(house).toBeDefined();
    doc = act(doc, { type: "editTitleBlockField", sheetId: house!.id, edit: { field: "drawingTitle", value: "Riser, Field House (his)" } } as PlotAction);
    doc = act(doc, { type: "deleteBackbone", backboneId: closetPlanOf(doc).backbones[0]!.id } as PlotAction);
    const titles = riser().map((sheet) => [sheet.kind, sheet.titleBlock.drawingTitle]);
    expect(titles.some(([, title]) => title === "Campus Backbone Riser")).toBe(false);
    expect(titles.filter(([kind]) => kind !== "riser")).toEqual([]);
    {
      const { riserLayout, riserPageIndex } = await import("../src/document/riser/riser-sheets.ts");
      const his = riser().find((sheet) => sheet.titleBlock.drawingTitle === "Riser, Field House (his)")!;
      const page = riserLayout(doc as never).pages[riserPageIndex(doc as never, his)]!;
      expect(page.kind === "building" && page.bands.map((band) => band.building).sort()).toEqual(["Field House", "Ice Rink"]);
    }
  });
});

describe("S36: an old job whose riser pages shifted before this fix", () => {
  it("opens with each typed title on its own building, even when Plot's title words changed since", async () => {
    let doc = act(newProjectDocument({ name: "Hazlet" }), drop("block-vk-cd43", 3), closet("MDF", "Beers Street"), closet("IDF 1", "Middle Road"));
    const riser = () => allSheets(doc).filter((sheet) => sheet.id.startsWith("C") && sheet.kind !== "diagram");
    // The two one-closet schools share the Sheet after the campus page (riser-pages.ts sharedPage).
    const middle = riser().find((sheet) => !/Campus/.test(sheet.titleBlock.drawingTitle ?? ""))!;
    doc = act(doc, { type: "editTitleBlockField", sheetId: middle.id, edit: { field: "drawingTitle", value: "Riser, Middle Road (his)" } } as PlotAction);
    // As an older Plot saved it: the backbone gone without a sync, and its own titles in other words.
    const raw = JSON.parse(serializePlot(doc));
    raw.riser.backbones = [];
    for (const section of raw.sections) for (const sheet of section.sheets) if (sheet.generated?.recipe === "riser") sheet.generated.title = sheet.generated.title.replace(/^[^,]*Riser,/, "Old Words Riser,");
    doc = parsePlot(JSON.stringify(raw));
    const { riserLayout, riserPageIndex } = await import("../src/document/riser/riser-sheets.ts");
    const pages = riserLayout(doc as never).pages;
    const shows = (title: string) => { const sheet = riser().find((one) => one.titleBlock.drawingTitle === title)!; const page = pages[riserPageIndex(doc as never, sheet)]!; return page.kind === "building" ? page.bands.map((band) => band.building).sort().join(" + ") : "campus"; };
    expect(shows("Riser, Middle Road (his)")).toBe("Beers Street + Middle Road");
    expect(riser().every((sheet) => sheet.kind === "riser")).toBe(true);
    expect(riser()).toHaveLength(pages.length);
  });
});

describe("Mt Vernon gap 7: an analog phone link lands on the 66 block, not a switch", { timeout: 60000 }, () => {
  it("leaves it off Land all and Not landed, and names it on the riser", async () => {
    const { landAllPlans } = await import("../src/document/land-all.ts");
    const { isVoiceLink } = await import("../src/document/voice-link.ts");
    const { buildRiserModel } = await import("../src/document/riser/riser-model.ts");
    expect(isVoiceLink({ name: "DO-1-01", description: "Analog phone link to the FACP: from the IDF 66 block, RJ11 surface jack" })).toBe(true);
    expect(isVoiceLink({ name: "PH-1-01", description: "VoIP phone, RJ11 handset cord" })).toBe(false);
    let doc = act(newProjectDocument({ name: "Mt Vernon" }), closet("MDF"), drop("block-vk-cd43", 1), drop("block-vk-cd43", 2));
    const phone = doc.devices[1]!.id;
    doc = { ...doc, devices: doc.devices.map((d) => (d.id === phone ? { ...d, description: "Analog phone link to the elevator controller, RJ11 surface jack" } : d)) };
    expect(landAllPlans(doc)[0]!.count).toBe(1);
    expect(modelFindings(doc).filter((f) => f.deviceId === phone && /no far end/.test(f.text))).toEqual([]);
    expect(buildRiserModel(doc as never).groups.map((g) => g.head)).toContain("To Phone Link (Typ. of 1):");
  });

  it("takes a phone link saved on a switch port off it when the job opens", async () => {
    const { landAllPlans } = await import("../src/document/land-all.ts");
    let doc = act(newProjectDocument({ name: "Mt Vernon" }), closet("MDF"), drop("block-vk-cd43", 1), drop("block-vk-cd43", 2));
    doc = act(doc, landAllPlans(doc)[0]!.action as PlotAction);
    const [data, phone] = doc.devices.map((d) => d.id);
    const end = (one: PlotDocument, id: string) => one.cableRuns!.find((run) => run.a.kind === "device" && run.a.deviceId === id)!.b.kind;
    expect(end(doc, phone!)).toBe("port");
    doc = { ...doc, devices: doc.devices.map((d) => (d.id === phone ? { ...d, description: "Analog phone link to the FACP, 66 block" } : d)) };
    const opened = parsePlot(serializePlot(doc));
    expect(end(opened, phone!)).toBe("open");
    expect(end(opened, data!)).toBe("port");
  });
});

describe("the Closets panel on a campus (KAL-1016)", () => {
  const campus = (): PlotDocument => {
    let doc = act(newProjectDocument({ name: "Camp" }), drop("block-vk-cd43", 3), closet("MDF"), closet("IDF 1", "Gym Building"));
    doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 1 } as PlotAction);
    const second = allSheets(doc).filter((sheet) => sheet.kind === "plan")[1]!;
    return act(doc, { type: "setSheetBuilding", sheetId: second.id, building: "Gym Building" } as PlotAction, drop("block-vk-cd43", 3, second.id));
  };

  it("keeps the buildings list open while he names each plan's building", () => {
    expect(sheetsHtml(campus(), true)).not.toMatch(/<details[^>]* open/);
    campusFold.open = true;
    expect(sheetsHtml(campus(), true)).toMatch(/<details[^>]* open/);
    campusFold.open = false;
  });

  it("a building typed again takes its closet and floor rule along, and a second building's closet stays", () => {
    let doc = campus();
    const second = allSheets(doc).filter((sheet) => sheet.kind === "plan")[1]!;
    const idf = closetsOf(doc).find((item) => item.name === "IDF 1")!;
    doc = act(doc, { type: "placeClosetSpot", closetId: idf.id, sheetId: second.id } as PlotAction, { type: "setFloorRule", building: "Gym Building", buildingFloor: 1, closetId: idf.id } as PlotAction);
    doc = act(doc, { type: "setSheetBuilding", sheetId: second.id, building: "Dining Hall" } as PlotAction);
    const home = (name: string) => closetsOf(doc).find((item) => item.name === name)!.building ?? "";
    expect(home("IDF 1")).toBe("Dining Hall");
    expect(home("MDF")).toBe("");
    expect(closetPlanOf(doc).floorRules).toEqual([{ building: "Dining Hall", buildingFloor: 1, closetId: idf.id }]);
    expect(buildRiserModel(doc as unknown as RiserHost).buildings.map((item) => item.name).sort()).toEqual(["", "Dining Hall"]);
    // Cleared, it is the main building's again.
    doc = act(doc, { type: "setSheetBuilding", sheetId: second.id, building: "" } as PlotAction);
    expect(home("IDF 1")).toBe("");
  });

  it("says which building each floor is in, on the row and to a screen reader", () => {
    const doc = campus();
    const rows = floorsHtml(doc, buildRiserModel(doc as unknown as RiserHost), true);
    expect(rows).toContain('aria-label="Gym Building, 1st Floor runs to"');
    expect(rows).toContain(">Gym Building, 1st Floor</span>");
  });
});
