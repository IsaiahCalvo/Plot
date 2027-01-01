// Panels keep to their own closet, and one press places the ones the doors still need (KAL-1008).
import { describe, expect, it } from "vitest";
import type { PlotAction, PlotDocument } from "../src/document/index.ts";
import { closetSpotsOf, closetTagPoint } from "../src/document/links/types.ts";
import { homeClosetOf } from "../src/document/links/closets.ts";
import { parsePlot, serializePlot } from "../src/document/model.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { panelNeeds } from "../src/document/panel-layout/place-panels.ts";
import { deviceBox } from "../src/document/shapes.ts";
import { panelSection } from "../src/sheet/panel-fields.ts";
import { withoutCommands } from "../src/sheet/print-ui.ts";
import { devicesLandedOn, landedOnWords } from "../src/document/landed-on.ts";
import { act, schoolJob, withClosets } from "./riser-helpers.ts";

const step = (doc: PlotDocument, action: unknown): PlotDocument => act(doc, action as PlotAction);

/** `first` doors on Floor 1 by MDF and `second` on Floor 2 by IDF 1, each closet tagged on its plan. */
function building(first: number, second: number, model?: string): PlotDocument {
  let doc = withClosets(schoolJob(2, { cameras: 0, doors: 0 }), [{ id: "mdf", name: "MDF", floor: 1 }, { id: "idf", name: "IDF 1", floor: 2 }]);
  for (let n = 0; n < first; n += 1) doc = step(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-d", xIn: 2 + (n % 14) * 1.5, yIn: 6 + Math.floor(n / 14) * 2 });
  for (let n = 0; n < second; n += 1) doc = step(doc, { type: "dropDevice", sheetId: "B2", blockId: "block-d", xIn: 2 + (n % 14) * 1.5, yIn: 6 + Math.floor(n / 14) * 2 });
  doc = step(doc, { type: "placeClosetSpot", closetId: "mdf", sheetId: "B1", at: { xIn: 12, yIn: 12 } });
  doc = step(doc, { type: "placeClosetSpot", closetId: "idf", sheetId: "B2", at: { xIn: 12, yIn: 12 } });
  return model ? withModel(drop(doc, "B1", 13, 13), "ACP-1-01", model) : doc;
}
const drop = (doc: PlotDocument, sheetId: string, xIn: number, yIn: number) => step(doc, { type: "dropDevice", sheetId, blockId: "block-acp", xIn, yIn });
const acps = (doc: PlotDocument) => doc.devices.filter((device) => device.blockId === "block-acp");
/** "ACP-1-01 in MDF: 9" for each panel. */
const lands = (doc: PlotDocument) => panelJob(doc as never).builds.map((build) => `${build.panel.tag} in ${homeClosetOf(doc as never, build.panel.device)?.closet.name}: ${build.landings.filter((one) => one.board).length}`);
const findings = (doc: PlotDocument) => panelJob(doc as never).findings.map((one) => one.text).join("\n");
const withModel = (doc: PlotDocument, tag: string, model: string) => step(doc, { type: "editScheduleField", deviceId: doc.devices.find((one) => one.name === tag)!.id, field: "model", value: model });

describe("a panel takes its own closet's doors", () => {
  it("leaves the other floor's doors alone, whichever closet got its panel first", () => {
    expect(lands(drop(building(9, 3), "B1", 13, 13))).toEqual(["ACP-1-01 in MDF: 9"]);
    expect(lands(drop(building(9, 3), "B2", 13, 13))).toEqual(["ACP-2-01 in IDF 1: 3"]);
  });

  it("says which closet has doors and no panel, and how to fix it", () => {
    const text = findings(drop(building(9, 3), "B1", 13, 13));
    expect(text).toMatch(/No panel: 3 doors \(.*\) run to IDF 1, which has no access panel\./);
    expect(text).toContain('plot panel place <job> "IDF 1"');
    expect(text).toContain("plot panel set <job> ACP-1-01 --doors any");
  });

  it("takes every closet's doors once he says so, and back again", () => {
    const one = drop(building(9, 3), "B1", 13, 13);
    const id = acps(one)[0]!.id;
    const any = step(one, { type: "setPanelDoors", deviceId: id, from: "any" });
    expect(lands(any)).toEqual(["ACP-1-01 in MDF: 12"]);
    expect(findings(any)).not.toContain("No panel:");
    expect(lands(step(any, { type: "setPanelDoors", deviceId: id, from: "closet" }))).toEqual(["ACP-1-01 in MDF: 9"]);
    expect(panelSection(any, acps(any)[0]!)).toMatch(/<option value="any" selected>Every closet/);
    expect(panelSection(one, acps(one)[0]!)).toMatch(/<option value="closet" selected>Its closet/);
  });

  it("keeps an older job's panels as they were: they take any door", () => {
    const now = drop(building(9, 3), "B1", 13, 13);
    const older = parsePlot(serializePlot(now).replace(/\s*"closetDoors": true,?/g, "").replace(/,(\s*})/g, "$1"));
    expect(acps(older)[0]!.closetDoors).toBeUndefined();
    expect(lands(older)).toEqual(["ACP-1-01 in MDF: 12"]);
    // A job saved now keeps the rule through a save.
    expect(lands(parsePlot(serializePlot(now)))).toEqual(["ACP-1-01 in MDF: 9"]);
  });

  it("lands every door on the one panel of a job with one closet or none", () => {
    const plain = (doc: PlotDocument) => panelJob(drop(doc, "B1", 13, 13) as never).builds[0]!.landings.length;
    expect(plain(schoolJob(2, { cameras: 0, doors: 3 }))).toBe(6);
    expect(plain(withClosets(schoolJob(2, { cameras: 0, doors: 3 }), [{ id: "mdf", name: "MDF", floor: 1 }]))).toBe(6);
  });
});

describe("one press places the panels", () => {
  it("puts one in each closet beside its tag, on no other Block, and gives every door a port", () => {
    for (const [first, second] of [[9, 3], [16, 3]] as const) {
      const doc = step(building(first, second), { type: "placePanels" });
      expect(lands(doc)).toEqual([`ACP-1-01 in MDF: ${first}`, `ACP-2-01 in IDF 1: ${second}`]);
      expect(panelNeeds(doc as never)).toEqual([]);
      for (const panel of acps(doc)) {
        if (panel.placement.kind !== "placed") throw new Error(`${panel.name} is not on a plan`);
        const box = deviceBox(panel.placement);
        const near = doc.devices.filter((one) => one.id !== panel.id && one.placement.kind === "placed" && one.placement.sheetId === (panel.placement as { sheetId: string }).sheetId);
        for (const one of near) {
          const other = deviceBox(one.placement as never);
          expect(box.xIn < other.xIn + other.widthIn && other.xIn < box.xIn + box.widthIn && box.yIn < other.yIn + other.heightIn && other.yIn < box.yIn + box.heightIn).toBe(false);
        }
        const sheet = doc.sections.flatMap((section) => section.sheets).find((one) => one.id === (panel.placement as { sheetId: string }).sheetId)!;
        const tag = (doc.closets ?? []).flatMap((closet) => closetSpotsOf(closet)).filter((one) => one.sheetId === sheet.id).map((one) => closetTagPoint(sheet.shapes.find((shape) => shape.id === one.shapeId)))[0]!;
        expect(Math.hypot(panel.placement.xIn - tag.xIn, panel.placement.yIn - tag.yIn)).toBeLessThan(3);
      }
    }
  });

  it("does one closet when he names it, and only the closets still short when he has some", () => {
    const idf = step(building(9, 3), { type: "placePanels", closetId: "idf" });
    expect(lands(idf)).toEqual(["ACP-2-01 in IDF 1: 3"]);
    expect(lands(step(idf, { type: "placePanels" }))).toEqual(["ACP-1-01 in MDF: 9", "ACP-2-01 in IDF 1: 3"]);
  });

  it("adds the next panel beside a full one, and the full one keeps its doors", () => {
    const full = building(9, 3, "AC43");
    expect(lands(full)).toEqual(["ACP-1-01 in MDF: 4"]);
    expect(panelNeeds(full as never).map((need) => [need.closet.name, need.doors.length, need.full?.tag])).toEqual([["MDF", 5, "ACP-1-01"], ["IDF 1", 3, undefined]]);
    const doc = step(full, { type: "placePanels" });
    expect(lands(doc).sort()).toEqual(["ACP-1-01 in MDF: 4", "ACP-1-02 in MDF: 5", "ACP-2-01 in IDF 1: 3"]);
    expect(findings(doc)).not.toMatch(/No port|No panel/);
  });

  it("hangs the panels of a Mercury job off the main closet's controller, and a full enclosure gets another", () => {
    const mercury = withModel(drop(building(20, 3), "B1", 13, 13), "ACP-1-01", "LP1502");
    expect(panelNeeds(mercury as never)[0]).toMatchObject({ closet: { name: "MDF" }, full: { tag: "ACP-1-01" } });
    const doc = step(mercury, { type: "placePanels" });
    expect(panelNeeds(doc as never)).toEqual([]);
    expect(findings(doc)).not.toMatch(/No port|No panel|Too many boards/);
    expect(lands(doc).map((one) => Number(one.split(": ")[1])).reduce((a, b) => a + b, 0)).toBe(23);
  });

  it("leaves the panel in Unplaced when its closet is on no plan", () => {
    let doc = withClosets(schoolJob(2, { cameras: 0, doors: 3 }), [{ id: "mdf", name: "MDF", floor: 1 }, { id: "idf", name: "IDF 1", floor: 2 }]);
    doc = step(doc, { type: "placePanels" });
    expect(acps(doc).map((one) => one.placement.kind)).toEqual(["unplaced", "unplaced"]);
    expect(lands(doc)).toEqual(["ACP-1-01 in MDF: 3", "ACP-2-01 in IDF 1: 3"]);
  });

  it("says so when there is nothing to place, and changes nothing", () => {
    const done = step(building(3, 3), { type: "placePanels" });
    expect(() => step(done, { type: "placePanels" })).toThrow(/No door is waiting for a panel/);
    expect(() => step(done, { type: "placePanels", closetId: "idf" })).toThrow(/No door in IDF 1 is waiting/);
    expect(() => step(schoolJob(1, { cameras: 0, doors: 2 }), { type: "placePanels" })).toThrow(/Add a closet first/);
  });

  it("leaves a door he named to a panel on that panel", () => {
    let doc = drop(building(9, 3), "B1", 13, 13);
    const door = doc.devices.find((one) => one.blockId === "block-d" && one.buildingFloor === 2)!;
    doc = step(doc, { type: "editScheduleField", deviceId: door.id, field: "panel", value: "ACP-1-01" });
    expect(lands(step(doc, { type: "placePanels" })).sort()).toEqual(["ACP-1-01 in MDF: 10", "ACP-2-01 in IDF 1: 2"]);
  });

  it("says in the delete box which doors move and which wait, as the delete does it", () => {
    const words = (doc: PlotDocument, tag: string) => landedOnWords(devicesLandedOn(doc as never, [acps(doc).find((one) => one.name === tag)!.id]), false);
    const own = step(building(9, 3), { type: "placePanels" });
    expect(words(own, "ACP-2-01")).toMatch(/Their cables wait to land again\.$/);
    const open = step(own, { type: "setPanelDoors", deviceId: acps(own).find((one) => one.name === "ACP-1-01")!.id, from: "any" });
    expect(words(open, "ACP-2-01")).toMatch(/Plot moves them to another panel\.$/);
  });

  it("leaves the typed commands out of the Issue window", () => {
    const text = withoutCommands(findings(drop(building(9, 3), "B1", 13, 13)));
    expect(text).toMatch(/Drop an ACP there, or let ACP-1-01 take every closet's doors\.$/);
    expect(withoutCommands('Drop it (plot panel place <job> "IDF (north)").')).toBe("Drop it.");
  });
});
