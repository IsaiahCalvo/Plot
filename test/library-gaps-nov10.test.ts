import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode, type Typical } from "../src/document/typicals.ts";
import { parseTypical } from "../src/document/typicals-parse.ts";
import { checkTypicalSpec } from "../src/agent/check.ts";
import { deviceSymbol, parseSymbolKey } from "../src/document/plan-symbols.ts";
import { partLicense } from "../src/document/set-schedules/bom-licenses.ts";
import { productNamedIn } from "../src/document/systems/products.ts";
import { MOUNTS } from "../src/document/typical-gen/camera-catalog.ts";
import { drawnPartClashes } from "../src/document/drawn-part-checks.ts";

/** Library gaps the Nov 10 content check of 17 rebuilt jobs found (clickup-rebuilds/audit-nov9/content-check.md, "Code faults"). */

const library = builtinTypicalsLibrary().typicals;
const byCode = (code: string): Typical => {
  const hit = library.find((typical) => typicalCode(typical) === code);
  if (!hit) throw new Error(`The library has no Typical ${code}`);
  return hit;
};
const rows = (code: string): string[] => byCode(code).parts.map((part) => `${part.maker}|${part.partNumber}${part.qty ? ` x${part.qty}` : ""}`);

describe("the library has the parts the rebuilt jobs lacked", () => {
  it("draws Kent Place's CD52-E and CH52-E on the ACC-MNT-8 pendant cap", () => {
    expect(MOUNTS["ACC-MNT-8"]).toMatchObject({ maker: "Verkada", what: "Pendant Cap Mount", role: "pendant" });
    expect(rows("N24")).toEqual(expect.arrayContaining(["Verkada|CD52-E", "Verkada|ACC-MNT-8", "Verkada|ACC-MNT-ARM-1"]));
    expect(rows("R15")).toEqual(expect.arrayContaining(["Verkada|CH52-E", "Verkada|ACC-MNT-8", "Verkada|ACC-MNT-XLARM-1"]));
    expect(byCode("R15").wiring!.parts.find((part) => part.id === "MK1")!.productId).toBe("Verkada ACC-MNT-8");
  });

  it("wires a TD52 door with its AD34 on the intercom's RS-485 port", () => {
    const a14 = byCode("A14");
    expect(rows("A14")).toEqual(expect.arrayContaining(["Verkada|TD52", "Verkada|AD34"]));
    const reader = a14.wiring!.cables.find((cable) => cable.id === "L1")!;
    expect(reader.homePart).toBe("IC");
    expect(reader.homeTerminals).toEqual({ White: "A", Green: "B", Red: "12V", Black: "GND (RS-485)" });
    // The block as the install guide prints it, pins 1 to 10.
    expect(a14.wiring!.parts.find((part) => part.id === "IC")!.terminals.slice(1).map((terminal) => terminal.text ?? terminal.name)).toEqual(["NO", "COM", "NC", "GND", "B", "A", "12V", "GND", "IN 1", "IN 2"]);
    expect(checkTypicalSpec(a14.wiring!, "A14").pass).toBe(true);
    // The intercom door takes the intercom license, as A9.
    expect(partLicense("TD52")?.part).toBe("LIC-TD-3Y-CAP");
  });

  it("puts a double door's two contacts in series on the one DPI input", () => {
    const a15 = byCode("A15");
    expect(a15.parts.find((part) => part.key === 1)).toMatchObject({ description: "Door Contact", qty: 2 });
    const wiring = a15.wiring!;
    expect(wiring.parts.filter((part) => part.kind === "doorContact").map((part) => part.leaf)).toEqual(["active", "inactive"]);
    expect(wiring.cables.find((cable) => cable.id === "L3")!.conductors.map((wire) => wire.to[0])).toEqual([{ part: "DC", terminal: "C" }, { part: "DC2", terminal: "NC" }]);
    expect(wiring.jumpers).toEqual([expect.objectContaining({ a: { part: "DC", terminal: "NC" }, b: { part: "DC2", terminal: "C" } })]);
    expect(checkTypicalSpec(wiring, "A15").pass).toBe(true);
  });

  it("knows the LENSLD2 under-desk button and draws it under a desk, not in a wall box", () => {
    const i10 = byCode("I10");
    expect(rows("I10")).toContain("Eastern DataComm|LENSLD2");
    expect(i10.wiring!.context).toMatchObject({ kind: "av", views: [{ mount: "wall", under: "desk" }] });
    expect(productNamedIn("LENSLD2")?.description).toBe("Discreet Alarm Wired Push Button (Under Desk)");
    expect(checkTypicalSpec(i10.wiring!, "I10").pass).toBe(true);
  });

  it("names the Bogen S5T a foreground speaker, in either finish", () => {
    expect(rows("V27")).toEqual(["Bogen|S5T"]);
    expect(byCode("V27").parts[0]!.description).toBe("5.25 in Foreground Speaker on Wall Bracket, 70 V");
    expect(productNamedIn("S5TW")?.model).toBe("S5T");
    expect(productNamedIn("S5TB")?.model).toBe("S5T");
    expect(checkTypicalSpec(byCode("V27").wiring!, "V27").pass).toBe(true);
  });
});

describe("the JBL Control 126WT row has its maker and part number", () => {
  it("ships split in the library", () => {
    expect(byCode("V23").parts).toEqual([{ key: 1, description: "6.5 in In-Wall Speaker, 70/100 V", maker: "JBL", partNumber: "Control 126WT", byOthers: false }]);
  });

  it("opens split in a job that copied the old row", () => {
    const old = { ...byCode("V23"), parts: [{ key: 1, description: "JBL, 6.5 in In-Wall Speaker, 70/100 V, Control 126WT", maker: "", partNumber: "", byOthers: false }] };
    expect(parseTypical(JSON.parse(JSON.stringify(old))).parts[0]).toMatchObject({ maker: "JBL", partNumber: "Control 126WT", description: "6.5 in In-Wall Speaker, 70/100 V" });
    // Any other row with no maker stays as typed.
    const typed = { ...old, parts: [{ ...old.parts[0]!, description: "Speaker, by the owner, 2 of them" }] };
    expect(parseTypical(JSON.parse(JSON.stringify(typed))).parts[0]).toMatchObject({ maker: "", partNumber: "", description: "Speaker, by the owner, 2 of them" });
  });
});

describe("the Legend names a camera by the model typed on the Device", () => {
  const p1 = byCode("P1");
  const base = applyAction({ document: applyAction({ document: createProject({ name: "Legend" }), action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 } }), action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 3, yIn: 4 } });
  const withModel = (model: string) => {
    const doc = { ...base, typicals: [p1], devices: base.devices.map((device) => ({ ...device, typical: { kind: "ref" as const, typicalId: p1.id }, fields: { ...device.fields, model } })) } as typeof base;
    const device = doc.devices[0]!;
    return parseSymbolKey(deviceSymbol(doc, device, doc.stencil.blocks.find((block) => block.id === device.blockId)!)).model;
  };

  it("prints CF81-E for a CF81-E typed on the CF83-E Typical (Kent Place)", () => {
    expect(withModel("")).toBe("CF83-E");
    expect(withModel("CF81-E")).toBe("CF81-E");
  });

  it("reads an order SKU as its model", () => {
    expect(withModel("CH52-1TBE-HW")).toBe("CH52-E");
  });
});

describe("a CH52-E takes the license Verkada sells for it today", () => {
  it("is the four-camera multisensor license, as the CH52-E datasheet lists", () => {
    expect(partLicense("CH52-E")?.part).toBe("LIC-CAM-MLT4-3Y-CAP");
  });
});

describe("a swapped-in library part clears the drawn part warning", () => {
  it("has no clash in the library Typicals themselves", () => {
    const typicals = ["N24", "R15", "A14", "A15", "I10", "V27"].map(byCode);
    const devices = typicals.map((typical) => ({ typical: { kind: "ref", typicalId: typical.id } }));
    expect(drawnPartClashes({ typicals, devices })).toEqual([]);
  });
});
