import { describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import { runsLeavingFloor } from "../src/document/pathway-floors.ts";
import { pathwayScene, RISER_MARK_R_IN } from "../src/document/pathway-scene.ts";
import { allSheets } from "../src/document/sheet.ts";
import { act, schoolJob, withClosets } from "./riser-helpers.ts";

/**
 * Look passes 21 and 24 (Rahway Roosevelt, Clifton B01): a home run to a closet on another floor ended in open
 * floor with "TO MDF" and nothing to say the cables leave the floor there. It now ends on a riser mark and says
 * which way it goes and the Sheet that shows the closet.
 */

const p = (xIn: number, yIn: number) => ({ xIn, yIn });
const sheet = (doc: PlotDocument, id: string) => allSheets(doc).find((one) => one.id === id)!;
const onSheet = (doc: PlotDocument, sheetId: string) => doc.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheetId).map((device) => device.id);

function job(): PlotDocument {
  let doc = withClosets(schoolJob(2, { cameras: 2, doors: 0 }), [{ id: "mdf", name: "MDF", floor: 1, room: "1-03" }]);
  doc = act(doc, { type: "placeClosetSpot", closetId: "mdf", sheetId: "B1", at: p(4, 4) });
  doc = act(doc, { type: "drawPathway", sheetId: "B1", id: "hr1", kind: "homeRun", points: [p(1, 9), p(4, 9)], deviceIds: onSheet(doc, "B1"), toLabel: "MDF" });
  return act(doc, { type: "drawPathway", sheetId: "B2", id: "hr2", kind: "homeRun", points: [p(1, 9), p(9, 9)], deviceIds: onSheet(doc, "B2"), toLabel: "MDF" });
}

describe("a home run to a closet on another floor", () => {
  it("is found on the floor above the closet, with the Sheet that shows the closet", () => {
    const doc = job();
    expect([...runsLeavingFloor(doc, sheet(doc, "B2"))]).toEqual([["hr2", { way: "down", see: "B01" }]]);
    // On the closet's own Sheet the run ends at the closet: nothing to mark.
    expect(runsLeavingFloor(doc, sheet(doc, "B1")).size).toBe(0);
  });

  it("says UP from a floor below, and names no Sheet for a closet that is on no plan", () => {
    let doc = withClosets(schoolJob(2, { cameras: 2, doors: 0 }), [{ id: "mdf", name: "MDF", floor: 2 }]);
    doc = act(doc, { type: "drawPathway", sheetId: "B1", id: "hr", kind: "homeRun", points: [p(1, 9), p(9, 9)], deviceIds: onSheet(doc, "B1"), toLabel: "MDF" });
    expect([...runsLeavingFloor(doc, sheet(doc, "B1"))]).toEqual([["hr", { way: "up" }]]);
    const [drawing] = pathwayScene(sheet(doc, "B1"), doc.devices, runsLeavingFloor(doc, sheet(doc, "B1")));
    expect(drawing!.labels.map((label) => label.text)).toEqual(["UP TO MDF"]);
  });

  it("ends on a riser mark and says DOWN TO MDF, SEE B01 on two lines", () => {
    const doc = job();
    const b2 = sheet(doc, "B2");
    const plain = pathwayScene(b2, doc.devices)[0]!;
    const marked = pathwayScene(b2, doc.devices, runsLeavingFloor(doc, b2))[0]!;
    expect(plain.labels.map((label) => label.text)).toEqual(["TO MDF"]);
    expect(marked.labels.map((label) => label.text)).toEqual(["DOWN TO MDF", "SEE B01"]);
    expect(marked.labels[1]!.xIn).toBe(marked.labels[0]!.xIn);
    expect(marked.labels[1]!.yIn).toBeGreaterThan(marked.labels[0]!.yIn);
    // The mark: a ring round the run's end and a cross for down. The arrow stops at the ring.
    expect(marked.strokes.length).toBe(plain.strokes.length + 3);
    const ring = marked.strokes[plain.strokes.length]!;
    for (const q of ring.points) expect(Math.hypot(q.xIn - 9, q.yIn - 9)).toBeCloseTo(RISER_MARK_R_IN, 6);
    const tip = marked.fills[0]![0]!;
    expect(tip.xIn).toBeCloseTo(9 - RISER_MARK_R_IN, 6);
  });

  it("leaves a run on the closet's own floor as it was", () => {
    const doc = job();
    const b1 = sheet(doc, "B1");
    expect(pathwayScene(b1, doc.devices, runsLeavingFloor(doc, b1))).toEqual(pathwayScene(b1, doc.devices));
  });
});
