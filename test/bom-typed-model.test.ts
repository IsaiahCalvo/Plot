import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";

/** ClickUp rebuilds (Davion): a CD43 camera typed CD43-E printed CD43-E on the Camera Schedule but CD43 on the Bill of Materials. */

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const drop = (blockId: string, xIn: number): PlotAction => ({ type: "dropDevice", sheetId: "B1", blockId, xIn, yIn: 5 }) as PlotAction;
const model = (doc: PlotDocument, index: number, value: string): PlotDocument => act(doc, { type: "editScheduleField", deviceId: doc.devices[index]!.id, field: "model", value } as PlotAction);
const rows = (doc: PlotDocument, heading: string) => bomSchedule(doc).groups.find((group) => group.heading === heading)!.rows.map((row) => row.cells);

describe("Bill of Materials with a Model typed on a Device", () => {
  const three = (): PlotDocument => act(newProjectDocument({ name: "Typed" }), drop("block-c", 3), drop("block-c", 5), drop("block-c", 7));

  it("buys the typed model for that Device and the Typical's part for the rest", () => {
    const plain = three();
    const camera = rows(plain, "Blocks").find((cells) => cells[5] === "3")!;
    const own = camera[4]!;
    const doc = model(plain, 0, "P3268-LVE");
    const devices = rows(doc, "Blocks").filter((cells) => cells[0] === camera[0]);
    expect(devices.map((cells) => [cells[4], cells[5]]).sort()).toEqual([[own, "2"], ["P3268-LVE", "1"]].sort());
    const parts = rows(doc, "Parts").filter((cells) => cells[4] === own || cells[4] === "P3268-LVE");
    // Bought once, on the Devices rows: Parts does not list the camera again (Greenwich PD gap 2).
    expect(parts).toEqual([]);
  });

  it("keeps one row when the typed model is the Typical's own part number", () => {
    const plain = three();
    const own = rows(plain, "Blocks").find((cells) => cells[5] === "3")![4]!;
    const doc = model(plain, 1, own.toLowerCase());
    expect(rows(doc, "Blocks").filter((cells) => cells[4] === own).map((cells) => cells[5])).toEqual(["3"]);
  });
});

describe("Bill of Materials typed Model, the rows it never takes (Camden, Somerset)", () => {
  it("keeps the part's fuller SKU when the typed Model is its short name", () => {
    let doc = act(newProjectDocument({ name: "Sku" }), drop("block-vk-cd63", 3));
    const link = doc.devices[0]!.typical;
    const typical = doc.typicals.find((t) => link?.kind === "ref" && t.id === link.typicalId)!;
    const parts = typical.parts.map((p) => (p.partNumber === "CD63" ? { ...p, partNumber: "CD63-512E-HW" } : p));
    doc = act(doc, { type: "editTypical", typicalId: typical.id, patch: { parts } } as PlotAction);
    doc = model(doc, 0, "CD63-E");
    expect(rows(doc, "Blocks").map((cells) => cells[4])).toContain("CD63-512E-HW");
    expect(rows(doc, "Parts").map((cells) => cells[4])).not.toContain("CD63-E");
  });

  it("never puts a typed Model on a door's door contact", () => {
    let doc = act(newProjectDocument({ name: "Door" }), drop("block-cr", 3));
    const before = rows(doc, "Parts").map((cells) => cells[4]);
    doc = model(doc, 0, "TD53");
    expect(rows(doc, "Parts").map((cells) => cells[4])).toEqual(before);
  });
});

describe("Bill of Materials typed Model on paging and readers (Nov 9 audit: Kent Place, Cape May PD)", () => {
  it("buys a speaker's and an amplifier's typed model, even one that shares the maker prefix (NQ-GA40P3 vs NQ-A4060-G2)", () => {
    let doc = act(newProjectDocument({ name: "Paging" }), drop("block-spk", 3), drop("block-spk", 5), drop("block-amp", 7));
    doc = model(doc, 0, "CSD2X2VRU");
    doc = model(doc, 2, "NQ-GA40P3");
    const parts = rows(doc, "Blocks").map((cells) => cells[4]);
    expect(parts).toContain("CSD2X2VRU");
    expect(parts).toContain("NQ-GA40P3");
  });

  it("buys a door's typed reader model (AD64), but never an intercom model typed on a door", () => {
    const base = act(newProjectDocument({ name: "Doors" }), drop("block-cr", 3), drop("block-cr", 5));
    const reader = model(base, 0, "AD64");
    expect(rows(reader, "Blocks").map((cells) => cells[4])).toContain("AD64");
    const intercom = model(base, 0, "TD53");
    expect([...rows(intercom, "Blocks"), ...rows(intercom, "Parts")].map((cells) => cells[4])).not.toContain("TD53");
  });
});

it("keeps the third Typical part keyed to the drawing after deleting the second", () => {
  let doc = act(newProjectDocument({ name: "Door" }), drop("block-vk-cd63", 3));
  const link = doc.devices[0]!.typical;
  const typical = doc.typicals.find((one) => link?.kind === "ref" && one.id === link.typicalId)!;
  const part = typical.parts[0]!;
  const lock = { ...part, key: 3, description: "Lock", maker: "Lock maker", partNumber: "Lock model" };
  doc = act(doc, { type: "editTypical", typicalId: typical.id, patch: { parts: [{ ...part, key: 1 }, { ...part, key: 2 }, lock] } });
  const before = doc.typicals.find((one) => one.id === typical.id)!;
  doc = act(doc, { type: "editTypical", typicalId: typical.id, patch: { parts: before.parts.filter((row) => row.key !== 2) } });
  const saved = parsePlot(serializePlot(doc)).typicals.find((one) => one.id === typical.id)!;
  expect(saved.parts.map((row) => row.key)).toEqual([1, 3]);
  expect(saved.parts[1]).toMatchObject(lock);
});
