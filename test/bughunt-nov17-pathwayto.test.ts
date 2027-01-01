import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Bughunt Nov 17: `pathway add --kind conduit --to "IDF 1"` replied ok and saved no closet: only a home run keeps
 * a closet label (and feet past its end). The docs promise a flag a command does not take is refused, never ignored.
 */

const { ok, fails, revision } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "108");
});

describe("pathway add refuses home-run flags on other kinds", () => {
  it("refuses --to on a conduit and writes nothing, and keeps it on a home run", async () => {
    const before = revision();
    const error = await fails("pathway", "add", JOB, "--sheet", "B01", "--kind", "conduit", "--points", "2,2 8,2", "--to", "MDF");
    expect(error.error).toContain("Only a home run takes --to.");
    expect(revision()).toBe(before);
    expect((await fails("pathway", "add", JOB, "--sheet", "B01", "--kind", "tray", "--points", "2,2 8,2", "--beyond", "40")).error).toContain("Only a home run takes --beyond.");
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "conduit", "--points", "2,2 8,2", "--size", '1"');
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "homeRun", "--points", "2,4 8,4", "--to", "MDF");
    const list = await ok("pathway", "list", JOB);
    expect(list.map((p: any) => [p.kind, p.to ?? null])).toEqual([["conduit", null], ["homeRun", "MDF"]]);
  });
});
