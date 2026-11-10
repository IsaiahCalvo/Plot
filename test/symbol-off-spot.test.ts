import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { encodeUnderlayBytes } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { spotPlacement } from "../src/document/device.ts";
import { deviceList } from "../src/agent/describe.ts";
import { allSheets } from "../src/document/sheet.ts";
import { cableSchedule } from "../src/document/set-schedules/cable.ts";
import { closetsOf } from "../src/document/links/types.ts";
import { makePng } from "./underlay-fixtures.ts";

// Hazlet B02 (look pass 12): eleven speaker symbols sat on room names, and the only way to clear a name was to
// move the Device. A symbol can now sit off its Device's real spot, as an AutoCAD block's attribute sits apart
// from its insertion point: the spot stays, with a dot and a leader, and everything measured reads from it.
const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const spotOf = (doc: PlotDocument) => {
  const spot = spotPlacement(doc.devices[0]!);
  if (spot.kind !== "placed") throw new Error("not placed");
  return spot;
};
const b1 = (doc: PlotDocument) => allSheets(doc).find((sheet) => sheet.id === "B1")!;
const placed = (doc: PlotDocument) => {
  const place = doc.devices[0]!.placement;
  if (place.kind !== "placed") throw new Error("not placed");
  return place;
};

function job(): PlotDocument {
  let doc = act(newProjectDocument({ name: "Hazlet" }), { type: "placeUnderlay", sheetId: "B1", fileName: "plan.png", mimeType: "image/png", bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })), sourceWidth: 48, sourceHeight: 32 } as PlotAction);
  const p = b1(doc).viewport.underlay!.placement;
  doc = act(doc, { type: "calibrateDrawingScale", sheetId: "B1", a: { xIn: p.xIn, yIn: p.yIn }, b: { xIn: p.xIn + p.widthIn, yIn: p.yIn }, length: "200'", apply: { kind: "thisPage" } } as PlotAction, { type: "addCloset", closet: { buildingFloor: 1, name: "MDF" } } as PlotAction);
  doc = act(doc, { type: "placeClosetSpot", closetId: closetsOf(doc)[0]!.id, sheetId: "B1", at: { xIn: 4, yIn: 4 } } as PlotAction);
  const camera = doc.stencil.blocks.find((block) => block.figure === "camera")!;
  return act(doc, { type: "dropDevice", sheetId: "B1", blockId: camera.id, xIn: 12, yIn: 9 } as PlotAction);
}
const lengths = (doc: PlotDocument) => {
  const table = cableSchedule(doc as never);
  const at = table.columns.findIndex((column) => column.key === "length");
  return table.groups.flatMap((group) => group.rows.map((row) => row.cells[at] ?? ""));
};
const off = (doc: PlotDocument, more: object): PlotAction => ({ type: "offsetDeviceSymbol", sheetId: "B1", deviceIds: [doc.devices[0]!.id], ...more }) as PlotAction;

describe("a symbol moved off its Device's real spot", () => {
  it("moves the symbol, keeps the spot, and measures from the spot", () => {
    let doc = job();
    const was = placed(doc);
    const before = lengths(doc);
    expect(before.some((cell) => /ft$/.test(cell))).toBe(true);
    doc = act(doc, off(doc, { by: { dxIn: 0.6, dyIn: -0.4 } }));
    expect(placed(doc).xIn).toBeCloseTo(was.xIn + 0.6, 6);
    expect(placed(doc).yIn).toBeCloseTo(was.yIn - 0.4, 6);
    const spot = spotOf(doc);
    expect(spot.xIn).toBeCloseTo(was.xIn, 6);
    expect(spot.yIn).toBeCloseTo(was.yIn, 6);
    expect(lengths(doc)).toEqual(before);
    // A list names the real spot as "at" and the symbol's place beside it.
    const listed = deviceList(doc)[0]! as { at: number[]; symbolAt?: number[] };
    expect(listed.at[0]).toBeCloseTo(was.xIn, 2);
    expect(listed.symbolAt?.[0]).toBeCloseTo(was.xIn + 0.6, 2);
    expect((deviceList(job())[0]! as { symbolAt?: number[] }).symbolAt).toBeUndefined();
    // A plain move of the Device takes its spot along.
    const moved = act(doc, { type: "moveDevices", sheetId: "B1", deviceIds: [doc.devices[0]!.id], dxIn: 1, dyIn: 0 } as PlotAction);
    expect(spotOf(moved).xIn).toBeCloseTo(was.xIn + 1, 6);
    // Saved and opened; a second nudge adds up; back puts the symbol on the spot.
    doc = parsePlot(serializePlot(doc));
    expect(doc.devices[0]!.spotAt).toEqual({ dxIn: -0.6, dyIn: 0.4 });
    doc = act(doc, off(doc, { by: { dxIn: 0.1, dyIn: 0 } }));
    expect(spotOf(doc).xIn).toBeCloseTo(was.xIn, 6);
    doc = act(doc, off(doc, { reset: true }));
    expect(doc.devices[0]!.spotAt).toBeUndefined();
    expect(placed(doc).xIn).toBeCloseTo(was.xIn, 6);
    expect(placed(doc).yIn).toBeCloseTo(was.yIn, 6);
  });

  it("keeps the symbol within reach of its spot", () => {
    const doc = job();
    expect(() => act(doc, off(doc, { by: { dxIn: 9, dyIn: 0 } }))).toThrow(/within 6 in/);
  });

  it("scales the offset with the plan, so the spot stays on its room", () => {
    let doc = job();
    doc = act(doc, off(doc, { by: { dxIn: 0.6, dyIn: 0 } }));
    const plan = b1(doc).viewport.underlay!.placement;
    const share = (spotOf(doc).xIn - plan.xIn) / plan.widthIn;
    doc = act(doc, { type: "resizePlan", sheetId: "B1", k: 0.5 } as PlotAction);
    const after = b1(doc).viewport.underlay!.placement;
    expect((spotOf(doc).xIn - after.xIn) / after.widthIn).toBeCloseTo(share, 6);
  });
});
