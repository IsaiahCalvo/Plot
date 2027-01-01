import { describe, expect, it, vi } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { createHistory } from "../src/document/history.ts";
import { canExplode } from "../src/document/edit-path.ts";
import { importBlockFile } from "../src/shell/custom-block-import.ts";
import { panelAction, renderSelectionSectionHtml } from "../src/shell/selection-panel.ts";
import { underlayMoreHtml } from "../src/shell/underlay-panel.ts";
import { matchesShortcut } from "../src/shell/keymap.ts";
import type { Sheet } from "../src/document/sheet.ts";

vi.mock("../src/sheet/pdfjs.ts", () => ({ pdfjs: {} }));

/** KAL-972, the small things found while checking the canvas. */

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const plan = (): PlotDocument => act(createProject({ name: "Small" }), { type: "createSheet", section: "B", buildingFloor: 1 });

describe("a file of Blocks with a name the job already has", () => {
  it("numbers the taken name and brings the rest in", async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#222222"/></svg>';
    const first = await importBlockFile(new File([svg], "Horn.svg"));
    const again = await importBlockFile(new File([svg], "Horn.svg"), [], undefined, ["horn", "Horn (2)"]);
    expect([first, again].map((actions) => (actions[0] as { name: string }).name)).toEqual(["Horn", "Horn (3)"]);
  });
});

describe("a Shape's Width and Height", () => {
  it("carry the true size, so typing one never rounds the other", () => {
    const doc = act(plan(), { type: "drawRectangle", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 4.123456, yIn: 3.987654 } } as PlotAction);
    const shape = findSheet(doc, "B1")!.shapes.at(-1)!;
    const picked = act(doc, { type: "selectItems", sheetId: "B1", items: [{ kind: "shape", id: shape.id }] });
    const html = renderSelectionSectionHtml({ document: picked, sheet: findSheet(picked, "B1")!, tool: "select" });
    const exact = (edit: string): number => Number(/data-pp-exact="([^"]+)"/.exec(new RegExp(`<input[^>]*data-pp-edit="${edit}"[^>]*>`).exec(html)![0])![1]);
    expect(exact("shape-w")).toBeCloseTo(2.123456, 6);
    expect(exact("shape-h")).toBeCloseTo(1.987654, 6);
  });
});

describe("a locked plan's own rows in More", () => {
  it("greys Crop and Rotate, and leaves Unlock and Move plan", () => {
    const sheet = findSheet(plan(), "B1")!;
    const underlay = { source: { kind: "png", fileName: "p.png", width: 100, height: 100, bytesBase64: "" }, layerId: "layer-floor-plan", pageScales: [], fit: null, placement: { xIn: 1, yIn: 1, widthIn: 10, heightIn: 10 } };
    const at = (locked: boolean): string => {
      const stop = panelAction.provide(() => undefined);
      const html = underlayMoreHtml({ ...sheet, viewport: { ...sheet.viewport, underlay }, layerStates: [{ layerId: "layer-floor-plan", hidden: false, locked }] } as unknown as Sheet);
      stop();
      return html;
    };
    const off = (html: string, what: string): boolean => /disabled/.test(new RegExp(`<button[^>]*${what}[^>]*>`).exec(html)![0]);
    for (const what of ["data-crop-plan", "data-trim-margins", 'data-turn-plan="90"']) {
      expect(off(at(true), what), what).toBe(true);
      expect(off(at(false), what), what).toBe(false);
    }
    expect(off(at(true), "data-plan-lock")).toBe(false);
    expect(off(at(true), "data-move-plan")).toBe(false);
  });
});

describe("Explode", () => {
  it("knows a Line is one piece already", () => {
    const doc = act(plan(), { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 4, yIn: 2 } } as PlotAction, { type: "drawRectangle", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 4, yIn: 4 } } as PlotAction);
    expect(findSheet(doc, "B1")!.shapes.map(canExplode)).toEqual([false, true]);
  });
});

describe("the Snap keys (#741)", () => {
  it("takes Shift+S, as Survey and Walkthru do, and still F3", () => {
    const press = (key: string, shiftKey = false) => ({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey });
    expect(matchesShortcut(press("S", true), "snap")).toBe(true);
    expect(matchesShortcut(press("F3"), "snap")).toBe(true);
    expect(matchesShortcut(press("s"), "snap")).toBe(false);
  });
});

describe("an edit that changes nothing", () => {
  it("leaves no step, and keeps Redo", () => {
    const start = plan();
    const line = act(start, { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 4, yIn: 2 } } as PlotAction);
    const history = createHistory();
    history.reset(start);
    history.checkpoint({ document: line, label: "Draw a Line" });
    history.undo();
    const again = { ...structuredClone(start), project: { ...start.project, updatedAt: "2030-01-01T00:00:00.000Z" } };
    history.checkpoint({ document: again, label: "Rename Page" });
    expect(history.depth()).toEqual({ past: 0, future: 1 });
    history.checkpoint({ document: line, label: "Draw a Line" });
    expect(history.depth()).toEqual({ past: 1, future: 0 });
  });
});
