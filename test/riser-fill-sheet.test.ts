import { describe, expect, it } from "vitest";
import type { RiserItem } from "../src/document/riser/riser-items.ts";
import { riserItemsForSheet, riserLayout } from "../src/document/riser/riser-sheets.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";
import { act, riserSheets, schoolJob, withClosets } from "./riser-helpers.ts";

/**
 * Risers fill their Sheets, as every SE-011 riser Sheet does (Nov 9 look pass, gaps 7 and S2): the floors share
 * the whole height, a small riser is drawn bigger, and more closets on one floor than stand abreast go in rows.
 */

const texts = (items: readonly RiserItem[]) => items.flatMap((item) => (item.kind === "text" ? [item] : []));
const floorLines = (items: readonly RiserItem[], w: number) => items.flatMap((item) => (item.kind === "line" && item.y1 === item.y2 && Math.abs(item.x2 - item.x1) > w * 0.9 ? [item.y1] : []));

describe("a riser fills its Sheet", () => {
  it("runs one floor's band to the foot of the Sheet and draws a one-closet riser bigger", () => {
    const doc = withClosets(schoolJob(1, { cameras: 4, doors: 2 }), [
      { id: "mdf", name: "MDF", floor: 1, room: "1-03" },
      { id: "idf", name: "IDF", floor: 1, room: "1-40" },
    ]);
    const one = act(doc, { type: "setHomeCloset", deviceIds: doc.devices.map((device) => device.id), closetId: "mdf" });
    const sheet = riserSheets(one)[0]!;
    const box = viewportBoxInches(sheet);
    const items = riserItemsForSheet(one, sheet);
    const lines = floorLines(items, box.w);
    expect(lines.length).toBe(1);
    expect(lines[0]!).toBeGreaterThan(box.h * 0.95);
    expect(lines[0]!).toBeLessThan(box.h);
    // Two closets abreast need the full width: Schneider's sizes stay.
    expect(Math.round(texts(items)[0]!.sizePt)).toBe(11);
  });

  it("draws a single column bigger, and never past the Sheet", () => {
    const doc = withClosets(schoolJob(2, { cameras: 4, doors: 2 }), [
      { id: "mdf", name: "MDF", floor: 1, room: "1-03" },
      { id: "idf2", name: "IDF 2", floor: 2, room: "2-10" },
    ]);
    const page = riserLayout(doc).pages[0]!;
    expect(page.kind === "building" && page.zoom).toBe(1.5);
    const sheet = riserSheets(doc)[0]!;
    const box = viewportBoxInches(sheet);
    const items = riserItemsForSheet(doc, sheet);
    for (const item of items) {
      if (item.kind === "box") {
        expect(item.x).toBeGreaterThan(0);
        expect(item.x + item.w).toBeLessThan(box.w);
        expect(item.y + item.h).toBeLessThan(box.h);
      }
    }
    expect(Math.max(...floorLines(items, box.w))).toBeGreaterThan(box.h * 0.95);
  });
});

describe("ten closets on one floor", () => {
  let doc = schoolJob(1, { cameras: 20, doors: 0 });
  const names = ["MDF", ...Array.from({ length: 9 }, (_, i) => `IDF ${i + 2}`)];
  doc = withClosets(doc, names.map((name, i) => ({ id: `c${i}`, name, floor: 1, room: `1-${10 + i}` })));
  doc.devices.forEach((device, i) => {
    doc = act(doc, { type: "setHomeCloset", deviceIds: [device.id], closetId: `c${i % 10}` });
  });
  for (let i = 1; i < 10; i += 1) doc = act(doc, { type: "addBackbone", id: `bb${i}`, fromClosetId: `c${i}`, toClosetId: "c0" });
  const layout = riserLayout(doc);
  const sheets = riserSheets(doc);
  const items = riserItemsForSheet(doc, sheets[0]!);

  it("stands them in rows on one Sheet, no column narrower than half of Schneider's", () => {
    expect(layout.pages.length).toBe(1);
    const page = layout.pages[0]!;
    if (page.kind !== "building") throw new Error("no building page");
    expect(page.strips?.length).toBe(3);
    for (const strip of page.strips!) expect(strip.columns[0]!.f).toBeGreaterThanOrEqual(0.5);
    expect(page.title).toBe("Security Systems Riser");
    const boxes = items.filter((item) => item.kind === "box" && item.dash);
    expect(boxes.length).toBe(10);
  });

  it("keeps a group's words on a few lines", () => {
    const byLabel = new Map<string, number>();
    for (const item of texts(items)) if (item.label) byLabel.set(item.label, (byLabel.get(item.label) ?? 0) + 1);
    expect(byLabel.size).toBe(10);
    expect(Math.max(...byLabel.values())).toBeLessThanOrEqual(3);
  });

  it("says where a backbone goes when its other closet is in another row", () => {
    const words = texts(items).map((item) => item.text).join(" | ");
    expect(words).toMatch(/Backbone: [^|]*to MDF/);
  });

  it("keeps every word and box on the Sheet, each row's words over its own floor line", () => {
    const box = viewportBoxInches(sheets[0]!);
    const lines = floorLines(items, box.w).sort((a, b) => a - b);
    expect(lines.length).toBe(3);
    for (const item of texts(items)) {
      expect(item.y).toBeGreaterThan(0);
      expect(item.y).toBeLessThan(box.h);
      // No line of words sits on a floor line.
      expect(lines.some((y) => Math.abs(item.y - item.sizePt / 72 / 3 - y) < item.sizePt / 72 / 3)).toBe(false);
    }
  });
});
