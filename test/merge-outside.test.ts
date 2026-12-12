import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { lastClashAt, mergeOutsideEdit } from "../src/document/merge-outside.ts";
import { allSheets } from "../src/document/sheet.ts";

// The desk and the `plot` command line write one job file. A Device placed from the command line
// while the desk held an edit of its own gave a 409 and a banner that asked him to pick one of the
// two (2026-11-12). Edits that touch different things now both land; edits to the same thing still ask.
const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const viaFile = (doc: PlotDocument): PlotDocument => parsePlot(serializePlot(doc));
const camera = (doc: PlotDocument) => doc.stencil.blocks.find((block) => block.figure === "camera")!;
const drop = (doc: PlotDocument, xIn: number, yIn: number): PlotDocument => act(doc, { type: "dropDevice", sheetId: "B1", blockId: camera(doc).id, xIn, yIn } as PlotAction);
const spot = (doc: PlotDocument, id: string) => {
  const place = doc.devices.find((device) => device.id === id)!.placement;
  if (place.kind !== "placed") throw new Error("not placed");
  return [place.xIn, place.yIn];
};

function job(): PlotDocument {
  return viaFile(drop(drop(newProjectDocument({ name: "Two writers" }), 6, 6), 9, 6));
}

describe("an outside edit and a desk edit on one job", () => {
  it("keeps both when they touch different things", () => {
    const base = job();
    const [first, second] = base.devices.map((device) => device.id) as [string, string];
    const mine = act(base, { type: "moveDevices", sheetId: "B1", deviceIds: [first], dxIn: 1, dyIn: 0 } as PlotAction);
    const theirs = viaFile(drop(act(base, { type: "moveDevices", sheetId: "B1", deviceIds: [second], dxIn: 0, dyIn: 2 } as PlotAction), 12, 6));
    const merged = mergeOutsideEdit(base, mine, theirs)!;
    expect(merged).not.toBeNull();
    expect(merged.devices.map((device) => device.name)).toEqual(theirs.devices.map((device) => device.name));
    expect(spot(merged, first)).toEqual([7, 6]);
    expect(spot(merged, second)).toEqual([9, 8]);
    // The merged job is a whole job: it reads back from a file as itself.
    expect(JSON.parse(serializePlot(viaFile(merged))).devices).toEqual(JSON.parse(serializePlot(merged)).devices);
  });

  it("gives null, and names the place, when both changed the same thing", () => {
    const base = job();
    const id = base.devices[0]!.id;
    const mine = act(base, { type: "moveDevices", sheetId: "B1", deviceIds: [id], dxIn: 1, dyIn: 0 } as PlotAction);
    const theirs = act(base, { type: "moveDevices", sheetId: "B1", deviceIds: [id], dxIn: 0, dyIn: 3 } as PlotAction);
    expect(mergeOutsideEdit(base, mine, theirs)).toBeNull();
    expect(lastClashAt()).toContain(`devices/${id}`);
  });

  it("gives null when one side deleted what the other changed, and drops what one side deleted alone", () => {
    const base = job();
    const [first, second] = base.devices.map((device) => device.id) as [string, string];
    const moved = act(base, { type: "moveDevices", sheetId: "B1", deviceIds: [first], dxIn: 1, dyIn: 0 } as PlotAction);
    const gone = act(base, { type: "deleteDevice", deviceId: first } as PlotAction);
    expect(mergeOutsideEdit(base, moved, gone)).toBeNull();
    expect(mergeOutsideEdit(base, gone, moved)).toBeNull();
    const other = act(base, { type: "moveDevices", sheetId: "B1", deviceIds: [second], dxIn: 0, dyIn: 1 } as PlotAction);
    const merged = mergeOutsideEdit(base, other, gone)!;
    expect(merged.devices.map((device) => device.id)).toEqual([second]);
    expect(spot(merged, second)).toEqual([9, 7]);
  });

  it("takes the desk's view and the later save time without a clash", () => {
    const base = job();
    const sheets = allSheets(base);
    const mine = { ...act(base, { type: "setLastOpenSheet", sheetId: sheets[0]!.id } as PlotAction), project: { ...base.project, updatedAt: "2030-01-01T00:00:00.000Z" } };
    const theirs = { ...act(drop(base, 12, 6), { type: "setLastOpenSheet", sheetId: sheets[1]!.id } as PlotAction), project: { ...base.project, updatedAt: "2031-01-01T00:00:00.000Z" } };
    const merged = mergeOutsideEdit(base, mine, theirs)!;
    expect(merged.lastOpenSheetId).toBe(sheets[0]!.id);
    expect(merged.project.updatedAt).toBe("2031-01-01T00:00:00.000Z");
    expect(merged.devices).toHaveLength(3);
  });

  it("is the outside job when the desk changed nothing, and the desk's when nothing changed outside", () => {
    const base = job();
    const theirs = drop(base, 12, 6);
    expect(serializePlot(mergeOutsideEdit(base, base, theirs)!)).toBe(serializePlot(theirs));
    expect(serializePlot(mergeOutsideEdit(base, theirs, base)!)).toBe(serializePlot(theirs));
  });

  it("merges a Sheet changed on the desk with a Sheet changed outside in the same Section", () => {
    const base = job();
    const plans = allSheets(base).filter((sheet) => sheet.kind === "plan");
    const mine = act(base, { type: "setSheetNotToScale", sheetId: "B1", on: true } as PlotAction);
    const theirs = drop(base, 12, 6);
    const merged = mergeOutsideEdit(base, mine, theirs)!;
    expect(allSheets(merged).find((sheet) => sheet.id === "B1")!.notToScale).toBe(true);
    expect(merged.devices).toHaveLength(3);
    expect(allSheets(merged).filter((sheet) => sheet.kind === "plan")).toHaveLength(plans.length);
  });
});
