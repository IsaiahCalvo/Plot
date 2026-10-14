/**
 * UI audit 38: writes the Sample School into a throwaway jobs root as "School",
 * and a "Messy" copy with what a job looks like mid-way, so the Issue dialog has
 * several warning groups to show: B02 out of the set (a draft group beside the
 * set's warnings), and the first four placed Devices (on B01) with Typical and
 * Cable set to TBD on the Device record itself (docs/ui/audit-ui/ROUND-38.md).
 * Usage: node scripts/audit-ui-38-job.ts <throwaway jobs root>
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { preparePlotForSave } from "../src/document/index.ts";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "./demo/make-site-jobs.ts";

const root = process.argv[2];
if (!root || /OneDrive|Plot-jobs/.test(root)) throw new Error("usage: audit-ui-38-job.ts <throwaway jobs root>");
const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
const write = (name: string, doc: PlotDocument): void => {
  mkdirSync(path.join(root, name), { recursive: true });
  writeFileSync(path.join(root, name, `${name}.plt`), JSON.stringify(preparePlotForSave({ ...doc, name } as PlotDocument)));
  console.log("wrote", path.join(root, name, `${name}.plt`));
};
write("School", school);
let messy = applyAction({ document: school, action: { type: "setSheetInSet", sheetId: "B2", inSet: false } });
const tbd = new Set(messy.devices.filter((device) => device.placement.kind === "placed").slice(0, 4).map((device) => device.id));
messy = { ...messy, devices: messy.devices.map((device) => (tbd.has(device.id) ? { ...device, typical: { kind: "tbd" }, cable: { kind: "tbd" } } : device)) } as PlotDocument;
write("Messy", messy);
