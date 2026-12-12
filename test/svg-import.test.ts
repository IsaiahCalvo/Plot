import { describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { findSheet, viewportBoxInches } from "../src/document/sheet.ts";
import { svgImport } from "../src/document/svg-import.ts";
import { readSvg } from "../src/document/svg-read.ts";
import { simplify, svgShapes } from "../src/document/svg-shapes.ts";
import { createHistory, applyWithHistory } from "../src/document/history.ts";

const NOW = new Date("2026-11-24T12:00:00Z");
const job = (): PlotDocument => newProjectDocument({ name: "Svg Test", now: NOW });

const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="48" viewBox="0 0 200 100">
  <g transform="translate(10 10)" fill="#0062e6">
    <path d="M0 0h40a40 40 0 0 1 0 80H0z M10 10v60h30a30 30 0 0 0 0-60z"/>
    <circle cx="130" cy="40" r="35" fill="none" stroke="#222" stroke-width="4"/>
    <text x="0" y="95" font-size="10">PLOT</text>
  </g>
</svg>`;

let n = 0;
const ids = (): string => `svg-${++n}`;

describe("svgShapes", () => {
  it("keeps 96 px to the inch, centers on the spot and keeps paint", () => {
    const placed = svgShapes(readSvg(LOGO), { at: { xIn: 10, yIn: 6 }, room: { w: 30, h: 20 }, newId: ids });
    expect(placed.shrunk).toBe(false);
    expect(placed.scale).toBeCloseTo(1 / 96, 9);
    const kinds = placed.shapes.map((s) => s.geom.kind);
    expect(kinds).toEqual(["polyline", "circle", "text"]);
    const d = placed.shapes[0]!;
    expect(d.fill).toEqual({ kind: "solid", color: "#0062e6" });
    expect(d.geom.kind === "polyline" && d.geom.closed && d.geom.holes?.length).toBe(1);
    const circle = placed.shapes[1]!;
    expect(circle.stroke.color).toBe("#222222");
    // 4 user units at 0.48 px each, at 96 px to the inch.
    expect(circle.stroke.weightIn).toBeCloseTo((4 * 0.48) / 96, 4);
    expect(circle.fill).toBeUndefined();
    expect(circle.geom.kind === "circle" && circle.geom.r).toBeCloseTo((35 * 0.48) / 96, 4);
  });

  it("shrinks a drawing bigger than the Viewport and keeps it inside", () => {
    const big = `<svg xmlns="http://www.w3.org/2000/svg" width="5000" height="1000"><rect x="0" y="0" width="5000" height="1000" fill="none" stroke="#000"/></svg>`;
    const placed = svgShapes(readSvg(big), { at: { xIn: 0, yIn: 0 }, room: { w: 30, h: 20 }, newId: ids });
    expect(placed.shrunk).toBe(true);
    const g = placed.shapes[0]!.geom;
    expect(g.kind).toBe("rectangle");
    if (g.kind !== "rectangle") return;
    expect(g.b.xIn - g.a.xIn).toBeCloseTo(24, 3);
    expect(g.a.xIn).toBeGreaterThanOrEqual(0);
    expect(g.a.yIn).toBeGreaterThanOrEqual(0);
  });

  it("says so when there is nothing to place", () => {
    expect(() => svgShapes(readSvg(`<svg xmlns="http://www.w3.org/2000/svg"><defs/></svg>`), { at: { xIn: 1, yIn: 1 }, room: { w: 30, h: 20 }, newId: ids })).toThrow(/no lines, shapes or words/);
  });

  it("simplifies a straight run to its ends", () => {
    const line = Array.from({ length: 50 }, (_, i) => ({ xIn: i / 10, yIn: 0 }));
    expect(simplify(line, 0.001)).toHaveLength(2);
  });
});

describe("svgImport onto a Page", () => {
  it("places grouped, picked Annotations in one undo step", () => {
    const doc = job();
    const sheet = findSheet(doc, "B1")!;
    const imported = svgImport({ text: LOGO, fileName: "logo.svg", sheet, newId: ids });
    expect(imported.words).toMatch(/^Placed logo.svg: 3 Annotations, grouped\./);
    const history = createHistory();
    history.reset(doc);
    const next = applyWithHistory({ history, document: doc, action: imported.action, label: "Import SVG", now: NOW });
    const after = findSheet(next, "B1")!;
    expect(after.shapes.length).toBe(sheet.shapes.length + 3);
    const group = next.groups.find((g) => g.id === imported.action.groupId);
    expect(group?.members).toHaveLength(3);
    expect(next.selection.kind === "pick" && next.selection.items.length).toBe(3);
    const undone = history.undo();
    expect(findSheet(undone!.document, "B1")!.shapes.length).toBe(sheet.shapes.length);
    // Lands inside the Viewport.
    const room = viewportBoxInches(after);
    for (const shape of after.shapes.slice(-3)) {
      if (shape.geom.kind === "circle") expect(shape.geom.cx).toBeLessThan(room.w);
    }
  });

  it("refuses an empty, broken or non-SVG file in plain words", () => {
    const sheet = findSheet(job(), "B1")!;
    expect(() => svgImport({ text: "  ", fileName: "a.svg", sheet })).toThrow("a.svg is empty.");
    expect(() => svgImport({ text: "<svg><path d='M0 0", fileName: "b.svg", sheet })).toThrow(/Plot can't read b.svg/);
    expect(() => svgImport({ text: "{\"not\":\"svg\"}", fileName: "c.svg", sheet })).toThrow(/Plot can't read c.svg/);
  });

  it("is refused on a locked Annotations Layer", () => {
    const doc = job();
    const locked = applyAction({ document: doc, action: { type: "setSheetLayerLocked", sheetId: "B1", layerId: "layer-shapes", locked: true }, now: NOW });
    const imported = svgImport({ text: LOGO, fileName: "logo.svg", sheet: findSheet(locked, "B1")!, newId: ids });
    expect(() => applyAction({ document: locked, action: imported.action, now: NOW })).toThrow(/locked/);
  });
});
