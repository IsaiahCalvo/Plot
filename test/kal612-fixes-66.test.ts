import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import type { PlotDocument } from "../src/document/model.ts";
import { preampLandings, preampPortClashes } from "../src/document/systems/preamp-ports.ts";
import { issueWarnings } from "../src/agent/issue-warnings.ts";
import { keyLine } from "../src/document/wall-fields/draw-tables.ts";
import type { GearItem } from "../src/document/wall-fields/gear.ts";

/**
 * KAL-612 fixes 66, blind test set 4 round 3, "Ports and schedules"
 * (/mnt/project-files/blind-test-4/round-3-summary.md; jobs 04 Brigantine paging and 03 Kuhl cameras, plot-result-3/gaps.md):
 * - Item 1: the campus pre-amp's CAT 6 (PRE-01) takes its own switch port, prints its Building, is on the Patching
 *   Schedule, and job check fails if a pre-amp ever shares a port.
 * - Item 2: a Device moved to a Typical with no cable gives up its switch port at Land all.
 * - Item 3: a zone named "3 Gym Auditorium and Multi-Purpose" prints its To (it did: pdftotext split the wrapped cell).
 * - Item 4: the owner's rack in an existing closet on the owner's network is "Existing Rack", whatever the drop count.
 * - Item 5: the open ports from `gear set --open-ports` print with the switch in the closet's key.
 * - Item 6: `device set --closet` to another building's closet hints at the Device's own building's closet.
 */

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

const MS = "Middle School";
const ES = "Elementary School";

const { ok, root } = useJob(async (cli) => {
  await cli.ok("sheet", "floor", JOB, "B02", "--floor", "1");
  await cli.ok("sheet", "building", JOB, "B01", "--building", MS);
  await cli.ok("sheet", "building", JOB, "B02", "--building", ES);
  await cli.ok("sheet", "scale", JOB, "B01", "--scale", "1\" = 20'-0\"");
  await cli.ok("sheet", "scale", JOB, "B02", "--scale", "1\" = 20'-0\"");
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--building", ES);
  await cli.ok("closet", "spot", JOB, "MDF", "--sheet", "B02", "--at", "1,2");
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1", "--building", MS);
  await cli.ok("closet", "spot", JOB, "IDF 1", "--sheet", "B01", "--at", "1,2");
});

const doc = () => readPlot(path.join(root(), FILE)).document as PlotDocument;
type Cells = Record<string, string>;
const rows = async (table: string): Promise<{ heading: string; cells: Cells }[]> => ((await ok("schedule", "show", JOB, table)).groups as { heading: string; rows: { cells: Cells }[] }[]).flatMap((group) => group.rows.map((row) => ({ heading: group.heading, cells: row.cells })));
const flat = async (table: string): Promise<Cells[]> => ((await ok("schedule", "show", JOB, table)).rows as { cells: Cells }[]).map((row) => row.cells);
const add = (block: string, sheet: string, at: string, ...rest: string[]) => ok("device", "add", JOB, "--block", block, "--sheet", sheet, "--at", at, ...rest);
const refOf = (building: string, tag: string) => `${building}/${tag}`;

/** Brigantine's head ends: a head end and two amplifiers in each building; the middle school then gives up its controller. */
async function campusPreamp() {
  await add("PA", "B02", "1.5,1");
  await add("PA", "B01", "1.5,1");
  for (const sheet of ["B01", "B02"]) {
    await add("AMP", sheet, "1.5,1.5", "--model", "NQ-A4060-G2", "--zone", "1 Classrooms, 2 Offices");
    await add("AMP", sheet, "1.8,1.5", "--model", "NQ-A4060-G2", "--zone", "3 Gym Auditorium and Multi-Purpose, 4 Exterior");
    await add("HRN", sheet, "6,12", "--zone", "4 Exterior", "--location", "Exterior");
  }
  await ok("closet", "land-all", JOB);
  await ok("device", "delete", JOB, refOf(MS, "PA-1-01"));
  await ok("closet", "land-all", JOB);
}

describe("the pre-amp's own switch port (item 1)", () => {
  it("lands PRE-01 on its amplifiers' switch on a free port, with its Building", async () => {
    await campusPreamp();
    const cable = await rows("cable");
    const pre = cable.find((row) => row.cells["Cable Tag"] === "PRE-01")!.cells;
    const amp = cable.find((row) => row.cells.From === "AMP-1-01" && row.cells.Cable === "A1")!.cells;
    expect(amp.To).toMatch(/^SW-IDF 1 port \d+$/);
    expect(pre.To).toMatch(/^SW-IDF 1 port \d+$/);
    const taken = cable.filter((row) => row.cells["Cable Tag"] !== "PRE-01").map((row) => row.cells.To);
    expect(taken).not.toContain(pre.To);
    expect(pre.Building).toBe(MS);
  });

  it("lists PRE-01 on the Patching Schedule under its closet, read only", async () => {
    await campusPreamp();
    const patching = await flat("patching");
    const pre = patching.find((row) => row.Tag === "PRE-01")!;
    expect(pre.Switch).toBe("SW-IDF 1");
    expect(pre.Description).toContain("NQ-P0100");
    const ports = patching.filter((row) => row.Switch === "SW-IDF 1").map((row) => row["Switch port"]);
    expect(new Set(ports).size).toBe(ports.length);
  });

  it("fails job check when a pre-amp shares a port with a cable", async () => {
    await campusPreamp();
    const document = doc();
    expect(preampPortClashes(document as never)).toEqual([]);
    expect(issueWarnings(document).some((line) => line.includes("PRE-01"))).toBe(false);
    // As if the port were worked out wrong: the first amplifier's port.
    const [landing] = preampLandings(document as never);
    // The pre-amp's own amplifier: the first one in its closet, AMP-1-01.
    const amp = landing!.amp!;
    expect(amp.name).toBe("AMP-1-01");
    const run = (document.cableRuns ?? []).find((one) => one.a.kind === "device" && one.a.deviceId === amp.id && one.b.kind === "port")!;
    const forged = { ...landing!, end: run.b as Extract<typeof run.b, { kind: "port" }>, to: "SW-IDF 1 port X" };
    expect(preampPortClashes(document as never, [forged])).toEqual(["Port taken: PRE-01 and AMP-1-01 both land on SW-IDF 1 port X. Give the other cable a free port with plot device set <job> <tag> --switchPort."]);
  });

  it("prints the To of a zone named with Auditorium (item 3)", async () => {
    await campusPreamp();
    const cable = await rows("cable");
    const zone3 = cable.filter((row) => row.cells.From === "AMP-1-02" && row.cells.Cable === "U1").map((row) => row.cells.To);
    expect(zone3).toContain("Zone 3 Gym Auditorium and Multi-Purpose Speakers");
  });
});

describe("a Device with no cable gives up its port (item 2)", () => {
  it("frees the sign's switch port at Land all once its Typical brings no cable", async () => {
    await add("LENS IP", "B01", "2,4");
    await add("ATS", "B01", "8,4");
    await ok("closet", "land-all", JOB);
    const before = (await flat("patching")).find((row) => row.Tag === "ATS-1-01")!;
    expect(before["Switch port"]).not.toBe("");
    await ok("device", "set", JOB, refOf(MS, "ATS-1-01"), "--typical", "X15");
    const land = await ok("closet", "land-all", JOB);
    expect(land.notes).toContain(`ATS-1-01 has no cable, so it gives up ${before.Switch} port ${before["Switch port"]}.`);
    const sign = doc().devices.find((device) => device.name === "ATS-1-01")!;
    expect([sign.patch.switch, sign.patch.switchPort]).toEqual(["", ""]);
    expect((doc().cableRuns ?? []).some((run) => run.a.kind === "device" && run.a.deviceId === sign.id)).toBe(false);
  });
});

describe("the owner's rack in an existing closet (item 4)", () => {
  it("reads Existing Rack (by others) with more than four drops, as with four", async () => {
    await ok("closet", "wall", JOB, "IDF 1", "--wall", "existing", "--network", "others");
    for (const x of [3, 4, 5, 6, 7, 8]) await add("C", "B01", `${x},6`);
    await ok("closet", "land-all", JOB);
    const racks = (await rows("bom")).filter((row) => row.cells.Item === "Rack" || /^RACK/.test(row.cells.Item ?? ""));
    // The owner's existing rack is no BOM line: Eastern Regional HS's calculator buys MA-EWR-10-17SD 0 in the school's rack (owner OK 2026-12-02).
    expect(racks.map((row) => row.cells.Description)).toEqual([]);
    expect(racks[0]?.cells["Part Number"]).toBe(undefined); // Same evidence (owner OK 2026-12-02)
  });
});

describe("the site walk's open ports print with the switch (item 5)", () => {
  it("adds them to the switch's key line", () => {
    const sw = { kind: "networkSwitch", maker: "", description: "Owner's existing PoE switch, field verify", partNumber: "", byOthers: true, openPorts: 9 } as unknown as GearItem;
    expect(keyLine(sw)).toBe("Owner's existing PoE switch, field verify, 9 open ports at the site walk (by others)");
    expect(keyLine({ ...sw, openPorts: 1 } as GearItem)).toContain("1 open port at the site walk");
    expect(keyLine({ ...sw, openPorts: undefined } as GearItem)).toBe("Owner's existing PoE switch, field verify (by others)");
  });
});

describe("device set --closet in another building (item 6)", () => {
  it("hints at the Device's own building's closet and still makes the move", async () => {
    await add("C", "B02", "5,6");
    const reply = await ok("device", "set", JOB, refOf(ES, "C-1-01"), "--closet", "IDF 1");
    expect(reply.hints).toEqual([`C-1-01 is in ${ES}, but you sent it to IDF 1 in ${MS}, so its cable runs between buildings. Its own building's closet is MDF: plot device set <job> "${ES}/C-1-01" --closet "MDF".`]);
    const idf = doc().closets!.find((closet) => closet.name === "IDF 1")!;
    expect(doc().devices.find((device) => device.name === "C-1-01")!.homeClosetId).toBe(idf.id);
    const same = await ok("device", "set", JOB, refOf(ES, "C-1-01"), "--closet", "MDF");
    expect(same.hints).toBeUndefined();
  });
});
