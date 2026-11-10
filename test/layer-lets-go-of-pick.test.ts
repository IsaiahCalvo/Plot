import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsePlot } from "../src/document/index.ts";
import { applyAction, selectedDeviceIds, type PlotAction, type PlotDocument } from "../src/document/model.ts";

/**
 * A hidden Layer lets go of what was picked on it, and a locked Layer's
 * Devices do not move (broken-feel audit, 2026-11-10). The pick used to stay
 * on a hidden Device, and the arrow keys still moved it; they also nudged a
 * Device on a locked Layer, which Delete and Erase already refused.
 */

const doc = parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const placed = doc.devices.filter((item) => item.placement.kind === "placed");
const first = placed[0]!;
const home = first.placement.kind === "placed" ? first.placement.sheetId : "";
const onHome = placed.filter((item) => item.placement.kind === "placed" && item.placement.sheetId === home);
const other = onHome.find((item) => item.layerId !== first.layerId);

describe("a hidden Layer lets go of its pick; a locked Layer does not move", () => {
  const picked = act(doc, { type: "selectItems", sheetId: home, items: [{ kind: "device", id: first.id }] });

  it("hide drops the picked Device", () => {
    expect(selectedDeviceIds(picked.selection)).toEqual([first.id]);
    const hidden = act(picked, { type: "setSheetLayerHidden", sheetId: home, layerId: first.layerId, hidden: true });
    expect(hidden.selection.kind).toBe("none");
  });

  it("lock keeps the pick, to read its card, and refuses the move", () => {
    const locked = act(picked, { type: "setSheetLayerLocked", sheetId: home, layerId: first.layerId, locked: true });
    expect(selectedDeviceIds(locked.selection)).toEqual([first.id]);
    expect(() => act(locked, { type: "moveDevices", sheetId: home, deviceIds: [first.id], dxIn: 0.25, dyIn: 0 })).toThrow(/Layer is locked on this Sheet/);
    // Unlocked again, it moves.
    const open = act(locked, { type: "setSheetLayerLocked", sheetId: home, layerId: first.layerId, locked: false });
    expect(act(open, { type: "moveDevices", sheetId: home, deviceIds: [first.id], dxIn: 0.25, dyIn: 0 })).not.toBe(open);
  });

  it("show and unlock leave the pick alone", () => {
    expect(act(picked, { type: "setSheetLayerHidden", sheetId: home, layerId: first.layerId, hidden: false }).selection).toEqual(picked.selection);
    expect(act(picked, { type: "setSheetLayerLocked", sheetId: home, layerId: first.layerId, locked: false }).selection).toEqual(picked.selection);
  });

  it("keeps what is picked on other Layers", () => {
    if (!other) return;
    const both = act(doc, { type: "selectItems", sheetId: home, items: [{ kind: "device", id: first.id }, { kind: "device", id: other.id }] });
    const hidden = act(both, { type: "setSheetLayerHidden", sheetId: home, layerId: first.layerId, hidden: true });
    expect(selectedDeviceIds(hidden.selection)).toEqual([other.id]);
  });

  it("a Layer hidden on another Sheet leaves the pick alone", () => {
    const elsewhere = doc.sections.flatMap((section) => section.sheets).find((sheet) => sheet.id !== home)!;
    expect(act(picked, { type: "setSheetLayerHidden", sheetId: elsewhere.id, layerId: first.layerId, hidden: true }).selection).toEqual(picked.selection);
  });
});

describe("other ways a picked thing ends up on a hidden Layer", () => {
  it("a Device moved to a hidden Layer is let go", () => {
    if (!other) return;
    const hidden = act(doc, { type: "setSheetLayerHidden", sheetId: home, layerId: other.layerId, hidden: true });
    const picked = act(hidden, { type: "selectItems", sheetId: home, items: [{ kind: "device", id: first.id }] });
    const moved = act(picked, { type: "moveItemsToLayer", sheetId: home, items: [{ kind: "device", id: first.id }], layerId: other.layerId });
    expect(moved.selection.kind).toBe("none");
  });
});
