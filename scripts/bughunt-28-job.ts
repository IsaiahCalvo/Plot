// Bughunt 28's job from scratch: a two-building campus with a site plan, fiber between the buildings,
// the MDF in the Admin Building and an IDF in the Warehouse, outdoor cameras on the building walls,
// and a guard booth with a vehicle gate, built with `plot` up to the point the desk takes over
// (docs/ui/build-v4/BUGHUNT-28.md). Plan: scripts/bughunt-28-plan.mjs.
//   node scripts/bughunt-28-job.ts <jobs root> <plans dir> [job folder]
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { H, ON_SITE, PAGES } from "./bughunt-28-plan.mjs";

const [root, plans, JOB = "Riverbend"] = process.argv.slice(2) as [string, string, string?];
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const doc = () => {
  const file = readdirSync(path.join(root, JOB)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, JOB, file), "utf8"));
};
const KIND: Record<string, keyof typeof PAGES> = { B1: "site", B2: "admin", B3: "warehouse" };
/** Paper inches on a plan Sheet for a spot in its plan's feet. */
function at(sheet: string, xFt: number, yFt: number): string {
  const { FT, X0, Y0 } = PAGES[KIND[sheet]!];
  const u = allSheets(doc()).find((one) => one.id === sheet)!.viewport.underlay!;
  const x = u.placement.xIn + ((X0 + xFt * FT) / u.source.width) * u.placement.widthIn;
  const y = u.placement.yIn + ((H - (Y0 + yFt * FT)) / u.source.height) * u.placement.heightIn;
  return `${x.toFixed(2)},${y.toFixed(2)}`;
}
const add = async (sheet: string, block: string, x: number, y: number, ...extra: string[]) => ok("device", "add", JOB, "--block", block, "--sheet", sheet, "--at", at(sheet, x, y), ...extra);
const pdf = path.resolve(plans, "riverbend.pdf");
const [bx, by] = ON_SITE.booth;

await ok("job", "new", JOB, "--name", "Riverbend Logistics Campus", "--job-number", "28-280", "--systems", "Access Control, Video Surveillance and Network");
// B01 the site, B02 the Admin Building, B03 the Warehouse: each building its own floor 1.
await ok("sheet", "add", JOB, "--section", "B", "--name", "Admin Building", "--floor", "1");
await ok("sheet", "add", JOB, "--section", "B", "--name", "Warehouse", "--floor", "1");
const plan = async (sheet: string, n: string, scale: string, title: string) => {
  await ok("sheet", "plan", JOB, sheet, "--file", pdf, "--page", n, "--printed", scale);
  await ok("sheet", "title", JOB, sheet, "--field", "drawingTitle", "--value", title);
};
await plan("B1", "1", "1\" = 40'-0\"", "Site Plan");
await plan("B2", "2", "1/8\" = 1'-0\"", "Admin Building Floor Plan");
await plan("B3", "3", "1/8\" = 1'-0\"", "Warehouse Floor Plan");
await ok("sheet", "building", JOB, "B2", "--building", "Admin Building");
await ok("sheet", "building", JOB, "B3", "--building", "Warehouse");

// The MDF in the Admin Building, the IDF in the Warehouse, a small switch in the guard booth; fiber between.
await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "114", "--building", "Admin Building");
await ok("closet", "spot", JOB, "MDF", "--sheet", "B2", "--at", at("B2", 76, 46));
await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF", "--room", "210", "--building", "Warehouse");
await ok("closet", "spot", JOB, "IDF", "--sheet", "B3", "--at", at("B3", 97, 66));
await ok("closet", "add", JOB, "--floor", "1", "--name", "Guard Booth", "--room", "G1", "--building", "Guard Booth");
await ok("closet", "spot", JOB, "Guard Booth", "--sheet", "B1", "--at", at("B1", bx + 3, by + 7));
await ok("riser", "main", JOB, "MDF");

// Admin Building: the entry door, three domes, two bullets on its outside walls, two WAPs, the panel.
await add("B2", "CR", 50, 2, "--door", "100", "--location", "Lobby 100");
await add("B2", "CR", 48, 41.5, "--door", "112", "--location", "Conference 112");
await add("B2", "ACP", 70, 56, "--location", "MDF 114");
await ok("panel", "set", JOB, "ACP-1-01", "--model", "AC42");
for (const [x, y, where] of [[20, 20, "Lobby 100"], [80, 20, "Open Office 100"], [17, 50, "Offices 110"]] as const) await add("B2", "Verkada CD43", x, y, "--location", where);
for (const [x, y, where] of [[30, -1, "South Wall"], [101, 50, "East Wall"]] as const) await add("B2", "Verkada CB53-E", x, y, "--location", where);
for (const x of [30, 70]) await add("B2", "WAP", x, 25);
// Warehouse: the side door, two domes and a fisheye, three bullets over the docks and walls, two WAPs, its own panel.
await add("B3", "CR", 2, 32, "--door", "200", "--location", "Warehouse 200");
await add("B3", "ACP", 100, 75, "--location", "IDF 210");
await ok("panel", "set", JOB, "ACP-1-02", "--model", "AC42");
for (const [x, y] of [[30, 40], [80, 40]] as const) await add("B3", "Verkada CD43", x, y, "--location", "Warehouse 200");
await add("B3", "Verkada CF83-E", 55, 25, "--location", "Warehouse 200");
for (const [x, y, where] of [[48, -1, "Dock Door 1"], [78, -1, "Dock Door 2"], [121, 30, "East Wall"]] as const) await add("B3", "Verkada CB53-E", x, y, "--location", where);
for (const x of [40, 90]) await add("B3", "WAP", x, 50);
// The site: a bullet on the Warehouse's north-west corner, the booth's door and camera, the gate's intercom.
await add("B1", "Verkada CB53-E", 550, 311, "--location", "Warehouse North Wall");
await add("B1", "CR", bx + 12.5, by + 5, "--door", "G1", "--location", "Guard Booth");
await add("B1", "Verkada CB53-E", bx + 6, by - 0.5, "--location", "Guard Booth South Wall");
await add("B1", "IC", 448, 26, "--typical", "D2", "--door", "GATE", "--location", "Vehicle Gate");
await ok("closet", "land-all", JOB);
// What Issue then asks for: the Warehouse wall's camera on the IDF beside it, not the guard booth's
// switch 400 ft off, and the booth door on its own one-door panel, not the MDF's across the lot.
await ok("device", "set", JOB, "C-1-12", "--closet", "IDF");
await ok("pathway", "add", JOB, "--sheet", "B1", "--kind", "homeRun", "--points", `${at("B1", 550, 311)} ${at("B1", 555, 305)} ${at("B1", 660, 305)}`, "--to", "IDF");
await add("B1", "ACP", bx + 1, by + 8, "--location", "Guard Booth G1");
await ok("panel", "set", JOB, "ACP-1-03", "--model", "AC12");
await ok("panel", "assign", JOB, "CR-1-04", "--panel", "ACP-1-03");
await ok("closet", "land-all", JOB);
console.log(`devices: ${doc().devices.map((d) => d.name).join(" ")}`);
