// Bughunt 25's job from scratch: a one-storey school wing with an MDF and an IDF, a vehicle gate,
// an outdoor pole camera, an entry intercom and a few old Devices to remove, built with `plot` up to
// the point the desk takes over (docs/ui/build-v4/BUGHUNT-25.md). Plan: scripts/bughunt-25-plan.mjs.
//   node scripts/bughunt-25-job.ts <jobs root> <plans dir> [job folder]
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { FT, H, X0, Y0 } from "./bughunt-25-plan.mjs";

const [root, plans, JOB = "North Wing"] = process.argv.slice(2) as [string, string, string?];
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const doc = () => {
  const file = readdirSync(path.join(root, JOB)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, JOB, file), "utf8"));
};
/** Paper inches on B1 for a spot in the plan's feet. */
function at(xFt: number, yFt: number): string {
  const u = allSheets(doc()).find((one) => one.id === "B1")!.viewport.underlay!;
  const x = u.placement.xIn + ((X0 + xFt * FT) / u.source.width) * u.placement.widthIn;
  const y = u.placement.yIn + ((H - (Y0 + yFt * FT)) / u.source.height) * u.placement.heightIn;
  return `${x.toFixed(2)},${y.toFixed(2)}`;
}
const add = async (block: string, x: number, y: number, ...extra: string[]) => ok("device", "add", JOB, "--block", block, "--sheet", "B1", "--at", at(x, y), ...extra);
const tagAt = (x: number, y: number) => doc().devices.at(-1)!.name;

await ok("job", "new", JOB, "--name", "Elm Street Elementary North Wing", "--job-number", "26-250", "--systems", "Access Control, Video Surveillance, Intercom and Network");
await ok("sheet", "plan", JOB, "B1", "--file", path.resolve(plans, "north-wing.pdf"), "--printed", "1/8\" = 1'-0\"");
await ok("sheet", "title", JOB, "B1", "--field", "drawingTitle", "--value", "North Wing Floor Plan");

await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "120");
await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1", "--room", "140");
await ok("closet", "spot", JOB, "MDF", "--sheet", "B1", "--at", at(6, 37));
await ok("closet", "spot", JOB, "IDF 1", "--sheet", "B1", "--at", at(110, 37));

// Access: the entry intercom, the gate, three reader doors on one panel in the MDF.
await add("IC", 15, 7, "--door", "100", "--location", "Vestibule 100");
await add("IC", 72, -46, "--door", "G1", "--location", "Vehicle Gate", "--typical", "D2");
await add("CR", 24, 14, "--door", "101", "--location", "Main Office 101");
await add("CR", 148, 26, "--door", "110E", "--location", "Corridor 110 East Exit");
await add("CR", 13, 39, "--door", "120", "--location", "MDF 120");
await add("ACP", 3, 44, "--location", "MDF 120");
await ok("panel", "set", JOB, "ACP-1-01", "--model", "AC42");
// Video: corridor and vestibule domes, the pole camera in the lot.
for (const [x, y, room] of [[30, 30, "Corridor 110"], [90, 30, "Corridor 110"], [140, 30, "Corridor 110"], [15, 3, "Vestibule 100"]] as const) await add("Verkada CD43", x, y, "--location", room);
await add("Verkada CD53", 119, -25, "--location", "Parking Lot Light Pole", "--typical", "N12");
// Network: a WAP in the library and in each classroom.
for (const [x, y, room] of [[28, 52, "Library 121"], [59, 13, "Classroom 102"], [89, 13, "Classroom 104"], [119, 13, "Classroom 106"], [59, 47, "Classroom 122"], [89, 47, "Classroom 124"], [133, 47, "Classroom 126"]] as const) await add("WAP", x, y, "--location", room);
// Old gear to take out: two analog cameras and an old WAP in the corridor.
const old: string[] = [];
for (const [block, x] of [["C", 50], ["C", 120], ["WAP", 75]] as const) {
  await add(block, x, 28, "--location", "Corridor 110");
  old.push(tagAt(x, 28));
}
await ok("device", "status", JOB, ...old, "remove");
await ok("closet", "land-all", JOB);
console.log(`devices: ${doc().devices.map((d) => `${d.name}${d.status && d.status !== "new" ? `(${d.status})` : ""}`).join(" ")}`);
console.log(JSON.stringify(await ok("sheet", "list", JOB)).slice(0, 600));
