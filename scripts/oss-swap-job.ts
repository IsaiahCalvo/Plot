import path from "node:path";
import { applyAction, createProject, savePlot } from "../src/document/index.ts";

/**
 * The job the open-source swap walk uses (`scripts/oss-swap-walk.mjs`): one
 * Sheet with six cameras, so the Camera and Patching Schedules have rows to
 * paste over, written into the jobs root given as the first argument.
 */

const root = process.argv[2];
if (!root) {
  throw new Error("Usage: node scripts/oss-swap-job.ts <jobs root>");
}
let document = applyAction({
  document: createProject({ name: "Swap Walk" }),
  action: { type: "createSheet", section: "B", buildingFloor: 1 },
});
for (let i = 0; i < 6; i += 1) {
  document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 4 + i * 2, yIn: 6 } });
}
console.log(savePlot({ document, path: path.join(root, "Swap Walk", "Swap Walk.plt") }));
