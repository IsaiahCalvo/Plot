import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";

/**
 * Print read of the 28 rebuilt jobs (2026-11-10): a closet's name typed in a
 * Text box sat on the panel's symbol on Davion B01 and Kent Place B03, so the
 * two printed through each other. Issue now names the Device and the words.
 */

function withText(doc: PlotDocument, sheetId: string, xIn: number, yIn: number, more: Record<string, unknown> = {}): PlotDocument {
  const shape = { id: "words-1", layerId: doc.layers[0]!.id, geom: { kind: "text", origin: { xIn, yIn }, widthIn: 2, heightIn: 0.4, text: "IDF  (Room 144)", sizePt: 18, align: "center", ...more } };
  return { ...doc, sections: doc.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => (sheet.id === sheetId ? { ...sheet, shapes: [...sheet.shapes, shape as never] } : sheet)) })) };
}

describe("words typed over a Device", () => {
  const doc = parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
  const device = doc.devices.find((one) => one.placement.kind === "placed" && one.placement.sheetId === "B1")!;
  const at = device.placement as { xIn: number; yIn: number };
  const found = (job: PlotDocument) => setWarnings(job).filter((warning) => warning.kind === "devicesUnderText");

  it("are named at Issue, with the Device to go to", () => {
    expect(found(doc)).toEqual([]);
    const hits = found(withText(doc, "B1", at.xIn - 1, at.yIn - 0.2));
    expect(hits).toHaveLength(1);
    const hit = hits[0]!;
    expect(hit.kind === "devicesUnderText" && hit.tags).toContain(device.name);
    expect(hit.kind === "devicesUnderText" && hit.deviceId).toBe(device.id);
    expect(setWarningText(hit)).toContain('under the words "IDF (Room 144)" on B01');
  });

  it("are not when the box sits beside the symbol, or the words run up the page", () => {
    expect(found(withText(doc, "B1", at.xIn + 0.3, at.yIn - 0.2))).toEqual([]);
    expect(found(withText(doc, "B1", at.xIn - 1, at.yIn - 0.2, { rotDeg: 90 }))).toEqual([]);
  });
});
