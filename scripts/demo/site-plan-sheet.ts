// The Sample School's site plan: a made-up aerial photo (make-aerial.mjs,
// 1200 x 800 px at a quarter foot a pixel) shown in Color, with parking lot
// cameras, a conduit run, a text box and a callout.
import type { PlotDocument } from "../../src/document/index.ts";
import { act, sheetOf } from "./site-job-kit.ts";
import { scaleOfLabel } from "../../src/document/scale.ts";
import { builtinTypicalsLibrary } from "../../src/document/typicals-builtin.ts";

export function addSitePlan(document: PlotDocument, aerial: Buffer): PlotDocument {
  let doc = act(document, { type: "createSheet", section: "B", name: "Site Plan", buildingFloor: 1 });
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets.at(-1)!.id;
  doc = act(doc, {
    type: "placeUnderlay", sheetId, fileName: "Site aerial.png", mimeType: "image/png",
    bytesBase64: aerial.toString("base64"), page: 1, pageCount: 1, sourceWidth: 1200, sourceHeight: 800, tone: "color",
  });
  const place = () => sheetOf(doc, sheetId).viewport.underlay!.placement;
  let sp = place();
  const px = (x: number, y: number) => ({ xIn: sp.xIn + x * (sp.widthIn / 1200), yIn: sp.yIn + y * (sp.widthIn / 1200) });
  // Calibrated off a 100 ft run and snapped to 3/64" = 1'-0", a standard scale that reads true on 11x17 (the layout size, 2026-10-04).
  doc = act(doc, { type: "calibrateDrawingScale", sheetId, a: px(140, 140), b: px(540, 140), length: "100'", apply: { kind: "thisPage" }, snapTo: scaleOfLabel(`3/64" = 1'-0"`)! });
  sp = place();
  const drops: Array<[string, number, number]> = [
    ["block-c", 150, 150], ["block-c", 530, 150], ["block-c", 150, 590], ["block-c", 350, 590],
    ["block-c", 640, 330], ["block-c", 1140, 330], ["block-c", 795, 660], ["block-wap", 330, 300],
  ];
  const ids: string[] = [];
  for (const [blockId, x, y] of drops) {
    doc = act(doc, { type: "dropDevice", sheetId, blockId, ...px(x, y) });
    ids.push(doc.devices.at(-1)!.id);
    doc = act(doc, { type: "editScheduleField", deviceId: ids.at(-1)!, field: "location", value: "Site" });
  }
  doc = outdoorTypicals(doc, ids.slice(0, 4), ids.slice(4, 7));
  const conduit = { weightIn: 0.02, dash: [0.08, 0.05], color: "#16324f" };
  doc = act(
    doc,
    { type: "drawPolyline", sheetId, points: [px(540, 386), px(640, 386), px(640, 330)], stroke: conduit },
    { type: "drawLine", sheetId, a: px(640, 386), b: px(1140, 386), stroke: conduit },
    { type: "drawText", sheetId, origin: px(215, 350), widthIn: 3.1, heightIn: 0.42, text: "Pole cameras mount at 14 ft.\nConduit runs under the lot." },
    { type: "drawCallout", sheetId, tip: px(760, 386), origin: px(600, 510), widthIn: 3.3, heightIn: 0.26, text: "Bus loop: two cameras cover the drop-off" },
    // The lot's cables home run in that conduit to the school's east wall, on to the MDF: every site cable
    // gets a length off it (UI audit 16, Left 1).
    { type: "drawPathway", sheetId, id: "path-site", kind: "homeRun", toLabel: "MDF", points: [px(1140, 330), px(1140, 386), px(540, 386)] },
  );
  return doc;
}

/**
 * The site cameras are outdoor cameras (UI audit 19): the four on the building's outside corners take
 * EDC's exterior wall bullet (Q1), and the three in the lot and the drive take EDC's pole camera (N12).
 * They used to keep the camera Block's indoor N1, so N01 printed "Indoor, Ceiling, Recessed" for them.
 */
function outdoorTypicals(document: PlotDocument, corners: string[], lot: string[]): PlotDocument {
  const library = builtinTypicalsLibrary();
  const ofLibrary = (doc: PlotDocument, libId: string) => doc.typicals.find((t) => (t.library?.id ?? t.id) === libId);
  let doc = document;
  for (const libId of ["lib-camera-vk-q1", "lib-camera-vk-n12"]) {
    if (ofLibrary(doc, libId)) continue;
    const typical = library.typicals.find((t) => t.id === libId)!;
    doc = act(doc, { type: "copyLibraryTypical", typical, cableTypes: library.cableTypes, id: `sample-${libId.replace(/^lib-/, "")}` });
  }
  const ref = (libId: string) => ({ kind: "ref" as const, typicalId: ofLibrary(doc, libId)!.id });
  return act(
    doc,
    { type: "setDeviceTypical", deviceIds: corners, value: ref("lib-camera-vk-q1") },
    { type: "setDeviceTypical", deviceIds: lot, value: ref("lib-camera-vk-n12") },
  );
}
