import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * The job the Typicals walk uses (`scripts/typicals-walk.mjs`): the demo
 * office with its A1 door and N1 dome Typicals, Cable Types from SE-011, a
 * camera cabled by hand and a WAP still TBD, written as "Typicals Walk" into
 * the jobs root given as the first argument.
 */

const root = process.argv[2];
if (!root) {
  throw new Error("Usage: node scripts/typicals-job.ts <jobs root>");
}
const body = JSON.parse(readFileSync(path.join(import.meta.dirname, "..", "src", "demo", "demo-job.json"), "utf8"));
body.project.name = "Typicals Walk";
const file = path.join(root, "Typicals Walk", "Typicals Walk.plt");
mkdirSync(path.dirname(file), { recursive: true });
writeFileSync(file, JSON.stringify(body));
console.log(file);
