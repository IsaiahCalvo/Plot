import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { planFurniture } from "../src/document/plan-furniture.ts";
import { keyAreaOnPaper } from "../src/document/key-plan-view.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";
import { makePng } from "./underlay-fixtures.ts";
import { JOB, useJob } from "./agent-cli-kit.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const png = (g: number) => encodeUnderlayBytes(makePng({ width: 96, height: 32, r: 20, g, b: 180 }));
const place = (sheetId: string, bytes: string): Action => ({ type: "placeUnderlay", sheetId, fileName: "floor.png", mimeType: "image/png", bytesBase64: bytes, sourceWidth: 96, sourceHeight: 32 });

/** Two Sheets on floor 1 cut from one long floor plan: B1 shows its left half, B2 its right half. */
function splitFloor(bytesB2 = png(90)): PlotDocument {
  let doc = apply(createProject({ name: "Key" }), { type: "createSheet", section: "B", buildingFloor: 1 }, { type: "createSheet", section: "B", buildingFloor: 1 }, place("B1", png(90)), place("B2", bytesB2));
  const box = viewportBoxInches(findSheet(doc, "B1")!);
  const at = (sheetId: string, xIn: number) => {
    const sheet = findSheet(doc, sheetId)!;
    const u = sheet.viewport.underlay!;
    const placed = { ...sheet, viewport: { ...sheet.viewport, underlay: { ...u, placement: { xIn, yIn: 1, widthIn: box.w * 2, heightIn: (box.w * 2) / 3 } } } };
    doc = { ...doc, sections: doc.sections.map((s) => ({ ...s, sheets: s.sheets.map((one) => (one.id === sheetId ? placed : one)) })) };
  };
  at("B1", 0);
  at("B2", -box.w);
  return doc;
}

describe("the key plan as a view of the floor", () => {
  it("shows the whole floor small, each Sheet's part numbered and this one hatched", () => {
    const doc = splitFloor();
    const furniture = planFurniture(doc, findSheet(doc, "B1")!)!;
    const view = furniture.keyView!;
    expect(view).toBeTruthy();
    expect(view.vp.kind).toBe("key");
    expect(view.areas.map((a) => [a.number, a.here])).toEqual([["B01", true], ["B02", false]]);
    // The two halves sit side by side in the key's frame and fill it.
    const [left, right] = view.areas.map((a) => keyAreaOnPaper(view, a));
    expect(left![1]!.xIn).toBeCloseTo(right![0]!.xIn, 6);
    expect(left![0]!.xIn).toBeCloseTo(view.vp.frame.xIn, 6);
    expect(right![1]!.xIn).toBeCloseTo(view.vp.frame.xIn + view.vp.frame.widthIn, 6);
    const prims = furniture.column.drawing.prims;
    expect(prims.some((p) => p.tag === "keyHatch")).toBe(true);
    expect(prims.filter((p) => p.t === "text").map((p) => (p as { s: string }).s)).toEqual(expect.arrayContaining(["B01", "B02", "KEY PLAN"]));
    // On B2 the hatch moves to its half.
    const other = planFurniture(doc, findSheet(doc, "B2")!)!.keyView!;
    expect(other.areas.find((a) => a.here)!.number).toBe("B02");
  });

  it("follows the plan: slide B2's plan and its part on the key moves", () => {
    const doc = splitFloor();
    const before = planFurniture(doc, findSheet(doc, "B1")!)!.keyView!;
    const moved = apply(doc, { type: "nudgeUnderlay", sheetId: "B2", xIn: -findSheet(doc, "B1")!.viewport.underlay!.placement.widthIn / 4, yIn: 1 });
    const after = planFurniture(moved, findSheet(moved, "B1")!)!.keyView!;
    expect(after.areas[1]!.rect.xIn).not.toBeCloseTo(before.areas[1]!.rect.xIn, 3);
  });

  it("follows a crop: B1's plan cropped to its left half shows only that part on the key", () => {
    const doc = splitFloor();
    const before = planFurniture(doc, findSheet(doc, "B1")!)!.keyView!;
    const cropped = apply(doc, { type: "setUnderlayClip", sheetId: "B1", clip: { x0: 0, y0: 0, x1: 24, y1: 32 } });
    const after = planFurniture(cropped, findSheet(cropped, "B1")!)!.keyView!;
    const width = (view: typeof after) => view.areas.find((a) => a.number === "B01")!.rect.widthIn;
    expect(width(after) / width(before)).toBeCloseTo(0.5, 6);
  });

  it("keeps the schematic key plan when the floor's Sheets are cut from different drawings", () => {
    const doc = splitFloor(png(30));
    const furniture = planFurniture(doc, findSheet(doc, "B1")!)!;
    expect(furniture.keyView).toBeUndefined();
    expect(furniture.column.drawing.prims.some((p) => p.tag === "keyBox")).toBe(true);
  });
});

describe("plot viewport list shows the key view", () => {
  const cli = useJob(async () => {});
  it("lists no key view on a floor with one Sheet", async () => {
    const list = await cli.ok("viewport", "list", JOB, "--sheet", "B01");
    expect(list.some((v: { kind: string }) => v.kind === "key")).toBe(false);
  });
});
