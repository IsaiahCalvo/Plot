/**
 * UI audit 18: writes the Sample School into a throwaway jobs root as "School"
 * (docs/ui/audit-ui/ROUND-18.md). The round's shell steps then add the pole.
 * Usage: node scripts/audit-ui-18-job.ts <throwaway jobs root>
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { preparePlotForSave } from "../src/document/index.ts";
import { sampleSchool } from "./demo/make-site-jobs.ts";

const root = process.argv[2];
if (!root || /OneDrive|Plot-jobs/.test(root)) throw new Error("usage: audit-ui-18-job.ts <throwaway jobs root>");
const doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
mkdirSync(path.join(root, "School"), { recursive: true });
writeFileSync(path.join(root, "School", "School.plt"), JSON.stringify(preparePlotForSave(doc)));
console.log("wrote", path.join(root, "School", "School.plt"));
