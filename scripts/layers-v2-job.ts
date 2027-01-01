import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { applyAction, parsePlot, serializePlot } from "../src/document/model.ts";

/**
 * The job the Layers 2 look uses (`scripts/layers-v2-look.mjs`): the
 * viewport-owns office, with one added view on B01 around the front doors,
 * so the view-only Hide has a view to work in. Writes into the jobs root
 * given as the first argument and prints the file.
 */

const [root] = process.argv.slice(2);
if (!root) throw new Error("Usage: node scripts/layers-v2-job.ts <jobs root>");
const file = execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", path.join(import.meta.dirname, "viewport-owns-job.ts"), root], { encoding: "utf8" }).trim();
const document = applyAction({
  document: parsePlot(readFileSync(file, "utf8")),
  action: { type: "enlargedPlan", sheetId: "B1", op: "add", id: "view-doors", title: "Front doors", crop: { xIn: 13, yIn: 13.5, widthIn: 9, heightIn: 6 } },
});
writeFileSync(file, serializePlot(document));
console.log(file);
