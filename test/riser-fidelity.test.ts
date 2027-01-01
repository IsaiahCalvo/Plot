import { describe, expect, it } from "vitest";
import { parsePlot, serializePlot } from "../src/document/model.ts";
import type { RiserItem } from "../src/document/riser/riser-items.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { riserItemsForSheet, riserLayout } from "../src/document/riser/riser-sheets.ts";
import { act, riserSheets, schoolJob, withClosets } from "./riser-helpers.ts";
import { riserLabelOffsets } from "../src/document/overrides.ts";

/** The riser drawn Schneider's way (SE-011 C01), and the riser's own edits. */

const texts = (items: readonly RiserItem[]) => items.flatMap((item) => (item.kind === "text" ? [item] : []));

function twoOnOneFloor() {
  let doc = withClosets(schoolJob(2, { cameras: 4, doors: 2 }), [
    { id: "mdf", name: "MDF", floor: 1, room: "1-03" },
    { id: "east", name: "IDF East", floor: 1, room: "1-40" },
    { id: "idf2", name: "IDF 2", floor: 2, room: "2-10" },
  ]);
  const floor1 = doc.devices.filter((device) => device.buildingFloor === 1).slice(0, 3).map((device) => device.id);
  doc = act(doc, { type: "setHomeCloset", deviceIds: floor1, closetId: "east" });
  return doc;
}

describe("the riser at Schneider's scale", () => {
  const doc = withClosets(schoolJob(3, { cameras: 4, doors: 2 }), [
    { id: "mdf", name: "MDF", floor: 1, room: "1-03" },
    { id: "idf2", name: "IDF 2", floor: 2, room: "2-10" },
  ]);
  const items = riserItemsForSheet(doc, riserSheets(doc)[0]!);

  it("prints 5 pt Arial at Arch D's scale, in two-line labels", () => {
    const words = texts(items);
    // Schneider's riser words are 5.04 pt on 11x17 (11 pt here, 2026-10-04); a small riser is drawn bigger so it fills its Sheet (Nov 9), every word by the same zoom.
    const page = riserLayout(doc).pages[0]!;
    const zoom = page.kind === "building" ? page.zoom : 1;
    expect(zoom).toBeGreaterThan(1);
    expect(zoom).toBeLessThanOrEqual(2);
    const sizes = new Set(words.map((item) => Math.round(item.sizePt * 10) / 10));
    expect(sizes.size).toBe(1);
    expect([...sizes][0]! / zoom).toBeCloseTo(10.96, 1);
    expect(words.some((item) => item.text === "To Cameras (Typ. of 4):")).toBe(true);
    expect(words.some((item) => item.text === "C-2-01 thru C-2-04")).toBe(true);
    expect(words.filter((item) => item.text === "A1 (Typ.)").length).toBeGreaterThan(0);
  });

  it("names each floor in italics with a raised ordinal, and draws no cable legend", () => {
    const floor = texts(items).find((item) => item.text === "2nd Floor")!;
    expect(floor.italic).toBe(true);
    expect(floor.sup).toEqual([1, 3]);
    expect(texts(items).some((item) => item.text.startsWith("Cable types"))).toBe(false);
  });

  it("bends branches into thin trunks and draws closets as dashed boxes", () => {
    expect(items.some((item) => item.kind === "path" && item.segments.some((seg) => seg.kind === "C"))).toBe(true);
    const lines = items.filter((item) => item.kind === "line" || item.kind === "path");
    expect(Math.max(...lines.map((item) => (item as { widthPt: number }).widthPt))).toBeLessThan(0.6 * 2);
    expect(items.filter((item) => item.kind === "box" && item.dash).length).toBe(2);
  });

  it("says Cable not set, in bold, where a Device has no cable", () => {
    let next = doc;
    const camera = next.devices.find((device) => device.buildingFloor === 3)!;
    next = act(next, { type: "dropDevice", sheetId: "B3", blockId: "block-cr", xIn: 9, yIn: 9 });
    const reader = buildRiserModel(next).groups.find((group) => group.head.startsWith("To Card Reader"))!;
    expect(reader.codeText).toBe("Cable not set");
    expect(reader.missing).toBe(true);
    const words = texts(riserItemsForSheet(next, riserSheets(next)[0]!));
    expect(words.find((item) => item.text === "Cable not set")?.bold).toBe(true);
    expect(camera).toBeTruthy();
  });
});

describe("two closets on one floor", () => {
  it("gives each its own column, so no line runs through a box", () => {
    const doc = twoOnOneFloor();
    const items = riserItemsForSheet(doc, riserSheets(doc)[0]!);
    const boxes = items.filter((item): item is Extract<RiserItem, { kind: "box" }> => item.kind === "box" && !!item.dash);
    expect(boxes.length).toBe(3);
    const of = (id: string) => boxes.find((box) => box.trace?.kind === "closet" && box.trace.id === id)!;
    const [a, b] = [of("mdf"), of("east")];
    expect(a.x + a.w < b.x || b.x + b.w < a.x).toBe(true);
    // No horizontal run crosses the inside of a closet box from one side to the other.
    for (const item of items) {
      if (item.kind !== "line" || Math.abs(item.y1 - item.y2) > 1e-6) continue;
      const lo = Math.min(item.x1, item.x2);
      const hi = Math.max(item.x1, item.x2);
      for (const box of boxes) {
        const inside = item.y1 > box.y + 0.01 && item.y1 < box.y + box.h - 0.01;
        expect(inside && lo < box.x - 0.01 && hi > box.x + box.w + 0.01).toBe(false);
      }
    }
  });
});

describe("dragging a riser label", () => {
  const doc = withClosets(schoolJob(2, { cameras: 4, doors: 2 }), [
    { id: "mdf", name: "MDF", floor: 1 },
    { id: "idf2", name: "IDF 2", floor: 2 },
  ]);
  const key = buildRiserModel(doc).groups[0]!.key;
  const labelAt = (d: typeof doc) => texts(riserItemsForSheet(d, riserSheets(d)[0]!)).find((item) => item.label === key)!;

  it("moves the label and keeps it through a save", () => {
    const before = labelAt(doc);
    const moved = act(doc, { type: "moveRiserLabel", key, dxIn: -0.5, dyIn: 0.25 });
    const after = labelAt(moved);
    expect(after.x).toBeCloseTo(before.x - 0.5);
    expect(after.y).toBeCloseTo(before.y + 0.25);
    const reopened = parsePlot(serializePlot(moved));
    expect(riserLabelOffsets(reopened)[key]).toEqual({ dxIn: -0.5, dyIn: 0.25 });
    expect(labelAt(act(moved, { type: "resetRiserLabels" })).x).toBeCloseTo(before.x);
  });

  it("refuses only a typed slip, far past any Sheet", () => {
    expect(() => act(doc, { type: "moveRiserLabel", key, dxIn: 40, dyIn: 0 })).not.toThrow();
    expect(() => act(doc, { type: "moveRiserLabel", key, dxIn: 400, dyIn: 0 })).toThrow("Move a riser label less than 100 in");
  });
});
