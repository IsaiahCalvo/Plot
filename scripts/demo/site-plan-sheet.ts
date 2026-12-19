// The Sample School's site plan: a made-up aerial photo (make-aerial.mjs,
// 1200 x 800 px at a quarter foot a pixel) shown in Color, with parking lot
// cameras, a conduit run, a text box and a callout.
import type { PlotDocument } from "../../src/document/index.ts";
import { act, sheetOf } from "./site-job-kit.ts";
import { DEFAULT_TEXT_SIZE_PT } from "../../src/document/text-size.ts";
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
    // Verkada bullets on the building's outside corners, Verkada outdoor domes on poles in the lot and the drive.
    ["block-vk-cb53", 150, 150], ["block-vk-cb53", 530, 150], ["block-vk-cb53", 150, 590], ["block-vk-cb53", 350, 590],
    ["block-vk-cd63", 640, 330], ["block-vk-cd63", 1140, 330], ["block-vk-cd63", 795, 660], ["block-wap", 330, 300],
  ];
  doc = cd63OnPoles(doc);
  for (const [blockId, x, y] of drops) {
    doc = act(doc, { type: "dropDevice", sheetId, blockId, ...px(x, y) });
    doc = act(doc, { type: "editScheduleField", deviceId: doc.devices.at(-1)!.id, field: "location", value: "Site" });
  }
  const conduit = { weightIn: 0.02, dash: [0.08, 0.05], color: "#16324f" };
  doc = act(
    doc,
    { type: "drawPolyline", sheetId, points: [px(540, 386), px(640, 386), px(640, 330)], stroke: conduit },
    { type: "drawLine", sheetId, a: px(640, 386), b: px(1140, 386), stroke: conduit },
    { type: "drawText", sheetId, origin: px(215, 350), widthIn: 3.1, heightIn: 0.42, text: "Pole cameras mount at 14 ft.\nConduit runs under the lot.", sizePt: DEFAULT_TEXT_SIZE_PT },
    { type: "drawCallout", sheetId, tip: px(760, 386), origin: px(600, 510), widthIn: 3.95, heightIn: 0.26, text: "Bus loop: two cameras cover the drop-off", sizePt: DEFAULT_TEXT_SIZE_PT },
    // The lot's cables home run in that conduit to the school's east wall, on to the MDF: every site cable
    // gets a length off it (UI audit 16, Left 1).
    { type: "drawPathway", sheetId, id: "path-site", kind: "homeRun", toLabel: "MDF", points: [px(1140, 330), px(1140, 386), px(540, 386)] },
  );
  return doc;
}

/**
 * The site cameras are outdoor cameras (UI audit 19). The CB53 bullets on the building's corners take
 * their Block's Typical, EDC's exterior wall bullet (Q1). The CD63 domes in the lot and the drive stand on
 * poles, so this job's CD63 takes EDC's pole camera (N12), not the Block's ceiling dome, before any is
 * dropped. The site used to drop the plain camera Block on the indoor N1, and N01 printed "Indoor,
 * Ceiling, Recessed" for all seven.
 */
function cd63OnPoles(document: PlotDocument): PlotDocument {
  const library = builtinTypicalsLibrary();
  const typical = library.typicals.find((t) => t.id === "lib-camera-vk-n12")!;
  return act(
    document,
    { type: "copyLibraryTypical", typical, cableTypes: library.cableTypes, id: "sample-camera-vk-n12" },
    { type: "setBlockDefaultTypical", blockId: "block-vk-cd63", typicalId: "sample-camera-vk-n12" },
  );
}
