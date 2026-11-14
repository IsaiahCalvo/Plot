import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { cableTypeIdFor } from "../src/document/cable-types.ts";
import { closetsOf } from "../src/document/wall-fields/closets.ts";
import { closetGear } from "../src/document/wall-fields/gear.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";
import { pathwayDrawing, type GlyphBox } from "../src/document/pathway-scene.ts";
import { typicalGenInput } from "../src/document/typical-gen-input.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import type { Pathway } from "../src/document/pathways.ts";
import { VERKADA_ALARM_TYPICALS } from "../src/document/typical-gen/presets/verkada-alarm.ts";
import { checkCircuit } from "../src/document/circuit/check.ts";

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const drop = (blockId: string, xIn: number): PlotAction => ({ type: "dropDevice", sheetId: "B1", blockId, xIn, yIn: 5 }) as PlotAction;
const bomRows = (doc: PlotDocument) => bomSchedule(doc).groups.flatMap((group) => group.rows).map((row) => row.cells);

/** A job-made "Wireless Locks" category holding one gateway Block, as Manchester HS has. */
function gatewayJob(): PlotDocument {
  let doc = newProjectDocument({ name: "Gateways" });
  const stencil = doc.stencil;
  const wap = stencil.blocks.find((b) => b.id === "block-wap")!;
  doc = {
    ...doc,
    stencil: {
      ...stencil,
      categories: [...stencil.categories, { ...stencil.categories[0]!, id: "wireless-locks", name: "Wireless Locks" }],
      blocks: [...stencil.blocks, { ...wap, id: "block-gw", name: "GW", categoryId: "wireless-locks", figure: "gateway", defaultTypicalId: undefined }],
    },
  };
  return act(doc, drop("block-gw", 3), { type: "addCloset", closet: { buildingFloor: 1, name: "MDF", room: "120" } } as PlotAction);
}

describe("Manchester HS gaps 9, 12, 13", () => {
  it("12: a gateway in a job-made Wireless Locks category prints Access Control on the BOM", () => {
    const row = bomRows(gatewayJob()).find((cells) => cells.some((c) => /GW|gateway/i.test(c)))!;
    expect(row).toBeDefined();
    expect(row[1]).toBe("Access Control");
  });

  it("9: a lock gateway run in D3 (18/4 shielded) makes no alarm panel", () => {
    let doc = gatewayJob();
    doc = act(doc, { type: "setDeviceCable", deviceIds: [doc.devices[0]!.id], value: { kind: "list", items: [{ cableTypeId: cableTypeIdFor("D3"), count: 1 }] } } as PlotAction);
    const closets = closetsOf(doc);
    const wall = closetGear(doc, closets[0]!, closets.length, closets).wall;
    expect(wall.some((item) => item.partNumber === "BP52")).toBe(false);
  });

  it("13: TO ROOM 120 moves off a Device glyph that sits on its usual spot", () => {
    const pathway = { id: "p", kind: "homeRun", layerId: "l", points: [{ xIn: 2, yIn: 5 }, { xIn: 6, yIn: 5 }], toLabel: "Room 120" } as unknown as Pathway;
    const free = pathwayDrawing(pathway, null).labels[0]!;
    // A panel glyph right where the words would go.
    const glyph: GlyphBox = { xIn: free.xIn + 0.2, yIn: free.yIn - 0.03, widthIn: 0.3, heightIn: 0.12 };
    const moved = pathwayDrawing(pathway, null, [glyph]).labels[0]!;
    expect(moved.text).toBe("TO ROOM 120");
    expect(moved.xIn !== free.xIn || moved.yIn !== free.yIn).toBe(true);
    const below = moved.yIn - 0.1 > glyph.yIn + glyph.heightIn / 2 || moved.yIn < glyph.yIn - glyph.heightIn / 2;
    expect(below || moved.xIn > glyph.xIn + glyph.widthIn / 2).toBe(true);
  });
});

describe("River Edge 4: an existing Typical part", () => {
  const library = builtinTypicalsLibrary();
  const a6 = library.typicals.find((t) => t.id === "lib-door-a6")!;
  const kept = { ...a6, parts: a6.parts.map((p) => (p.key === 4 ? { ...p, byOthers: false, existing: true } : p)) };

  it("prints (existing) in the key and keeps its place on the elevation", () => {
    const part = typicalGenInput(kept)!.parts.find((p) => p.keyText?.includes("Electric Strike"))!;
    expect(part.keyText).toMatch(/\(existing\)$/);
    expect(part.byOthers).toBe(false);
  });

  it("is not bought on the BOM", () => {
    let doc = newProjectDocument({ name: "Existing" });
    doc = act(doc, { type: "copyLibraryTypical", typical: kept, cableTypes: library.cableTypes, id: "a6" } as PlotAction, drop("block-cr", 3));
    doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices[0]!.id], value: { kind: "ref", typicalId: "a6" } } as PlotAction);
    const descriptions = bomRows(doc).map((cells) => cells[2] ?? "");
    expect(descriptions).toContain("Door Contact");
    expect(descriptions.filter((d) => d.startsWith("Electric Strike"))).toEqual([]);
  });
});

describe("River Edge 4: an existing part the drawing does not key", () => {
  it("lists it in the key with (existing), never by others", () => {
    const a12 = builtinTypicalsLibrary().typicals.find((t) => t.id === "lib-door-a12")!;
    const kept = { ...a12, parts: a12.parts.map((p) => (p.key === 3 ? { ...p, byOthers: true, existing: true } : p)) };
    expect(typicalGenInput(kept)?.keyExtras).toEqual([{ key: 3, text: "ButterflyMX, 45-degree Angle Wall Mount, XBUT-HG003S (existing)" }]);
  });
});

describe("Mountainside 6: a double door's two contacts in series on one zone", () => {
  const spec = VERKADA_ALARM_TYPICALS.find((t) => t.code === "I9")!;

  it("runs Red through the resistor to the active leaf, on to the inactive leaf, and Black home", () => {
    const l3 = spec.cables.find((c) => c.code === "L3")!;
    expect(l3.conductors.map((c) => [c.color, c.to.map((t) => `${t.part}.${t.terminal}`).join()])).toEqual([["Red", "DPC.A"], ["Black", "DPC2.B"]]);
    expect(l3.conductors[0]!.resistor?.mode).toBe("series");
    expect(spec.jumpers).toEqual([expect.objectContaining({ a: { part: "DPC", terminal: "B" }, b: { part: "DPC2", terminal: "A" } })]);
    expect(checkCircuit(spec).problems.filter((p) => !p.excepted)).toEqual([]);
  });

  it("buys two GRI 4460A for each double door", () => {
    const library = builtinTypicalsLibrary();
    const i9 = library.typicals.find((t) => t.id === "lib-alarm-i9")!;
    expect(i9.parts.find((p) => p.partNumber === "4460A")?.qty).toBe(2);
    let doc = newProjectDocument({ name: "Pair" });
    doc = act(doc, { type: "copyLibraryTypical", typical: i9, cableTypes: library.cableTypes, id: "i9" } as PlotAction, drop("block-dpc", 3));
    doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices[0]!.id], value: { kind: "ref", typicalId: "i9" } } as PlotAction);
    // The contact is the Typical's lead part: the Devices row buys it, two per door, and Parts does not again.
    const rows = (heading: string) => bomSchedule(doc).groups.find((g) => g.heading === heading)?.rows.map((r) => r.cells) ?? [];
    expect(rows("Devices").find((cells) => cells[4] === "4460A")?.[5]).toBe("2");
    expect(rows("Parts").find((cells) => cells[4] === "4460A")).toBeUndefined();
  });
});
