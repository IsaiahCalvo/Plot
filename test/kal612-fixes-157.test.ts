import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/**
 * KAL-612 fixes 157 (blind test set 9 held-back items, owner OK 2026-12-02):
 * - item 1: V37 (plain CSD2X2), V38 (IP module on an existing back box), V39 (call switch alone) and V40
 *   (vandal-resistant call switch) join the library (Fox Lane MS E5.01; Baxter ES E402 notes 3 and 9).
 */

type Listed = { device: string; typical: string };
type Row = { cells: Record<string, string> };
type Schedule = { groups: { heading?: string; rows: Row[] }[] };
const words = (reply: unknown): string => JSON.stringify(reply);

describe("item 1: V37 to V40 in the library", () => {
  const cli = useJob();

  it("gives a speaker typed CSD2X2 the plain drop-in (V37) and buys the CSD2X2", async () => {
    await cli.ok("device", "add", JOB, "--block", "SPK", "--model", "Bogen CSD2X2", "--sheet", "B01", "--at", "8,8", "--location", "Office 101");
    await cli.ok("device", "add", JOB, "--block", "SPK", "--model", "Bogen CSD2X2VR", "--sheet", "B01", "--at", "10,8", "--location", "Office 102");
    const list = (await cli.ok("device", "list", JOB, "--block", "SPK")) as Listed[];
    expect(list.map((d) => d.typical)).toEqual(["V37", "V20"]);
    const bom = words(await cli.ok("schedule", "show", JOB, "bom"));
    expect(bom).toMatch(/"Part Number":"(Bogen )?CSD2X2"/);
  });

  it("places the IP module on a kept box (V38), a lone call switch (V39) and a vandal one (V40)", async () => {
    await cli.ok("device", "add", JOB, "--block", "SPK", "--typical", "V38", "--sheet", "B01", "--at", "8,8", "--location", "Classroom 104");
    await cli.ok("block", "add", JOB, "--name", "CS", "--figure", "speaker", "--category", "Paging", "--prefix", "CS", "--typical", "V39");
    await cli.ok("device", "add", JOB, "--block", "CS", "--sheet", "B01", "--at", "7,8", "--location", "Classroom 104");
    await cli.ok("device", "add", JOB, "--block", "CS", "--typical", "V40", "--sheet", "B01", "--at", "12,8", "--location", "Gym");
    const list = (await cli.ok("device", "list", JOB)) as Listed[];
    expect(list.map((d) => `${d.device} ${d.typical}`)).toEqual(expect.arrayContaining(["SPK-1-01 V38", "CS-1-01 V39", "CS-1-02 V40"]));
    const bom = words(await cli.ok("schedule", "show", JOB, "bom"));
    expect(bom).toMatch(/NQ-GA10P/);
    expect(bom).toMatch(/VPB-1A/);
  });
});
