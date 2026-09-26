import { existsSync } from "node:fs";
import path from "node:path";
import { applyAction, createProject, INTENDED_JOBS_ROOT, savePlot } from "../src/document/index.ts";

function built() {
  let document = applyAction({
    document: createProject({ name: "Plot Test" }),
    action: { type: "createSheet", section: "B", buildingFloor: 1 },
  });
  const lines: Array<[{ xIn: number; yIn: number }, { xIn: number; yIn: number }]> = [
    [{ xIn: 2, yIn: 2 }, { xIn: 6, yIn: 2 }],
    [{ xIn: 2, yIn: 2 }, { xIn: 2, yIn: 6 }],
    [{ xIn: 2, yIn: 8 }, { xIn: 6, yIn: 8 }],
    [{ xIn: 2, yIn: 8 }, { xIn: 2, yIn: 12 }],
    [{ xIn: 10, yIn: 2 }, { xIn: 14, yIn: 2 }],
    [{ xIn: 10, yIn: 2 }, { xIn: 10, yIn: 6 }],
  ];
  for (const [a, b] of lines) {
    document = applyAction({ document, action: { type: "drawLine", sheetId: "B1", a, b } });
  }
  document = applyAction({
    document,
    action: { type: "drawRectangle", sheetId: "B1", a: { xIn: 16, yIn: 2 }, b: { xIn: 19, yIn: 5 } },
  });
  return document;
}

const document = built();
const extra = process.argv[2];
const roots = [];
if (existsSync(INTENDED_JOBS_ROOT)) {
  roots.push(INTENDED_JOBS_ROOT);
}
if (extra) {
  roots.push(extra);
}
if (roots.length === 0) {
  throw new Error("No jobs root to write Plot Test");
}
for (const root of roots) {
  const filePath = savePlot({ document, path: path.join(root, "Plot Test", "Test.plt") });
  console.log(filePath);
}
