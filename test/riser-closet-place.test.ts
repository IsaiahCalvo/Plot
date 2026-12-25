import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { riserClosetPlaces } from "../src/document/overrides.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { drawRiserSheet } from "../src/document/riser/print-riser.ts";
import type { RiserItem } from "../src/document/riser/riser-items.ts";
import { riserItemsForSheet, riserLayout } from "../src/document/riser/riser-sheets.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";
import { act, riserSheets, schoolJob, withClosets } from "./riser-helpers.ts";

/**
 * Isaiah on the test site, Nov 10, on the Sample School's riser: "when i try to drag this it just snaps back.
 * also I thought IDF/MDF closets that were on the same floor should be side by side not stacked", and "why is
 * there an invisible border on this, these should be infinite canvases within the viewports of every page".
 */

/** Closets on one floor, the Devices dealt out among them, each IDF tied to the MDF. */
function oneFloor(count: number) {
  let doc = withClosets(schoolJob(1, { cameras: 6, doors: 3 }), Array.from({ length: count }, (_, i) => ({ id: `c${i}`, name: i === 0 ? "MDF" : `IDF ${i}`, floor: 1, room: `1-${10 + i}` })));
  doc.devices.forEach((device, i) => {
    doc = act(doc, { type: "setHomeCloset", deviceIds: [device.id], closetId: `c${i % count}` });
  });
  for (let i = 1; i < count; i += 1) doc = act(doc, { type: "addBackbone", id: `bb${i}`, fromClosetId: `c${i}`, toClosetId: "c0" });
  return doc;
}

type Box = Extract<RiserItem, { kind: "box" }>;
const draw = (doc: ReturnType<typeof oneFloor>) => riserItemsForSheet(doc, riserSheets(doc)[0]!);
const closetBox = (items: readonly RiserItem[], id: string): Box => items.find((item): item is Box => item.kind === "box" && !!item.dash && item.trace?.kind === "closet" && item.trace.id === id)!;
const ownedBy = (items: readonly RiserItem[], key: string) => items.filter((item) => item.kind === "text" && item.label === key);

describe("closets on one floor", () => {
  for (const count of [2, 3]) {
    it(`stand side by side, never one over the other (${count} closets)`, () => {
      const doc = oneFloor(count);
      const page = riserLayout(doc).pages[0]!;
      expect(page.kind === "building" && page.strips).toBeFalsy();
      const items = draw(doc);
      const boxes = Array.from({ length: count }, (_, i) => closetBox(items, `c${i}`));
      for (const box of boxes) expect(box.y).toBeCloseTo(boxes[0]!.y, 3);
      const lefts = boxes.map((box) => box.x).sort((a, b) => a - b);
      for (let i = 1; i < count; i += 1) expect(lefts[i]! - lefts[i - 1]!).toBeGreaterThan(boxes[0]!.w);
    });
  }
});

describe("a closet dragged on the riser", () => {
  const doc = oneFloor(2);
  const before = draw(doc);
  const moved = act(doc, { type: "placeRiserCloset", closetId: "c1", dxIn: -1.25, dyIn: 2 });
  const after = draw(moved);

  it("stays where he drops it, with its own runs, and the other closet stays put", () => {
    const [was, now] = [closetBox(before, "c1"), closetBox(after, "c1")];
    expect(now.x - was.x).toBeCloseTo(-1.25, 3);
    expect(now.y - was.y).toBeCloseTo(2, 3);
    expect(closetBox(after, "c0")).toEqual(closetBox(before, "c0"));
    const group = riserLayout(doc).model.groups.find((one) => one.closetId === "c1")!;
    const [wasWords, nowWords] = [ownedBy(before, group.key)[0]!, ownedBy(after, group.key)[0]!];
    if (wasWords.kind !== "text" || nowWords.kind !== "text") throw new Error("no words");
    expect(nowWords.x - wasWords.x).toBeCloseTo(-1.25, 3);
    expect(nowWords.y - wasWords.y).toBeCloseTo(2, 3);
    const mdfGroup = riserLayout(doc).model.groups.find((one) => one.closetId === "c0")!;
    expect(ownedBy(after, mdfGroup.key)).toEqual(ownedBy(before, mdfGroup.key));
  });

  it("keeps its backbone glued to it", () => {
    const now = closetBox(after, "c1");
    const ends = after.flatMap((item) => {
      if (item.trace?.kind !== "backbone") return [];
      if (item.kind === "line") return [[item.x1, item.y1], [item.x2, item.y2]];
      if (item.kind === "path") return [[item.x, item.y], ...item.segments.map((seg) => [seg.x, seg.y])];
      return [];
    });
    const onBox = ends.some(([x, y]) => Math.abs(x! - (now.x + now.w)) < 0.01 && y! > now.y && y! < now.y + now.h);
    expect(onBox).toBe(true);
  });

  it("is saved in the job, goes back with 0, 0, and settles when it trades places", () => {
    expect(riserClosetPlaces(moved)).toEqual({ c1: { dxIn: -1.25, dyIn: 2 } });
    expect(riserClosetPlaces(act(moved, { type: "placeRiserCloset", closetId: "c1", dxIn: 0, dyIn: 0 }))).toEqual({});
    expect(riserClosetPlaces(act(moved, { type: "moveRiserCloset", closetId: "c1", toIndex: 0 }))).toEqual({});
  });

  it("may stand anywhere, past the Sheet's own box too; only a typed slip is refused", () => {
    const sheet = riserSheets(doc)[0]!;
    const far = act(doc, { type: "placeRiserCloset", closetId: "c1", dxIn: 30, dyIn: -20 });
    const box = closetBox(draw(far), "c1");
    expect(box.x).toBeGreaterThan(viewportBoxInches(sheet).w);
    expect(box.y).toBeLessThan(0);
    expect(() => act(doc, { type: "placeRiserCloset", closetId: "c1", dxIn: 400, dyIn: 0 })).toThrow("Move a closet on the riser less than 100 in");
    // A label goes as far: a foot was a fence nobody could see.
    const key = riserLayout(doc).model.groups[0]!.key;
    expect(() => act(doc, { type: "moveRiserLabel", key, dxIn: 30, dyIn: 0 })).not.toThrow();
  });

  it("still joins a closet dragged under its floor line", () => {
    const low = act(doc, { type: "placeRiserCloset", closetId: "c1", dxIn: -6, dyIn: 12 });
    const backbone = draw(low).filter((item) => item.trace?.kind === "backbone" && (item.kind === "line" || item.kind === "path"));
    expect(backbone.length).toBeGreaterThan(0);
  });
});

describe("the Viewport's frame is the only crop", () => {
  it("prints the riser cropped at the frame", () => {
    const doc = act(oneFloor(2), { type: "placeRiserCloset", closetId: "c1", dxIn: 30, dyIn: 0 });
    const page = new PdfPageBuilder();
    drawRiserSheet(page, doc as never, riserSheets(doc)[0]!);
    const ops = page.build().operators as string;
    expect(ops.indexOf(" W n")).toBeGreaterThan(-1);
    expect(ops.indexOf(" W n")).toBeLessThan(ops.indexOf(" l S"));
  });

  it("lets a page's SVG draw past its own box on the desk", () => {
    const css = readFileSync(new URL("../src/styles/desk.css", import.meta.url), "utf8");
    const rule = /\.viewport-world > svg\.riser-sheet,[^{]*\{\s*overflow: visible;/.exec(css);
    expect(rule).not.toBeNull();
    for (const kind of ["detail-sheet", "front-sheet", "patching-sheet-table"]) expect(rule![0]).toContain(`svg.${kind}`);
  });
});
