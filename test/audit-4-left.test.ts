import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { devicePortView, equipmentOf } from "../src/document/links/index.ts";
import { landAllPlans } from "../src/document/land-all.ts";
import { closetsOf as wallClosetsOf } from "../src/document/wall-fields/closets.ts";
import { closetGear } from "../src/document/wall-fields/gear.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";
import { verkadaModelHint } from "../src/document/model-hint.ts";
import { deviceLinksSection } from "../src/sheet/typical-fields.ts";

/** The two items DECISIONS-AUDIT-4.md left open: one name for a switch, and the CD53 Model hint. */

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const drop = (blockId: string, xIn: number): PlotAction => ({ type: "dropDevice", sheetId: "B1", blockId, xIn, yIn: 5 }) as PlotAction;
const port = (doc: PlotDocument, name: string) => devicePortView(doc, doc.devices.find((device) => device.name === name)!.id);
const bomCells = (doc: PlotDocument): string[] => bomSchedule(doc).groups.flatMap((group) => group.rows).flatMap((row) => row.cells);
const rackSwitches = (doc: PlotDocument): string[] => {
  const closets = wallClosetsOf(doc);
  return (closetGear(doc, closets[0]!, closets.length, closets).rack?.items ?? []).filter((item) => item.kind === "networkSwitch").map((item) => item.tag);
};

/** Land all made SW-MDF; then he puts a Switch Device in the MDF. */
function landedThenSwitch(): PlotDocument {
  let doc = act(newProjectDocument({ name: "One Switch" }), drop("block-vk-cd43", 3), drop("block-vk-cd43", 4), drop("block-wap", 5), { type: "addCloset", closet: { buildingFloor: 1, name: "MDF", room: "120" } } as PlotAction);
  doc = act(doc, landAllPlans(doc)[0]!.action as PlotAction);
  expect(port(doc, "C-1-01").switch).toBe("SW-MDF");
  return act(doc, drop("block-sw", 9));
}

describe("audit 4 left: a switch has one name on every page", () => {
  it("Land all's SW-MDF takes the tag of the Switch Device placed in its closet", () => {
    const doc = landedThenSwitch();
    const switches = equipmentOf(doc).filter((item) => item.kind === "switch");
    expect(switches.map((item) => item.name)).toEqual(["SW-1-01"]);
    expect(switches[0]!.deviceId).toBe(doc.devices.find((device) => device.name === "SW-1-01")!.id);
    expect([port(doc, "C-1-01"), port(doc, "C-1-02"), port(doc, "WAP-1-01")].map((view) => `${view.switch} ${view.switchPort}`)).toEqual(["SW-1-01 1", "SW-1-01 2", "SW-1-01 3"]);
    expect(rackSwitches(doc)).toEqual(["SW-1-01"]);
    const cells = bomCells(doc).join("\n");
    expect(cells).not.toContain("SW-MDF");
    // The closet's switch is by others, so the parts list's switch row says so, as G02 and the riser do.
    expect(cells).toContain("Switches (by others)");
  });

  it("a retag of the Switch Device carries to the Patching Schedule", () => {
    let doc = landedThenSwitch();
    const id = doc.devices.find((device) => device.name === "SW-1-01")!.id;
    doc = act(doc, { type: "editScheduleField", deviceId: id, field: "tag", value: "SW-MDF-A" } as PlotAction);
    expect(port(doc, "C-1-02").switch).toBe("SW-MDF-A");
  });

  it("an old job saved with both names opens with one", () => {
    const doc = landedThenSwitch();
    const raw = JSON.parse(serializePlot(doc));
    raw.equipment = raw.equipment.map((item: { kind: string; deviceId?: string; name: string }) => (item.kind === "switch" ? { ...item, deviceId: undefined, name: "SW-MDF" } : item));
    const back = parsePlot(JSON.stringify(raw));
    expect(equipmentOf(back).filter((item) => item.kind === "switch").map((item) => item.name)).toEqual(["SW-1-01"]);
    expect(port(back, "C-1-01").switch).toBe("SW-1-01");
  });

  it("a switch Land all makes with no Switch Device keeps its closet name", () => {
    let doc = act(newProjectDocument({ name: "No Device" }), drop("block-vk-cd43", 3), { type: "addCloset", closet: { buildingFloor: 1, name: "MDF", room: "120" } } as PlotAction);
    doc = act(doc, landAllPlans(doc)[0]!.action as PlotAction, drop("block-wap", 6));
    expect(equipmentOf(doc).map((item) => item.name)).toEqual(["SW-MDF"]);
    expect(port(doc, "WAP-1-01").switch).toBe("SW-MDF");
  });

  it("the Sample School names each switch by its plan tag on the riser, G02, the Patching Schedule and the parts list", async () => {
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    const tags = new Set(doc.devices.filter((device) => device.blockId === "block-sw").map((device) => device.name));
    expect([...tags].sort()).toEqual(["SW-1-01", "SW-1-02"]);
    const switches = equipmentOf(doc).filter((item) => item.kind === "switch");
    expect(switches.every((item) => item.deviceId && tags.has(item.name))).toBe(true);
    const used = new Set(doc.devices.map((device) => device.patch.switch).filter(Boolean));
    expect([...used].every((name) => tags.has(name))).toBe(true);
    expect(bomCells(doc).join("\n")).not.toMatch(/SW-MDF|SW-IDF/);
  }, 60_000);
});

describe("audit 4 left: a Verkada model typed on the stock camera", () => {
  const withModel = (model: string): PlotDocument => {
    const doc = act(newProjectDocument({ name: "Model" }), drop("block-c", 3));
    return act(doc, { type: "editScheduleField", deviceId: doc.devices[0]!.id, field: "model", value: model } as PlotAction);
  };

  it("keeps the Block's Typical and says which Block has the CD53's own", () => {
    const doc = withModel("CD53");
    const camera = doc.devices[0]!;
    expect(verkadaModelHint(doc, camera)).toBe("Use the Verkada CD53 Block to give this camera its own Typical, N14.");
    expect(deviceLinksSection(doc, camera)).toContain("Use the Verkada CD53 Block");
    // Plot does not switch the Typical on its own.
    const link = camera.typical;
    expect(link?.kind === "ref" ? link.typicalId : "").not.toMatch(/n14/);
  });

  it("says nothing for another model, a blank model, or the CD53 Block itself", () => {
    expect(verkadaModelHint(withModel("P3265-LV"), withModel("P3265-LV").devices[0]!)).toBeNull();
    expect(verkadaModelHint(withModel(""), withModel("").devices[0]!)).toBeNull();
    const own = act(newProjectDocument({ name: "Own" }), drop("block-vk-cd53", 3));
    const set = act(own, { type: "editScheduleField", deviceId: own.devices[0]!.id, field: "model", value: "CD53" } as PlotAction);
    expect(verkadaModelHint(set, set.devices[0]!)).toBeNull();
  });
});
