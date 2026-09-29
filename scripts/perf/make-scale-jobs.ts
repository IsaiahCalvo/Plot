// Builds a scale jobs root: the Demo Office, plus "Big Hospital" with 500 Devices
// on B01 over the Demo's PDF plan and 60 Sheets in B, C and E.
// Run: node scripts/perf/make-scale-jobs.ts <jobs-root>
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyAction, savePlot } from "../../src/document/index.ts";
import { parsePlot } from "../../src/document/model.ts";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const root = process.argv[2];
if (!root) {
  throw new Error("Give a jobs root folder.");
}
const demo = parsePlot(readFileSync(path.join(repo, "src/demo/demo-job.json"), "utf8"));
savePlot({ document: demo, path: path.join(root, "Demo Office", "Demo Office.plt") });

let d = applyAction({ document: demo, action: { type: "renameProject", name: "Big Hospital" } });
const blocks = ["block-c", "block-cr", "block-dc", "block-wap", "block-md", "block-pb", "block-sw", "block-acp"];
const sheet = d.sections.find((s) => s.letter === "B")!.sheets[0]!;
const u = sheet.viewport.underlay!.placement;
const extra = 500 - d.devices.length;
for (let i = 0; i < extra; i++) {
  const x = u.xIn + 0.5 + ((i % 31) * (u.widthIn - 1)) / 31;
  const y = u.yIn + 0.5 + (Math.floor(i / 31) * (u.heightIn - 1)) / 16;
  d = applyAction({
    document: d,
    action: { type: "dropDevice", sheetId: sheet.id, blockId: blocks[i % blocks.length]!, xIn: x, yIn: y },
  });
}
const have = d.sections.reduce((n, s) => n + s.sheets.length, 0);
for (let i = 0; i < 60 - have; i++) {
  const sec = i < 30 ? "B" : i < 45 ? "C" : "E";
  d = applyAction({ document: d, action: { type: "createSheet", section: sec as never, buildingFloor: (i % 9) + 1 } });
}
savePlot({ document: d, path: path.join(root, "Big Hospital", "Big Hospital.plt") });
console.log(`Big Hospital: ${d.devices.length} Devices, ${d.sections.reduce((n, s) => n + s.sheets.length, 0)} Sheets`);
