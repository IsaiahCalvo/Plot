/**
 * The job the drag-and-scale traces (scripts/feel/*.mjs) work in: one floor plan
 * Sheet with a Rectangle, a Circle, a small Rectangle, a Polyline, two cameras
 * and a reader, and the camera schedule placed on it.
 * Usage: node scripts/feel/feel-job.ts <throwaway jobs root>
 */
import path from "node:path";
import { applyAction, createProject, savePlot } from "../../src/document/index.ts";

const root = process.argv[2];
if (!root || /OneDrive|Plot-jobs/.test(root)) throw new Error("usage: feel-job.ts <throwaway jobs root>");

let document = applyAction({ document: createProject({ name: "Feel" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
const sheetId = "B1";
document = applyAction({ document, action: { type: "drawRectangle", sheetId, a: { xIn: 4, yIn: 3 }, b: { xIn: 9, yIn: 6 } } });
document = applyAction({ document, action: { type: "drawCircle", sheetId, construction: "radius", points: [{ xIn: 13, yIn: 4.5 }, { xIn: 14.5, yIn: 4.5 }] } });
document = applyAction({ document, action: { type: "drawRectangle", sheetId, a: { xIn: 11, yIn: 8 }, b: { xIn: 11.3, yIn: 8.2 } } });
document = applyAction({ document, action: { type: "drawRectangle", sheetId, a: { xIn: 16, yIn: 8 }, b: { xIn: 19, yIn: 10 } } });
document = applyAction({ document, action: { type: "placeSheetTable", sheetId, kind: "camera" } });
document = applyAction({ document, action: { type: "dropDevice", sheetId, blockId: "block-c", xIn: 6, yIn: 9 } });
document = applyAction({ document, action: { type: "dropDevice", sheetId, blockId: "block-c", xIn: 8, yIn: 11 } });
document = applyAction({ document, action: { type: "drawPathway", sheetId, id: "feel-route", kind: "conduit", points: [{ xIn: 20, yIn: 13 }, { xIn: 23, yIn: 13 }, { xIn: 23, yIn: 16 }, { xIn: 26, yIn: 16 }] } });
// One of each thing with its own grips, in a clear strip, for the every-handle sweep.
document = applyAction({ document, action: { type: "drawLine", sheetId, a: { xIn: 4, yIn: 15 }, b: { xIn: 7, yIn: 16 } } });
document = applyAction({ document, action: { type: "drawArrow", sheetId, a: { xIn: 8, yIn: 15 }, b: { xIn: 11, yIn: 16 } } });
document = applyAction({ document, action: { type: "drawPolyline", sheetId, points: [{ xIn: 12, yIn: 15 }, { xIn: 13.5, yIn: 16.5 }, { xIn: 15, yIn: 15 }] } });
document = applyAction({ document, action: { type: "drawText", sheetId, origin: { xIn: 4, yIn: 18 }, widthIn: 3, heightIn: 1, text: "A text box" } });
document = applyAction({ document, action: { type: "drawCallout", sheetId, tip: { xIn: 8.5, yIn: 20 }, origin: { xIn: 10, yIn: 18 }, widthIn: 3, heightIn: 1, text: "A callout" } });
document = applyAction({ document, action: { type: "drawDimension", sheetId, a: { xIn: 14, yIn: 19 }, b: { xIn: 18, yIn: 19 }, angleRad: 0, offsetIn: 0.6 } });
// A wall layout he draws himself, for the box drags: plywood, a rack and two wall boxes.
document = applyAction({ document, action: { type: "addHandLayout", section: "G", kind: "wall", title: "Feel wall" } });
const wallId = document.sections.flatMap((section) => section.sheets).find((sheet) => "handLayout" in sheet && sheet.handLayout)?.id ?? "";
document = applyAction({ document, action: { type: "addHandBox", sheetId: wallId, part: { id: "PLY" }, xIn: 0, yIn: 0 } });
document = applyAction({ document, action: { type: "addHandBox", sheetId: wallId, part: { id: "AC41" }, xIn: 6, yIn: 10, tag: "ACP-1" } });
document = applyAction({ document, action: { type: "addHandBox", sheetId: wallId, part: { id: "AC12" }, xIn: 28, yIn: 40, tag: "ACP-2" } });
const file = savePlot({ document, path: path.join(root, "Feel", "Feel.plt") });
console.log(file, sheetId, wallId);
