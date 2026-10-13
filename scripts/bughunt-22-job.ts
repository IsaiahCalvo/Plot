// Bughunt 22's mid-rise apartment job, built with `plot` the way an agent (or Isaiah at the desk) would:
// garage P2 and P1, a lobby with an entry intercom and a package room, apartments on 2 to 7 with a
// door at each stair, an amenity floor, roof cameras, one MDF and an IDF every two floors.
//   node scripts/bughunt-22-job.ts <jobs root> <plans dir> [job folder]
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";

const [root, plans, JOB = "Midrise"] = process.argv.slice(2) as [string, string, string?];
const log: string[] = [];
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const doc = () => {
  const file = readdirSync(path.join(root, JOB)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, JOB, file), "utf8"));
};

// Feet on the plan PDF (scripts/bughunt-22-plans.mjs: origin 600, 520 pt, 18 pt a foot, y up) to Viewport inches.
function at(sheetId: string, xFt: number, yFt: number): string {
  const sheet = allSheets(doc()).find((one) => one.id === sheetId)!;
  const u = sheet.viewport.underlay!;
  const ptX = 600 + xFt * 18;
  const ptY = 2160 - (520 + yFt * 18);
  const x = u.placement.xIn + (ptX / u.source.width) * u.placement.widthIn;
  const y = u.placement.yIn + (ptY / u.source.height) * u.placement.heightIn;
  return `${x.toFixed(2)},${y.toFixed(2)}`;
}
const add = async (sheet: string, block: string, x: number, y: number, ...extra: string[]) => ok("device", "add", JOB, "--block", block, "--sheet", sheet, "--at", at(sheet, x, y), ...extra);

await ok("job", "new", JOB, "--name", "Midrise Apartments");
const levels: [string, string, string][] = [
  ["P2", "Level P2 Parking Plan", "P2"], ["P1", "Level P1 Parking Plan", "P1"], ["1", "First Floor Plan", "1"],
  ["2", "Second Floor Plan", "2"], ["3", "Third Floor Plan", "3"], ["4", "Fourth Floor Plan", "4"], ["5", "Fifth Floor Plan", "5"],
  ["6", "Sixth Floor Plan", "6"], ["7", "Seventh Floor Plan", "7"], ["8", "Amenity Floor Plan", "8"], ["R", "Roof Plan", "9"],
];
const ids = new Map<string, string>();
for (const [level, name, floor] of levels) {
  if (level === "1") {
    ids.set(level, "B1");
  } else {
    const made = await ok("sheet", "add", JOB, "--section", "B", "--name", name, "--floor", floor);
    ids.set(level, made.sheet ?? made.id ?? made.drawingNumber);
  }
}
const plansNow = allSheets(doc()).filter((sheet) => sheet.kind === "plan" || sheet.id.startsWith("B"));
for (const [level, name] of levels) {
  const sheet = plansNow.find((one) => one.name === name) ?? plansNow.find((one) => one.id === "B1")!;
  ids.set(level, sheet.id);
  await ok("sheet", "plan", JOB, sheet.id, "--file", path.resolve(plans, `level-${level}.pdf`), "--printed", "1/4\" = 1'-0\"");
}
log.push(`sheets: ${[...ids].map(([l, id]) => `${l}=${id}`).join(" ")}`);

await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "110");
for (const f of ["3", "5", "7"]) await ok("closet", "add", JOB, "--floor", f, "--name", `IDF ${f}`, "--room", `${f}10`);
await ok("closet", "spot", JOB, "MDF", "--sheet", ids.get("1")!, "--at", at(ids.get("1")!, 21, 33));
for (const f of ["3", "5", "7"]) await ok("closet", "spot", JOB, `IDF ${f}`, "--sheet", ids.get(f)!, "--at", at(ids.get(f)!, 21, 34));

// Garage: domes on the drive aisles, a bullet on the ramp (P1), the elevator lobby door and a door at each stair.
for (const level of ["P2", "P1"]) {
  const s = ids.get(level)!;
  for (const [x, y] of [[20, 25], [40, 25], [60, 25], [80, 25]]) await add(s, "Verkada CD53", x, y, "--location", "Parking");
  if (level === "P1") await add(s, "Verkada CB53-E", 52, 8, "--location", "Ramp");
  await add(s, "CR", 47, 30, "--door", `${level}00`, "--location", "Elevator Lobby");
  await add(s, "CR", 5, 40, "--door", `${level}0A`, "--location", "Stair A");
  await add(s, "CR", 92, 20, "--door", `${level}0B`, "--location", "Stair B");
}
// Lobby: the entry intercom at the vestibule, lobby, package room, leasing, MDF doors, an access panel in the MDF.
const L1 = ids.get("1")!;
await add(L1, "IC", 44, 1, "--door", "100", "--location", "Vestibule 100");
await add(L1, "CR", 50, 8, "--door", "101", "--location", "Lobby 101");
await add(L1, "CR", 64, 12, "--door", "102", "--location", "Package Room 102");
await add(L1, "CR", 36, 12, "--door", "103", "--location", "Leasing 103");
await add(L1, "CR", 28, 33, "--door", "110", "--location", "MDF 110");
await add(L1, "ACP", 18, 36, "--location", "MDF");
await ok("panel", "set", JOB, "ACP-1-01", "--model", "AC62");
for (const [x, y, room] of [[50, 20, "Lobby 101"], [75, 22, "Package Room 102"], [72, 50, "Mail 104"], [50, 4, "Vestibule 100"]] as const) await add(L1, "Verkada CD43", x, y, "--location", room);
await add(L1, "WAP", 50, 30, "--location", "Lobby 101");
// Apartments: a door at each stair, two corridor domes, two WAPs.
for (const f of ["2", "3", "4", "5", "6", "7"]) {
  const s = ids.get(f)!;
  await add(s, "CR", 5, 40, "--door", `S${f}A`, "--location", "Stair A");
  await add(s, "CR", 92, 20, "--door", `S${f}B`, "--location", "Stair B");
  for (const x of [25, 75]) await add(s, "Verkada CD43", x, 30, "--location", "Corridor");
  for (const x of [35, 65]) await add(s, "WAP", x, 30, "--location", "Corridor");
  if (["3", "5", "7"].includes(f)) {
    await add(s, "ACP", 18, 36, "--location", `IDF ${f}`);
    await ok("panel", "set", JOB, `ACP-${f}-01`, "--model", "AC42");
  }
}
// Amenity floor.
const A = ids.get("8")!;
await add(A, "CR", 29, 30, "--door", "801", "--location", "Fitness 801");
await add(A, "CR", 71, 30, "--door", "802", "--location", "Lounge 802");
await add(A, "CR", 60, 12, "--door", "803", "--location", "Roof Deck Access 803");
for (const [x, y, room] of [[29, 16, "Fitness 801"], [71, 44, "Lounge 802"]] as const) await add(A, "Verkada CD53", x, y, "--location", room);
await add(A, "WAP", 50, 30, "--location", "Corridor");
// Roof: a bullet at each corner.
const R = ids.get("R")!;
for (const [x, y] of [[3, 3], [97, 3], [97, 57], [3, 57]]) await add(R, "Verkada CB63-E", x, y, "--location", "Roof");

await ok("closet", "land-all", JOB);
for (const f of ["3", "5", "7"]) await ok("riser", "backbone", "edit", JOB, "--from", `IDF ${f}`, "--cables", "N1, (2)A1");
log.push(`devices: ${doc().devices.length}`);
console.log(log.join("\n"));
