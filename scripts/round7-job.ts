import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * The job the round-7 walk uses (`scripts/round7-walk.mjs`): the demo office
 * (a PDF floor plan filling most of B01 with twelve Devices, and a site aerial
 * on B02), named "Round Seven", written into the jobs root given as the first
 * argument. B01 is the "full sheet" a Notes frame must not cover.
 */

const root = process.argv[2];
if (!root) {
  throw new Error("Usage: node scripts/round7-job.ts <jobs root>");
}
const body = JSON.parse(readFileSync(path.join(import.meta.dirname, "..", "src", "demo", "demo-job.json"), "utf8"));
body.project.name = "Round Seven";
const file = path.join(root, "Round Seven", "Round Seven.plt");
mkdirSync(path.dirname(file), { recursive: true });
writeFileSync(file, JSON.stringify(body));
console.log(file);
