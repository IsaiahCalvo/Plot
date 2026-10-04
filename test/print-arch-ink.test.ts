import { describe, expect, it } from "vitest";
import { inflateSync } from "node:zlib";
import { applyAction, createProject, findSheet, renderIssuePdf, type PlotDocument } from "../src/document/index.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { drawWallScene, printRoomTagLines } from "../src/document/print-walls.ts";
import { ARCH_LINE_IN, ARCH_LINE_INK, ARCH_ROOM_PT, ARCH_TEXT_INK } from "../src/document/print-arch-ink.ts";
import { drawingScaleLabel, titleBlockScaleLabel, type Sheet } from "../src/document/sheet.ts";
import { scaleOfLabel } from "../src/document/scale.ts";
import { sheetScale, wallScene } from "../src/document/wall-scene.ts";

/**
 * The architecture prints gray and thin, as Schneider's floor-plan sets do:
 * walls, doors, swings, room outlines, room tags and door numbers. Devices,
 * bubbles and notes keep the black.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const apply = (doc: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((d, action) => applyAction({ document: d, action }), doc);

/** A 10 x 6 room, a door numbered 101A on its south wall, and a Zone named Office 104. */
function room(): PlotDocument {
  const doc = apply(createProject({ name: "Ink" }), { type: "createSheet", section: "B", buildingFloor: 1 });
  const walled = apply(doc, { type: "drawWalls", sheetId: S, points: [P(2, 2), P(12, 2), P(12, 8), P(2, 8)], closed: true, thicknessIn: 0.2 });
  const south = findSheet(walled, S)!.shapes.find((s) => s.geom.kind === "wall" && s.geom.a.yIn === 8)!;
  const withDoor = apply(walled, { type: "editWalls", sheetId: S, edit: { op: "addOpening", shapeId: south.id, id: "door-1", kind: "door", offsetIn: 5, widthIn: 0.75, side: 1 } });
  return apply(
    withDoor,
    { type: "editWalls", sheetId: S, edit: { op: "setOpening", shapeId: south.id, openingId: "door-1", patch: { number: "101A" } } },
    { type: "drawZone", sheetId: S, at: P(5, 5), name: "Office" },
  );
}

/** The same Sheet with its own Drawing Scale and no Underlay. */
function scaled(sheet: Sheet, label = `1/8" = 1'-0"`): Sheet {
  return { ...sheet, viewport: { ...sheet.viewport, drawingScale: label } };
}

function ops(sheet: Sheet): string {
  const page = new PdfPageBuilder();
  drawWallScene(page, sheet, wallScene(sheet));
  return page.build().operators;
}

const gray = "0.729 0.729 0.729";
const words = "0.6 0.6 0.6";

describe("the architecture prints gray", () => {
  it("strokes walls, openings and room outlines #BABABA at 0.5 pt, never the old #111", () => {
    expect(ARCH_LINE_INK).toBe("#bababa");
    expect(ARCH_LINE_IN * 72).toBeCloseTo(0.5, 5);
    const text = ops(findSheet(room(), S)!);
    expect(text).toContain(`${gray} RG\n0.5 w`);
    expect(text).not.toMatch(/0\.067 0\.067 0\.067 RG/);
    // No Zone tint on paper.
    expect(text).not.toMatch(/\/GA\d+ gs/);
  });

  it("prints the door number gray in a gray pill, the same size", () => {
    const text = ops(findSheet(room(), S)!);
    expect(text).toMatch(new RegExp(`${words} rg[\\s\\S]*?\\(101A\\) Tj`));
    expect(text).not.toMatch(/0\.075 0\.075 0\.075 rg[\s\S]*?\(101A\) Tj/);
  });

  it("prints the room tag gray and regular, with no paper area", () => {
    const text = ops(findSheet(room(), S)!);
    expect(ARCH_TEXT_INK).toBe("#999999");
    expect(text).toMatch(new RegExp(`/F1 ${ARCH_ROOM_PT} Tf[\\s\\S]*?\\(Office\\) Tj`));
    expect(text).not.toMatch(/\/F2 [\d.]+ Tf[\s\S]{0,80}\(Office\) Tj/);
    expect(text).not.toMatch(/sq in/);
    expect(text).not.toMatch(/0\.631 0\.384 0\.027/);
  });

  it("never prints the area, even when the Sheet has a scale (Isaiah, 2026-10-02)", () => {
    const plain = wallScene(findSheet(room(), S)!).zones[0]!;
    expect(printRoomTagLines(plain).map((line) => line.text)).toEqual(["Office"]);
    const zone = wallScene(scaled(findSheet(room(), S)!)).zones[0]!;
    expect(zone.area).toMatch(/sq ft$/);
    expect(printRoomTagLines(zone).map((line) => line.text)).toEqual(["Office"]);
    expect(ops(scaled(findSheet(room(), S)!))).not.toMatch(/sq ft\) Tj/);
  });
});

describe("a plan with its own scale and no Underlay", () => {
  it("reads the label as paper inches per real inch: printed on 11x17, 24/11 that on the canvas", () => {
    expect(scaleOfLabel(`1/8" = 1'-0"`)).toBeCloseTo((1 / 96) * (24 / 11), 8);
    expect(scaleOfLabel(`1" = 20'-0"`)).toBeCloseTo((1 / 240) * (24 / 11), 8);
    expect(scaleOfLabel("NTS")).toBeNull();
    expect(scaleOfLabel(null)).toBeNull();
  });

  it("prints that scale in the title block, not NTS, and measures rooms with it", () => {
    const sheet = scaled(findSheet(room(), S)!);
    expect(drawingScaleLabel(sheet)).toBe(`1/8" = 1'-0"`);
    expect(titleBlockScaleLabel(sheet)).toBe(`1/8" = 1'-0"`);
    expect(sheetScale(sheet)).toBeCloseTo((1 / 96) * (24 / 11), 8);
    expect(titleBlockScaleLabel(findSheet(room(), S)!)).toBe("NTS");
  });
});

describe("an empty Viewport", () => {
  it("never prints the word Viewport", async () => {
    const pdf = Buffer.from(await renderIssuePdf(room())).toString("latin1");
    const streams = [...pdf.matchAll(/stream\r?\n([\s\S]*?)endstream/g)].map((m) => {
      const raw = Buffer.from(m[1]!, "latin1");
      try { return inflateSync(raw).toString("latin1"); } catch { return raw.toString("latin1"); }
    });
    expect(streams.some((s) => /\(101A\) Tj/.test(s))).toBe(true);
    expect(streams.some((s) => /\(Viewport\) Tj/.test(s))).toBe(false);
  });
});
