/**
 * The big job the drag-and-scale traces measure frames in: a real job file (the sample school from
 * scripts/demo/make-site-jobs.ts, 46 Devices on its plan) plus one of each thing with its own
 * handles on that plan. A small job hides lag: a drag that reworks schedules or drawn pages each
 * frame only shows at this size (drag audit, 2026-11-09).
 * Usage: node scripts/feel/big-job.ts <job file> <throwaway jobs root> [sheet id]
 */
import path from "node:path";
import fs from "node:fs";
import { applyAction, parsePlot, savePlot } from "../../src/document/index.ts";

const [from, root, sheetId = "B1"] = process.argv.slice(2);
if (!from || !root || /OneDrive|Plot-jobs/.test(root)) throw new Error("usage: big-job.ts <job file> <throwaway jobs root> [sheet id]");

let document = parsePlot(fs.readFileSync(from, "utf8"));
// A clear strip under the school's plan (its Devices sit between y 5 and 17).
document = applyAction({ document, action: { type: "drawRectangle", sheetId, a: { xIn: 4, yIn: 19 }, b: { xIn: 7, yIn: 21 } } });
document = applyAction({ document, action: { type: "drawLine", sheetId, a: { xIn: 8, yIn: 19 }, b: { xIn: 10, yIn: 21 } } });
document = applyAction({ document, action: { type: "drawPolyline", sheetId, points: [{ xIn: 11, yIn: 19 }, { xIn: 12, yIn: 21 }, { xIn: 13, yIn: 19 }] } });
document = applyAction({ document, action: { type: "drawText", sheetId, origin: { xIn: 14, yIn: 19 }, widthIn: 3, heightIn: 1, text: "A text box" } });
document = applyAction({ document, action: { type: "drawCallout", sheetId, tip: { xIn: 18.5, yIn: 21.5 }, origin: { xIn: 19, yIn: 19 }, widthIn: 3, heightIn: 1, text: "A callout" } });
document = applyAction({ document, action: { type: "drawDimension", sheetId, a: { xIn: 23, yIn: 20 }, b: { xIn: 27, yIn: 20 }, angleRad: 0, offsetIn: 0.6 } });
document = applyAction({ document, action: { type: "drawWall", sheetId, a: { xIn: 4, yIn: 22.5 }, b: { xIn: 10, yIn: 22.5 } } });
// An added view of the plan's left wing, set in the clear strip to the right.
document = applyAction({ document, action: { type: "drawView", sheetId, a: { xIn: 4, yIn: 8 }, b: { xIn: 10, yIn: 12 } } });
const sheet = document.sections.flatMap((section) => section.sheets).find((item) => item.id === sheetId);
if (sheet && !("sheetTable" in sheet && sheet.sheetTable)) document = applyAction({ document, action: { type: "placeSheetTable", sheetId, kind: "camera" } });
// A wall layout he draws himself, for the hand box drags.
document = applyAction({ document, action: { type: "addHandLayout", section: "G", kind: "wall", title: "Hand wall" } });
const handId = document.sections.flatMap((section) => section.sheets).find((item) => "handLayout" in item && item.handLayout)?.id ?? "";
document = applyAction({ document, action: { type: "addHandBox", sheetId: handId, part: { id: "PLY" }, xIn: 0, yIn: 0 } });
document = applyAction({ document, action: { type: "addHandBox", sheetId: handId, part: { id: "AC41" }, xIn: 6, yIn: 10, tag: "ACP-1" } });
document = applyAction({ document, action: { type: "addHandBox", sheetId: handId, part: { id: "AC12" }, xIn: 28, yIn: 40, tag: "ACP-2" } });
const file = savePlot({ document, path: path.join(root, "Big", "Big.plt") });
console.log(file, sheetId, handId);
