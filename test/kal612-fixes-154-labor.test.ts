import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * KAL-612 fixes 154 (blind test set 9 round 3, Plot Nightly labor). Begich (job 03) priced 12 and Baxter (job 02) 9 SDI2
 * legs of 10 ft at 2 h each (WIRING.SHIELDED): B208s and B299s Plot adds in the panel's closet, or chained on from the
 * module before them in one closet. Each Bosch module comes with its SDI2 interconnect cable (B208 installation manual
 * 3.3, B299 installation guide 3.3), and EDC's access calculator counts one shielded trunk for a closet of sub boards with
 * no host (OWNCS B33 = 1), none beside the host. The first module in another closet keeps its run; the Cable Schedule
 * still lists every leg.
 */

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

type Line = { rate: string; qty: number; hours: number; devices: string[] };
type Cells = Record<string, string>;

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f154-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const near = (x: number, n: number) => Array.from({ length: n }, (_, i) => `${x + (i % 5) * 0.1},${x + Math.floor(i / 5) * 0.1}`);

describe("item 154: bus legs of Bosch modules in one closet", { timeout: 300_000 }, () => {
  it("prices one SDI2 run for the IDF's first module and none for legs inside a closet", async () => {
    await ok("job", "new", "B", "--name", "B");
    await ok("closet", "add", "B", "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", "B", "MDF", "--sheet", "B01", "--at", "8,8");
    await ok("closet", "add", "B", "--floor", "1", "--name", "IDF-1");
    await ok("closet", "spot", "B", "IDF-1", "--sheet", "B01", "--at", "2,2");
    await ok("device", "add", "B", "--block", "BP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
    await ok("job", "alarm", "B", "bosch");
    await ok("sheet", "plan", "B", "B01", "--file", path.resolve("scripts/demo/demo-floor-plan.pdf"), "--printed", `1" = 20'-0"`, "--scale", `1" = 60'-0"`);
    // 20 motions by the MDF (the panel's 8, then two B208s there) and 10 by the IDF (two B208s there).
    await ok("device", "add", "B", "--block", "MS", "--sheet", "B01", ...near(7, 20).flatMap((at) => ["--at", at]), "--location", "Rm 1");
    await ok("device", "add", "B", "--block", "MS", "--sheet", "B01", ...near(2.3, 10).flatMap((at) => ["--at", at]), "--location", "Rm 2");
    const shown = (await ok("schedule", "show", "B", "cable")) as { groups: { heading: string; rows: { cells: Cells }[] }[] };
    const legs = shown.groups.filter((group) => group.heading === "Alarm Modules").flatMap((group) => group.rows.map((row) => row.cells));
    // The Cable Schedule keeps every module's leg.
    expect(legs).toHaveLength(4);
    const across = legs.filter((cells) => cells.Pathway === "Estimate: SDI2 bus to MDF").map((cells) => cells.From);
    expect(across).toHaveLength(1);
    const labor = (await ok("labor", "show", "B")) as { lines: Line[]; notes: string[] };
    const by = Object.fromEntries(labor.lines.map((line) => [line.rate, line]));
    expect(by["ac.alarm.expander"]).toMatchObject({ qty: 4, hours: 10 });
    expect(by["ac.alarm.bus"]).toMatchObject({ qty: 1, hours: 2, devices: across });
    expect(labor.notes).toContain("3 alarm modules share a closet with the panel or another module and plug in with the cable in their box, so their bus adds no hours.");
  });

  it("keeps a keypad's SDI2 run out on the plan", async () => {
    await ok("job", "new", "K", "--name", "K");
    await ok("closet", "add", "K", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "K", "--block", "BP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
    await ok("job", "alarm", "K", "bosch");
    await ok("device", "add", "K", "--block", "KP", "--sheet", "B01", "--at", "3,3", "--location", "Vestibule");
    const labor = (await ok("labor", "show", "K")) as { lines: Line[]; notes: string[] };
    expect(labor.lines.find((line) => line.rate === "ac.alarm.bus")).toMatchObject({ qty: 1, devices: ["KP-1-01"] });
    expect(labor.notes.join(" ")).not.toContain("plug in with the cable");
  });
});
