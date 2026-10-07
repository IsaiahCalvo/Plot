/**
 * UI audit 19: writes the Sample School into a throwaway jobs root as "School"
 * (docs/ui/audit-ui/ROUND-19.md), and prints each site camera with its Typical.
 * Usage: node scripts/audit-ui-19-job.ts <throwaway jobs root>
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { preparePlotForSave } from "../src/document/index.ts";
import { sampleSchool } from "./demo/make-site-jobs.ts";

const root = process.argv[2];
if (!root || /OneDrive|Plot-jobs/.test(root)) throw new Error("usage: audit-ui-19-job.ts <throwaway jobs root>");
const doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
mkdirSync(path.join(root, "School"), { recursive: true });
writeFileSync(path.join(root, "School", "School.plt"), JSON.stringify(preparePlotForSave(doc)));
console.log("wrote", path.join(root, "School", "School.plt"));
for (const device of doc.devices.filter((d) => d.location === "Site")) {
  const id = device.typical?.kind === "ref" ? device.typical.typicalId : undefined;
  const typical = doc.typicals.find((t) => t.id === id);
  console.log(device.name, typical?.code ?? "-", typical?.library?.id ?? "");
}
