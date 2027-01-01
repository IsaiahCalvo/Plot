// Bughunt 27's job from scratch: a small retail store with a back-of-house IDF and no MDF, a wireless
// lock on the office door, a panic-bar rear exit, a dozen cameras of three kinds, a paging speaker
// zone, and a site plan Sheet with a camera on the parking lot's light pole, built with `plot` up to
// the point the desk takes over (docs/ui/build-v4/BUGHUNT-27.md). Plan: scripts/bughunt-27-plan.mjs.
//   node scripts/bughunt-27-job.ts <jobs root> <plans dir> [job folder]
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { H, PAGES } from "./bughunt-27-plan.mjs";

const [root, plans, JOB = "Maple and Pine"] = process.argv.slice(2) as [string, string, string?];
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const doc = () => {
  const file = readdirSync(path.join(root, JOB)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, JOB, file), "utf8"));
};
/** Paper inches on a plan Sheet for a spot in its plan's feet. */
function at(sheet: string, xFt: number, yFt: number): string {
  const { FT, X0, Y0 } = sheet === "B2" ? PAGES.site : PAGES.store;
  const u = allSheets(doc()).find((one) => one.id === sheet)!.viewport.underlay!;
  const x = u.placement.xIn + ((X0 + xFt * FT) / u.source.width) * u.placement.widthIn;
  const y = u.placement.yIn + ((H - (Y0 + yFt * FT)) / u.source.height) * u.placement.heightIn;
  return `${x.toFixed(2)},${y.toFixed(2)}`;
}
const add = async (sheet: string, block: string, x: number, y: number, ...extra: string[]) => ok("device", "add", JOB, "--block", block, "--sheet", sheet, "--at", at(sheet, x, y), ...extra);
const pdf = path.resolve(plans, "maple-pine.pdf");

await ok("job", "new", JOB, "--name", "Maple and Pine Outfitters", "--job-number", "27-270", "--systems", "Access Control, Video Surveillance, Paging and Network");
await ok("sheet", "add", JOB, "--section", "B", "--name", "Site Plan", "--floor", "1");
await ok("sheet", "plan", JOB, "B1", "--file", pdf, "--page", "1", "--printed", "1/8\" = 1'-0\"");
await ok("sheet", "title", JOB, "B1", "--field", "drawingTitle", "--value", "Floor Plan");
await ok("sheet", "plan", JOB, "B2", "--file", pdf, "--page", "2", "--printed", "1\" = 20'-0\"");
await ok("sheet", "title", JOB, "B2", "--field", "drawingTitle", "--value", "Site Plan");

// The one closet: the back-of-house IDF 105. No MDF.
await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF", "--room", "105");
await ok("closet", "spot", JOB, "IDF", "--sheet", "B1", "--at", at("B1", 70, 46));

// Access: the front entry (A6), the office's wireless lock (C1) on a PIM gateway in the IDF, the panic-bar rear exit.
await add("B1", "CR", 50, 2, "--door", "100", "--location", "Entry 100");
await ok("block", "add", JOB, "--name", "GW", "--figure", "gateway", "--category", "Wireless Locks", "--typical", "M4");
await add("B1", "GW", 72, 55, "--location", "IDF 105");
await add("B1", "CR", 58, 41.5, "--door", "104", "--location", "Office 104", "--typical", "C1");
await add("B1", "DC", 21.5, 58.5, "--door", "103", "--location", "Rear Exit 103");
await add("B1", "ACP", 68, 56, "--location", "IDF 105");
await ok("panel", "set", JOB, "ACP-1-01", "--model", "AC42");
// Video: six domes on the sales floor and back of house, two fisheyes, three bullets on the outside walls, one on the lot's pole.
for (const [x, y, where] of [[15, 30, "Sales Floor 100"], [50, 30, "Sales Floor 100"], [85, 30, "Sales Floor 100"], [15, 10, "Sales Floor 100"], [25, 50, "Stockroom 101"], [57, 55, "Office 104"]] as const) await add("B1", "Verkada CD43", x, y, "--location", where);
for (const [x, y] of [[90, 33], [35, 20]] as const) await add("B1", "Verkada CF83-E", x, y, "--location", "Sales Floor 100");
for (const [x, y, where] of [[40, -1, "Storefront"], [-1, 50, "West Wall"], [20, 61, "Rear Exit 103"]] as const) await add("B1", "Verkada CB53-E", x, y, "--location", where);
await add("B2", "Verkada CD53", 200, 85, "--location", "Parking Lot Light Pole", "--typical", "N12");
// Paging: one zone of ceiling speakers on the sales floor, the amplifier in the IDF.
for (const x of [12, 37, 63, 88]) await add("B1", "SPK", x, 20, "--location", "Sales Floor 100", "--zone", "Sales Floor");
await add("B1", "AMP", 73, 57, "--location", "IDF 105");
// Network: two WAPs.
for (const x of [30, 75]) await add("B1", "WAP", x, 25);
await ok("closet", "land-all", JOB);
console.log(`devices: ${doc().devices.map((d) => d.name).join(" ")}`);
