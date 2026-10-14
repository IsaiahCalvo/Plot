// Bughunt 38: write the Sample Two-Story School as a PLT into a throwaway jobs root, for the desk walk.
//   node scripts/bughunt-38-seed.ts <jobs root>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { sampleTwoStory } from "./demo/make-site-jobs.ts";
import { serializePlot } from "../src/document/model.ts";

const [root] = process.argv.slice(2);
if (!root) throw new Error("usage: bughunt-38-seed.ts <jobs root>");
const doc = sampleTwoStory(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-floor-plan.pdf"));
mkdirSync(path.join(root, "Two Story"), { recursive: true });
writeFileSync(path.join(root, "Two Story", "Sample Two-Story School.plt"), serializePlot(doc));
console.log("wrote", path.join(root, "Two Story", "Sample Two-Story School.plt"));
