import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * The job the viewport-owns walk uses (`scripts/viewport-owns-walk.mjs`): the
 * hosted demo's office (the PDF plan on B01 with its Devices, WAP-1-03 among
 * them), named "Viewport Owns", written into the jobs root given as the first
 * argument. With `stray` as the second argument, WAP-1-03 is left where an old
 * file could have it, half under the frame by the title block.
 */

const [root, mode] = process.argv.slice(2);
if (!root) {
  throw new Error("Usage: node scripts/viewport-owns-job.ts <jobs root> [stray]");
}
const body = JSON.parse(readFileSync(path.join(import.meta.dirname, "..", "src", "demo", "demo-job.json"), "utf8"));
body.project.name = "Viewport Owns";
// Positions here are set for the 11x17 frame, so the job opens as one on the 11x17 layout (old-frame.ts would
// otherwise slide an old job's plan, the stray with it, whole inside the frame).
body.layout = "11x17";
if (mode === "stray") {
  const wap = body.devices.find((device: { name: string }) => device.name === "WAP-1-03");
  const sheet = body.sections.flatMap((section: { sheets: { id: string }[] }) => section.sheets).find((s: { id: string }) => s.id === wap.placement.sheetId);
  // The Viewport's width at the 11x17 sizes (sheet.ts viewportBoxInches).
  wap.placement.xIn = sheet.template.paper.widthIn - (0.05 + 2.32 + 8.8 / 33) - 36 / 33 - 0.05;
}
const file = path.join(root, "Viewport Owns", "Viewport Owns.plt");
mkdirSync(path.dirname(file), { recursive: true });
writeFileSync(file, JSON.stringify(body));
console.log(file);
