import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/** River Edge gap 6: `device set --closet none` hangs a panel in its own room, in no closet. */

let root = "";
const JOB = "Lobby";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
type Rows = { rows: { cells: Record<string, string> }[] };
const cells = async (table: string) => {
  const shown = (await ok("schedule", "show", JOB, table)) as Rows & { groups?: Rows[] };
  return (shown.groups ?? [shown]).flatMap((g) => g.rows.map((r) => r.cells));
};

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-none-"));
  await ok("job", "new", JOB, "--name", JOB);
  await ok("closet", "add", JOB, "--floor", "1", "--room", "Storage");
  await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6");
  await ok("device", "set", JOB, "ACP-1-01", "--location", "Main Lobby");
  await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "10,6", "--door", "101");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("--closet none", () => {
  it("takes the panel off the closet's wall and lists it on G01 at its Location", async () => {
    const before = await cells("enclosure");
    expect(before.find((row) => row["Enclosure Name"] === "ACP-1-01")?.Location).toMatch(/MDF/);
    const set = await ok("device", "set", JOB, "ACP-1-01", "--closet", "none");
    expect(set.changed).toBe(true);
    const row = (await cells("enclosure")).find((one) => one["Enclosure Name"] === "ACP-1-01");
    expect(row?.Location).toBe("Main Lobby");
    expect(row?.Notes).toContain("In no closet");
    const listed = ((await ok("device", "list", JOB)) as { device: string; closet?: string }[]).find((d) => d.device === "ACP-1-01")!;
    expect(listed.closet).toBe("none");
    // floor gives the floor rule back.
    await ok("device", "set", JOB, "ACP-1-01", "--closet", "floor");
    expect((await cells("enclosure")).find((one) => one["Enclosure Name"] === "ACP-1-01")?.Location).toMatch(/MDF/);
  }, 60_000);

});
