// Bughunt 24's job from scratch: a two-floor office with a closet per floor, a few cameras, access
// doors, WAPs and an entry intercom, built with `plot` up to the point the desk takes over
// (docs/ui/build-v4/BUGHUNT-24.md). Plans come from scripts/bughunt-22-plans.mjs (levels 1 and 2).
//   node scripts/bughunt-24-job.ts <jobs root> <plans dir> [job folder]
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";

const [root, plans, JOB = "Two Story Office"] = process.argv.slice(2) as [string, string, string?];
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const doc = () => {
  const file = readdirSync(path.join(root, JOB)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, JOB, file), "utf8"));
};
/** Paper inches on a Sheet for a spot in the made-up plan's feet (bughunt-22-plans.mjs: 18 pt a foot from 600, 520). */
function at(sheetId: string, xFt: number, yFt: number): string {
  const u = allSheets(doc()).find((one) => one.id === sheetId)!.viewport.underlay!;
  const x = u.placement.xIn + ((600 + xFt * 18) / u.source.width) * u.placement.widthIn;
  const y = u.placement.yIn + ((2160 - (520 + yFt * 18)) / u.source.height) * u.placement.heightIn;
  return `${x.toFixed(2)},${y.toFixed(2)}`;
}
const add = async (sheet: string, block: string, x: number, y: number, ...extra: string[]) => ok("device", "add", JOB, "--block", block, "--sheet", sheet, "--at", at(sheet, x, y), ...extra);

await ok("job", "new", JOB, "--name", "Two Story Office", "--job-number", "26-240", "--systems", "Access Control, Video Surveillance and Network");
await ok("sheet", "add", JOB, "--section", "B", "--name", "Second Floor Plan", "--floor", "2");
await ok("sheet", "plan", JOB, "B1", "--file", path.resolve(plans, "level-1.pdf"), "--printed", "1/4\" = 1'-0\"");
await ok("sheet", "plan", JOB, "B2", "--file", path.resolve(plans, "level-2.pdf"), "--printed", "1/4\" = 1'-0\"");
await ok("sheet", "title", JOB, "B1", "--field", "drawingTitle", "--value", "First Floor Plan");

await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "110");
await ok("closet", "add", JOB, "--floor", "2", "--name", "IDF 2", "--room", "210");
await ok("closet", "spot", JOB, "MDF", "--sheet", "B1", "--at", at("B1", 21, 33));
await ok("closet", "spot", JOB, "IDF 2", "--sheet", "B2", "--at", at("B2", 21, 34));

// First floor: the entry intercom, two card reader doors, the panel, three domes, two WAPs.
await add("B1", "IC", 44, 1, "--door", "100", "--location", "Vestibule 100");
await add("B1", "CR", 50, 8, "--door", "101", "--location", "Lobby 101");
await add("B1", "CR", 28, 33, "--door", "110", "--location", "MDF 110");
await add("B1", "ACP", 18, 36, "--location", "MDF");
await ok("panel", "set", JOB, "ACP-1-01", "--model", "AC42");
for (const [x, y, room] of [[50, 20, "Lobby 101"], [75, 22, "Package Room 102"], [50, 4, "Vestibule 100"]] as const) await add("B1", "Verkada CD43", x, y, "--location", room);
for (const x of [35, 65]) await add("B1", "WAP", x, 30, "--location", "Corridor");
// Second floor: a stair door on the first floor's panel, two domes, two WAPs.
await add("B2", "CR", 5, 40, "--door", "S2A", "--location", "Stair A", "--panel", "ACP-1-01");
for (const x of [25, 75]) await add("B2", "Verkada CD43", x, 30, "--location", "Corridor");
for (const x of [35, 65]) await add("B2", "WAP", x, 30, "--location", "Corridor");

await ok("closet", "land-all", JOB);
await ok("riser", "backbone", "edit", JOB, "--from", "IDF 2", "--cables", "N1, (2)A1");
console.log(`devices: ${doc().devices.map((d) => d.name).join(" ")}`);
console.log(JSON.stringify(await ok("sheet", "list", JOB)).slice(0, 600));
