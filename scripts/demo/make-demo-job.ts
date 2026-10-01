// Builds the job the hosted demo opens with: sheet B1 with the dummy floor plan
// as its Underlay, placed at the largest standard scale that fits (the plan says
// 1/4" = 1'-0", so Plot offers 3/16" or 1/8" as Isaiah would take it), and a handful of
// Devices so there is something to select straight away. Sheet B2 is a site
// plan on a made-up aerial photo (make-aerial.mjs) shown in Colour, with
// cameras, a conduit run, a text box and a callout on the dark roof and asphalt.
import { readFileSync, writeFileSync } from "node:fs";
import { applyAction, createProject, preparePlotForSave } from "../../src/document/index.ts";
import { largestFittingScale } from "../../src/document/printed-scale.ts";
import { viewportBoxInches } from "../../src/document/sheet.ts";
import { BUILTIN_A1, BUILTIN_N1, builtinTypicalsLibrary } from "../../src/document/typicals-builtin.ts";

const [pdfPath, outPath, aerialPath = "scripts/demo/demo-aerial.png"] = process.argv.slice(2);
if (!pdfPath || !outPath) throw new Error("usage: make-demo-job.ts <floor-plan.pdf> <out.json> [aerial.png]");
const bytes = readFileSync(pdfPath);

let document = applyAction({ document: createProject({ name: "Demo Office" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
// The plan prints "SCALE: 1/4" = 1'-0"" (18 pt a foot); place it the way the app offers.
const native = 1 / 48;
const fit = largestFittingScale({
  pageWidthIn: 3024 / 72, pageHeightIn: 2160 / 72, native,
  view: viewportBoxInches(document.sections.find((s) => s.letter === "B")!.sheets[0]!),
})!;
document = applyAction({
  document,
  action: {
    type: "placeUnderlay", sheetId: "B1", fileName: "Demo Office Floor Plan.pdf", mimeType: "application/pdf",
    bytesBase64: bytes.toString("base64"), page: 1, pageCount: 1, sourceWidth: 3024, sourceHeight: 2160,
    placeAt: { native, target: fit.paperInPerWorldIn, label: fit.label },
  },
});

// Typicals: door A1 and dome N1 from the EDC library, drawn by the typical
// generator from their wiring (no SE-011 picture crops). Card readers give A1
// and cameras N1 by default, so every one dropped below fills its bubble: L,A1 and A1,N1.
const library = builtinTypicalsLibrary();
for (const [typical, id] of [[BUILTIN_A1, "demo-typical-a1"], [BUILTIN_N1, "demo-typical-n1"]] as const) {
  const generated = { ...typical, drawing: { kind: "generated", generator: "typical-gen", spec: null } } as const;
  document = applyAction({ document, action: { type: "copyLibraryTypical", typical: generated, cableTypes: library.cableTypes, id } });
}
document = applyAction({ document, action: { type: "setBlockDefaultTypical", blockId: "block-cr", typicalId: "demo-typical-a1" } });
document = applyAction({ document, action: { type: "setBlockDefaultTypical", blockId: "block-c", typicalId: "demo-typical-n1" } });

// Plan feet -> PDF points (make-floor-plan.mjs: 18 pt per foot from 432, 360) -> Viewport inches.
const sheet = document.sections.find((s) => s.letter === "B")!.sheets[0]!;
const placement = sheet.viewport.underlay!.placement;
const k = placement.widthIn / 3024;
const at = (xFt: number, yFt: number) => ({
  xIn: placement.xIn + (432 + xFt * 18) * k,
  yIn: placement.yIn + (2160 - (360 + yFt * 18)) * k,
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

// One camera runs two CAT6 (set by hand), and one WAP is not decided yet:
// Issue lists it before the set goes out.
const byName = (name: string) => document.devices.find((device) => device.name === name)!.id;
document = applyAction({ document, action: { type: "setDeviceLinkText", deviceId: byName("C-1-02"), field: "cable", text: "(2)A1" } });
document = applyAction({ document, action: { type: "setDeviceLinkText", deviceId: byName("WAP-1-01"), field: "typical", text: "TBD" } });

// B2: the site. The aerial is 1200 x 800 px at a quarter foot a pixel.
const aerial = readFileSync(aerialPath);
document = applyAction({ document, action: { type: "createSheet", section: "B", name: "Site Plan", buildingFloor: 1 } });
document = applyAction({
  document,
  action: {
    type: "placeUnderlay", sheetId: "B2", fileName: "Site aerial.png", mimeType: "image/png",
    bytesBase64: aerial.toString("base64"), page: 1, pageCount: 1, sourceWidth: 1200, sourceHeight: 800, tone: "colour",
  },
});
const sitePlace = () => document.sections.find((s) => s.letter === "B")!.sheets.find((s) => s.id === "B2")!.viewport.underlay!.placement;
let sp = sitePlace();
const px = (x: number, y: number) => ({ xIn: sp.xIn + x * (sp.widthIn / 1200), yIn: sp.yIn + y * (sp.widthIn / 1200) });
// Calibrated off a 100 ft run and snapped to 1" = 10'-0", the standard the fit is nearest.
document = applyAction({
  document,
  action: { type: "calibrateDrawingScale", sheetId: "B2", a: px(140, 140), b: px(540, 140), length: "100'", apply: { kind: "thisPage" }, snapTo: 1 / 120 },
});
sp = sitePlace();
const siteDevices: Array<[string, number, number]> = [
  ["block-c", 150, 150], ["block-c", 530, 150], ["block-c", 150, 590], ["block-c", 350, 590],
  ["block-c", 640, 330], ["block-c", 1140, 330], ["block-c", 795, 660],
  ["block-cr", 548, 386], ["block-dc", 548, 368], ["block-wap", 330, 300],
];
for (const [blockId, x, y] of siteDevices) {
  document = applyAction({ document, action: { type: "dropDevice", sheetId: "B2", blockId, ...px(x, y) } });
}
const conduit = { weightIn: 0.02, dash: [0.08, 0.05], color: "#16324f" };
document = applyAction({ document, action: { type: "drawPolyline", sheetId: "B2", points: [px(540, 386), px(640, 386), px(640, 330)], stroke: conduit } });
document = applyAction({ document, action: { type: "drawLine", sheetId: "B2", a: px(640, 386), b: px(1140, 386), stroke: conduit } });
document = applyAction({
  document,
  action: { type: "drawText", sheetId: "B2", origin: px(215, 350), widthIn: 3.1, heightIn: 0.42, text: "Roof cameras mount on the parapet.\nConduit runs under the lot." },
});
document = applyAction({
  document,
  action: { type: "drawCallout", sheetId: "B2", tip: px(560, 386), origin: px(600, 510), widthIn: 3.3, heightIn: 0.26, text: "Main entrance: card reader and door contact" },
});
document = applyAction({ document, action: { type: "clearSelection" } });

writeFileSync(outPath, JSON.stringify(preparePlotForSave(document)));
console.log(outPath, "devices:", document.devices.length, "scale:", JSON.stringify(sheet.viewport).length > 0 ? "ok" : "");
