import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { channelWatts, packZones } from "../src/document/systems/paging-amp-sizing.ts";

/**
 * Blind test set 2, job 05 (Eastern Regional HS, fixes 30 under KAL-612): a typed CSD2X2VR is bought as typed, the
 * NQ-S1810WBC is a part swap-part reaches, Land all lands a cable given a switch but no port, and closet amps sizes
 * Nyquist amplifiers by Bogen's NQ-A G2 rule.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-fixes-30b-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]) => (await runCommand(root, argv)) as any;
const ok = async (...argv: string[]) => {
  const reply = await run(...argv);
  expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
  return reply.result;
};
const file = (job: string) => path.join(root, job, readdirSync(path.join(root, job)).find((n) => n.endsWith(".plt"))!);
const rows = async (job: string, schedule: string) => {
  const table = await ok("schedule", "show", job, schedule);
  return (table.groups as { rows: { cells: Record<string, string> }[] }[]).flatMap((group) => group.rows.map((row) => row.cells));
};

describe("paging bugs from Eastern Regional HS", () => {
  it("buys a typed CSD2X2VR, not the library's CSD2X2VRU", async () => {
    await ok("job", "new", "P", "--name", "P", "--systems", "Paging");
    await ok("device", "add", "P", "--block", "SPK", "--sheet", "B01", "--at", "10,10", "--typical", "V20", "--zone", "1 Hall");
    await ok("device", "add", "P", "--block", "SPK", "--sheet", "B01", "--at", "12,10", "--typical", "V20", "--zone", "1 Hall", "--model", "CSD2X2VR");
    const bought = (await rows("P", "bom")).filter((cells) => /^CSD2X2/.test(cells["Part Number"] ?? ""));
    expect(bought.map((cells) => [cells["Part Number"], cells["Qty"]]).sort()).toEqual([["CSD2X2VR", "1"], ["CSD2X2VRU", "1"]]);
  }, 60_000);

  it("swaps the NQ-S1810WBC into an IP speaker Typical with its own PoE words", async () => {
    await ok("device", "add", "P", "--block", "SPK", "--sheet", "B01", "--at", "14,10", "--typical", "V21");
    expect(JSON.stringify((await ok("typical", "show", "P", "V21")).notes)).toContain("Class 0, 12.95 W");
    await ok("typical", "swap-part", "P", "V21", "1", "--part", "bogen-nq-s1810wbc");
    const shown = await ok("typical", "show", "P", "V21");
    const notes: string[] = shown.notesAsPrinted ?? shown.notes;
    expect(notes.find((note) => note.includes("PoE"))).toContain("Class 3, 12.95 W");
    expect((await rows("P", "bom")).map((cells) => cells["Part Number"])).toContain("NQ-S1810WBC");
  }, 60_000);

  it("lands a cable that has a switch but no port", async () => {
    await ok("closet", "add", "P", "--floor", "1", "--room", "403");
    await ok("closet", "land-all", "P");
    const data = JSON.parse(readFileSync(file("P"), "utf8"));
    const run0 = data.cableRuns.find((one: any) => one.b?.kind === "port" && one.b.port);
    run0.b.port = "";
    writeFileSync(file("P"), JSON.stringify(data));
    await ok("closet", "land-all", "P");
    const after = JSON.parse(readFileSync(file("P"), "utf8")).cableRuns.find((one: any) => one.id === run0.id);
    expect(after.b.equipmentId).toBe(run0.b.equipmentId);
    expect(after.b.port).toMatch(/^\d+$/);
    expect((await run("closet", "land-all", "P")).error).toBe("No closet has data cables waiting for a switch port.");
  }, 60_000);
});

describe("closet amps (Bogen NQ-A G2 manual)", () => {
  it("lets a channel carry 80% of its watts: bridged at 70 V, single at 25 V", () => {
    expect(channelWatts("NQ-A4060-G2", 70)).toBe(96);
    expect(channelWatts("NQ-A4120-G2", 70)).toBe(192);
    expect(channelWatts("NQ-A4300-G2", 70)).toBe(480);
    expect(channelWatts("NQ-A4120-G2", 25)).toBe(96);
  });

  it("puts two 70 V zones on each amplifier, sized by its biggest zone", () => {
    const amps = packZones([
      { zone: "1 Gym", watts: 150, lineV: 70 },
      { zone: "2 Halls", watts: 60, lineV: 70 },
      { zone: "3 Office", watts: 20, lineV: 70 },
    ]);
    expect(amps.map((amp) => [amp.model, amp.zones])).toEqual([["NQ-A4120-G2", ["1 Gym", "2 Halls"]], ["NQ-A4060-G2", ["3 Office"]]]);
    expect(amps[0]!.load).toBe("210 of 384 W (80% of 480 W)");
  });

  it("puts four 25 V zones on one amplifier", () => {
    const amps = packZones(["1", "2", "3", "4"].map((zone) => ({ zone, watts: 40, lineV: 25 as const })));
    expect(amps.map((amp) => [amp.model, amp.zones.length])).toEqual([["NQ-A4060-G2", 4]]);
  });

  it("lists each closet's zones, amplifiers and the commands that size them", async () => {
    await ok("device", "add", "P", "--block", "AMP", "--sheet", "B01", "--at", "21,10", "--zone", "1 Hall");
    const result = await ok("closet", "amps", "P");
    expect(result.rule).toContain("80%");
    const mdf = result.closets.find((one: any) => one.closet === "MDF");
    expect(mdf.zones.map((zone: any) => [zone.zone, zone.lineV])).toEqual([["1 Hall", 70]]);
    expect(mdf.suggested.map((amp: any) => amp.model)).toEqual(["NQ-A4060-G2"]);
    expect(mdf.commands[0]).toMatch(/^plot device set P AMP-\S+ --model NQ-A4060-G2 --zone "1 Hall"$/);
  }, 60_000);
});
