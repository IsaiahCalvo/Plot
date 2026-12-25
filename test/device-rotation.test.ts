import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { figureOperators } from "../src/document/print-figures.ts";
import { renderDeviceLayerHtml } from "../src/sheet/device-layer.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const act = (document: PlotDocument, action: Action) => applyAction({ document, action });

function job() {
  const doc = act(act(createProject({ name: "Turns" }), { type: "createSheet", section: "B" }), { type: "dropDevice", sheetId: "B1", blockId: "block-cr", xIn: 4, yIn: 4 });
  return { doc, id: doc.devices.at(-1)!.id };
}

describe("Devices rotate, with a Rotation field (Isaiah, 2026-10-02)", () => {
  it("turns a Device, keeps it in the PLT, and turns it back upright", () => {
    const { doc, id } = job();
    const turned = act(doc, { type: "setDeviceRotation", deviceIds: [id], rotationDeg: 450 });
    expect(turned.devices.find((d) => d.id === id)!.rotationDeg).toBe(90);
    expect(parsePlot(serializePlot(turned)).devices.find((d) => d.id === id)!.rotationDeg).toBe(90);
    const upright = act(turned, { type: "setDeviceRotation", deviceIds: [id], rotationDeg: -360 });
    expect(upright.devices.find((d) => d.id === id)).not.toHaveProperty("rotationDeg");
    expect(() => act(doc, { type: "setDeviceRotation", deviceIds: [id], rotationDeg: Number.NaN })).toThrow(/degrees/);
  });

  it("turns the symbol on the desk and on paper, not the tag", () => {
    const { doc, id } = job();
    const turned = act(doc, { type: "setDeviceRotation", deviceIds: [id], rotationDeg: 90 });
    const html = renderDeviceLayerHtml({ document: turned, sheetId: "B1", selectedDeviceId: null, pxPerIn: 40 });
    expect(html).toContain("transform:rotate(90deg)");
    expect(html).not.toMatch(/device-label[^>]*rotate/);
    const upright = figureOperators("cardReader", 4, 4, 0.5, 0.5);
    const ops = figureOperators("cardReader", 4, 4, 0.5, 0.5, "own", 90);
    expect(upright).not.toMatch(/0\.000000 -1\.000000 1\.000000 0\.000000 0 0 cm/);
    expect(ops).toMatch(/0\.000000 -1\.000000 1\.000000 0\.000000 0 0 cm/);
  });
});
