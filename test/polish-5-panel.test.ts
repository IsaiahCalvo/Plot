import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { panelAction, renderSelectionSectionHtml } from "../src/shell/selection-panel.ts";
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
