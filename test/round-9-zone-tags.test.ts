import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, renderIssuePdf, type PlotDocument } from "../src/document/index.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { loadPlanText, planTextNow } from "../src/document/plan-text-read.ts";
import { placeZoneTag, planNamesRoom, zoneTagRect, type PlanTextBox } from "../src/document/plan-text.ts";
import { viewportBoxInches, type Sheet } from "../src/document/sheet.ts";
import { wallScene, ZONE_AREA_PT, ZONE_LINE_IN, ZONE_NAME_PT } from "../src/document/wall-scene.ts";
import { wallSceneAboveSvg } from "../src/sheet/wall-svg.ts";

/**
 * Round 9, critique 8 leftover: a Zone's name printed on top of the
 * architect's room label. With a PDF plan, the tag now steps off the plan's
 * words to a clear spot in the room, or hides when the plan already names the
 * room the same, on the desk and on the issued page alike.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const TYPE = { namePt: ZONE_NAME_PT, areaPt: ZONE_AREA_PT, lineIn: ZONE_LINE_IN };
const DEMO_PDF = readFileSync(path.resolve(import.meta.dirname, "../scripts/demo/demo-floor-plan.pdf"));

function apply(document: PlotDocument, ...actions: Action[]): PlotDocument {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}
const sheetOf = (doc: PlotDocument): Sheet => doc.sections.find((section) => section.letter === "B")!.sheets[0]!;

/** The demo plan, with a walled room drawn round its "OPEN OFFICE" label (center 16.38, 9.35 in the Viewport). */
function roomOverLabel(name: string): PlotDocument {
  const doc = apply(
    createProject({ name: "Zone tags" }),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    { type: "placeUnderlay", sheetId: S, fileName: "Plan.pdf", mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(DEMO_PDF), page: 1, pageCount: 1, sourceWidth: 3024, sourceHeight: 2160 },
    { type: "drawWalls", sheetId: S, points: [P(13.38, 7.35), P(19.38, 7.35), P(19.38, 11.35), P(13.38, 11.35)], closed: true, thicknessIn: 0.1 },
    { type: "drawZone", sheetId: S, at: P(14, 8), name },
  );
  return doc;
}

const overlapsAny = (rect: { x0: number; y0: number; x1: number; y1: number }, boxes: readonly PlanTextBox[]) =>
  boxes.some((box) => rect.x0 < box.x1 && rect.x1 > box.x0 && rect.y0 < box.y1 && rect.y1 > box.y0);

describe("placing a Zone tag off the plan's words (pure)", () => {
  const ring = [P(0, 0), P(6, 0), P(6, 4), P(0, 4)];
  const label: PlanTextBox = { text: "OPEN OFFICE", x0: 2.3, y0: 1.9, x1: 3.7, y1: 2.1 };

  it("keeps the room's pole when nothing is written there", () => {
    expect(placeZoneTag({ ring, at: P(3, 2), name: "Staff", area: "240 sq ft", boxes: [{ ...label, x0: 0.2, x1: 0.8, y0: 0.2, y1: 0.4 }], type: TYPE })).toEqual({ at: P(3, 2), hidden: false });
  });

  it("moves to the nearest clear spot inside the room when the label sits on the pole", () => {
    const place = placeZoneTag({ ring, at: P(3, 2), name: "Staff Area", area: "240 sq ft", boxes: [label], type: TYPE });
    expect(place.hidden).toBe(false);
    const rect = zoneTagRect(place.at, "Staff Area", "240 sq ft", TYPE);
    expect(overlapsAny(rect, [label])).toBe(false);
    expect(rect.x0).toBeGreaterThan(0);
    expect(rect.y0).toBeGreaterThan(0);
    expect(rect.x1).toBeLessThan(6);
    expect(rect.y1).toBeLessThan(4);
    expect(Math.hypot(place.at.xIn - 3, place.at.yIn - 2)).toBeLessThan(0.6);
  });

  it("hides when the plan already says the name, in one run or two", () => {
    expect(placeZoneTag({ ring, at: P(3, 2), name: "Open Office", area: "x", boxes: [label], type: TYPE }).hidden).toBe(true);
    const two = [{ text: "CLASSROOM", x0: 2.4, y0: 1.8, x1: 3.6, y1: 2 }, { text: "102", x0: 2.8, y0: 2.05, x1: 3.2, y1: 2.25 }];
    expect(planNamesRoom("Classroom 102", ring, two)).toBe(true);
    // A label outside the room does not hide it.
    expect(planNamesRoom("Open Office", ring, [{ ...label, x0: 8, x1: 9 }])).toBe(false);
  });

  it("stays put when no spot in the room is clear", () => {
    const small = [P(0, 0), P(1, 0), P(1, 0.5), P(0, 0.5)];
    const cover = { text: "X", x0: -1, y0: -1, x1: 2, y1: 2 };
    expect(placeZoneTag({ ring: small, at: P(0.5, 0.25), name: "Tiny", area: "a", boxes: [cover], type: TYPE })).toEqual({ at: P(0.5, 0.25), hidden: false });
  });
});

describe("the same spot on the desk and on the issued page", () => {
  it("reads the PDF's words in Viewport inches", async () => {
    const boxes = await loadPlanText(sheetOf(roomOverLabel("Staff Area")));
    const open = boxes.find((box) => box.text === "OPEN OFFICE")!;
    expect(open.x0).toBeCloseTo(15.49, 1);
    expect(open.y0).toBeCloseTo(9.02, 1);
  });

  it("moves the tag off OPEN OFFICE on screen and prints it where the screen drew it", async () => {
    const doc = roomOverLabel("Staff Area");
    const sheet = sheetOf(doc);
    const boxes = await loadPlanText(sheet);
    expect(planTextNow(sheet)).toBe(boxes);
    const zone = wallScene(sheet, planTextNow(sheet)).zones[0]!;
    expect(zone.hidden).toBeUndefined();
    expect(overlapsAny(zoneTagRect(zone.at, zone.name, zone.area, TYPE), boxes)).toBe(false);
    expect(Math.hypot(zone.at.xIn - 16.38, zone.at.yIn - 9.35)).toBeGreaterThan(0.1);
    // Screen: the name's x in the SVG is the tag's anchor.
    const svg = wallSceneAboveSvg(wallScene(sheet, planTextNow(sheet)), sheet, 96);
    const x = Number(/class="zone-name" x="([\d.]+)"/.exec(svg)![1]);
    expect(x / 96).toBeCloseTo(zone.at.xIn, 2);
    // Paper: pdf.js finds the name once, centered on the same anchor.
    const pdfjs = (await import(/* @vite-ignore */ "pdfjs-dist/legacy/build/pdf.mjs" as string)) as typeof import("pdfjs-dist");
    const pdf = await pdfjs.getDocument({ data: await renderIssuePdf(doc), verbosity: 0 }).promise;
    const items = (await (await pdf.getPage(1)).getTextContent()).items.filter((item) => "str" in item && item.str === "Staff Area") as { transform: number[]; width: number }[];
    expect(items).toHaveLength(1);
    const view = viewportBoxInches(sheet);
    // A new job prints on 11x17: the canvas sits 18 pt in, at 33 pt a canvas inch (2026-10-04).
    const centerIn = (items[0]!.transform[4]! + items[0]!.width / 2 - 18) / 33 - view.x;
    expect(centerIn).toBeCloseTo(zone.at.xIn, 1);
    await pdf.destroy();
  });

  it("hides the tag on both when the plan already names the room", async () => {
    const doc = roomOverLabel("Open Office");
    const sheet = sheetOf(doc);
    await loadPlanText(sheet);
    expect(wallScene(sheet, planTextNow(sheet)).zones[0]!.hidden).toBe(true);
    expect(wallSceneAboveSvg(wallScene(sheet, planTextNow(sheet)), sheet, 96)).not.toContain("zone-name");
    const pdfjs = (await import(/* @vite-ignore */ "pdfjs-dist/legacy/build/pdf.mjs" as string)) as typeof import("pdfjs-dist");
    const pdf = await pdfjs.getDocument({ data: await renderIssuePdf(doc), verbosity: 0 }).promise;
    const words = (await (await pdf.getPage(1)).getTextContent()).items.map((item) => ("str" in item ? item.str : ""));
    expect(words.filter((word) => /open office/i.test(word))).toEqual(["OPEN OFFICE"]);
    await pdf.destroy();
  });

  it("without a PDF plan the tag sits at the room's pole as before", () => {
    const doc = apply(
      createProject({ name: "No plan" }),
      { type: "createSheet", section: "B", buildingFloor: 1 },
      { type: "drawWalls", sheetId: S, points: [P(2, 2), P(8, 2), P(8, 6), P(2, 6)], closed: true, thicknessIn: 0.1 },
      { type: "drawZone", sheetId: S, at: P(4, 4), name: "Gym" },
    );
    const sheet = sheetOf(doc);
    expect(planTextNow(sheet)).toBeUndefined();
    expect(wallScene(sheet, planTextNow(sheet)).zones[0]!.at.xIn).toBeCloseTo(5, 1);
  });
});
