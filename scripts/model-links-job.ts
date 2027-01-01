import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * The job the model-links walk uses (`scripts/model-links-walk.mjs`): the demo
 * office, saved before links existed, with its cameras patched to SW1. One
 * real installer mistake, on purpose: C-1-09's row was copied from C-1-08 and
 * its ports never changed, so both land on SW1 port 8 and PP-8. C-1-10 and
 * C-1-11 are not patched yet. A second PLT sits in the same job folder.
 */

const root = process.argv[2];
if (!root) throw new Error("Usage: node scripts/model-links-job.ts <jobs root>");
const body = JSON.parse(readFileSync(path.join(import.meta.dirname, "..", "src", "demo", "demo-job.json"), "utf8"));
body.project.name = "Links Walk";
for (const device of body.devices as { name: string; patch: Record<string, string> }[]) {
  const n = /^C-1-(\d+)$/.exec(device.name)?.[1];
  if (!n || Number(n) > 9) continue;
  const port = Number(n) === 9 ? 8 : Number(n);
  device.patch = { ...device.patch, switch: "SW1", switchPort: String(port), patchPanelPort: `PP-${port}` };
}
const folder = path.join(root, "Links Walk");
mkdirSync(folder, { recursive: true });
writeFileSync(path.join(folder, "Links Walk.plt"), JSON.stringify(body));
writeFileSync(path.join(folder, "Links Walk second.plt"), JSON.stringify({ ...body, project: { ...body.project, id: `${body.project.id}-2`, name: "Links Walk second" } }));
console.log(folder);
