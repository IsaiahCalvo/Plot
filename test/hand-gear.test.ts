import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { allSheets, viewportBoxInches, type Sheet } from "../src/document/sheet.ts";
import { boxRects, dragStepIn, findBox, type HandLayout } from "../src/document/hand-gear.ts";
import { handTables } from "../src/document/hand-gear-tables.ts";
import { settle } from "../src/document/hand-gear-snap.ts";
import { findPart, partOf, stencilParts } from "../src/document/hand-parts.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { historyLabel } from "../src/document/history.ts";

/** Slice 18 of docs/ui/ux-architecture/BUILD-PLAN.md: a wall layout he draws himself. */

const run = (document: PlotDocument, ...actions: readonly PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const hand = (doc: PlotDocument): Sheet & { handLayout: HandLayout } => allSheets(doc).find((s) => s.handLayout)! as Sheet & { handLayout: HandLayout };

function ownerRack(): { doc: PlotDocument; id: string } {
  let doc = run(createProject({ name: "Test School" }), { type: "addHandLayout", section: "G", kind: "wall", title: "Owner Rack, Room 104" });
  const id = hand(doc).id;
  doc = run(
    doc,
    { type: "addHandBox", sheetId: id, part: { id: "PLY" }, xIn: 0, yIn: 0 },
    { type: "addHandBox", sheetId: id, part: { id: "RACK12" }, xIn: 4, yIn: 20 },
    { type: "addHandBox", sheetId: id, part: { id: "UPS" }, xIn: 0, yIn: 0, rack: "RACK-1", u: 1 },
    { type: "addHandBox", sheetId: id, part: { id: "SW48" }, xIn: 0, yIn: 0, rack: "RACK-1" },
    { type: "addHandBox", sheetId: id, part: { partNumber: "OWN-NVR-9", maker: "Owner", description: "Owner's recorder", units: 2, amps: 2.5 }, xIn: 0, yIn: 0, rack: "RACK-1" },
    { type: "addHandBox", sheetId: id, part: { id: "AC42" }, xIn: 30, yIn: 20 },
  );
  return { doc, id };
}

describe("Hand wall layouts", () => {
  it("adds a Sheet with an empty layout and a Stencil grouped by kind", () => {
    const doc = run(createProject({ name: "T" }), { type: "addHandLayout", section: "G", kind: "wall" });
    const sheet = hand(doc);
    expect(sheet.titleBlock.drawingTitle).toBe("Wall Layout");
    expect(sheet.handLayout).toEqual({ kind: "wall", scale: "1", boxes: [] });
    const groups = [...new Set(stencilParts("wall").map((p) => p.group))];
    expect(groups).toEqual(["Wall", "Racks", "Rack gear", "Wall boxes"]);
    expect(findPart("smt3000rm2u")?.id).toBe("UPS3000");
    expect(historyLabel({ type: "addHandLayout", section: "G", kind: "wall" })).toBe("Add a wall layout");
  });

  it("draws an owner's rack: gear snaps to U rows, tags number themselves, and the current table sums", () => {
    const { doc } = ownerRack();
    const layout = hand(doc).handLayout;
    expect(layout.boxes.map((b) => b.tag)).toEqual(["", "RACK-1", "UPS-1", "SW-1", "EQ-1", "ACP-1"]);
    expect(findBox(layout, "UPS-1")!.rack).toEqual({ box: "b2", u: 1 });
    // The switch takes the top row, the typed 2U recorder the two under it.
    expect(findBox(layout, "SW-1")!.rack!.u).toBe(12);
    expect(findBox(layout, "EQ-1")!.rack!.u).toBe(10);
    const t = handTables(layout);
    expect(t.racks).toHaveLength(1);
    expect(t.racks[0]!.rows.map((r) => r.amps)).toEqual([3.5, 2.5]);
    expect(t.racks[0]!.total).toBeCloseTo(6);
    expect(t.racks[0]!.totalLabel).toBe("Total on the UPS");
    // The UPS carries the rack's 6 A, and the AC42 its 1.5 A.
    expect(t.current!.rows.map((r) => [r.name, r.amps])).toEqual([["UPS-1, SMX2000LVUS (feeds RACK-1)", 6], ["ACP-1, AC42", 1.5]]);
    expect(t.current!.total).toBeCloseTo(7.5);
    expect(t.key.map((e) => e.text)[0]).toBe("Middle Atlantic, EWR Closed Lockable Wall Rack, 12U, 17 in Deep, Solid Door, EWR-12-17SD");
  });

  it("snaps a box dropped over the rack to the nearest free U, and to the 2 in grid off it", () => {
    const { doc, id } = ownerRack();
    const sheet = hand(doc);
    const view = viewportBoxInches(sheet);
    const rack = boxRects(sheet.handLayout).get("b2")!;
    const pdu = partOf({ id: "PDU" })!;
    const over = settle(sheet.handLayout, pdu, view, rack.x + 2, rack.y + 10);
    expect(over.rack?.box).toBe("b2");
    const off = settle(sheet.handLayout, pdu, view, 61.3, 33.1);
    expect(off).toEqual({ xIn: 62, yIn: 34 });
    // Full rack: a 12U box will not fit, so it sits on the wall beside it.
    const big = partOf({ partNumber: "BIG", units: 12 })!;
    expect(settle(sheet.handLayout, big, view, rack.x, rack.y).said).toMatch(/RACK-1 has no room for 12U/);
    expect(() => run(doc, { type: "addHandBox", sheetId: id, part: { id: "PDU" }, xIn: 0, yIn: 0, rack: "RACK-1", u: 1 })).toThrow(/U1 of RACK-1 is taken/);
  });

  it("moves, deletes and moves a rack to another Sheet with its gear; saves and opens the same", () => {
    let { doc, id } = ownerRack();
    doc = run(doc, { type: "moveHandBox", sheetId: id, box: "UPS-1", xIn: 60, yIn: 10 });
    expect(findBox(hand(doc).handLayout, "UPS-1")!.rack).toBeUndefined();
    // Out of the rack, the UPS shows its own 16 A and the rack's gear plugs in on its own.
    expect(handTables(hand(doc).handLayout).current!.total).toBeCloseTo(16 + 6 + 1.5);
    doc = run(doc, { type: "deleteHandBox", sheetId: id, box: "ACP-1" }, { type: "editHandBox", sheetId: id, box: "SW-1", byOthers: true });
    expect(handTables(hand(doc).handLayout).key.some((e) => e.text.endsWith("(by others)"))).toBe(true);
    doc = run(doc, { type: "addHandLayout", section: "G", kind: "wall", title: "Second wall" });
    const second = allSheets(doc).filter((s) => s.handLayout).at(-1)!.id;
    doc = run(doc, { type: "moveHandBox", sheetId: id, box: "RACK-1", toSheet: second });
    const there = allSheets(doc).find((s) => s.id === second)!.handLayout!;
    expect(there.boxes.map((b) => b.tag)).toEqual(["RACK-1", "SW-1", "EQ-1"]);
    expect(there.boxes[1]!.rack!.box).toBe(there.boxes[0]!.id);
    const back = parsePlot(serializePlot(doc));
    expect(allSheets(back).find((s) => s.id === second)!.handLayout).toEqual(there);
    // Deleting the rack leaves its gear on the wall where it hung.
    const gone = run(doc, { type: "deleteHandBox", sheetId: second, box: "RACK-1" });
    expect(allSheets(gone).find((s) => s.id === second)!.handLayout!.boxes.every((b) => !b.rack)).toBe(true);
  });

  it("refuses bad input in plain words", () => {
    const { doc, id } = ownerRack();
    expect(() => run(doc, { type: "addHandBox", sheetId: id, part: { partNumber: " " }, xIn: 0, yIn: 0 })).toThrow("Type the part number.");
    expect(() => run(doc, { type: "addHandBox", sheetId: id, part: { id: "NOPE" }, xIn: 0, yIn: 0 })).toThrow(/Plot has no part "NOPE"/);
    expect(() => run(doc, { type: "editHandBox", sheetId: id, box: "SW-1", tag: "ups-1" })).toThrow("ups-1 is already on this Sheet. Pick another tag.");
    expect(() => run(doc, { type: "addHandBox", sheetId: id, part: { id: "AC42" }, xIn: 0, yIn: 0, rack: "RACK-1" })).toThrow(/does not go in a rack/);
  });

  it("prints the layout in the issued PDF", async () => {
    const { doc } = ownerRack();
    const pdf = await renderIssuePdf(doc);
    const text = new TextDecoder("latin1").decode(pdf);
    expect(text).toContain("%PDF");
    expect(pdf.length).toBeGreaterThan(5000);
  }, 60_000);
});

describe("the grid step a drag snaps to follows the zoom (Visio's variable grid)", () => {
  it("keeps the 2 in grid when a step is 8 px or less on screen", () => {
    expect(dragStepIn(2, 4)).toBe(2);
  });
  it("halves the step while one step is more than 8 px on screen", () => {
    expect(dragStepIn(2, 5.5)).toBe(1);
    expect(dragStepIn(2, 13.5)).toBe(0.5);
  });
  it("stops at an eighth of the grid, so a box still lands on a round number", () => {
    expect(dragStepIn(2, 400)).toBe(0.25);
    expect(dragStepIn(0.5, 400)).toBe(0.0625);
  });
});
