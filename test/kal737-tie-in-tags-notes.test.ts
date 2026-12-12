import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { TIE_IN_NOTE } from "../src/document/note-refs.ts";

/**
 * NWR7 (blind test 05 round 3 gaps 3 and 4, KAL-737): on a speaker-only add-on, plan note 3 sent you to the closet
 * and head-end equipment on G01, which the job does not have, and the cable tags read ZN-01-01 and ZN-02-02 after a
 * job-wide renumber gave the speakers SPK-001 and SPK-002.
 */

const { ok } = useJob(async (cli) => {
  await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "5,5", "--model", "LENSSPKR2");
  await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B02", "--at", "5,5", "--model", "LENSSPKR2");
  await cli.ok("device", "renumber", JOB, "--block", "SPK", "--across", "job");
});

type Row = { cells: Record<string, string> };
const tags = async (): Promise<string[]> => {
  const table = await ok("schedule", "show", JOB, "cable");
  return (table.groups as { rows: Row[] }[]).flatMap((group) => group.rows.map((row) => `${row.cells["From"]}=${row.cells["Cable Tag"]}`)).sort();
};

describe("a speaker-only add-on's tags and notes (KAL-737)", () => {
  it("each speaker's cable takes its own tag, and follows a typed tag", async () => {
    expect(await tags()).toEqual(["SPK-001=SPK-001", "SPK-002=SPK-002"]);
    await ok("device", "set", JOB, "SPK-002", "--tag", "SPK-LL-21");
    expect(await tags()).toEqual(["SPK-001=SPK-001", "SPK-LL-21=SPK-LL-21"]);
  });

  it("plan note 3 says where the speakers tie in, not a closet", async () => {
    const notes = await ok("sheet", "notes", JOB, "B01", "--list");
    expect(JSON.stringify(notes)).toContain(TIE_IN_NOTE);
    expect(JSON.stringify(notes)).not.toMatch(/"prints":"See [^"]*head-end equipment/);
  });

  it("a job with its own amplifier keeps its zone tags and the closet note", async () => {
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "2,2", "--zone", "1");
    await ok("device", "set", JOB, "SPK-001", "SPK-002", "--zone", "1");
    expect((await tags()).filter((row) => row.startsWith("SPK")).every((row) => /=ZN-/.test(row))).toBe(true);
    expect(JSON.stringify(await ok("sheet", "notes", JOB, "B01", "--list"))).not.toContain(TIE_IN_NOTE);
  });
});
