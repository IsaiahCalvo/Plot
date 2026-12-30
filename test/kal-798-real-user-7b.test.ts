import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import type { NotesFrame } from "../src/document/notes.ts";
import { headSizeIn } from "../src/document/drawing-geometry.ts";
import { offsetPreview, offsetRefusal } from "../src/document/edit-offset.ts";
import { trimPreviewRuns } from "../src/document/trim-preview.ts";
import { renderNotesFrameHtml } from "../src/sheet/notes.ts";
import { renderPlacingStackHtml, setPlacing, setPlacingMarker } from "../src/shell/place-bar.ts";
import { renderSelectionSectionHtml } from "../src/shell/selection-panel.ts";
import { setZoneTraceCorners, zonePrompt } from "../src/sheet/wall-focus.ts";
import { zoneTraceSvg } from "../src/sheet/wall-gestures.ts";
import { trimCutSvg } from "../src/sheet/trim-hover.ts";

// KAL-798 batch 7b: real-user findings on the drawing tools (tester D 5, 6, 8, 9, 13, 16; tester B 15, 35).

function act(document: PlotDocument, ...actions: PlotAction[]): PlotDocument {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}
const page = (): PlotDocument => act(createProject({ name: "Batch 7b" }), { type: "createSheet", section: "B", buildingFloor: 1 });
const css = (file: string): string => readFileSync(path.resolve(import.meta.dirname, "../src/styles", file), "utf8");

describe("D#6: typed B places a Keynote with a prompt bar, and the Keynotes frame stays unpicked", () => {
  it("shows the command bar with the Keynote number and a Done that stops placing", () => {
    setPlacing(null, null, null);
    setPlacingMarker(2);
    const html = renderPlacingStackHtml();
    setPlacingMarker(null);
    expect(html).toContain("data-place-marker-stack");
    expect(html).toContain("Keynote 2");
    expect(html).toContain(`data-forward="[data-place-marker]"`);
    // No Once / Loop: a Keynote drop always stays armed until Esc or Done.
    expect(html).not.toContain("data-place-repeat");
    expect(renderPlacingStackHtml()).toBe("");
  });

  it("lights the note's row but puts no grips on the frame when the Keynote symbol is picked", () => {
    const frame = { xIn: 20, yIn: 1, widthIn: 8, heightIn: 1, layerId: "notes", notes: [{ id: "n1", number: 1, text: "Home run each cable." }] } as unknown as NotesFrame;
    const markers = [{ id: "m1", noteId: "n1", layerId: "notes", xIn: 3, yIn: 3, puff: false }];
    const html = (selection: unknown) => renderNotesFrameHtml({ frame, markers, selection: selection as never, pxPerIn: 96 });
    const marker = html({ kind: "marker", sheetId: "B1", markerId: "m1" });
    expect(marker).toContain("notes-item is-selected");
    expect(marker).not.toMatch(/notes-frame[^"]*is-picked/);
    expect(html({ kind: "note", sheetId: "B1", noteId: "n1" })).toMatch(/notes-frame[^"]*is-picked/);
  });
});

describe("D#5: the Location tool traces a room no Plot walls close", () => {
  it("says what to click at each step", () => {
    setZoneTraceCorners(null);
    expect(zonePrompt()).toContain("Plot walls");
    setZoneTraceCorners(0);
    expect(zonePrompt()).toBe("No walls close this room. Click its first corner");
    setZoneTraceCorners(2);
    expect(zonePrompt()).toContain("Backspace");
    setZoneTraceCorners(3);
    expect(zonePrompt()).toContain("press Enter to close the room");
    setZoneTraceCorners(null);
  });

  it("draws the corners and a closed outline to the pointer", () => {
    const svg = zoneTraceSvg([{ xIn: 1, yIn: 1 }, { xIn: 2, yIn: 1 }], { xIn: 2, yIn: 2 });
    expect(svg).toContain("data-zone-trace");
    expect(svg).toMatch(/ Z"/);
    expect(svg.match(/<circle/g)).toHaveLength(2);
    expect(zoneTraceSvg([], null)).toBe("");
  });

  it("makes the Location from the traced corners", () => {
    const doc = act(page(), { type: "outlineZone", sheetId: "B1", points: [{ xIn: 2, yIn: 2 }, { xIn: 4, yIn: 2 }, { xIn: 4, yIn: 3 }], name: "" });
    const zone = findSheet(doc, "B1")!.shapes.at(-1)!;
    expect(zone.geom.kind).toBe("zone");
    expect((zone.geom as { name: string }).name).toBe("Room 1");
  });
});

describe("D#8: the panel names X,Y as the top-left corner", () => {
  it("labels the row and each field by the corner they count from", () => {
    const rect: PlotAction = { type: "drawRectangle", sheetId: "B1", a: { xIn: 3, yIn: 1.5 }, b: { xIn: 5, yIn: 2.5 } };
    const drawn = act(page(), { type: "setDrawingScale", sheetId: "B1", label: null }, rect);
    const id = findSheet(drawn, "B1")!.shapes.at(-1)!.id;
    const doc = act(drawn, { type: "selectItems", sheetId: "B1", items: [{ kind: "shape", id }] });
    const html = renderSelectionSectionHtml({ document: doc, sheet: findSheet(doc, "B1")!, tool: "select" });
    // KAL-1001: X and Y are a pair of lettered fields, as Survey's, and each field's own name says the corner.
    expect(html).toContain("X of the top-left corner, from the Page's left edge");
    expect(html).toContain("Y of the top-left corner, from the Page's top edge");
    expect(html).not.toContain(`<span class="pp-label">X,Y</span>`);
  });
});

describe("D#9: Offset says what it can't copy and previews the copy", () => {
  const line: PlotAction = { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 2 } };

  it("names a refused pick in a note the toast shows (not a Click line)", () => {
    expect(offsetRefusal("arrow")).toBe("Offset can't copy an Arrow. Pick a Line, Wall, Polyline, Rectangle, Circle, Ellipse or Arc");
    expect(offsetRefusal("mystery")).toContain("that Annotation");
    expect(offsetRefusal("arrow")).not.toMatch(/^Click /);
  });

  it("gives the copy through the pointer, or at the typed distance on its side", () => {
    const shape = findSheet(act(page(), line), "B1")!.shapes.at(-1)!;
    const through = offsetPreview(shape, { xIn: 4, yIn: 3 }, null)!;
    expect(through.geom).toMatchObject({ kind: "line", a: { yIn: 3 }, b: { yIn: 3 } });
    const typed = offsetPreview(shape, { xIn: 4, yIn: 1 }, 0.5)!;
    expect((typed.geom as { a: { yIn: number } }).a.yIn).toBeCloseTo(1.5, 6);
    expect(offsetPreview({ ...shape, geom: { ...shape.geom, kind: "arrow" } } as never, { xIn: 4, yIn: 3 }, null)).toBeNull();
  });
});

describe("D#13: Trim lights the piece a click would cut", () => {
  it("returns the stretch between the crossings under the pointer, and nothing off a cut", () => {
    const doc = act(
      page(),
      { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 2 } },
      { type: "drawLine", sheetId: "B1", a: { xIn: 4, yIn: 1 }, b: { xIn: 4, yIn: 3 } },
    );
    const sheet = findSheet(doc, "B1")!;
    const hit = trimPreviewRuns({ sheet, devices: doc.devices, point: { xIn: 5, yIn: 2 }, zoom: 1 })!;
    expect(hit.shapeId).toBe(sheet.shapes[0]!.id);
    expect(hit.runs).toHaveLength(1);
    const xs = hit.runs[0]!.map((p) => p.xIn);
    expect(Math.min(...xs)).toBeCloseTo(4, 1);
    expect(Math.max(...xs)).toBeCloseTo(6, 6);
    // The trim itself is untouched: the preview runs on a copy.
    expect(findSheet(doc, "B1")!.shapes).toHaveLength(2);
    expect(trimPreviewRuns({ sheet, devices: doc.devices, point: { xIn: 9, yIn: 9 }, zoom: 1 })).toBeNull();
    expect(trimCutSvg(hit.runs, 1)).toContain("data-trim-cut");
  });
});

describe("D#16: arrowheads print at AutoCAD's 0.18 in", () => {
  it("floors a thin Arrow's head at 0.18 in and still holds it to its share of the line", () => {
    expect(headSizeIn({ weightIn: 0.015, zoom: 1, lengthIn: 4 })).toBeCloseTo(0.18, 6);
    expect(headSizeIn({ weightIn: 0.015, zoom: 1, lengthIn: 0.1 })).toBeCloseTo(0.0375, 6);
  });
});

describe("B#15 and B#35: drag cursors", () => {
  it("wears the copy cursor while a Ctrl drag would copy, after the grabbing rule so it wins", () => {
    const states = css("states.css");
    expect(states).toMatch(/html\.is-copy-drag \*\s*\{\s*cursor: copy !important;/);
    expect(states.indexOf("html.is-copy-drag")).toBeGreaterThan(states.indexOf("html.is-grabbing *"));
  });

  it("gives the empty floor plan no grab hand, since a drag there draws a selection box", () => {
    const rule = /\.underlay-graphic \{[^}]*\}/.exec(css("desk.css"))?.[0] ?? "";
    expect(rule).toContain("pointer-events: auto");
    expect(rule).not.toMatch(/cursor:\s*grab/);
  });
});
