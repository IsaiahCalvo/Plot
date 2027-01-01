import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import type { SystemHost } from "../src/document/systems/host.ts";
import { pagingZones, zoneLine } from "../src/document/systems/paging-zones.ts";
import { pagingChecks } from "../src/document/systems/paging-check.ts";

/**
 * KAL-612 fixes 43, paging (blind test 2 job 08, OWNCS, Nyquist PA Rev G):
 * - Bug 1: an NQ-A G2 that lists three or four zones gets V18's four outputs drawn (A to D), as Bogen's install manual
 *   lands them, when the zones fit: 25 V zones one output each, a 70 V zone a bridged pair.
 * - Bug 4: the Zone Schedule gives a single 25 V channel 60 W and numbers it by its output (gym bridged on 1 and 2,
 *   then Ch 3, Ch 4), as EDC's riser lands AMP 2 (p.6: "A+/B- BRIDGED", then C and D).
 * - Bug 2: a speaker added to a zone already on 16/2 takes 16/2.
 * - Zoning: a line whose amplifier is not yet placed comes up at its closet's riser spot, not at the first speaker.
 */

const { ok, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
  await cli.ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "1,2");
  await cli.ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "1,1");
});

type Cells = Record<string, string>;
const rows = async (table: string): Promise<Cells[]> => ((await ok("schedule", "show", JOB, table)).groups as { rows: { cells: Cells }[] }[]).flatMap((group) => group.rows.map((row) => row.cells));
const doc = () => readPlot(path.join(root(), FILE)).document as unknown as SystemHost;
const speakers = async (zone: string, room: string, ...at: string[]) => ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", ...at.flatMap((one) => ["--at", one]), "--zone", zone, "--location", room);

describe("an amplifier on three or four zones (bug 1)", () => {
  it("draws V18's four outputs for a bridged 70 V gym and two 25 V zones, and leaves no zone off a line", async () => {
    await speakers("1 Classrooms", "Classroom 101", "6,6", "8,6");
    await speakers("2 Cafeteria", "Cafeteria", "6,9", "8,9");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "6,12", "--at", "8,12", "--zone", "3 Gym", "--tap", "4 W @ 70 V");
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "1.5,1", "--model", "NQ-A4060-G2", "--zone", "3 Gym, 1 Classrooms, 2 Cafeteria");
    const shown = await ok("typical", "show", JOB, "V18");
    expect(shown.wiring.parts.find((part: { id: string }) => part.id === "AMP").terminals.slice(0, 8)).toEqual(["A+ [signal]", "A- [signal]", "B+ [signal]", "B- [signal]", "C+ [signal]", "C- [signal]", "D+ [signal]", "D- [signal]"]);
    expect(shown.notes[1]).toMatch(/^2\. A 25 V zone takes one output, A, B, C or D\. A 70 V zone runs bridged across A\+ and B− /);
    expect(pagingChecks(doc()).map((f) => f.text).filter((text) => /no 70 V line|channels/.test(text))).toEqual([]);
    const zones = await rows("zones");
    const zone = (n: string) => zones.find((row) => row.Zone === n)!;
    expect([zone("3")["Fed By (Amp, Channel)"], zone("3")["Channel W"]]).toEqual(["AMP-1-01, Ch 1", "120"]);
    expect([zone("1")["Fed By (Amp, Channel)"], zone("1")["Channel W"]]).toEqual(["AMP-1-01, Ch 3", "60"]);
    expect([zone("2")["Fed By (Amp, Channel)"], zone("2")["Channel W"]]).toEqual(["AMP-1-01, Ch 4", "60"]);
    const amp = (await rows("amps")).filter((row) => row["Amp Tag"] === "AMP-1-01").map((row) => [row.Mode, row.Channel, row["W per Channel"], row.Zone]);
    expect(amp).toEqual([["Bridged, 70 V", "1", "120", "3 Gym"], ["Single, 25 V", "3", "60", "1 Classrooms"], ["Single, 25 V", "4", "60", "2 Cafeteria"]]);
  });

  it("runs four 25 V zones on Ch 1 to Ch 4 at 60 W each", async () => {
    for (const [n, y] of [["1", "6"], ["2", "8"], ["3", "10"], ["4", "12"]]) await speakers(`${n} Rooms ${n}`, `Classroom 10${n}`, `6,${y}`);
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "1.5,1", "--model", "NQ-A4060-G2", "--zone", "1, 2, 3, 4");
    const zones = await rows("zones");
    expect(zones.filter((row) => row.Zone).map((row) => [row.Zone, row["Fed By (Amp, Channel)"], row["Channel W"]])).toEqual([
      ["1", "AMP-1-01, Ch 1", "60"], ["2", "AMP-1-01, Ch 2", "60"], ["3", "AMP-1-01, Ch 3", "60"], ["4", "AMP-1-01, Ch 4", "60"],
    ]);
  });

  it("keeps two lines and the warning when the zones need more than four outputs (three 70 V zones)", async () => {
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "1.5,1", "--zone", "1, 2, 3");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "10,14", "--zone", "3");
    expect((await ok("typical", "show", JOB, "V18")).wiring.parts.find((part: { id: string }) => part.id === "AMP").terminals[0]).toBe("CH1+ [signal]");
    expect(pagingChecks(doc()).map((f) => f.text)).toContain("AMP-1-01 lists 3 zones, but its V18 has 2 channels, so Zone 3 gets no 70 V line. Feed it from another amplifier.");
  });
});

describe("one wire for one zone (bug 2)", () => {
  it("gives a speaker added to a zone already on 16/2 the zone's 16/2", async () => {
    // Bogen's chart read as feet x watts = one constant per gauge moves each wire band out (owner OK 2026-12-02): was 1" = 20'-0".
    await ok("sheet", "scale", JOB, "B01", "--scale", "1\" = 30'-0\"");
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "1.5,1", "--zone", "1 Classrooms");
    await speakers("1 Classrooms", "Classroom 101", "4,4", "8,4", "12,4", "16,4", "20,4", "24,4", "28,4", "32,4", "34,10", "34,16");
    expect((await rows("zones")).find((row) => row.Zone === "1")?.Cable).toBe("U1H");
    await speakers("1 Classrooms", "Classroom 102", "3,5");
    const cables = ((await ok("device", "list", JOB)) as { device: string; cable: string }[]).filter((row) => row.device.startsWith("SPK")).map((row) => row.cable);
    expect(new Set(cables)).toEqual(new Set(["U1H"]));
    expect((await rows("bom")).some((row) => row.Item === "U1")).toBe(false);
  });
});

describe("a zone line whose amplifier is not placed yet", () => {
  it("comes up at the closet's riser spot on the speakers' floor, not at the first speaker by tag", async () => {
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B02", "--riser", "--at", "20,8");
    // SPK-2-01 is far west of the riser; the rest sit by it.
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B02", "--at", "2,8", "--at", "18,8", "--at", "22,8", "--at", "24,8", "--zone", "1 Classrooms");
    await ok("device", "add", JOB, "--block", "AMP", "--closet", "MDF", "--location", "MDF", "--zone", "1 Classrooms");
    const host = doc();
    const zone = pagingZones(host).find((z) => z.number === "1")!;
    expect(zoneLine(zone)[0]!.name).not.toBe("SPK-2-01");
  });
});

describe("the rooms hint reads the room each speaker's Location names (bug 3)", () => {
  it("drops an office whose speaker's Location names it, though its label sits past the wall", async () => {
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const { roomsWithNoSpeaker } = await import("../src/agent/paging-rooms-hint.ts");
    const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    const spk = school.stencil.blocks.find((block) => block.figure === "speaker")!;
    const seed = school.devices.find((device) => device.placement.kind === "placed" && school.sections.some((s) => s.sheets.some((sheet) => sheet.id === (device.placement as { sheetId: string }).sheetId && sheet.viewport.underlay?.source.kind === "pdf")))!;
    const plan = school.sections.flatMap((s) => s.sheets).find((sheet) => sheet.viewport.underlay?.source.kind === "pdf")!;
    const corner = plan.viewport.underlay!.placement;
    const speaker = (id: string, location: string) => ({ ...seed, id, name: id, blockId: spk.id, typical: null, fields: { ...seed.fields, zone: "1 Offices", location }, placement: { ...(seed.placement as object), sheetId: plan.id, xIn: corner.xIn, yIn: corner.yIn } });
    const far = { ...school, devices: [...school.devices, speaker("SPK-A", "Lobby") as typeof seed] };
    expect((await roomsWithNoSpeaker(far)).map((one) => one.room.toUpperCase())).toContain("OFFICE 102");
    const named = { ...school, devices: [...school.devices, speaker("SPK-A", "Lobby") as typeof seed, speaker("SPK-B", "102 Office") as typeof seed] };
    const left = (await roomsWithNoSpeaker(named)).map((one) => one.room.toUpperCase());
    expect(left).not.toContain("OFFICE 102");
    expect(left).toContain("OFFICE 101");
  }, 120_000);
});
