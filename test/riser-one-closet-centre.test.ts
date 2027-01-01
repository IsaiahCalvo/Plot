import { describe, expect, it } from "vitest";
import type { RiserItem } from "../src/document/riser/riser-items.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";
import { act, riserSheets, schoolJob, withClosets } from "./riser-helpers.ts";

/**
 * A riser of one closet on one floor stands in the middle of its Sheet (look pass five: River Edge and Saint
 * James drew the closet at the top with the Sheet blank under it). Schneider's own small risers sit low at half
 * this size.
 */
function oneCloset() {
  const doc = withClosets(schoolJob(1, { cameras: 4, doors: 0 }), [{ id: "mdf", name: "MDF", floor: 1, room: "1-03" }]);
  return act(doc, { type: "setHomeCloset", deviceIds: doc.devices.map((device) => device.id), closetId: "mdf" });
}
const closetBox = (items: readonly RiserItem[]) => items.find((item): item is Extract<RiserItem, { kind: "box" }> => item.kind === "box" && !!item.dash)!;

describe("a one-closet riser", () => {
  it("stands in the middle of the Sheet, up and down and across", () => {
    const doc = oneCloset();
    const sheet = riserSheets(doc)[0]!;
    const box = viewportBoxInches(sheet);
    const closet = closetBox(riserItemsForSheet(doc, sheet));
    const midY = closet.y + closet.h / 2;
    expect(midY).toBeGreaterThan(box.h * 0.35);
    expect(midY).toBeLessThan(box.h * 0.65);
    expect(closet.x).toBeGreaterThan(0);
    expect(closet.x + closet.w).toBeLessThan(box.w);
  });

  it("does not slide when a label is dragged", () => {
    const doc = oneCloset();
    const sheet = riserSheets(doc)[0]!;
    const before = closetBox(riserItemsForSheet(doc, sheet));
    const key = riserItemsForSheet(doc, sheet).find((item) => item.kind === "text" && item.label)!;
    if (key.kind !== "text" || !key.label) throw new Error("no label");
    const moved = act(doc, { type: "moveRiserLabel", key: key.label, dxIn: -0.5, dyIn: 0.4 });
    const after = closetBox(riserItemsForSheet(moved, riserSheets(moved)[0]!));
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });
});

describe("a closet's stack of parts", () => {
  it("links a wide box to a narrow one under it, and a third box to the second", () => {
    let doc = oneCloset();
    doc = act(doc, { type: "editCloset", closetId: "mdf", patch: { contents: ["Existing PoE Switch As-Is (By Others)", "SW", "Media Converter (By Others)"] } });
    const items = riserItemsForSheet(doc, riserSheets(doc)[0]!);
    const boxes = items.filter((item): item is Extract<RiserItem, { kind: "box" }> => item.kind === "box" && !item.dash).sort((a, b) => a.y - b.y);
    expect(boxes.length).toBeGreaterThanOrEqual(3);
    const [wide, narrow, third] = boxes;
    expect(wide!.w).toBeGreaterThan(narrow!.w * 1.8);
    const uprights = items.filter((item): item is Extract<RiserItem, { kind: "line" }> => item.kind === "line" && Math.abs(item.x1 - item.x2) < 1e-6);
    const joins = (over: typeof wide, under: typeof wide) => uprights.some((l) => l.x1 > under!.x && l.x1 < under!.x + under!.w && Math.abs(Math.min(l.y1, l.y2) - (over!.y + over!.h)) < 0.01 && Math.abs(Math.max(l.y1, l.y2) - under!.y) < 0.01);
    expect(joins(wide, narrow)).toBe(true);
    expect(joins(narrow, third)).toBe(true);
  });
});
