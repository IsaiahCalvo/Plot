// Bughunt 32: write the Sample School as a PLT into a throwaway jobs root, for the desk walk.
//   node scripts/bughunt-32-seed.ts <jobs root>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { sampleSchool } from "./demo/make-site-jobs.ts";
import { serializePlot } from "../src/document/model.ts";

const [root] = process.argv.slice(2);
if (!root) throw new Error("usage: bughunt-32-seed.ts <jobs root>");
const doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
mkdirSync(path.join(root, "School"), { recursive: true });
writeFileSync(path.join(root, "School", "Sample School.plt"), serializePlot(doc));
console.log("wrote", path.join(root, "School", "Sample School.plt"));
