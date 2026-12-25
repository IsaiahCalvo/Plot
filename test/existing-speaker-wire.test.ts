import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { closetsOf } from "../src/document/wall-fields/closets.ts";
import { closetGear } from "../src/document/wall-fields/gear.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";

/**
 * Watchung gap 11 (shared S29-11): a replacement speaker on the zone's existing wire. Its Cable Type is
 * marked existing (cable add --existing): no BOM line, no "share tag" clash with the zone's other speakers,
 * no length asked for, and no new cable on the closet's Incoming Cables.
 */

let root = "";
const JOB = "Swap";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (): PlotDocument => {
  const file = readdirSync(path.join(root, JOB)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, JOB, file), "utf8"));
};

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-spk-"));
  await ok("job", "new", JOB, "--name", JOB);
  await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF", "--room", "105");
  await ok("closet", "spot", JOB, "IDF", "--sheet", "B01", "--at", "10,10");
  for (const x of [3, 5, 7, 9]) await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", `${x},8`, "--zone", "1");
  await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "10,11", "--location", "IDF 105", "--zone", "1");
  await ok("closet", "land-all", JOB);
  await ok("cable", "add", JOB, "--code", "U9", "--description", "18AWG - 2C", "--application", "Speaker Line, existing", "--existing");
  await ok("device", "set", JOB, "SPK-1-03", "SPK-1-04", "--cable", "U9");
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("replacement speakers on existing wire", () => {
  it("rides the zone line with no tag clash, no length warning and no new incoming cable", async () => {
    const issued = await ok("job", "issue", JOB, "--out", "swap.pdf");
    expect((issued.warnings as string[]).filter((w) => /share tag|U9/.test(w))).toEqual([]);
    const doc = docOf();
    const warnings = setWarnings(doc as never).map((w) => setWarningText(w as never));
    // B01 has no scale, so the pulled runs ask for a length; the two on existing wire do not.
    const noLength = warnings.find((w) => /no length/.test(w)) ?? "";
    expect(noLength.match(/ZN-01-01/g)?.length).toBe(3);
    const closets = closetsOf(doc as never);
    const runs = closetGear(doc as never, closets[0]!, closets.length, closets).runs;
    // The zone's line comes into the closet on the existing wire (SPK-1-04 is nearest the amplifier); the two new
    // speakers loop off it, so no new U1 comes in. It read 2, one per new speaker, before look pass 11 (Fort Lee G01).
    expect(runs.find((r) => r.code === "U1")).toBeUndefined();
    expect(runs.find((r) => r.code === "U9")).toBeUndefined();
    const bom = bomSchedule(doc as never).groups.flatMap((g) => g.rows).map((r) => r.cells.join("|"));
    expect(bom.some((line) => line.startsWith("U9"))).toBe(false);
  });
});
