import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { packZones, twoChannelFor } from "../src/document/systems/paging-amp-sizing.ts";
import { exteriorHornHint, exteriorHornHints } from "../src/document/systems/exterior-horns.ts";
import { wallFieldSet } from "../src/document/wall-fields/columns.ts";
import { readPlot } from "../src/document/plot-store.ts";

/**
 * KAL-612 fixes 52, blind test set 3 jobs 03 (Simon & Schuster) and 04 (Hawthorne Christian):
 * - closet amps sizes one or two 25 V zones on bridged channels, as the Zone Schedule prints them (Bogen 740-00153C).
 * - a zone alone on its amplifier names the 2-channel NQ-A2060/A2120/A2300-G2 that carries it (Hawthorne p3).
 * - the Zone Schedule prints the Loaded Run the loss check judges.
 * - an NQ-P0100 from `paging music` takes a CAT 6 run.
 * - a closet in the owner's existing rack prints no plywood.
 * - job check asks about horns outside a school building.
 */

const cli = useJob();
const doc = () => readPlot(path.join(cli.root(), FILE)).document as never;
const rows = async (schedule: string): Promise<Record<string, string>[]> =>
  ((await cli.ok("schedule", "show", JOB, schedule)).groups as { heading?: string; rows: { cells: Record<string, string> }[] }[]).flatMap((group) => group.rows.map((row) => ({ ...row.cells, heading: group.heading ?? "" })));

describe("closet amps sizes 25 V zones as the amplifier runs them", () => {
  it("runs two 25 V zones on bridged channels: 70 W each fits an NQ-A4060-G2", () => {
    const amps = packZones([{ zone: "1", watts: 70, lineV: 25 }, { zone: "2", watts: 70, lineV: 25 }]);
    expect(amps.map((amp) => amp.model)).toEqual(["NQ-A4060-G2"]);
  });

  it("runs three or four 25 V zones on single channels: 70 W each takes an NQ-A4120-G2", () => {
    const amps = packZones(["1", "2", "3"].map((zone) => ({ zone, watts: 70, lineV: 25 as const })));
    expect(amps.map((amp) => [amp.model, amp.zones.length])).toEqual([["NQ-A4120-G2", 3]]);
  });

  it("names the 2-channel amplifier that carries a lone zone, and none for two zones", () => {
    expect(twoChannelFor(20)).toBe("NQ-A2060-G2");
    expect(twoChannelFor(150)).toBe("NQ-A2120-G2");
    expect(twoChannelFor(400)).toBe("NQ-A2300-G2");
    expect(twoChannelFor(500)).toBeUndefined();
    const [two, one] = packZones([{ zone: "1", watts: 30, lineV: 70 }, { zone: "2", watts: 30, lineV: 70 }, { zone: "3", watts: 30, lineV: 70 }]);
    expect(two!.twoChannel).toBeUndefined();
    expect(one!.twoChannel).toBe("NQ-A2060-G2");
  });

  it("agrees with the Zone Schedule on a 25 V pair and notes the 2-channel amp", async () => {
    await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "10,10", "--zone", "1 Hall", "--tap", "4 W @ 25 V");
    await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "12,10", "--zone", "2 Gym", "--tap", "4 W @ 25 V");
    await cli.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "21,10", "--zone", "1 Hall, 2 Gym");
    const zones = (await rows("zones")).filter((row) => /Hall|Gym/.test(row.Name ?? ""));
    expect(zones.map((row) => row["Channel W"])).toEqual(["120", "120"]);
    const result = await cli.ok("closet", "amps", JOB);
    expect(result.rule).toMatch(/one or two zones runs each on a bridged channel/);
    expect(result.closets[0].suggested.map((amp: { model: string }) => amp.model)).toEqual(["NQ-A4060-G2"]);
    await cli.ok("device", "set", JOB, "SPK-1-02", "--zone", "1 Hall");
    expect((await cli.ok("closet", "amps", JOB)).closets[0].notes.join(" ")).toMatch(/2-channel NQ-A2060-G2/);
  }, 90_000);
});

describe("the Zone Schedule's Loaded Run", () => {
  it("prints the feet the loss check judges beside Longest Run", async () => {
    await cli.ok("sheet", "scale", JOB, "B01", "--scale", "1\" = 8'-0\"");
    await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await cli.ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "1,2");
    await cli.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "1.5,1", "--zone", "1 Classrooms");
    const ten = ["4,4", "8,4", "12,4", "16,4", "20,4", "24,4", "28,4", "32,4", "34,10", "34,16"].flatMap((at) => ["--at", at]);
    await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", ...ten, "--zone", "1 Classrooms", "--tap", "2 W @ 25 V");
    const row = (await rows("zones")).find((one) => one.Zone === "1")!;
    const [longest, loaded, max] = [row["Longest Run (ft)"], row["Loaded Run (ft)"], row["Max Allowed (ft)"]].map(Number);
    expect(longest).toBeGreaterThan(loaded!);
    expect(loaded).toBeGreaterThan(0);
    const check = JSON.stringify(await cli.ok("job", "check", JOB));
    // The check fails the line exactly when its loaded feet pass the chart.
    expect(/Zone 1 Classrooms has/.test(check)).toBe(loaded! > max!);
  }, 180_000);
});

describe("the music pre-amp's network run", () => {
  it("lists a CAT 6 run to each NQ-P0100 and buys it", async () => {
    await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "10,10", "--zone", "1 Hall");
    await cli.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "21,10", "--zone", "1 Hall", "--closet", "MDF");
    const a1 = async () => Number((await rows("bom")).find((row) => row.Item === "A1")?.Qty ?? 0);
    const before = await a1();
    await cli.ok("paging", "music", JOB, "--closet", "MDF");
    const run = (await rows("cable")).find((row) => row["Cable Tag"] === "PRE-01");
    expect(run).toMatchObject({ Cable: "A1", From: "NQ-P0100", heading: "Closet Gear" });
    expect(await a1()).toBe(before + 1);
  }, 90_000);
});

describe("a closet in the owner's existing rack", () => {
  it("prints what to fit in the rack, with no plywood", async () => {
    await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await cli.ok("closet", "wall", JOB, "MDF", "--rack", "existing", "--network", "others");
    await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "10,10", "--zone", "1 Hall");
    await cli.ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "3,3", "--closet", "MDF");
    await cli.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "4,3", "--zone", "1 Hall", "--closet", "MDF");
    const columns = wallFieldSet(doc()).columns.filter((column) => column.title.includes("MDF"));
    expect(columns.map((column) => [column.kind, column.title])).toEqual([["existing", "Owner's Rack MDF, Existing Conditions"]]);
    const words = JSON.stringify(columns[0]!.column);
    expect(words).not.toMatch(/Plywood|Wiring Trough/);
    expect(words).toMatch(/in the owner's existing rack/);
  }, 90_000);
});

describe("job check asks about horns outside a school building", () => {
  async function paged(): Promise<void> {
    await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "10,10", "--at", "12,10", "--at", "14,10", "--at", "16,10", "--zone", "1 Hall");
    await cli.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "21,10", "--zone", "1 Hall");
  }

  it("names a school building with no horn outside", async () => {
    await paged();
    expect(exteriorHornHints(doc()).map((hint) => hint.kind)).toEqual(["none"]);
    expect(exteriorHornHint(doc())).toMatch(/no horn outside.*Add horns where doors, play areas or fields need a page/);
  }, 60_000);

  it("names outside horns all on one side, and is quiet once two sides have one", async () => {
    await paged();
    await cli.ok("device", "add", JOB, "--block", "HRN", "--sheet", "B01", "--at", "8,4", "--zone", "1 Hall", "--location", "Exterior, north of Room 101");
    await cli.ok("device", "add", JOB, "--block", "HRN", "--sheet", "B01", "--at", "18,4", "--zone", "1 Hall", "--location", "Exterior, north of Room 110");
    expect(exteriorHornHints(doc())).toMatchObject([{ kind: "oneSide", side: "north" }]);
    await cli.ok("device", "add", JOB, "--block", "HRN", "--sheet", "B01", "--at", "12,16", "--zone", "1 Hall", "--location", "Exterior, main entrance");
    expect(exteriorHornHint(doc())).toBeNull();
  }, 60_000);

  it("leaves a speaker-only add-on and a job that is no school alone", async () => {
    await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "10,10", "--at", "12,10", "--at", "14,10", "--at", "16,10");
    expect(exteriorHornHint(doc())).toBeNull();
    await cli.ok("job", "new", "Depot", "--name", "Acme Warehouse", "--systems", "Paging");
    await cli.ok("device", "add", "Depot", "--block", "SPK", "--sheet", "B01", "--at", "10,10", "--at", "12,10", "--at", "14,10", "--at", "16,10", "--zone", "1 Hall");
    await cli.ok("device", "add", "Depot", "--block", "AMP", "--sheet", "B01", "--at", "21,10", "--zone", "1 Hall");
    const depot = (await import("../src/agent/session.ts")).openJob(cli.root(), "Depot").document;
    expect(exteriorHornHint(depot as never)).toBeNull();
  }, 60_000);
});
