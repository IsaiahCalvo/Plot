import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { settledWords } from "../src/document/merge-names.ts";
import { lastClashAt, lastSettledNames, mergeOutsideEdit } from "../src/document/merge-outside.ts";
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

// Two people, or one and the `plot` command line, each add a thing before either has the other's save (KAL-1016, a fault
// found in Walkthru first): both numbered it from the same job, and the merge kept two cameras tagged C-1-03 and two
// Layers named "Layer 1" with no word.
describe("both sides add a thing of the same tag, name or code at once", () => {
  const cameras = (doc: PlotDocument) => doc.stencil.blocks.filter((block) => block.figure === "camera");
  const put = (doc: PlotDocument, xIn: number, block = cameras(doc)[0]!): PlotDocument => act(doc, { type: "dropDevice", sheetId: "B1", blockId: block.id, xIn, yIn: 8 } as PlotAction);
  const tags = (doc: PlotDocument) => doc.devices.map((device) => device.name).sort();
  const own = (doc: PlotDocument, base: PlotDocument) => doc.devices.filter((device) => !base.devices.some((old) => old.id === device.id));

  it("the saved camera keeps its tag, this desk's takes the next one, and he is told", () => {
    const base = job();
    const mine = put(base, 3);
    const theirs = viaFile(put(base, 12));
    expect(own(mine, base)[0]!.name).toBe(own(theirs, base)[0]!.name);
    const merged = mergeOutsideEdit(base, mine, theirs)!;
    expect(tags(merged)).toEqual(["C-1-01", "C-1-02", "C-1-03", "C-1-04"]);
    expect(merged.devices.find((device) => device.id === own(theirs, base)[0]!.id)!.name).toBe("C-1-03");
    const moved = merged.devices.find((device) => device.id === own(mine, base)[0]!.id)!;
    expect([moved.name, moved.sequence]).toEqual(["C-1-04", 4]);
    expect(settledWords(lastSettledNames())).toBe("C-1-03 was added somewhere else too, so yours is C-1-04 now.");
    // The next camera goes past both.
    expect(tags(put(merged, 5)).at(-1)).toBe("C-1-05");
  });

  it("numbers past every new camera when one side added more than the other", () => {
    const base = job();
    const merged = mergeOutsideEdit(base, put(put(base, 3), 4), viaFile(put(put(put(base, 10), 11), 12)))!;
    expect(new Set(tags(merged)).size).toBe(7);
    expect(tags(merged).at(-1)).toBe("C-1-07");
    expect(settledWords(lastSettledNames())).toContain("1 more changed the same way.");
  });

  it("a Block's first drop on both sides keeps one Typical, and two Blocks' first Typicals get their own codes", () => {
    const base = viaFile(newProjectDocument({ name: "First drop" }));
    const same = mergeOutsideEdit(base, put(base, 3), viaFile(put(base, 12)))!;
    expect(same).not.toBeNull();
    expect(same.typicals).toHaveLength(1);
    expect(same.typicals.map((typical) => typical.id)).toContain(same.stencil.blocks.find((block) => block.id === cameras(base)[0]!.id)!.defaultTypicalId);
    expect(tags(same)).toEqual(["C-1-01", "C-1-02"]);
    const other = mergeOutsideEdit(base, put(base, 3), viaFile(put(base, 12, cameras(base)[1]!)))!;
    const codes = other.typicals.map((typical) => `${typical.family}${typical.number}`);
    expect(new Set(codes).size).toBe(codes.length);
    expect(tags(other)).toEqual(["C-1-01", "C-1-02"]);
    expect(JSON.parse(serializePlot(viaFile(other))).devices).toEqual(JSON.parse(serializePlot(other)).devices);
  });

  it("two new Layers and two new Layer sets never share a name", () => {
    const base = job();
    const add = (name?: string) => act(base, { type: "addLayer", ...(name ? { name } : {}) } as PlotAction);
    const names = (doc: PlotDocument) => doc.layers.map((layer) => layer.name).filter((name) => !base.layers.some((layer) => layer.name === name)).sort();
    expect(names(mergeOutsideEdit(base, add(), viaFile(add()))!)).toEqual(["Layer 1", "Layer 2"]);
    expect(names(mergeOutsideEdit(base, add("Fire"), viaFile(add("fire")))!)).toEqual(["Fire 2", "fire"]);
    const set = act(base, { type: "saveLayerSet", sheetId: "B1", name: "Issue" } as PlotAction);
    const again = act(base, { type: "saveLayerSet", sheetId: "B1", name: "Issue" } as PlotAction);
    expect(mergeOutsideEdit(base, set, viaFile(again))!.layerSets!.map((item) => item.name).sort()).toEqual(["Issue", "Issue 2"]);
  });

  it("asks when both typed one tag by hand, and says nothing of names when nothing met", () => {
    const base = job();
    const [first, second] = base.devices.map((device) => device.id) as [string, string];
    const name = (deviceId: string) => ({ ...base, devices: base.devices.map((device) => (device.id === deviceId ? { ...device, name: "LOBBY" } : device)) });
    expect(mergeOutsideEdit(base, name(first), name(second))).toBeNull();
    expect(lastClashAt()).toContain("LOBBY");
    expect(mergeOutsideEdit(base, put(base, 3), viaFile(act(base, { type: "addLayer", name: "Fire" } as PlotAction)))).not.toBeNull();
    expect(settledWords(lastSettledNames())).toBe("");
  });
});
