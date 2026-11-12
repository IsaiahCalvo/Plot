import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction } from "../src/document/index.ts";
import type { EditVerb } from "../src/document/edit-verbs.ts";
import { clipOf } from "../src/document/edit-arrange.ts";
import { picksOn } from "../src/document/edit-shared.ts";
import { LAYER_SHAPES } from "../src/document/layers.ts";
import type { PickItem } from "../src/document/select.ts";

type Doc = ReturnType<typeof createProject>;
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function start(): { doc: Doc; items: PickItem[] } {
  let doc = applyAction({ document: createProject({ name: "Edit Site" }), action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 } });
  doc = applyAction({ document: doc, action: { type: "drawLine", sheetId: "B1", a: P(2, 2), b: P(4, 2) } });
  doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 6, yIn: 3 } });
  const shape = findSheet(doc, "B1")!.shapes[0]!;
  return { doc, items: [{ kind: "shape", id: shape.id }, { kind: "device", id: doc.devices[0]!.id }] };
}
const edit = (doc: Doc, verb: EditVerb) => applyAction({ document: doc, action: { type: "editVerb", sheetId: "B1", edit: verb } as PlotAction });
const lines = (doc: Doc) => findSheet(doc, "B1")!.shapes.flatMap((s) => (s.geom.kind === "line" ? [s.geom] : []));
const spots = (doc: Doc) => doc.devices.map((d) => (d.placement.kind === "placed" ? [d.placement.xIn, d.placement.yIn] : null));
const pickCount = (doc: Doc) => (doc.selection.kind === "pick" ? doc.selection.items.length : 0);

describe("transform verbs run on a mixed pick of Shapes and Devices", () => {
  it("moves both and keeps them picked", () => {
    const { doc, items } = start();
    const out = edit(doc, { verb: "move", items, dxIn: 1, dyIn: 0.5 });
    expect(lines(out)[0]!.a).toEqual(P(3, 2.5));
    expect(spots(out)[0]).toEqual([7, 3.5]);
    expect(pickCount(out)).toBe(2);
  });

  it("copies both; the copied Device takes the next tag and the copies are picked", () => {
    const { doc, items } = start();
    const out = edit(doc, { verb: "copy", items, dxIn: 0, dyIn: 2 });
    expect(lines(out)).toHaveLength(2);
    expect(out.devices).toHaveLength(2);
    expect(out.devices[1]!.name).not.toBe(out.devices[0]!.name);
    expect(spots(out)[1]).toEqual([6, 5]);
    const ids = out.selection.kind === "pick" ? out.selection.items.map((i) => i.id) : [];
    expect(ids).not.toContain(doc.devices[0]!.id);
    expect(ids).toContain(out.devices[1]!.id);
  });

  it("rotates about a picked center, and a Device only travels round it", () => {
    const { doc, items } = start();
    const out = edit(doc, { verb: "rotate", items, deg: 90, center: P(2, 2) });
    const turned = lines(out)[0]!;
    expect(turned.b.xIn).toBeCloseTo(2, 6);
    expect(turned.b.yIn).toBeCloseTo(4, 6);
    expect(spots(out)[0]![0]).toBeCloseTo(1, 6);
    expect(out.devices[0]!.placement).toMatchObject({ widthIn: doc.devices[0]!.placement.kind === "placed" ? doc.devices[0]!.placement.widthIn : 0 });
  });

  it("turns a camera's Heading with the plan, so its cone still looks at the same wall", () => {
    const { doc, items } = start();
    // block-c is a camera. One with no Heading typed looks up the page (0); one aimed at 90 looks right.
    const plain = edit(doc, { verb: "rotate", items, deg: -10.2, center: P(2, 2) });
    expect(plain.devices[0]!.view?.headingDeg).toBeCloseTo(349.8, 6);
    expect(plain.devices[0]!.rotationDeg).toBeUndefined();
    const aimedDoc = applyAction({ document: doc, action: { type: "setDeviceView", deviceId: doc.devices[0]!.id, view: { headingDeg: 90 } } as PlotAction });
    const out = edit(aimedDoc, { verb: "rotate", items, deg: 30, center: P(2, 2) });
    expect(out.devices[0]!.view?.headingDeg).toBeCloseTo(120, 6);
    // A move turns nothing.
    expect(edit(aimedDoc, { verb: "move", items, dxIn: 1, dyIn: 0 }).devices[0]!.view?.headingDeg).toBe(90);
  });

  it("carries a picked note marker through Rotate and Move, and keeps it picked", () => {
    const { doc, items } = start();
    const noteId = findSheet(doc, "B1")!.notes!.notes[0]!.id;
    const marked = applyAction({ document: doc, action: { type: "addMarker", sheetId: "B1", noteId, xIn: 4, yIn: 2 } });
    const marker = findSheet(marked, "B1")!.markers[0]!;
    const all: PickItem[] = [...items, { kind: "marker", id: marker.id }];
    // The window pick counted the marker, and Rotate left it where it was.
    const turned = edit(marked, { verb: "rotate", items: all, deg: 90, center: P(2, 2) });
    expect(findSheet(turned, "B1")!.markers[0]!.xIn).toBeCloseTo(2, 6);
    expect(findSheet(turned, "B1")!.markers[0]!.yIn).toBeCloseTo(4, 6);
    expect(pickCount(turned)).toBe(3);
    const moved = edit(marked, { verb: "move", items: [{ kind: "marker", id: marker.id }], dxIn: 1, dyIn: 1 });
    expect(findSheet(moved, "B1")!.markers[0]).toMatchObject({ xIn: 5, yIn: 3 });
  });

  it("scales about a base point and mirrors with or without keeping the original", () => {
    const { doc, items } = start();
    const scaled = edit(doc, { verb: "scale", items: [items[0]!], ratio: 2, origin: P(2, 2) });
    expect(lines(scaled)[0]!.b).toEqual(P(6, 2));
    const flipped = edit(doc, { verb: "mirror", items: [items[0]!], a: P(5, 0), b: P(5, 10), copy: false });
    expect(lines(flipped)).toHaveLength(1);
    expect(lines(flipped)[0]!.a.xIn).toBeCloseTo(8, 6);
    const kept = edit(doc, { verb: "mirror", items: [items[0]!], a: P(5, 0), b: P(5, 10), copy: true });
    expect(lines(kept)).toHaveLength(2);
  });

  it("arrays in a row and round a center, picking every member", () => {
    const { doc, items } = start();
    const row = edit(doc, { verb: "array", items: [items[0]!], dxIn: 0, dyIn: 1, count: 4 });
    expect(lines(row).map((l) => l.a.yIn)).toEqual([2, 3, 4, 5]);
    expect(pickCount(row)).toBe(4);
    const round = edit(doc, { verb: "polar", items: [items[0]!], center: P(3, 5), count: 4, fillDeg: 360, turnItems: true });
    expect(lines(round)).toHaveLength(4);
    const opposite = lines(round)[2]!;
    expect(opposite.a.yIn).toBeCloseTo(8, 6);
    const upright = edit(doc, { verb: "polar", items: [items[0]!], center: P(3, 5), count: 2, fillDeg: 180, turnItems: false });
    const copy = lines(upright)[1]!;
    expect(copy.a.yIn).toBeCloseTo(copy.b.yIn, 6);
  });

  it("aligns lefts and spreads three evenly", () => {
    let { doc } = start();
    doc = applyAction({ document: doc, action: { type: "drawLine", sheetId: "B1", a: P(3, 4), b: P(4, 4) } });
    doc = applyAction({ document: doc, action: { type: "drawLine", sheetId: "B1", a: P(9, 6), b: P(10, 6) } });
    const all = findSheet(doc, "B1")!.shapes.map((s) => ({ kind: "shape" as const, id: s.id }));
    const left = edit(doc, { verb: "align", items: all, to: "left" });
    expect(lines(left).map((l) => Math.min(l.a.xIn, l.b.xIn))).toEqual([2, 2, 2]);
    const spread = edit(doc, { verb: "align", items: all, to: "spread-x" });
    expect(lines(spread).map((l) => Math.min(l.a.xIn, l.b.xIn))).toEqual([2, 6, 9]);
    expect(() => edit(doc, { verb: "align", items: all.slice(1), to: "spread-y" })).toThrow(/three or more/);
  });

  it("pastes a clip as fresh copies, in place or moved", () => {
    const { doc, items } = start();
    const clip = clipOf(picksOn(findSheet(doc, "B1")!, doc.devices, items));
    const out = edit(doc, { verb: "paste", clip, dxIn: 1, dyIn: 1 });
    expect(lines(out)).toHaveLength(2);
    expect(lines(out)[1]!.a).toEqual(P(3, 3));
    expect(out.devices).toHaveLength(2);
    expect(() => edit(doc, { verb: "paste", clip: { shapes: [], devices: [] }, dxIn: 0, dyIn: 0 })).toThrow(/Nothing to paste/);
  });

  it("keeps a typed Location on a copy on its own Sheet and drops it on another Sheet", () => {
    let { doc } = start();
    doc = applyAction({ document: doc, action: { type: "createSheet", section: "B", name: "Level 2", buildingFloor: 2 } });
    doc = { ...doc, devices: doc.devices.map((device) => ({ ...device, fields: { ...device.fields, location: "Classroom 202", mountHeight: "9 ft" } })) };
    const clip = clipOf(picksOn(findSheet(doc, "B1")!, doc.devices, [{ kind: "device", id: doc.devices[0]!.id }]));
    const same = edit(doc, { verb: "paste", clip, dxIn: 1, dyIn: 1 });
    expect(same.devices[1]!.fields?.location).toBe("Classroom 202");
    const other = applyAction({ document: doc, action: { type: "editVerb", sheetId: "B2", edit: { verb: "paste", clip, dxIn: 0, dyIn: 0 } } as PlotAction });
    expect(other.devices[1]!.placement).toMatchObject({ sheetId: "B2" });
    expect(other.devices[1]!.fields?.location).toBeUndefined();
    expect(other.devices[1]!.fields?.mountHeight).toBe("9 ft");
  });

  it("refuses the whole verb when a picked thing is on a locked Layer, and arrange reorders", () => {
    const { doc, items } = start();
    const locked = applyAction({ document: doc, action: { type: "setSheetLayerLocked", sheetId: "B1", layerId: LAYER_SHAPES, locked: true } });
    expect(() => edit(locked, { verb: "move", items, dxIn: 1, dyIn: 0 })).toThrow(/locked/);
    expect(() => edit(doc, { verb: "move", items: [], dxIn: 1, dyIn: 0 })).toThrow(/Pick something/);
    const two = applyAction({ document: doc, action: { type: "drawLine", sheetId: "B1", a: P(1, 1), b: P(2, 1) } });
    const back = edit(two, { verb: "arrange", items: [{ kind: "shape", id: findSheet(two, "B1")!.shapes[1]!.id }], to: "back" });
    expect(findSheet(back, "B1")!.shapes[0]!.id).toBe(findSheet(two, "B1")!.shapes[1]!.id);
  });
});
