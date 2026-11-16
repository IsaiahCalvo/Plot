import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { panelAction, renderSelectionSectionHtml } from "../src/shell/selection-panel.ts";
import { formatPosition, readPosition, rotationEdit, rotationOf, shapePanelBox } from "../src/shell/shape-position.ts";
import { sheetScale } from "../src/document/wall-scene.ts";
import { plotsOwnTag, tagFieldEdit, TAG_PLACEHOLDER } from "../src/shell/tag-field.ts";

// Polish lane 5 (2026-11-16): the right rail's Block and Shape panels.

function act(document: PlotDocument, ...actions: PlotAction[]): PlotDocument {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

const drop = (xIn: number): PlotAction => ({ type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn, yIn: 3 });
const twoCameras = (): PlotDocument => act(createProject({ name: "Polish Five" }), { type: "createSheet", section: "B", buildingFloor: 1 }, drop(3), drop(5));
const panelOf = (doc: PlotDocument): string => renderSelectionSectionHtml({ document: doc, sheet: findSheet(doc, "B1")!, tool: "select" });

describe("A Block's Tag can be typed in the Block panel", () => {
  it("shows the Tag in a field, with Plot numbers it as the placeholder", () => {
    const doc = twoCameras();
    const first = doc.devices[0]!;
    const picked = act(doc, { type: "selectItems", sheetId: "B1", items: [{ kind: "device", id: first.id }] });
    // With no way to send an edit the panel is read-only, and so is the Tag.
    expect(panelOf(picked).match(/<input[^>]*data-pp-edit="device-tag"[^>]*>/)?.[0]).toContain("readonly");
    const stop = panelAction.provide(() => undefined);
    const html = panelOf(picked);
    stop();
    const field = html.match(/<input[^>]*data-pp-edit="device-tag"[^>]*>/)?.[0] ?? "";
    expect(field).toContain(`value="${first.name}"`);
    expect(field).toContain(`placeholder="${TAG_PLACEHOLDER}"`);
    expect(field).toContain(`data-device-id="${first.id}"`);
    expect(field).not.toContain("readonly");
  });

  it("renames through the Schedule's own action", () => {
    const doc = twoCameras();
    const id = doc.devices[0]!.id;
    const step = tagFieldEdit(doc, id, "  C-LOBBY ");
    expect(step).toEqual({ action: { type: "editScheduleField", deviceId: id, field: "tag", value: "C-LOBBY" }, done: "Block renamed C-LOBBY" });
    const next = act(doc, (step as { action: PlotAction }).action);
    expect(next.devices[0]!.name).toBe("C-LOBBY");
  });

  it("refuses a Tag another Block has, as the Schedule does, whatever its case", () => {
    const doc = twoCameras();
    const [a, b] = doc.devices;
    const step = tagFieldEdit(doc, a!.id, b!.name.toLowerCase()) as { action: PlotAction };
    expect(() => act(doc, step.action)).toThrow(`${b!.name} is already a Block in this Project`);
  });

  it("changes nothing when the Tag is typed as it was", () => {
    const doc = twoCameras();
    expect(tagFieldEdit(doc, doc.devices[0]!.id, doc.devices[0]!.name)).toBeNull();
  });

  it("gives Plot's number back when a typed Tag is cleared", () => {
    const doc = twoCameras();
    const id = doc.devices[0]!.id;
    const own = plotsOwnTag(doc.stencil, doc.devices[0]!)!;
    expect(own).toBe(doc.devices[0]!.name);
    expect(tagFieldEdit(doc, id, "")).toBeNull();
    const named = act(doc, { type: "editScheduleField", deviceId: id, field: "tag", value: "C-LOBBY" });
    const back = tagFieldEdit(named, id, "   ") as { action: PlotAction; done: string };
    expect(back.done).toBe(`Plot numbers it ${own} again`);
    expect(act(named, back.action).devices[0]!.name).toBe(own);
  });
});

describe("A drawn Shape's panel reads position and size in one unit", () => {
  const EIGHTH = `1/8" = 1'-0"`;
  const base = (): PlotDocument => act(createProject({ name: "Polish Five" }), { type: "createSheet", section: "B", buildingFloor: 1 });
  const lastShape = (doc: PlotDocument) => findSheet(doc, "B1")!.shapes.at(-1)!;
  const pick = (doc: PlotDocument): PlotDocument => act(doc, { type: "selectItems", sheetId: "B1", items: [{ kind: "shape", id: lastShape(doc).id }] });
  const field = (html: string, edit: string): string => html.match(new RegExp(`<input[^>]*data-pp-edit="${edit}"[^>]*>`))?.[0] ?? "";
  const rect: PlotAction = { type: "drawRectangle", sheetId: "B1", a: { xIn: 3, yIn: 1.5 }, b: { xIn: 5, yIn: 2.5 } };

  it("shows X,Y in the building's feet and inches on a scaled Page, as Width and Height are", () => {
    const html = panelOf(pick(act(base(), { type: "setDrawingScale", sheetId: "B1", label: EIGHTH }, rect)));
    // The desk's Page is smaller than the printed sheet, so 1 in on it is 44 in of building at this scale.
    expect(sheetScale(findSheet(act(base(), { type: "setDrawingScale", sheetId: "B1", label: EIGHTH }), "B1")!)).toBeCloseTo(1 / 44, 9);
    expect(field(html, "shape-x")).toContain(`value="11'-0&quot;"`);
    expect(field(html, "shape-y")).toContain(`value="5'-6&quot;"`);
    expect(field(html, "shape-w")).toContain(`value="7'-4&quot;"`);
    expect(field(html, "shape-h")).toContain(`value="3'-8&quot;"`);
    // The exact paper inches ride along, so a move starts from the real spot.
    expect(field(html, "shape-x")).toContain(`data-pp-paper="3"`);
    // No field in the Modify rows says "in" beside these.
    const modify = html.slice(html.indexOf(`data-pp-edit="shape-x"`), html.indexOf(`data-pp-edit="shape-turn"`));
    expect(modify).not.toContain(`<span class="pp-unit">in</span>`);
  });

  it("keeps paper inches for all four on a Page with no scale", () => {
    const html = panelOf(pick(act(base(), { type: "setDrawingScale", sheetId: "B1", label: null }, rect)));
    for (const [edit, value] of [["shape-x", "3"], ["shape-y", "1.5"], ["shape-w", "2"], ["shape-h", "1"]] as const) {
      expect(field(html, edit)).toContain(`value="${value}"`);
      expect(field(html, edit)).not.toContain("data-pp-scale");
    }
  });

  it("reads and writes a position left of the Page's corner", () => {
    expect(formatPosition(-0.0625, 1 / 96)).toBe(`-0'-6"`);
    expect(formatPosition(-0.00001, 1 / 96)).toBe(`0'-0"`);
    expect(readPosition(`-0'-6"`, 1 / 96)).toBeCloseTo(-0.0625, 9);
    expect(readPosition("24", 1 / 96)).toBeCloseTo(3, 9);
    expect(readPosition("0", 1 / 96)).toBe(0);
    expect(readPosition("north", 1 / 96)).toBe(`Type a distance such as 12'-6"`);
  });

  it("has a Rotation row for a Shape that keeps its turn, and none for a Line", () => {
    const html = panelOf(pick(act(base(), rect)));
    expect(field(html, "shape-turn")).toContain(`value="0"`);
    const line = panelOf(pick(act(base(), { type: "drawLine", sheetId: "B1", a: { xIn: 3, yIn: 3 }, b: { xIn: 7, yIn: 3 } })));
    expect(field(line, "shape-turn")).toBe("");
  });

  it("turns the Shape to the typed angle, and shows its own sides once turned", () => {
    const doc = act(base(), { type: "setDrawingScale", sheetId: "B1", label: EIGHTH }, rect);
    const shape = lastShape(doc);
    const step = rotationEdit("B1", shape, 30)!;
    expect(step.done).toBe("Annotation turned to 30°");
    const turned = act(doc, step.action);
    expect(rotationOf(lastShape(turned))).toBe(30);
    const own = shapePanelBox(lastShape(turned));
    expect(own.widthIn).toBeCloseTo(2, 6);
    expect(own.heightIn).toBeCloseTo(1, 6);
    const html = panelOf(pick(turned));
    expect(field(html, "shape-turn")).toContain(`value="30"`);
    expect(field(html, "shape-w")).toContain(`value="7'-4&quot;"`);
    expect(field(html, "shape-h")).toContain(`value="3'-8&quot;"`);
    expect(rotationEdit("B1", lastShape(turned), 30)).toBeNull();
    const back = act(turned, rotationEdit("B1", lastShape(turned), 360)!.action);
    expect(rotationOf(lastShape(back))).toBe(0);
    expect(shapePanelBox(lastShape(back)).xIn).toBeCloseTo(3, 6);
  });
});
