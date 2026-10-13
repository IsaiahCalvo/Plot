// Bughunt 23's short job: a plant with a guard shack at its vehicle gate, a mezzanine, a roof and a
// parking level, built with `plot` up to the point the desk takes over (docs/ui/build-v4/BUGHUNT-23.md).
// The desk walk (scripts/bughunt-23-desk.mjs) then sets the mezzanine and roof floors, numbers the plan
// Sheets by floor and reads Issue.
//   node scripts/bughunt-23-job.ts <jobs root> [job folder]
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

const [root, JOB = "Gate Yard"] = process.argv.slice(2) as [string, string?];
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const plan = path.resolve("scripts/demo/demo-floor-plan.pdf");

await ok("job", "new", JOB, "--name", "Gate Yard", "--job-number", "26-230", "--systems", "Access Control, Video Surveillance and Network");
await ok("sheet", "plan", JOB, "B01", "--file", plan);
await ok("sheet", "title", JOB, "B01", "--field", "drawingTitle", "--value", "First Floor Plan");
await ok("sheet", "add", JOB, "--section", "B", "--name", "Site Plan", "--floor", "1");
await ok("sheet", "add", JOB, "--section", "B", "--name", "Roof Plan", "--floor", "2");
await ok("sheet", "add", JOB, "--section", "B", "--name", "Mezzanine Plan", "--floor", "3");
await ok("sheet", "add", JOB, "--section", "B", "--name", "Level P1 Parking Plan", "--floor", "P1");

// Closets: the MDF and IDF 1 in the plant, the guard shack in its own building at the gate.
await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "110");
await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1", "--room", "190");
await ok("closet", "add", JOB, "--floor", "1", "--name", "Guard Shack", "--room", "S100", "--building", "Guard House");
await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "30,4");
await ok("closet", "spot", JOB, "IDF 1", "--sheet", "B01", "--at", "4,4");
await ok("closet", "spot", JOB, "Guard Shack", "--sheet", "B02", "--at", "6,6");

// Two AC42 panels; five doors name ACP-1-01, so one has no port while ACP-1-02 has four.
await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "30.5,4.6", "--location", "MDF");
await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "4.5,4.6", "--location", "IDF 1");
await ok("panel", "set", JOB, "ACP-1-01", "--model", "AC42");
await ok("panel", "set", JOB, "ACP-1-02", "--model", "AC42");
const doors: [string, string, string][] = [["29,8", "100", "Lobby"], ["27,8", "110", "MDF"], ["25,8", "120", "Office"], ["23,8", "130", "Break Room"], ["2,20", "180", "Warehouse Dock"]];
for (const [at, door, location] of doors) {
  await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", at, "--door", door, "--location", location, "--panel", "ACP-1-01");
}
await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B01", "--at", "20,12", "--location", "Production Line 1");

// The site plan: a gate door sent to the guard shack but landed on the MDF's panel, the gate's
// intercom on the new D2, a dome at the shack.
await ok("device", "add", JOB, "--block", "CR", "--sheet", "B02", "--at", "8,6", "--door", "S101", "--location", "Guard Shack Door", "--panel", "ACP-1-01", "--closet", "Guard Shack");
await ok("device", "add", JOB, "--block", "IC", "--sheet", "B02", "--at", "4,9", "--location", "Vehicle Gate", "--typical", "D2");
await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B02", "--at", "7,7", "--location", "Guard Shack");

// The roof, the mezzanine and the garage each get a camera.
await ok("device", "add", JOB, "--block", "CB53-E", "--sheet", "B03", "--at", "10,8", "--location", "Roof NE Corner");
await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B04", "--at", "10,8", "--location", "Control Room");
await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B05", "--at", "10,8", "--location", "Parking");
console.log(JSON.stringify(await ok("sheet", "list", JOB)).slice(0, 400));
