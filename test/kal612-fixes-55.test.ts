import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { packZones, twoChannelPairFor } from "../src/document/systems/paging-amp-sizing.ts";
import { wallFieldSet } from "../src/document/wall-fields/columns.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { applyAction, createProject, type PlotDocument } from "../src/document/model.ts";
import { tagCounterKey } from "../src/document/device.ts";

/**
 * KAL-612 fixes 55, blind test set 3 jobs 03 (Simon & Schuster) and 04 (Hawthorne Christian), round 3:
 * - two 25 V zones fit a 2-channel NQ-A G2's two channels (Bogen 740-00152D); closet amps names it, and Plot runs it so.
 * - the 2-channel NQ-A G2 carries its current and rack units (740-00152D: 2, 3, 6 A; 1U, 1U, 2U).
 * - G01's Terminations lands speakers on U1H and U1L, not only U1.
 * - a delete that closes its gap frees the top number, so the next new Device carries straight on.
 * - device delete names the tags it moved.
 * - closet amps says how to put amplifiers in the owner's rack when a closet buys a cabinet beside it.
 */

const cli = useJob();
const doc = () => readPlot(path.join(cli.root(), FILE)).document as never;
const rows = async (schedule: string): Promise<Record<string, string>[]> =>
  ((await cli.ok("schedule", "show", JOB, schedule)).groups as { rows: { cells: Record<string, string> }[] }[]).flatMap((group) => group.rows.map((row) => row.cells));

describe("two 25 V zones on a 2-channel amplifier", () => {
  it("names the 2-channel amp whose 25 V channels carry a pair, none for a 70 V pair", () => {
    expect(twoChannelPairFor(40)).toBe("NQ-A2060-G2");
    expect(twoChannelPairFor(90)).toBe("NQ-A2120-G2");
    expect(twoChannelPairFor(200)).toBe("NQ-A2300-G2");
    expect(twoChannelPairFor(300)).toBeUndefined();
    const [pair] = packZones([{ zone: "1", watts: 90, lineV: 25 }, { zone: "2", watts: 30, lineV: 25 }]);
    expect(pair!.twoChannel).toBe("NQ-A2120-G2");
    const [high] = packZones([{ zone: "1", watts: 30, lineV: 70 }, { zone: "2", watts: 30, lineV: 25 }]);
    expect(high!.twoChannel).toBeUndefined();
  });

  it("runs an NQ-A2120-G2 on two 25 V zones as two 120 W channels, and closet amps notes it", async () => {
    await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "10,10", "--zone", "1 Hall", "--tap", "4 W @ 25 V");
    await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "12,10", "--zone", "2 Gym", "--tap", "4 W @ 25 V");
    await cli.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "21,10", "--zone", "1 Hall, 2 Gym");
    const notes = (await cli.ok("closet", "amps", JOB)).closets[0].notes.join(" ");
    expect(notes).toMatch(/Zones 1 Hall and 2 Gym both run at 25 V, so a 2-channel NQ-A2060-G2 \(1U\) carries them too, one on each 60 W channel/);
    await cli.ok("device", "set", JOB, "AMP-1-01", "--model", "NQ-A2120-G2");
    const zones = (await rows("zones")).filter((row) => /Hall|Gym/.test(row.Name ?? ""));
    expect(zones.map((row) => [row["Fed By (Amp, Channel)"], row["Channel W"]])).toEqual([["AMP-1-01, Ch 1", "120"], ["AMP-1-01, Ch 2", "120"]]);
    expect((await rows("amps")).map((row) => row.Mode)).toEqual(["Single, 25 V", "Single, 25 V"]);
  }, 90_000);
});

describe("a 2-channel amplifier's current and rack space", () => {
  it("prints Bogen's 2 A and 1U for an NQ-A2060-G2 in the owner's rack, and lands U1L speakers on G01", async () => {
    await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await cli.ok("closet", "wall", JOB, "MDF", "--rack", "existing", "--network", "others");
    await cli.ok("cable", "add", JOB, "--code", "U1L", "--description", "14AWG 2C", "--application", "Speaker Line");
    await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "10,10", "--at", "12,10", "--zone", "1 Hall");
    await cli.ok("device", "set", JOB, "SPK-1-02", "--cable", "U1L");
    await cli.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "4,3", "--zone", "1 Hall", "--closet", "MDF", "--model", "NQ-A2060-G2");
    const gear = wallFieldSet(doc()).gear.find((one) => one.closet.name.startsWith("MDF"))!;
    const amp = [...gear.wall, ...(gear.rack?.items ?? [])].find((box) => box.tag === "AMP-1-01")!;
    expect([amp.amps, amp.units, amp.power]).toEqual([2, 1, undefined]);
    // The loss step puts the whole zone on one gauge: both speakers land, on U1L.
    expect(amp.lands.map((land) => [land.tag, land.code])).toEqual([["SPK-1-01", "U1L"], ["SPK-1-02", "U1L"]]);
  }, 90_000);
});

describe("a closet that buys a cabinet beside the owner's rack", () => {
  it("says how to put its amplifiers in the owner's rack", async () => {
    await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1");
    await cli.ok("closet", "wall", JOB, "IDF 1", "--network", "others");
    await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "10,10", "--zone", "1 Hall", "--closet", "IDF 1");
    await cli.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "4,3", "--zone", "1 Hall", "--closet", "IDF 1");
    const note = /IDF 1 lists the owner's rack and buys a 10U cabinet for its amplifiers\. If the owner's rack has room for them, run plot closet wall "Maple School" "IDF 1" --rack existing/;
    expect((await cli.ok("closet", "amps", JOB)).closets[0].notes.join(" ")).toMatch(note);
    await cli.ok("closet", "wall", JOB, "IDF 1", "--rack", "existing");
    expect((await cli.ok("closet", "amps", JOB)).closets[0].notes.join(" ")).not.toMatch(note);
  }, 90_000);
});

describe("tags after a delete that closes its gap", () => {
  type Action = Parameters<typeof applyAction>[0]["action"];
  const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((one, action) => applyAction({ document: one, action }), document);
  const drop = (xIn: number): Action => ({ type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn, yIn: 3 });
  const idOf = (one: PlotDocument, name: string) => one.devices.find((device) => device.name === name)!.id;
  const five = () => apply(createProject({ name: "Tags" }), { type: "createSheet", section: "B", buildingFloor: 1 }, drop(1), drop(2), drop(3), drop(4), drop(5));

  it("carries straight on from the last tag left, not from the old highest", () => {
    let one = five();
    one = apply(one, { type: "deleteDevice", deviceId: idOf(one, "C-1-02"), mode: "resequence" });
    expect(one.tagCounters?.[tagCounterKey("series-c", 1)]).toBe(4);
    one = apply(one, drop(6));
    expect(one.devices.map((device) => device.name)).toEqual(["C-1-01", "C-1-02", "C-1-03", "C-1-04", "C-1-05"]);
  });

  it("keeps a number a gap delete retired above the run", () => {
    let one = five();
    one = apply(one, { type: "deleteDevice", deviceId: idOf(one, "C-1-05"), mode: "gap" });
    one = apply(one, { type: "deleteDevice", deviceId: idOf(one, "C-1-02"), mode: "resequence" });
    expect(apply(one, drop(6)).devices.map((device) => device.name).at(-1)).toBe("C-1-06");
  });

  it("device delete names each tag that moved, and a grid then numbers straight on", async () => {
    await cli.ok("sheet", "scale", JOB, "B01", "--scale", "1\" = 8'-0\"");
    await cli.ok("device", "add", JOB, "--block", "HRN", "--sheet", "B01", "--at", "2,2", "--at", "3,2", "--at", "4,2", "--at", "5,2", "--at", "6,2");
    const reply = await cli.ok("device", "delete", JOB, "HRN-1-02");
    expect(reply.renumbered).toEqual([{ from: "HRN-1-03", to: "HRN-1-02" }, { from: "HRN-1-04", to: "HRN-1-03" }, { from: "HRN-1-05", to: "HRN-1-04" }]);
    expect(reply.message).toMatch(/Use the new tags: HRN-1-03 to HRN-1-05 are now HRN-1-02 to HRN-1-04\. Add --gap to keep tags as they are\./);
    expect((await cli.ok("device", "delete", JOB, "HRN-1-04", "--gap")).renumbered).toBeUndefined();
    await cli.ok("device", "grid", JOB, "HRN-1-01", "--rows", "1", "--cols", "3", "--row-gap", "10'", "--col-gap", "10'");
    const tags = (doc() as PlotDocument).devices.map((device) => device.name).sort();
    expect(tags).toEqual(["HRN-1-01", "HRN-1-02", "HRN-1-03", "HRN-1-05", "HRN-1-06"]);
  }, 90_000);
});
