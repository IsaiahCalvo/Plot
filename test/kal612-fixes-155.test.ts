import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * KAL-612 fixes 155 (blind test set 9 job 03, Begich MS intrusion replacement; answer pages E203, E204, E401 p12).
 * - Item 1: a fire alarm input module Typical (I41 Bosch B208, I42 DSC HSM2108): the fire alarm panel's four relays land
 *   on one module beside it, not on four points run back to the closet (E401 note 2, F8ZCPIM).
 */

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

type Cells = Record<string, string>;
async function rows(job: string, table: string): Promise<{ heading: string; cells: Cells }[]> {
  const shown = (await ok("schedule", "show", job, table)) as { groups?: { heading: string; rows: { cells: Cells }[] }[] };
  return (shown.groups ?? []).flatMap((group) => group.rows.map((row) => ({ heading: group.heading, cells: row.cells })));
}
const zoneOf = async (job: string, name: string): Promise<Cells> => (await rows(job, "intrusion")).find((row) => row.cells["Point Name"] === name)!.cells;

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f155-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** A wired alarm panel in the MDF on the maker given. */
async function alarmJob(job: string, maker: "dsc" | "bosch"): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "8,8");
  await ok("device", "add", job, "--block", "BP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
  await ok("job", "alarm", job, maker);
}

describe("item 1: the fire alarm input module", { timeout: 240_000 }, () => {
  it("copies I41 and I42 with no circuit or wiring findings", async () => {
    await ok("job", "new", "L", "--name", "L");
    for (const code of ["I41", "I42"]) {
      const made = await ok("typical", "new", "L", "--from-library", code);
      const job = (await ok("check", "L", made.code ?? made.typical ?? code)) as { results?: { circuit: unknown[]; wiring: unknown[] }[] } & { circuit?: unknown[]; wiring?: unknown[] };
      for (const one of job.results ?? [job]) {
        expect(one.circuit ?? []).toEqual([]);
        expect(one.wiring ?? []).toEqual([]);
      }
    }
  });

  it("takes a B208 address on SDI2, holds its points for the fire relays, and lists first on a Bosch job", async () => {
    await alarmJob("F", "bosch");
    const found = (await ok("block", "find", "F", "fire alarm input")) as { library?: { code: string; figure: string }[] };
    expect(found.library?.[0]).toMatchObject({ code: "I41", figure: "alarmPanel" });
    await ok("device", "add", "F", "--block", "BE", "--sheet", "B01", "--at", "9,8", "--typical", "I41", "--location", "MDF");
    for (let i = 0; i < 9; i += 1) await ok("device", "add", "F", "--block", "DPC", "--sheet", "B01", "--at", `${4 + i * 0.3},4`);
    const module = await zoneOf("F", "BE-1-01");
    expect(module["Block Type"]).toBe("Fire Alarm Input Module (Bosch B208): Alarm, Trouble, Waterflow, Supervisory on points 11 to 14");
    expect(module["Panel/Expander and Input"]).toContain("SDI2");
    // Eight contacts fill the panel's own board; the ninth takes a new B208, never the fire module's free points.
    const ninth = await zoneOf("F", "DPC-1-09");
    expect(ninth["Panel/Expander and Input"]).not.toContain("BE-1-01");
    expect(ninth.Zone).toBe("21");
  });

  it("moves to the DSC module with job alarm", async () => {
    await alarmJob("D", "bosch");
    await ok("device", "add", "D", "--block", "BE", "--sheet", "B01", "--at", "9,8", "--typical", "I41", "--location", "MDF");
    await ok("job", "alarm", "D", "dsc");
    expect((await zoneOf("D", "BE-1-01")).Typical).toMatch(/^I\d+$/);
    expect((await zoneOf("D", "BE-1-01"))["Block Type"]).toContain("Fire Alarm Input Module (DSC HSM2108)");
  });
});
