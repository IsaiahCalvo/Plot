import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction } from "../src/document/index.ts";
import { parsePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { renderDeviceLayerHtml } from "../src/sheet/device-layer.ts";
import { renderResizeDialogHtml } from "../src/sheet/select-ui.ts";
import { renderSelectionSectionHtml, sideOf } from "../src/shell/selection-panel.ts";

/** The demo job with its first placed camera picked, after these actions on it. */
function panel(...actions: ((id: string) => PlotAction)[]): string {
  let document: PlotDocument = parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
  const cameras = new Set(document.stencil.blocks.filter((block) => block.figure === "camera").map((block) => block.id));
  const camera = document.devices.find((device) => cameras.has(device.blockId) && device.placement.kind === "placed")!;
  const sheetId = camera.placement.kind === "placed" ? camera.placement.sheetId : "";
  for (const action of [...actions, (id: string): PlotAction => ({ type: "selectItems", sheetId, items: [{ kind: "device", id }] })]) document = applyAction({ document, action: action(camera.id) });
  const sheet = allSheets(document).find((item) => item.id === sheetId)!;
  return renderSelectionSectionHtml({ document, sheet, tool: "select" });
}
const shown = (html: string, edit: string): string | undefined => new RegExp(`<input[^>]*data-pp-edit="${edit}"[^>]*>`).exec(html)?.[0].match(/ value="([^"]*)"/)?.[1];

describe("a camera's Heading and Rotation fields read what the plan shows (KAL-972)", () => {
  it("shows the turned symbol's heading, which its view follows", () => {
    expect(shown(panel((id) => ({ type: "setDeviceRotation", deviceIds: [id], rotationDeg: 90 })), "cone-heading")).toBe("90");
  });

  it("shows the turn the symbol takes from its heading", () => {
    expect(shown(panel((id) => ({ type: "setDeviceView", deviceId: id, view: { headingDeg: 45 } })), "device-turn")).toBe("45");
  });
});

describe("typing a Block's width leaves its height alone (KAL-972)", () => {
  const field = (value: string, exact: string) => ({ value, dataset: { ppExact: exact } }) as unknown as HTMLInputElement;

  it("keeps the true size of the side he did not type", () => {
    const w = field("0.6", "0.375");
    const h = field("0.38", "0.375");
    expect([sideOf(w, w), sideOf(h, w)]).toEqual([0.6, 0.375]);
  });
});

describe("a Block on a locked Layer (KAL-972)", () => {
  it("wears the locked mark, so its cursor never offers a drag", () => {
    let document: PlotDocument = parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
    const device = document.devices.find((item) => item.placement.kind === "placed")!;
    const sheetId = device.placement.kind === "placed" ? device.placement.sheetId : "";
    const mark = () => new RegExp(`<button[^>]*class="([^"]*)"[^>]*data-device-id="${device.id}"`).exec(renderDeviceLayerHtml({ document, sheetId, selectedDeviceId: device.id, pxPerIn: 96 }))![1];
    expect(mark()).toBe("device-mark is-selected");
    document = applyAction({ document, action: { type: "setSheetLayerLocked", sheetId, layerId: device.layerId, locked: true } });
    expect(mark()).toBe("device-mark is-selected is-locked");
  });
});

describe("Resize this Block (KAL-972)", () => {
  it("opens on the Block's own size, so Apply alone changes nothing", () => {
    const html = renderResizeDialogHtml({ kind: "block", widthIn: 0.375, heightIn: 0.25 });
    expect(html).toContain('data-resize-width data-kind="number" value="0.375"');
    expect(html).toContain('data-resize-height data-kind="number" value="0.25"');
  });
});

describe("KAL-972: a field that keeps its lines", () => {
  it("shows the same edge as the fields around it", () => {
    const css = readFileSync("src/styles/panels.css", "utf8");
    const rule = css.match(/\n\.pp-input\.pp-text textarea \{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toMatch(/border: 1px solid var\(--edge\);/);
    expect(rule).toMatch(/background: var\(--panel\);/);
  });
});
