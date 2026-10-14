// Bughunt 26's job from scratch: a three-storey office with an MDF and two IDFs stacked over it, an
// elevator with a cab camera and a cab card reader, two cameras on one light pole in the lot and a
// suite door on a mag lock with a request-to-exit, built with `plot` up to the point the desk takes over
// (docs/ui/build-v4/BUGHUNT-26.md). Plan: scripts/bughunt-26-plan.mjs.
//   node scripts/bughunt-26-job.ts <jobs root> <plans dir> [job folder]
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { FT, H, X0, Y0 } from "./bughunt-26-plan.mjs";

const [root, plans, JOB = "Harbor Point"] = process.argv.slice(2) as [string, string, string?];
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const doc = () => {
  const file = readdirSync(path.join(root, JOB)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, JOB, file), "utf8"));
};
/** Paper inches on a plan Sheet for a spot in the plan's feet. */
function at(sheet: string, xFt: number, yFt: number): string {
  const u = allSheets(doc()).find((one) => one.id === sheet)!.viewport.underlay!;
  const x = u.placement.xIn + ((X0 + xFt * FT) / u.source.width) * u.placement.widthIn;
  const y = u.placement.yIn + ((H - (Y0 + yFt * FT)) / u.source.height) * u.placement.heightIn;
  return `${x.toFixed(2)},${y.toFixed(2)}`;
}
const add = async (sheet: string, block: string, x: number, y: number, ...extra: string[]) => ok("device", "add", JOB, "--block", block, "--sheet", sheet, "--at", at(sheet, x, y), ...extra);
const pdf = path.resolve(plans, "harbor-point.pdf");

await ok("job", "new", JOB, "--name", "Harbor Point Offices", "--job-number", "26-260", "--systems", "Access Control, Video Surveillance and Network");
await ok("sheet", "add", JOB, "--section", "B", "--name", "Second Floor", "--floor", "2");
await ok("sheet", "add", JOB, "--section", "B", "--name", "Third Floor", "--floor", "3");
for (const [sheet, page, title] of [["B1", "1", "First Floor Plan"], ["B2", "2", "Second Floor Plan"], ["B3", "3", "Third Floor Plan"]] as const) {
  await ok("sheet", "plan", JOB, sheet, "--file", pdf, "--page", page, "--printed", "1/8\" = 1'-0\"");
  await ok("sheet", "title", JOB, sheet, "--field", "drawingTitle", "--value", title);
}

// The riser closets, stacked: MDF 110 on floor 1, IDF 210 and IDF 310 over it.
await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "110");
await ok("closet", "add", JOB, "--floor", "2", "--name", "IDF 1", "--room", "210");
await ok("closet", "add", JOB, "--floor", "3", "--name", "IDF 2", "--room", "310");
for (const [name, sheet] of [["MDF", "B1"], ["IDF 1", "B2"], ["IDF 2", "B3"]] as const) await ok("closet", "spot", JOB, name, "--sheet", sheet, "--at", at(sheet, 77, 37));

// Access: the lobby door, the suite's mag lock door (B5), the server room, an office on 3, and the elevator cab reader.
await add("B1", "CR", 58, 2, "--door", "100", "--location", "Lobby 100");
await add("B1", "CR", 76, 26, "--door", "104", "--location", "Suite 104", "--typical", "B5");
await add("B1", "CR", 50, 39, "--door", "E1", "--location", "Elevator 1 Cab");
await add("B1", "ACP", 80, 36, "--location", "MDF 110");
await ok("panel", "set", JOB, "ACP-1-01", "--model", "AC42");
await add("B2", "CR", 22, 34, "--door", "206", "--location", "Server Room 206");
await add("B3", "CR", 98, 26, "--door", "305", "--location", "Office 305");
// Video: corridor domes on each floor, the cab camera, two pole cameras on the one light pole.
for (const sheet of ["B1", "B2", "B3"]) for (const x of [20, 100]) await add(sheet, "Verkada CD43", x, 30, "--location", `Corridor ${sheet.slice(1)}01`);
await add("B1", "Verkada CD43", 53, 41, "--location", "Elevator 1 Cab");
await add("B1", "Verkada CD53", 89, -25, "--location", "Parking Lot Light Pole", "--typical", "N12");
await add("B1", "Verkada CD53", 91, -25, "--location", "Parking Lot Light Pole", "--typical", "N12");
// Network: two WAPs a floor.
for (const sheet of ["B1", "B2", "B3"]) for (const [x, y] of [[24, 47], [101, 47]] as const) await add(sheet, "WAP", x, y);
await ok("closet", "land-all", JOB);
console.log(`devices: ${doc().devices.map((d) => d.name).join(" ")}`);
