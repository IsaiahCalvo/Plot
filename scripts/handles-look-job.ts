/**
 * The job the handles look (scripts/handles-look.mjs) works in: one Sheet with a
 * Rectangle, a Circle, a Text box and a Device, nothing broken.
 * Usage: node scripts/handles-look-job.ts <throwaway jobs root>
 */
import path from "node:path";
import { applyAction, createProject, savePlot } from "../src/document/index.ts";

const root = process.argv[2];
if (!root || /OneDrive|Plot-jobs/.test(root)) throw new Error("usage: handles-look-job.ts <throwaway jobs root>");

let document = applyAction({ document: createProject({ name: "Handles" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
const sheetId = "B1";
document = applyAction({ document, action: { type: "drawRectangle", sheetId, a: { xIn: 4, yIn: 3 }, b: { xIn: 9, yIn: 6 } } });
document = applyAction({ document, action: { type: "drawCircle", sheetId, construction: "radius", points: [{ xIn: 13, yIn: 4.5 }, { xIn: 14.5, yIn: 4.5 }] } });
document = applyAction({ document, action: { type: "dropDevice", sheetId, blockId: "block-c", xIn: 6, yIn: 9 } });
const file = savePlot({ document, path: path.join(root, "Handles", "Handles.plt") });
console.log(file, sheetId);
