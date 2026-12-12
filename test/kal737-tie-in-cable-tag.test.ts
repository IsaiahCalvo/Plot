import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/**
 * A LENS cabinet's PA tie-in cables (U4 audio, E1 relay) run under the PA's letters, PA-yy-zz. Beside a head end
 * tagged PA-1-01 they read PA-01-01, the head end's own alert cable's tag (Amity, blind test round 3 gap 2).
 * They number after the head end now, and `device cable-tag` types one cable's tag by hand (KAL-737).
 */

const { ok, fails } = useJob(async (cli) => {
  await cli.ok("device", "add", JOB, "--block", "LENS-2", "--sheet", "B01", "--at", "5,5", "--typical", "X12");
  await cli.ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "6,5");
});

type Row = { cells: Record<string, string> };
const tags = async (): Promise<string[]> => {
  const table = await ok("schedule", "show", JOB, "cable");
  return (table.groups as { rows: Row[] }[]).flatMap((group) => group.rows.map((row) => `${row.cells["From"]} ${row.cells["Cable"]} ${row.cells["Cable Tag"]}`));
};

describe("LENS tie-in cable tags (KAL-737)", () => {
  it("the tie-in's cables never take the head end's own tag", async () => {
    const rows = await tags();
    const lens = rows.filter((row) => row.startsWith("LENS-"));
    expect(lens.length).toBeGreaterThan(0);
    const lensTags = new Set(lens.map((row) => row.split(" ")[2]));
    const paTags = new Set(rows.filter((row) => row.startsWith("PA-")).map((row) => row.split(" ")[2]));
    expect([...lensTags].filter((tag) => paTags.has(tag))).toEqual([]);
    expect([...lensTags]).toEqual(["PA-01-02"]);
  });

  it("with no head end on the floor, the tie-in keeps its own number", async () => {
    await ok("device", "delete", JOB, "PA-1-01");
    expect((await tags()).filter((row) => row.startsWith("LENS-")).every((row) => row.endsWith("PA-01-01"))).toBe(true);
  });

  it("device cable-tag types one cable's tag, and auto hands it back", async () => {
    await ok("device", "cable-tag", JOB, "LENS-1-01", "PA-01-09", "--cable", "E1");
    let lens = (await tags()).filter((row) => row.startsWith("LENS-"));
    expect(lens.find((row) => row.includes(" E1 "))).toMatch(/PA-01-09$/);
    expect(lens.find((row) => row.includes(" U4 "))).toMatch(/PA-01-02$/);
    await ok("device", "cable-tag", JOB, "LENS-1-01", "auto");
    lens = (await tags()).filter((row) => row.startsWith("LENS-"));
    expect(lens.every((row) => row.endsWith("PA-01-02"))).toBe(true);
  });

  it("refuses a cable the Device does not have, and a blank tag", async () => {
    expect((await fails("device", "cable-tag", JOB, "LENS-1-01", "X-1", "--cable", "A1")).error).toMatch(/has no A1 cable/);
    expect((await fails("device", "cable-tag", JOB, "LENS-1-01", " ")).error).toMatch(/Name the Device and the tag/);
  });
});
