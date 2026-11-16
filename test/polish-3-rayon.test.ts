import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { LAYER_SHAPES } from "../src/document/layers.ts";
import { offsetPreset } from "../src/sheet/edit-pick.ts";

// Polish lane 3 (2026-11-16): Rayon parity fixes on the desk, the command bar and the page tabs.

function act(document: PlotDocument, ...actions: PlotAction[]): PlotDocument {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

function sheetWithTwoLines(): PlotDocument {
  return act(
    createProject({ name: "Polish Three" }),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    { type: "drawLine", sheetId: "B1", a: { xIn: 3, yIn: 3 }, b: { xIn: 7, yIn: 3 } },
    { type: "drawLine", sheetId: "B1", a: { xIn: 3, yIn: 5 }, b: { xIn: 7, yIn: 5 } },
  );
}

describe("Offset takes the selection, as Rayon does", () => {
  it("offsets the one Shape picked before the command", () => {
    const doc = sheetWithTwoLines();
    const sheet = findSheet(doc, "B1")!;
    const [first] = sheet.shapes.slice(-2);
    const picked = act(doc, { type: "selectItems", sheetId: "B1", items: [{ kind: "shape", id: first!.id }] });
    expect(offsetPreset(picked, findSheet(picked, "B1")!)).toBe(first!.id);
  });

  it("asks for the Shape when nothing, two Shapes, or a locked Shape is picked", () => {
    const doc = sheetWithTwoLines();
    const [a, b] = findSheet(doc, "B1")!.shapes.slice(-2);
    expect(offsetPreset(doc, findSheet(doc, "B1")!)).toBeNull();
    const two = act(doc, { type: "selectItems", sheetId: "B1", items: [{ kind: "shape", id: a!.id }, { kind: "shape", id: b!.id }] });
    expect(offsetPreset(two, findSheet(two, "B1")!)).toBeNull();
    const one = act(doc, { type: "selectItems", sheetId: "B1", items: [{ kind: "shape", id: a!.id }] });
    const locked = act(one, { type: "setSheetLayerLocked", sheetId: "B1", layerId: LAYER_SHAPES, locked: true });
    expect(offsetPreset(locked, findSheet(locked, "B1")!)).toBeNull();
  });
});

describe("An edit command's length pill shows its whole hint", () => {
  it("widens the pill that carries the feet hint", async () => {
    const { startEdit, endEdit } = await import("../src/sheet/edit-state.ts");
    const { editArgsCardHtml } = await import("../src/sheet/edit-bar.ts");
    const { readFileSync } = await import("node:fs");
    startEdit("offset", "B1", false);
    try {
      const html = editArgsCardHtml(true);
      expect(html).toContain('placeholder="feet, or 6&quot;"');
      expect(html).toMatch(/class="arg-pill[^"]*has-hint"/);
      expect(editArgsCardHtml(false)).not.toContain("has-hint");
    } finally {
      endEdit();
    }
    const css = readFileSync(new URL("../src/styles/edit.css", import.meta.url), "utf8");
    const width = Number(/\.edit-args \.arg-pill\.has-hint \{\s*width: (\d+)px/.exec(css)?.[1]);
    expect(width).toBeGreaterThanOrEqual(180);
  });
});
