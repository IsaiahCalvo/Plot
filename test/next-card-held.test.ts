// The Next card's closet steps read every cable. They hold across a pick and wait with a quick edit's pages.
import { afterEach, describe, expect, it } from "vitest";
import type { PlotAction, PlotDocument } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets } from "../src/document/sheet.ts";
import { closetSteps, closetStepsOwed, setClosetStepsLate } from "../src/shell/page-rail.ts";
import { act } from "./riser-helpers.ts";

/** Two cameras homed to a closet no plan shows yet: the card asks for its place. */
function job(): PlotDocument {
  let doc = act(newProjectDocument({ name: "Park" }), { type: "addCloset", closet: { id: "idf", name: "IDF", buildingFloor: 1, room: "", building: "", contents: ["SW (By EDC)"] } } as PlotAction);
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  const a1 = doc.cableTypes!.find((type) => type.code === "A1")!;
  const { id: _id, ...copy } = a1;
  doc = act(doc, { type: "addCableType", cableType: { ...copy, id: "a1x", code: "A1X", existing: true } } as PlotAction);
  for (const x of [6, 8]) doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-c", xIn: x, yIn: 6 } as PlotAction);
  const cameras = doc.devices.filter((d) => d.blockId === "block-c");
  doc = act(doc, { type: "setDeviceCable", deviceIds: cameras.map((d) => d.id), value: { kind: "list", items: [{ cableTypeId: "a1x", count: 1 }] } } as PlotAction);
  doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-sw", xIn: 3, yIn: 3 } as PlotAction);
  return act(doc, { type: "setHomeCloset", deviceIds: doc.devices.map((d) => d.id), closetId: "idf" } as PlotAction);
}
const steps = (doc: PlotDocument) => closetSteps(doc, allSheets(doc));
/** The closet under another name: a change the card must show ("Show MDF on the plan"). */
const renamed = (doc: PlotDocument) => ({ ...doc, closets: doc.closets!.map((closet) => ({ ...closet, name: "MDF" })) }) as PlotDocument;

describe("the Next card's closet steps", () => {
  afterEach(() => setClosetStepsLate(() => false));

  it("are the same answer after a pick, a Sheet opened or a save's time stamp", () => {
    const doc = job();
    const first = steps(doc);
    expect(first.closetOffPlan).toBe("IDF");
    const picked = { ...doc, selection: { ...doc.selection }, lastOpenSheetId: "B1", project: { ...doc.project, updatedAt: "2026-11-12T00:00:00.000Z" } } as PlotDocument;
    expect(steps(picked)).toBe(first);
  });

  it("are worked out again when the job itself changes", () => {
    const doc = job();
    expect(steps(doc).closetOffPlan).toBe("IDF");
    expect(steps(renamed(doc)).closetOffPlan).toBe("MDF");
    expect(steps({ ...doc, project: { ...doc.project, name: "Other" } } as PlotDocument)).not.toBe(steps(doc));
  });

  it("wait with a quick edit's pages, then say when the card on screen is out of date", () => {
    const doc = job();
    const first = steps(doc);
    let late = true;
    setClosetStepsLate(() => late);
    const edited = renamed(doc);
    // The paint right after the edit shows the answer it had.
    expect(steps(edited)).toBe(first);
    late = false;
    // The save has laid the pages out: the card is asked again, and it changed.
    expect(closetStepsOwed(edited)).toBe(true);
    expect(steps(edited).closetOffPlan).toBe("MDF");
    expect(closetStepsOwed(edited)).toBe(false);
  });

  it("ask for no paint when the held answer still stands", () => {
    const doc = job();
    const first = steps(doc);
    let late = true;
    setClosetStepsLate(() => late);
    const camera = doc.devices.find((d) => d.blockId === "block-c")!;
    const moved = act(doc, { type: "moveDevices", sheetId: (camera.placement as { sheetId: string }).sheetId, deviceIds: [camera.id], dxIn: 0.5, dyIn: 0 } as PlotAction);
    expect(steps(moved)).toBe(first);
    late = false;
    expect(closetStepsOwed(moved)).toBe(false);
    expect(steps(moved)).toEqual(first);
  });
});
