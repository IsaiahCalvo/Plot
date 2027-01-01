import { readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import type { Shape } from "../src/document/shapes.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { documentWithoutMarks, sheetWithoutMarks } from "../src/sheet/marks-hidden.ts";
import { gridStepPt, pageLookStyle, pointsPerFoot, printedPointPx } from "../src/sheet/page-look.ts";
import { layerBox } from "../src/shell/board-looks.ts";
import { rightStripHtml } from "../src/shell/context-rail.ts";
import { cameraZoomFor, printedPerCanvas, realZoom, setRealSize } from "../src/shell/real-size.ts";
import { viewRows } from "../src/shell/view-rows.ts";
import { gridShown, gridUnitPick } from "../src/shell/view-settings.ts";
import { marksHidden } from "../src/shell/view-store.ts";
import { pagesNow, pickColumns, pickPages, pickScroll, scrollNow, WHOLE_SET_OFF } from "../src/shell/whole-set-layout.ts";

const css = (name: string): string => readFileSync(`src/styles/${name}`, "utf8");
const mark = (id: string, kind: string): Shape => ({ id, geom: { kind } }) as unknown as Shape;
const page = (more: object = {}): Sheet => ({ id: "B1", shapes: [], viewport: {}, ...more }) as unknown as Sheet;

afterEach(() => {
  marksHidden.set(false);
  setRealSize(undefined);
});

describe("100% is the printed page at Survey's 72 px to the inch (KAL-1001, D53)", () => {
  it("reads an 11x17 job by the page that prints, not by the drawing it is laid out on", () => {
    setRealSize("ansiB");
    // The 36 in drawing prints 17 in wide or less: at 100% that sheet is 11/24 of 36 x 72 px across, as Survey shows it.
    const wide = 36 * 96 * cameraZoomFor(1);
    expect(wide).toBeCloseTo(36 * (11 / 24) * 72, 6);
    expect(realZoom(cameraZoomFor(1))).toBeCloseTo(1, 6);
    expect(realZoom(cameraZoomFor(0.68))).toBeCloseTo(0.68, 6);
  });

  it("leaves an Arch D job, which prints as it is drawn, alone", () => {
    setRealSize(undefined);
    expect(printedPerCanvas(undefined)).toBe(1);
    expect(realZoom(0.75)).toBeCloseTo(1, 6);
  });
});

describe("the View card's rows (KAL-1001, D54)", () => {
  it("starts as one Page at a time, with Columns there but off", () => {
    expect(viewRows(WHOLE_SET_OFF, "fit-sheet")).toEqual({ fit: "Page", pages: "Single", columnsLabel: "Columns", columns: "Grid only", scroll: "Page by page", grid: false });
    expect(viewRows(WHOLE_SET_OFF, null).fit).toBe("Custom");
  });

  it("counts a grid's columns, and its rows when it runs across", () => {
    const grid = pickPages(WHOLE_SET_OFF, "grid");
    expect(viewRows(grid, null)).toMatchObject({ pages: "Grid", columns: "Auto", scroll: "Down", grid: true });
    expect(viewRows(pickColumns(grid, 3), null).columns).toBe("3 across");
    expect(viewRows(pickScroll(pickColumns(grid, 3), "across"), null)).toMatchObject({ columnsLabel: "Rows", columns: "3 down", scroll: "Across" });
    expect(viewRows(pickColumns(pickColumns(grid, 3), null), null).columns).toBe("Auto");
  });

  it("goes back to one Page at a time, and keeps the columns for the next grid", () => {
    const grid = pickColumns(pickPages(WHOLE_SET_OFF, "grid"), 4);
    const single = pickScroll(pickPages(grid, "column"), "page");
    expect(single.on).toBe(false);
    expect([pagesNow(single), scrollNow(single)]).toEqual(["column", "page"]);
    expect(pickPages(single, "grid")).toMatchObject({ on: true, columns: 4 });
  });

  it("stands at the foot of the right strip with Full screen under it", () => {
    const html = rightStripHtml();
    expect(html).toMatch(/data-view-open aria-haspopup="dialog" aria-expanded="false" aria-label="View"/);
    expect(html.indexOf("data-full-screen")).toBeGreaterThan(html.indexOf("data-view-open"));
    expect(html).toContain('aria-label="Full screen"');
  });

  it("fades out as every menu does", () => {
    expect(readFileSync("src/shell/leave-fade.ts", "utf8")).toContain(".view-card, .view-flyout, .marks-hidden-chip");
  });
});

describe("the Page grid and Paper (KAL-1001, D54)", () => {
  const scaled = page({ viewport: { drawingScale: `1/8" = 1'-0"` } });

  it("sizes them in points of the page that prints", () => {
    expect(printedPointPx(undefined)).toBeCloseTo(96 / 72, 6);
    expect(printedPointPx("ansiB")).toBeCloseTo((96 / 72) * (24 / 11), 6);
  });

  it("follows each Page's Drawing Scale for a size in feet, and keeps the half inch with none", () => {
    // 1/8 in to the foot is 9 points on the 11x17 the scale is named for, and 24/11 of that on Arch D.
    expect(pointsPerFoot(scaled, "ansiB")).toBeCloseTo(9, 6);
    expect(pointsPerFoot(scaled, undefined)).toBeCloseTo((9 * 24) / 11, 6);
    expect(gridStepPt(scaled, "ansiB", 36, 10)).toBeCloseTo(90, 6);
    expect(gridStepPt(page(), "ansiB", 36, 10)).toBe(36);
    expect(gridStepPt(page({ notToScale: true, viewport: { drawingScale: `1/8" = 1'-0"` } }), "ansiB", 36, 10)).toBe(36);
    // Survey's least and most, 2 and 720 points.
    expect(gridStepPt(scaled, "ansiB", 36, 0.01)).toBe(2);
    expect(gridStepPt(scaled, "ansiB", 36, 9999)).toBe(720);
    // A paper size never looks at the scale.
    expect(gridStepPt(scaled, "ansiB", 18, null)).toBe(18);
  });

  it("writes both on the Page's slot, the foot only with a scale", () => {
    const job = { printPaper: "ansiB" } as unknown as PlotDocument;
    expect(pageLookStyle(job, scaled)).toBe(";--paper-pt:2.9091;--foot-pt:9");
    expect(pageLookStyle(job, page())).toBe(";--paper-pt:2.9091");
  });

  it("keeps the size when the unit goes from inches to millimeters and back", () => {
    const normal = { density: "normal", customValue: 0.5, customUnit: "in" };
    const mm = gridUnitPick(normal, "mm");
    expect(mm).toMatchObject({ customUnit: "mm", customValue: 12.7 });
    expect(gridUnitPick({ density: "custom", customValue: 12.7, customUnit: "mm" }, "in").customValue).toBe(0.5);
    expect(gridUnitPick(normal, "ft")).toMatchObject({ density: "custom", customUnit: "ft" });
  });

  it("reads a preset in inches when the last own size was in feet", () => {
    expect(gridShown({ density: "normal", customValue: 10, customUnit: "ft" })).toEqual({ value: 0.5, unit: "in" });
    expect(gridShown({ density: "custom", customValue: 10, customUnit: "ft" })).toEqual({ value: 10, unit: "ft" });
  });

  it("places a paper's lines on the whole set's board as CSS places them on a Page", () => {
    // Ruled lines run the page's width; a line 90 points in stands there at any height.
    expect(layerBox({ w: [0, 1], h: [24, 0], x: [0, 0], y: [0, 0] }, 2, { w: 600, h: 400 })).toEqual({ x: 0, y: 0, w: 600, h: 48 });
    expect(layerBox({ w: [1, 0], h: [0, 1], x: [90, 0], y: [0, 0] }, 2, { w: 600, h: 400 })).toEqual({ x: 180, y: 0, w: 2, h: 400 });
    // Cornell's lower line is 144 points up from the bottom.
    expect(layerBox({ w: [0, 1], h: [1.2, 0], x: [0, 0], y: [-144, 1] }, 1, { w: 600, h: 400 }).y).toBeCloseTo(254.8, 6);
  });

  it("is on the screen only: no print, no export", () => {
    const looks = css("view-looks.css");
    // Every switch is set inside the screen's own block, so a print has none of them.
    const screen = looks.slice(looks.indexOf("@media screen {"), looks.indexOf("\n}\n"));
    for (const name of ["--page-look:", "--page-grid-ink:", "--page-filter:", "--thin-lines:"]) {
      expect(screen).toContain(name);
      expect(looks.replace(screen, "")).not.toContain(name);
    }
    expect(looks).toContain("content: var(--page-look, none);");
    for (const file of readdirSync("src/document").filter((name) => name.endsWith(".ts"))) expect(readFileSync(`src/document/${file}`, "utf8").match(/marks-hidden|view-store|view-looks|darkPages|pageGrid/), file).toBeNull();
  });
});

describe("Hide all marks (KAL-1001, D54)", () => {
  const sheet = page({ shapes: [mark("cloud", "cloud"), mark("wall", "wall"), mark("zone", "zone"), mark("note", "text")] });
  const job = { sections: [{ id: "B", sheets: [sheet] }] } as unknown as PlotDocument;

  it("takes the drawn marks off the screen, never the walls and rooms, and never the job", () => {
    expect(sheetWithoutMarks(sheet)).toBe(sheet);
    marksHidden.set(true);
    expect(sheetWithoutMarks(sheet).shapes.map((shape) => shape.id)).toEqual(["wall", "zone"]);
    expect(sheet.shapes).toHaveLength(4);
    marksHidden.set(false);
    expect(sheetWithoutMarks(sheet)).toBe(sheet);
  });

  it("gives the whole set the same copy each time, so nothing is drawn twice", () => {
    marksHidden.set(true);
    const first = documentWithoutMarks(job);
    expect(documentWithoutMarks(job)).toBe(first);
    expect(first.sections[0]!.sheets[0]).toBe(sheetWithoutMarks(sheet));
  });

  it("shows the marks again when he takes a drawing tool or goes to a mark", () => {
    const main = readFileSync("src/main.ts", "utf8");
    expect(main).toMatch(/if \(isDrawTool\(tool\)\) marksHidden\.set\(false\);/);
    expect(main).toMatch(/goToMarks\.provide\(\(sheetId, shapeIds\) => \{\s*if \(!state\.document\) return;\s*marksHidden\.set\(false\);/);
  });
});
