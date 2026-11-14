import { describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { checkTypicalSpec } from "../src/agent/check.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { alarmChecks, intrusionPoints } from "../src/document/systems/intrusion-points.ts";
import { landAllPlans } from "../src/document/land-all.ts";
import { devicePortView } from "../src/document/links/index.ts";

/**
 * Verkada's wireless alarm (Clifton Blue Academy, hub job 35, gaps 6 and 7): a BP32 panel on PoE+ (Type I12),
 * a BK22 keypad on its own CAT6 (I13), battery QC11-W door sensors (I11) on a WDS Block. The sensors pair with
 * a VLink hub (the BP32, a PoE keypad or a WH52), not a zone; the PoE keypad joins over the network, not a port.
 */

const library = builtinTypicalsLibrary();
const lib = (code: string) => library.typicals.find((t) => typicalCode(t) === code)!;

function job(): PlotDocument {
  let doc = newProjectDocument({ name: "Clifton" });
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  const drop = (blockId: string, xIn: number) => (doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId, xIn, yIn: 5 } }));
  drop("block-bp", 3);
  drop("block-kp", 4);
  drop("block-wds", 5);
  drop("block-wds", 9);
  const id = (tag: string) => doc.devices.find((d) => d.name === tag)!.id;
  doc = applyAction({ document: doc, action: { type: "copyLibraryTypical", typical: lib("I12"), cableTypes: library.cableTypes, deviceIds: [id("BP-1-01")] } });
  doc = applyAction({ document: doc, action: { type: "copyLibraryTypical", typical: lib("I13"), cableTypes: library.cableTypes, deviceIds: [id("KP-1-01")] } });
  return doc;
}

describe("wireless alarm Typicals", () => {
  it.each(["I11", "I12", "I13"])("%s is in the library and passes the spec check", (code) => {
    const typical = lib(code);
    expect(typical).toBeDefined();
    expect(checkTypicalSpec(typical.wiring!, code).pass).toBe(true);
  });

  it("buys the estimate's parts", () => {
    const rows = (code: string) => lib(code).parts.map((p) => `${p.maker}|${p.partNumber}`);
    expect(rows("I11")).toContain("Verkada|QC11-W-HW");
    expect(rows("I12")).toContain("Verkada|BP32-HW-NA");
    expect(rows("I13")).toContain("Verkada|BK22-HW");
  });
});

describe("wireless alarm job", () => {
  it("gives the WDS Block its tag and Type I11", () => {
    const doc = job();
    expect(doc.devices.map((d) => d.name)).toEqual(["BP-1-01", "KP-1-01", "WDS-1-01", "WDS-1-02"]);
    expect(intrusionPoints(doc).find((p) => p.device.name === "WDS-1-01")!.role).toBe("wds");
  });

  it("pairs each sensor with its nearest VLink hub, and keeps the PoE keypad off the RS-485 ports", () => {
    const doc = job();
    const at = (tag: string) => intrusionPoints(doc).find((p) => p.device.name === tag)!;
    expect([at("WDS-1-01").board, at("WDS-1-01").input, at("WDS-1-01").zone]).toEqual(["KP-1-01", "Wireless", 0]);
    expect([at("KP-1-01").input, at("KP-1-01").from]).toEqual(["Network", null]);
    expect(alarmChecks(doc)).toEqual([]);
  });

  it("schedules the sensors as wireless and the keypad on the network", () => {
    const table = setScheduleOf(job(), "intrusion")!;
    const group = (words: string) => table.groups.find((g) => g.heading.includes(words));
    const wireless = group("Wireless Devices (Door Sensors)")!;
    expect(wireless.rows.map((r) => [r.cells[1], r.cells[2], r.cells[5]])).toEqual([
      ["WDS-1-01", "WDS", "KP-1-01, wireless (auto)"],
      ["WDS-1-02", "WDS", "KP-1-01, wireless (auto)"],
    ]);
    const heads = group("Alarm Panels and Network Devices")!;
    expect(heads.rows.map((r) => [r.cells[1], r.cells[5]])).toEqual([["BP-1-01", "Network (WAN)"], ["KP-1-01", "Network (PoE)"]]);
    expect(table.groups.some((g) => g.heading.startsWith("Zones") || g.heading.startsWith("RS-485"))).toBe(false);
  });

  it("says no hub when a sensor has none", () => {
    let doc = newProjectDocument({ name: "Lone" });
    const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId: "block-wds", xIn: 3, yIn: 3 } });
    expect(alarmChecks(doc).map((f) => f.text).join(" ")).toContain("No wireless hub: WDS-1-01 pairs with nothing");
  });
});

describe("TD33 intercom door with a maglock (Type A16)", () => {
  it("is in the library, buys the estimate's door parts and passes the spec check", () => {
    const a16 = lib("A16");
    expect(a16.parts.map((p) => `${p.maker}|${p.partNumber}`)).toEqual(
      expect.arrayContaining(["Verkada|TD33-HW", "GRI|4460A", "Schlage|M420P", "Schlage|SCAN 2B", "Schlage|623-RD-EX-SF626"]),
    );
    expect(checkTypicalSpec(a16.wiring!, "A16").pass).toBe(true);
  });
});

describe("a BP32 and a PoE keypad on the closet switch", () => {
  it("lands their CAT6 with Land all, and a later one by itself", async () => {
    let doc = applyAction({ document: job(), action: { type: "addCloset", closet: { buildingFloor: 1, name: "MDF", room: "120" } } as never });
    const plan = landAllPlans(doc)[0];
    expect(plan?.count).toBe(2);
    doc = applyAction({ document: doc, action: plan!.action as never });
    const port = (tag: string) => devicePortView(doc, doc.devices.find((d) => d.name === tag)!.id);
    expect([port("BP-1-01").switchPort, port("KP-1-01").switchPort]).toEqual(["1", "2"]);
    expect(port("WDS-1-01").switch).toBe("");
    // A second PoE keypad placed later lands on the next port by itself, as a WH52 does.
    const sheetId = doc.sections.find((x) => x.letter === "B")!.sheets[0]!.id;
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId: "block-kp", xIn: 12, yIn: 5 } });
    const i13 = doc.typicals.find((t) => t.parts.some((p) => /PoE/.test(p.description)))!;
    doc = applyAction({ document: doc, action: { type: "setDeviceTypical", deviceIds: [doc.devices.find((d) => d.name === "KP-1-02")!.id], value: { kind: "ref", typicalId: i13.id } } });
    expect(port("KP-1-02").switchPort).toBe("3");
  });
});

describe("St John's maglock doors (Types A17, A18)", () => {
  it("are in the library, buy the job's door parts and pass the spec check", () => {
    const a17 = lib("A17");
    expect(a17.parts.map((p) => `${p.maker}|${p.partNumber}`)).toEqual(expect.arrayContaining(["Verkada|TD53", "Securitron|MG600DT", "Bosch|DS161"]));
    expect(checkTypicalSpec(a17.wiring!, "A17").pass).toBe(true);
    const a18 = lib("A18");
    expect(a18.parts.map((p) => `${p.maker}|${p.partNumber}`)).toEqual(expect.arrayContaining(["Verkada|AD34", "Securitron|MG600DT"]));
    expect(a18.parts.some((p) => /motion/i.test(p.description))).toBe(false);
    expect(checkTypicalSpec(a18.wiring!, "A18").pass).toBe(true);
  });
});

describe("Wired panic button on an AX11 input (Type I14)", () => {
  it("is in the library, buys no AX11 per button, and passes the spec check", () => {
    const i14 = lib("I14");
    expect(i14.parts.some((p) => p.partNumber.includes("AX11"))).toBe(false);
    expect(i14.parts.find((p) => /panic/i.test(p.description))?.byOthers).toBe(true);
    expect(checkTypicalSpec(i14.wiring!, "I14").pass).toBe(true);
  });
});
