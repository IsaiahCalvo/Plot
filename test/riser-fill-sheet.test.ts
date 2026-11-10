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
    // Two closets abreast with short labels grow too, as far as their words keep their lines.
    expect(texts(items)[0]!.sizePt).toBeGreaterThan(12);
  });

  it("draws a single column bigger, and never past the Sheet", () => {
    const doc = withClosets(schoolJob(2, { cameras: 4, doors: 2 }), [
      { id: "mdf", name: "MDF", floor: 1, room: "1-03" },
      { id: "idf2", name: "IDF 2", floor: 2, room: "2-10" },
    ]);
    const page = riserLayout(doc).pages[0]!;
    expect(page.kind === "building" && page.zoom).toBeGreaterThan(1.4);
    expect(page.kind === "building" && page.zoom).toBeLessThanOrEqual(2);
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

  it("draws each backbone on to the MDF's row, down a trunk at the Sheet's right edge", () => {
    const box = viewportBoxInches(sheets[0]!);
    const runs = items.filter((item) => item.kind === "path" && item.trace?.kind === "backbone" && item.segments.some((seg) => seg.x > box.w * 0.97));
    // Nine backbones; those to closets in the MDF's own row run along its floor instead.
    expect(runs.length).toBeGreaterThanOrEqual(6);
    for (const run of runs) if (run.kind === "path") for (const seg of run.segments) expect(seg.x).toBeLessThan(box.w);
    // The line says it: no "to MDF" words, and no break mark left on a stub.
    expect(texts(items).some((item) => /Backbone: [^|]*to MDF/.test(item.text))).toBe(false);
  });

  it("keeps every word and box on the Sheet, with one floor line under the floor's last row", () => {
    const box = viewportBoxInches(sheets[0]!);
    const lines = floorLines(items, box.w).sort((a, b) => a - b);
    // Three rows of one floor are one floor: a single line and name (SE-011: one floor, one band).
    expect(lines.length).toBe(1);
    expect(texts(items).filter((item) => item.text === "1st Floor")).toHaveLength(1);
    for (const item of texts(items)) {
      expect(item.y).toBeGreaterThan(0);
      expect(item.y).toBeLessThan(box.h);
      // No line of words sits on a floor line.
      expect(lines.some((y) => Math.abs(item.y - item.sizePt / 72 / 3 - y) < item.sizePt / 72 / 3)).toBe(false);
    }
  });
});

describe("three closets on one floor", () => {
  let doc = schoolJob(1, { cameras: 9, doors: 3 });
  doc = withClosets(doc, [
    { id: "mdf", name: "MDF", floor: 1, room: "1-03" },
    { id: "idf2", name: "IDF 2", floor: 1, room: "1-40" },
    { id: "idf3", name: "IDF 3", floor: 1, room: "1-60" },
  ]);
  const cameras = doc.devices.filter((device) => device.name.startsWith("C-"));
  doc = act(doc, { type: "setHomeCloset", deviceIds: cameras.slice(0, 3).map((device) => device.id), closetId: "idf2" });
  doc = act(doc, { type: "setHomeCloset", deviceIds: cameras.slice(3, 6).map((device) => device.id), closetId: "idf3" });
  doc = act(doc, { type: "addBackbone", id: "b2", fromClosetId: "idf2", toClosetId: "mdf" });
  doc = act(doc, { type: "addBackbone", id: "b3", fromClosetId: "idf3", toClosetId: "mdf" });

  it("go in rows on one Sheet so the words draw bigger than Schneider's 5 pt, columns no tighter than abreast", () => {
    const pages = riserLayout(doc).pages;
    expect(pages.length).toBe(1);
    const page = pages[0]!;
    if (page.kind !== "building") throw new Error("no building page");
    expect(page.zoom).toBeGreaterThan(1.2);
    expect(page.strips!.length).toBeGreaterThan(1);
    for (const strip of page.strips!) expect(strip.columns[0]!.f).toBeGreaterThanOrEqual(0.6);
    const sheet = riserSheets(doc)[0]!;
    const box = viewportBoxInches(sheet);
    const items = riserItemsForSheet(doc, sheet);
    expect(items.filter((item) => item.kind === "box" && item.dash).length).toBe(3);
    for (const item of items) {
      if (item.kind === "box") expect(item.y + item.h).toBeLessThan(box.h);
      if (item.kind === "text") expect(item.y).toBeLessThan(box.h);
    }
  });

  it("joins rows next to each other straight, with no loop out to a trunk", () => {
    const items = riserItemsForSheet(doc, riserSheets(doc)[0]!);
    const runs = items.flatMap((item) => (item.kind === "path" && item.trace?.kind === "backbone" ? [item] : []));
    // Straight runs that lie flat: a join by the trunk has two (out and back), a straight join one at most.
    const flat = runs.map((run) => {
      let at = { x: run.x, y: run.y };
      let count = 0;
      for (const seg of run.segments) {
        if (seg.kind !== "C" && Math.abs(seg.y - at.y) < 0.001 && Math.abs(seg.x - at.x) > 0.05) count += 1;
        at = { x: seg.x, y: seg.y };
      }
      return count;
    });
    expect(Math.min(...flat)).toBeLessThanOrEqual(1);
  });

  it("stands the trunk between rows next to the drawing, not out at the Sheet's edge", () => {
    const sheet = riserSheets(doc)[0]!;
    const box = viewportBoxInches(sheet);
    const items = riserItemsForSheet(doc, sheet);
    const boxes = items.flatMap((item) => (item.kind === "box" ? [item.x + item.w] : []));
    const runs = items.flatMap((item) => (item.kind === "path" && item.trace?.kind === "backbone" ? [Math.max(item.x, ...item.segments.map((seg) => seg.x))] : []));
    expect(runs.length).toBeGreaterThan(0);
    const trunk = Math.max(...runs);
    // Right of every box, and no farther than a short step past the words (South Amboy C02's empty loop).
    expect(trunk).toBeGreaterThan(Math.max(...boxes));
    expect(trunk).toBeLessThan(box.w);
    const words = Math.max(...texts(items).filter((item) => !item.italic).map((item) => item.x));
    expect(trunk - Math.max(words, ...boxes)).toBeLessThan(box.w * 0.25);
  });
});

describe("floors cut into Sheets", () => {
  it("keeps the short floors together over one floor that fills a Sheet", async () => {
    const { riserFloorSplit } = await import("../src/document/riser/riser-pages.ts");
    // Bottom up: Cape May PD's first floor fills C01; floors 2 and 3 share C02 instead of a Sheet each.
    expect(riserFloorSplit([700, 60, 60], 720)).toEqual([1, 2]);
    expect(riserFloorSplit([300, 300, 300, 300, 300, 300, 300], 1300)).toEqual([4, 3]);
  });
});

describe("one-closet buildings share a riser Sheet", () => {
  function twoSchools() {
    let doc = schoolJob(2, { cameras: 3, doors: 1 });
    doc = act(doc, { type: "setSheetBuilding", sheetId: "B1", building: "North School" });
    doc = act(doc, { type: "setSheetBuildingFloor", sheetId: "B2", buildingFloor: 1 });
    doc = act(doc, { type: "setSheetBuilding", sheetId: "B2", building: "South School" });
    return withClosets(doc, [
      { id: "n", name: "MDF", floor: 1, building: "North School" },
      { id: "s", name: "MDF", floor: 1, building: "South School" },
    ]);
  }

  it("draws both schools on one Sheet, each under its name, bigger than Schneider's sizes", () => {
    const doc = twoSchools();
    const pages = riserLayout(doc).pages.filter((page) => page.kind === "building");
    expect(pages).toHaveLength(1);
    const page = pages[0]!;
    expect(page.kind === "building" && page.shared).toBe(true);
    expect(page.kind === "building" ? page.zoom : 0).toBeGreaterThan(1);
    const items = riserItemsForSheet(doc, riserSheets(doc).find((sheet) => sheet.titleBlock.drawingTitle.includes("Riser") && !sheet.titleBlock.drawingTitle.includes("Campus"))!);
    const names = items.flatMap((item) => (item.kind === "text" && item.bold && /School$/.test(item.text) ? [item] : []));
    expect(names.map((item) => item.text).sort()).toEqual(["North School", "South School"]);
    const boxes = items.filter((item): item is Extract<RiserItem, { kind: "box" }> => item.kind === "box" && !!item.dash);
    expect(boxes).toHaveLength(2);
    // Neither closet's box lies over the other's.
    const [a, b] = boxes;
    expect(a!.x + a!.w <= b!.x || b!.x + b!.w <= a!.x || a!.y + a!.h <= b!.y || b!.y + b!.h <= a!.y).toBe(true);
  });
});

describe("floor names from the plans", () => {
  it("reads Ground, First and Second off plan titles, and keeps Plot's own where they agree", async () => {
    const { planFloorNames, floorNameIn, supOf } = await import("../src/document/riser/riser-words.ts");
    const names = planFloorNames([
      { name: "Ground Floor Plan", buildingFloor: 1 },
      { name: "First Floor Plan", buildingFloor: 2 },
      { name: "Second Floor Plan - East", buildingFloor: 3 },
      { name: "Second Floor Plan - West", buildingFloor: 3 },
      { name: "Gym, First Floor Plan", building: "Gym", buildingFloor: 1 },
      { name: "Site Plan", building: "Gym", buildingFloor: 1 },
    ]);
    expect([1, 2, 3].map((floor) => floorNameIn(names, "", floor))).toEqual(["Ground Floor", "1st Floor", "2nd Floor"]);
    expect(names).not.toHaveProperty("gym|1");
    expect(floorNameIn(names, "Gym", 1)).toBe("1st Floor");
    expect(supOf("2nd Floor")).toEqual([1, 3]);
    expect(supOf("Ground Floor")).toEqual([0, 0]);
  });

  it("draws one floor line for a floor whose closets stand in rows", () => {
    const doc = withClosets(schoolJob(1, { cameras: 4, doors: 2 }), [
      { id: "a", name: "MDF", floor: 1 },
      { id: "b", name: "IDF 1", floor: 1 },
      { id: "c", name: "IDF 2", floor: 1 },
    ]);
    const page = riserLayout(doc).pages[0]!;
    if (page.kind !== "building" || !page.strips || page.strips.length < 2) return;
    const words = texts(riserItemsForSheet(doc, riserSheets(doc)[0]!));
    expect(words.filter((item) => item.text === "1st Floor")).toHaveLength(1);
  });
});

describe("the campus Sheet", () => {
  it("lets short closet names draw narrower buildings, never under the least width", async () => {
    const { CAMPUS, campusColMin } = await import("../src/document/riser/riser-pages.ts");
    const model = (name: string) => ({ buildings: [{ name: "A", floors: [1] }], closets: [{ closet: { id: "c", name, floor: 1, building: "A", buildingFloor: 1 }, main: false }], backbones: [] }) as never;
    expect(campusColMin(model("MDF"))).toBe(CAMPUS.colLeast);
    expect(campusColMin(model("Main Distribution Frame in the Administration Building Basement"))).toBe(CAMPUS.colMin);
  });
});
