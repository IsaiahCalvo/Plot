// A blank job for the map walk (scripts/map-walk.mjs): one floor plan Sheet, no
// Underlay, written as `<root>/Map Walk/Map Walk.plt`.
//   node scripts/map-walk-job.ts <jobs root>
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { applyAction, createProject, serializePlot } from "../src/document/index.ts";

const root = process.argv[2];
if (!root) throw new Error("Usage: node scripts/map-walk-job.ts <jobs root>");
const job = applyAction({ document: createProject({ name: "Map Walk" }), action: { type: "createSheet", section: "B", name: "Site Plan", buildingFloor: 1 } });
mkdirSync(path.join(root, "Map Walk"), { recursive: true });
writeFileSync(path.join(root, "Map Walk", "Map Walk.plt"), serializePlot(job));
console.log("wrote", path.join(root, "Map Walk", "Map Walk.plt"));
