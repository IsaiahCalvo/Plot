// Builds the job the hosted demo opens with: sheet B1 with the dummy floor plan
// as its Underlay, calibrated from the plan's 120'-0" top wall, and a handful of
// Devices so there is something to select straight away.
import { readFileSync, writeFileSync } from "node:fs";
import { applyAction, createProject, preparePlotForSave } from "../../src/document/index.ts";

const [pdfPath, outPath] = process.argv.slice(2);
if (!pdfPath || !outPath) throw new Error("usage: make-demo-job.ts <floor-plan.pdf> <out.json>");
const bytes = readFileSync(pdfPath);

let document = applyAction({ document: createProject({ name: "Demo Office" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
document = applyAction({
  document,
  action: {
    type: "placeUnderlay", sheetId: "B1", fileName: "Demo Office Floor Plan.pdf", mimeType: "application/pdf",
    bytesBase64: bytes.toString("base64"), page: 1, pageCount: 1, sourceWidth: 3024, sourceHeight: 2160,
  },
});

// Plan feet -> PDF points (make-floor-plan.mjs: 18 pt per foot from 432, 360) -> Viewport inches.
const sheet = document.sections.find((s) => s.letter === "B")!.sheets[0]!;
const placement = sheet.viewport.underlay!.placement;
const k = placement.widthIn / 3024;
const at = (xFt: number, yFt: number) => ({
  xIn: placement.xIn + (432 + xFt * 18) * k,
  yIn: placement.yIn + (2160 - (360 + yFt * 18)) * k,
});

document = applyAction({
  document,
  action: { type: "calibrateDrawingScale", sheetId: "B1", a: at(0, 80), b: at(120, 80), length: "120'", apply: { kind: "thisPage" } },
});

const devices: Array<[string, number, number]> = [
  ["block-c", 58, 22], ["block-c", 60, 56], ["block-c", 100, 28], ["block-c", 30, 76],
  ["block-cr", 50, 2.5], ["block-dc", 55, 1.5], ["block-cr", 82, 24],
  ["block-wap", 70, 46], ["block-wap", 100, 14], ["block-wap", 20, 50],
  ["block-acp", 73, 76], ["block-md", 60, 8],
];
for (const [blockId, x, y] of devices) {
  document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId, ...at(x, y) } });
}
document = applyAction({ document, action: { type: "clearSelection" } });

writeFileSync(outPath, JSON.stringify(preparePlotForSave(document)));
console.log(outPath, "devices:", document.devices.length, "scale:", JSON.stringify(sheet.viewport).length > 0 ? "ok" : "");
