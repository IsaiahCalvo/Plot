import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/**
 * KAL-612 fixes 156 (blind test set 9 round 4, small bugs):
 * - item 1: a clock moved onto the CWG Block takes the guarded Typical and the CWG tag (job 02 Baxter ES bug 1).
 */

const words = (value: unknown): string => JSON.stringify(value);
type Listed = { device: string; block: string; typical: string };
const byTag = (list: Listed[], tag: string) => list.find((d) => d.device === tag);

describe("item 1: a clock moved onto the CWG Block (job 02 bug 1)", () => {
  const cli = useJob(async (c) => {
    await c.ok("device", "add", JOB, "--block", "CW", "--sheet", "B01", "--at", "8,8", "--at", "10,8", "--model", "Primex Bluetooth", "--location", "407 MPR");
    await c.ok("device", "add", JOB, "--block", "CWG", "--sheet", "B01", "--at", "14,8", "--location", "Gym 120", "--model", "Primex Bluetooth");
  });

  it("lands a Primex Bluetooth clock on Z14 with the next CWG tag, as a CWG placed fresh does", async () => {
    const before = (await cli.ok("device", "list", JOB)) as Listed[];
    expect(byTag(before, "CW-1-01")?.typical).toBe("Z11");
    expect(byTag(before, "CWG-1-01")?.typical).toBe("Z14");
    const reply = await cli.ok("device", "block", JOB, "CW-1-01", "--block", "CWG");
    const after = (await cli.ok("device", "list", JOB)) as Listed[];
    expect(byTag(after, "CW-1-01")).toBeUndefined();
    expect(byTag(after, "CWG-1-02")).toMatchObject({ block: "CWG", typical: "Z14" });
    // The CWG already there and the other CW keep their tags.
    expect(byTag(after, "CWG-1-01")?.typical).toBe("Z14");
    expect(byTag(after, "CW-1-02")?.typical).toBe("Z11");
    expect(reply.clocks).toEqual(["CW-1-01 is now CWG-1-02 and takes Z14, the wire guard clock's Typical."]);
    expect(reply.kept).toBeUndefined();
    expect(words(await cli.ok("job", "check", JOB))).not.toMatch(/CWG-1-02[^"]*wire guard/);
  });

  it("moves a CWG still on Z11 to Z14 when you type its Model", async () => {
    // A CWG placed with Z11 by hand dropped the guard; typing the Model now gives it back.
    await cli.ok("device", "add", JOB, "--block", "CWG", "--sheet", "B01", "--at", "16,8", "--location", "Gym 120", "--typical", "Z11");
    await cli.ok("device", "set", JOB, "CWG-1-02", "--typical", "Z11");
    expect(byTag((await cli.ok("device", "list", JOB)) as Listed[], "CWG-1-02")?.typical).toBe("Z11");
    await cli.ok("device", "set", JOB, "CWG-1-02", "--model", "Primex Bluetooth");
    expect(byTag((await cli.ok("device", "list", JOB)) as Listed[], "CWG-1-02")?.typical).toBe("Z14");
  });
});

describe("item 1: a Sapling clock moved onto the CWG Block", () => {
  const cli = useJob(async (c) => {
    await c.ok("device", "add", JOB, "--block", "CW", "--sheet", "B01", "--at", "8,8", "--location", "Gym 120");
    await c.ok("device", "add", JOB, "--block", "CWG", "--sheet", "B01", "--at", "14,8", "--location", "Gym 120");
  });

  it("takes Z3 and the CWG tag", async () => {
    const reply = await cli.ok("device", "block", JOB, "CW-1-01", "--block", "CWG");
    const after = (await cli.ok("device", "list", JOB)) as Listed[];
    expect(byTag(after, "CWG-1-02")).toMatchObject({ block: "CWG", typical: "Z3" });
    expect(reply.clocks).toEqual(["CW-1-01 is now CWG-1-02 and takes Z3, the wire guard clock's Typical."]);
    expect(words(await cli.ok("job", "check", JOB))).not.toMatch(/Put a wire guard on/);
  });
});

type Row = { cells: Record<string, string> };
type Schedule = { groups: { heading?: string; rows: Row[] }[] };
const allRows = (s: Schedule): Row[] => s.groups.flatMap((g) => g.rows);

/** A closet, a panel of the given model and two intercom doors of the given Typical on it. */
const intercomDoors = (model: string, typical: string) => useJob(async (c) => {
  await c.ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1");
  await c.ok("closet", "spot", JOB, "IDF 1", "--sheet", "B01", "--at", "1,1");
  await c.ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--closet", "IDF 1");
  await c.ok("panel", "set", JOB, "ACP-1-01", "--model", model);
  await c.ok("block", "add", JOB, "--name", "2N Door", "--figure", "cardReader", "--category", "Doors", "--prefix", "CR", "--typical", typical);
  await c.ok("device", "add", JOB, "--block", "2N Door", "--sheet", "B01", "--at", "10,10", "--at", "12,10", "--closet", "IDF 1", "--panel", "ACP-1-01");
});
const releaseCells = async (cli: ReturnType<typeof useJob>) =>
  allRows((await cli.ok("schedule", "show", JOB, "cable")) as Schedule).filter((r) => r.cells.Cable === "E1").map((r) => `${r.cells.From}: ${r.cells.Terminations}`);

describe("item 2: an intercom door's release run names its panel terminals (job 01 bug 2)", () => {
  const v100 = intercomDoors("V100", "A49");
  it("ties the 2N release to each door's REX input on a V100, which has no spare input", async () => {
    expect(await releaseCells(v100)).toEqual([
      "CR-1-01: Red: Reader 1 REX + (shared with the REX), Black: Reader 1 REX - (shared with the REX)",
      "CR-1-02: Red: Reader 2 REX + (shared with the REX), Black: Reader 2 REX - (shared with the REX)",
    ]);
  });
});

describe("item 2: on a 2-door Mercury board the release takes a spare input", () => {
  const mercury = intercomDoors("LP1502", "A41");
  it("lands door 1 on IN5 and door 2 on IN6, past the doors' own IN1 to IN4", async () => {
    expect(await releaseCells(mercury)).toEqual([
      "CR-1-01: Red: IN5 (1st), Black: IN5 (2nd)",
      "CR-1-02: Red: IN6 (1st), Black: IN6 (2nd)",
    ]);
  });
});

describe("item 3: block find shows a door Typical's lead device as its model (job 01 bug 3)", () => {
  const cli = useJob();
  it("names the 2N station on D5 and the reader on the Verkada pedestal doors", async () => {
    const reply = await cli.ok("block", "find", JOB, "pedestal");
    const model = (code: string) => (reply.library as { code: string; model: string }[]).find((one) => one.code === code)?.model;
    expect(model("D5")).toMatch(/^2N /);
    expect(model("D2")).toBe("Verkada TD53");
    expect(model("A13")).toBe("Verkada AD34");
    // The hint still names the Block by the words, as before.
    expect(reply.hint).toContain('--name "pedestal"');
  });
});

describe("items 4 and 5: an add alternate on the Cable Schedule and the BOM (job 04 gaps 1 and 2)", () => {
  const cli = useJob(async (c) => {
    await c.ok("closet", "add", JOB, "--floor", "1", "--name", "TR1");
    await c.ok("closet", "add", JOB, "--floor", "1", "--name", "TR2");
    await c.ok("closet", "spot", JOB, "TR1", "--sheet", "B01", "--at", "1,1");
    await c.ok("closet", "spot", JOB, "TR2", "--sheet", "B01", "--at", "20,1");
    await c.ok("riser", "backbone", "edit", JOB, "--from", "TR2", "--cables", "N3");
    await c.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5", "--at", "7,5", "--closet", "TR2");
    await c.ok("device", "set", JOB, "C-1-02", "--alternate", "1");
  });

  it("item 4: reads Base Bid on the fiber backbone row, which the BOM prices in the base bid", async () => {
    const rows = allRows((await cli.ok("schedule", "show", JOB, "cable")) as Schedule);
    expect(rows.filter((r) => r.cells.Cable === "N3").map((r) => `${r.cells.From}: ${r.cells.Bid}`)).toEqual(["TR2: Base Bid"]);
    expect(rows.filter((r) => r.cells.From?.startsWith("C-")).map((r) => `${r.cells.From}: ${r.cells.Bid}`)).toEqual(["C-1-01: Base Bid", "C-1-02: Add Alternate 1"]);
  });

  it("item 5: prints the base bid's Other Items ahead of every add alternate", async () => {
    await cli.ok("bom", "add", JOB, "--description", "Patch cord", "--part", "X", "--qty", "51");
    await cli.ok("bom", "add", JOB, "--description", "Patch cord", "--part", "X", "--qty", "8", "--alternate", "1");
    const headings = ((await cli.ok("schedule", "show", JOB, "bom")) as Schedule).groups.map((g) => g.heading ?? "");
    const base = headings.indexOf("Other Items");
    expect(base).toBeGreaterThan(-1);
    expect(headings.slice(base + 1).every((h) => h.startsWith("Add Alternate 1"))).toBe(true);
    expect(headings.indexOf("Add Alternate 1 Other Items")).toBe(headings.length - 1);
  });
});

describe("item 6: one note on many Sheets in one step (job 04 gap 4)", () => {
  const cli = useJob(async (c) => {
    await c.ok("sheet", "add", JOB, "--section", "B", "--name", "Third Floor", "--floor", "3");
  });
  const has = async (sheet: string, words: string) => ((await cli.ok("sheet", "notes", JOB, sheet, "--list")).notes as { text: string }[]).filter((n) => n.text === words).length;

  it("adds the note to the Sheets listed, then to every floor plan with all, never twice", async () => {
    const words = "Keep the boxes and raceway where a new camera goes at the old spot.";
    expect((await cli.ok("sheet", "notes", JOB, "B01,B03", "--add", words)).added).toEqual(["B01", "B03"]);
    expect(await has("B02", words)).toBe(0);
    const all = await cli.ok("sheet", "notes", JOB, "all", "--add", words);
    expect(all.added).toEqual(["B02"]);
    expect(all.already).toEqual(["B01", "B03"]);
    for (const sheet of ["B01", "B02", "B03"]) expect(await has(sheet, words)).toBe(1);
    const again = await cli.ok("sheet", "notes", JOB, "all", "--add", words);
    expect(again.changed).toBe(false);
  });

  it("takes only --add or --from-library with many Sheets", async () => {
    expect((await cli.fails("sheet", "notes", JOB, "all", "--delete", "1")).error).toContain("takes only --add or --from-library");
  });
});
