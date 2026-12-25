import { readFileSync } from "node:fs";
import path from "node:path";
import { applyAction, findSheet, parsePlot, savePlot, type PlotDocument } from "../src/document/index.ts";

/**
 * The job the match lines walk uses (`scripts/match-lines-walk.mjs`): the
 * demo office (B01 and B02), named "Match Lines", with a walled room drawn on
 * B01: a door in its south wall and a Zone named Office, so the walk can
 * number the door and the room from the right panel. Written into the jobs
 * root given as the first argument.
 */

const root = process.argv[2];
if (!root) {
  throw new Error("Usage: node scripts/match-lines-job.ts <jobs root>");
}
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
let document: PlotDocument = parsePlot(readFileSync(path.join(import.meta.dirname, "..", "src", "demo", "demo-job.json"), "utf8"));
document = { ...document, project: { ...document.project, name: "Match Lines" } };
const run = (action: Parameters<typeof applyAction>[0]["action"]): void => {
  document = applyAction({ document, action });
};
// A 4 x 3 in room in the plan's open southwest corner, walls 0.1 in thick.
run({ type: "drawWalls", sheetId: S, points: [P(2, 15), P(6, 15), P(6, 18), P(2, 18)], closed: true, thicknessIn: 0.1 });
const south = findSheet(document, S)!.shapes.find((shape) => shape.geom.kind === "wall" && shape.geom.a.yIn === 18 && shape.geom.b.yIn === 18)!;
run({ type: "editWalls", sheetId: S, edit: { op: "addOpening", shapeId: south.id, id: "walk-door", kind: "door", offsetIn: 2, widthIn: 0.6, side: 1 } });
run({ type: "drawZone", sheetId: S, at: P(4, 16.5), name: "Office" });
run({ type: "clearSelection" });
console.log(savePlot({ document, path: path.join(root, "Match Lines", "Match Lines.plt") }));
