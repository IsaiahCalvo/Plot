import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { LABOR_CREWS, LABOR_RATES } from "../src/document/labor/rates.ts";
import { planListsBothSpeakers, planRoomCeiling } from "../src/document/paging-speaker-default.ts";

/**
 * KAL-612 fixes 127 (blind test 8 job 01, Fox Lane HS: an analog Bogen Multicom 2000 kept, a Bogen amp added, 118
 * speakers, 9 volume controls, 58 clocks):
 * - item 1: a zone with no amplifier listing it still chains its speakers (127 home runs, 22,202 ft of U5 before);
 * - item 2: an owner's analog head end with one line per room lists them all, with no channels warning;
 * - item 3: `device add --block "volume control"` makes the VC Block on V9; the VC takes the line first;
 * - item 4: a legend listing both a 2x2 lay-in and a round ceiling speaker keeps the round one;
 * - item 5: a 25 V zone's home run reads 25 V, not "70 V Zone Output";
 * - item 6: a typed Bogen M300 is its own amplifier: no Nyquist license or shelf;
 * - item 7: Nightly labor gives clocks, volume controls and the amp hours, and no controller for the owner's head end.
 */

const QUIET = "Quiet Wing";
const ADDON = "Amp Add";

const { ok } = useJob(async (cli) => {
  // The owner's head end with five room lines, two of them on the plan.
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "PA Rack");
  await cli.ok("closet", "spot", JOB, "PA Rack", "--sheet", "B01", "--at", "1,2");
  await cli.ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "1,1", "--model", "Existing Bogen Multicom 2000", "--zone", "101, 102, 103, 104, 105", "--closet", "PA Rack");
  await cli.ok("device", "status", JOB, "PA-1-01", "existing");
  await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "8,8", "--at", "10,8", "--zone", "101", "--location", "Classroom 101", "--closet", "PA Rack");
  await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "8,12", "--at", "10,12", "--zone", "102", "--location", "Library 102", "--closet", "PA Rack");
  // A zone no amplifier lists, with its own volume control, at 25 V.
  await cli.ok("job", "new", QUIET, "--name", "Quiet Wing Test");
  await cli.ok("closet", "add", QUIET, "--floor", "1", "--name", "MDF");
  await cli.ok("closet", "spot", QUIET, "MDF", "--sheet", "B01", "--at", "1,2");
  await cli.ok("device", "add", QUIET, "--block", "SPK", "--sheet", "B01", "--at", "8,8", "--at", "10,8", "--at", "12,8", "--zone", "1 Classrooms", "--location", "Classroom 101");
  // A new Bogen amplifier typed onto the AMP Block, beside nothing Nyquist.
  await cli.ok("job", "new", ADDON, "--name", "Amp Add Test");
  await cli.ok("closet", "add", ADDON, "--floor", "1", "--name", "MDF");
  await cli.ok("closet", "spot", ADDON, "MDF", "--sheet", "B01", "--at", "1,2");
  await cli.ok("device", "add", ADDON, "--block", "AMP", "--sheet", "B01", "--at", "1.5,1", "--model", "Bogen M300", "--zone", "1 Corridor", "--closet", "MDF");
  await cli.ok("device", "add", ADDON, "--block", "SPK", "--sheet", "B01", "--at", "8,8", "--at", "10,8", "--zone", "1 Corridor", "--location", "Corridor");
});

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

type Cells = { From: string; To: string; Location: string };
const cableRows = async (job: string): Promise<Cells[]> => ((await ok("schedule", "show", job, "cable")).groups as { rows: { cells: Cells }[] }[]).flatMap((group) => group.rows.map((row) => row.cells));
const bomParts = async (job: string): Promise<string[]> => ((await ok("schedule", "show", job, "bom")).groups as { rows: { cells: Record<string, string> }[] }[]).flatMap((group) => group.rows.map((row) => row.cells["Part Number"] ?? ""));
const checkTexts = async (job: string): Promise<string[]> => {
  // Every string the check reply holds: its findings are lists of sentences.
  const strings = (value: unknown): string[] => (typeof value === "string" ? [value] : Array.isArray(value) ? value.flatMap(strings) : value && typeof value === "object" ? Object.values(value).flatMap(strings) : []);
  return strings(await ok("job", "check", job));
};
type Line = { rate: string; qty: number; hours: number | null; dollars: number; devices: string[] };
const labor = async (job: string) => (await ok("labor", "show", job)) as { lines: Line[]; noRate: { system: string; words?: string }[] };
const rate = (lines: Line[], name: string) => lines.filter((line) => line.rate === name);

describe("item 1: speakers chain on a zone with no amplifier", () => {
  it("runs one home run to the first speaker and loops the rest on, so the BOM buys the loop feet", async () => {
    const rows = (await cableRows(QUIET)).filter((row) => row.From.startsWith("SPK-"));
    expect(rows).toHaveLength(3);
    expect(rows.filter((row) => /^SPK-/.test(row.To))).toHaveLength(2);
    expect(rows.filter((row) => !/^SPK-/.test(row.To))).toHaveLength(1);
  });
});

describe("item 2: the owner's analog head end", () => {
  it("lists one line per room with no channels warning", async () => {
    const texts = await checkTexts(JOB);
    expect(texts.filter((text) => /PA-1-01 lists/.test(text))).toEqual([]);
  });

  it("feeds each room zone from its own line", async () => {
    const rows = await cableRows(JOB);
    const home = rows.filter((row) => row.From.startsWith("SPK-") && !/^SPK-/.test(row.To));
    expect(home.map((row) => row.To).sort()).toEqual(["PA-1-01, Ch 1", "PA-1-01, Ch 2"]);
  });

  it("adds no Nyquist controller, interface or UTI1 for it (labor)", async () => {
    const result = await labor(JOB);
    expect(rate(result.lines, "nq.controller")).toEqual([]);
    expect(JSON.stringify(result.noRate)).not.toMatch(/UTI1/);
    expect(await bomParts(JOB)).not.toContain("UTI1");
  });

  it("lets a new amp of no known channels in the head end's rack feed every zone it lists", async () => {
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "1.5,1", "--model", "Bogen M300", "--zone", "201, 202, 203, 204", "--closet", "PA Rack");
    expect((await checkTexts(JOB)).filter((text) => /AMP-1-01 lists/.test(text))).toEqual([]);
    expect(await bomParts(JOB)).not.toContain("UTI1");
  });

  it("still warns for a Nyquist amp past its channels, and for an amp in another closet", async () => {
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF B");
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "1.5,1", "--zone", "201, 202, 203", "--closet", "PA Rack");
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "20,1", "--model", "Bogen M300", "--zone", "301, 302, 303", "--closet", "IDF B");
    const texts = await checkTexts(JOB);
    expect(texts.some((text) => /AMP-1-01 lists 3 zones/.test(text))).toBe(true);
    expect(texts.some((text) => /AMP-1-02 lists 3 zones/.test(text))).toBe(true);
  });
});

describe("item 3: the volume control Block", () => {
  it("is made by device add --block \"volume control\" on V9, and the VC takes its zone's line first", async () => {
    const added = await ok("device", "add", JOB, "--block", "volume control", "--sheet", "B01", "--at", "6,12", "--zone", "102", "--location", "Library 102", "--closet", "PA Rack", "--model", "AT10A");
    expect(added.volumeControl).toMatch(/made the VC Block/);
    const blocks = (await ok("block", "list", JOB)) as { block: string; defaultTypical?: string }[];
    expect(blocks.find((block) => block.block === "VC")).toBeTruthy();
    const rows = await cableRows(JOB);
    expect(rows.find((row) => row.From === "VC-1-01")?.To).toBe("PA-1-01, Ch 2");
    const library = rows.filter((row) => row.From.startsWith("SPK-") && row.Location === "Library 102");
    expect(library.map((row) => row.To).sort()).toEqual(["SPK-1-03", "VC-1-01"]);
    expect(await bomParts(JOB)).toContain("AT10A");
  });

  it("is made once: a second volume control takes the same Block", async () => {
    await ok("device", "add", JOB, "--block", "volume control", "--sheet", "B01", "--at", "6,12", "--zone", "102", "--location", "Library 102");
    const again = await ok("device", "add", JOB, "--block", "vc", "--sheet", "B01", "--at", "6,8", "--zone", "101", "--location", "Classroom 101");
    expect(again.volumeControl).toBeUndefined();
    const blocks = (await ok("block", "list", JOB)) as { block: string }[];
    expect(blocks.filter((block) => block.block === "VC")).toHaveLength(1);
  });

  it("is named by block find volume", async () => {
    const found = await ok("block", "find", QUIET, "volume control");
    expect(found.hint).toMatch(/device add --block VC/);
  });
});

describe("item 4: a legend that lists both kinds of ceiling speaker", () => {
  const legend = ["RECESSED CEILING MOUNTED PUBLIC ADDRESS SPEAKER COMPATIBLE", "RECESSED LAY-IN 2X2 PUBLIC ADDRESS DROP-IN CEILING SPEAKER.", "MODEL #CSD2X2", "VOLUME CONTROL ATTENUATOR FOR PUBLIC ADDRESS SPEAKER(S)"];

  it("names no room's ceiling, so the speakers stay round", () => {
    expect(planListsBothSpeakers(legend)).toBe(true);
    expect(planRoomCeiling(legend)).toEqual({ plan: null, bothSpeakers: true });
  });

  it("still reads a lay-in grid from the rooms' own words, and a lay-in speaker alone as before", () => {
    expect(planRoomCeiling([...legend, "ALL CEILINGS 2'X2' ACT UNLESS NOTED"]).plan).toBe("lay-in");
    expect(planRoomCeiling(["RECESSED LAY-IN 2X2 PUBLIC ADDRESS DROP-IN CEILING SPEAKER."])).toEqual({ plan: "lay-in", bothSpeakers: false });
    expect(planListsBothSpeakers(["WALL MOUNTED SPEAKER", "RECESSED LAY-IN 2X2 SPEAKER"])).toBe(false);
  });
});

describe("item 5: the zone's own voltage on a volume control's home run", () => {
  it("reads 25 V Zone Output on a 25 V zone no amplifier lists", async () => {
    await ok("device", "add", QUIET, "--block", "volume control", "--sheet", "B01", "--at", "6,8", "--zone", "1 Classrooms", "--location", "Classroom 101");
    const row = (await cableRows(QUIET)).find((one) => one.From === "VC-1-01")!;
    expect(row.To).toMatch(/25 V Zone Output/);
    expect(row.To).not.toMatch(/70 V/);
  });
});

describe("item 6: a typed amplifier model takes its own parts", () => {
  it("buys no Nyquist license or shelf for a Bogen M300", async () => {
    const parts = await bomParts(ADDON);
    expect(parts).not.toContain("NQ-C4000CCLX");
    expect(parts).not.toContain("LENSNQ2USHELF");
  });
});

describe("item 7: Nightly labor for clocks, volume controls and the amp", () => {
  it("prices a clock in hours, a volume control at 1 hour and a new non-Nyquist amp at 2 hours", async () => {
    await ok("device", "add", ADDON, "--block", "volume control", "--sheet", "B01", "--at", "6,8", "--zone", "1 Corridor", "--location", "Corridor");
    const result = await labor(ADDON);
    expect(rate(result.lines, "lens.volume")).toMatchObject([{ qty: 1, hours: 1, devices: ["VC-1-01"] }]);
    expect(rate(result.lines, "nq.amp")).toMatchObject([{ qty: 1, hours: 2, devices: ["AMP-1-01"] }]);
    expect(JSON.stringify(result.noRate)).not.toMatch(/AMP-1-01|VC-1-01/);
  });

  it("prices a clock in the LENS crew's hours, the $250 it was, so labor set can give it hours", async () => {
    const clock = LABOR_RATES.find((one) => one.id === "lens.clock")!;
    const crew = LABOR_CREWS.find((one) => one.id === clock.crew)!;
    expect(clock.hours).toBeCloseTo(5 / 6);
    expect(Math.round((clock.hours ?? 0) * crew.dollarsPerHour)).toBe(250);
    await ok("labor", "set", ADDON, "--rate", "lens.clock", "--hours", "0.5");
  });
});
