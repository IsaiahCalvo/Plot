import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import type { PlotDocument } from "../src/document/model.ts";
import type { SystemHost } from "../src/document/systems/host.ts";
import { typicalCodeOf } from "../src/document/systems/host.ts";
import { pagingZones } from "../src/document/systems/paging-zones.ts";
import { campusControllerHint } from "../src/document/systems/campus-controller.ts";
import { clockChecks } from "../src/document/systems/clock-check.ts";
import { lensChecks } from "../src/document/systems/lens-check.ts";

/**
 * KAL-612 fixes 61, blind test set 4 job 04 (Brigantine paging: Nyquist in a middle and an elementary school on one
 * campus), /mnt/project-files/blind-test-4/04-brigantine-paging/plot-result/gaps.md:
 * - Bug 1: Zones with one number in two buildings stay two zones, each on its own building's amplifier.
 * - Bug 2: one EverAlert integrator a LENS system; each ATS sign past it takes X15 (American Time PS03188).
 * - Item 3: a hint when two buildings on one site each buy a Nyquist controller (EDC's design pp1-2).
 * - Item 4: Z9 (digital wireless clock) and Z10 (network repeater) Typicals; labor for signs, clocks and repeaters.
 * - Bug 5: an amplifier's zone with no speakers keeps its number and counts in closet amps; no TDR between two
 *   existing LENS heads; no wire guard owed in a gym office; `device renumber --block` after `device block`.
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
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--building", MS);
  await cli.ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "1,2");
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1", "--building", ES);
  await cli.ok("closet", "spot", JOB, "IDF 1", "--sheet", "B02", "--at", "1,2");
});

const doc = () => readPlot(path.join(root(), FILE)).document as PlotDocument;
const host = () => doc() as unknown as SystemHost;
const tagged = (tag: string) => doc().devices.filter((d) => d.name === tag);
type Cells = Record<string, string>;
const rows = async (table: string): Promise<Cells[]> => ((await ok("schedule", "show", JOB, table)).groups as { rows: { cells: Cells }[] }[]).flatMap((group) => group.rows.map((row) => row.cells));
const add = (block: string, sheet: string, at: string, ...rest: string[]) => ok("device", "add", JOB, "--block", block, "--sheet", sheet, "--at", at, ...rest);

/** An NQ-A4060-G2 in each building on `zones`, and two speakers a zone in each building. */
async function twoBuildingsPaged(zones = "1 Classrooms, 4 Exterior") {
  for (const [sheet, x] of [["B01", "1.5"], ["B02", "1.5"]] as const) await add("AMP", sheet, `${x},1`, "--model", "NQ-A4060-G2", "--zone", zones);
  for (const sheet of ["B01", "B02"]) {
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", sheet, "--at", "6,6", "--at", "8,6", "--zone", "1 Classrooms", "--location", "Classroom 101");
    await ok("device", "add", JOB, "--block", "HRN", "--sheet", sheet, "--at", "6,12", "--zone", "4 Exterior", "--location", "Exterior");
  }
}

describe("zones with one number in two buildings (bug 1)", () => {
  it("keeps Zone 4 of each building apart, each fed by its own building's amplifier", async () => {
    await twoBuildingsPaged();
    const d = host();
    const buildingOf = (id: string) => d.devices.find((x) => x.id === id)!.placement.kind === "placed" && (d.devices.find((x) => x.id === id)!.placement as { sheetId: string }).sheetId;
    const fours = pagingZones(d).filter((zone) => zone.number === "4");
    expect(fours).toHaveLength(2);
    for (const zone of fours) {
      expect(zone.speakers).toHaveLength(1);
      expect(zone.amp && buildingOf(zone.amp.device.id)).toBe(buildingOf(zone.speakers[0]!.device.id));
    }
    expect((await rows("zones")).filter((row) => row.Zone === "4")).toHaveLength(2);
  });

  it("sizes each closet on its own building's zones in closet amps", async () => {
    await twoBuildingsPaged();
    const closets = (await ok("closet", "amps", JOB)).closets as { closet: string; zones: { zone: string }[] }[];
    expect(closets.map((c) => [c.closet, c.zones.map((z) => z.zone).sort()]).sort()).toEqual([["IDF 1", ["1 Classrooms", "4 Exterior"]], ["MDF", ["1 Classrooms", "4 Exterior"]]]);
  });

  it("leaves a one-building job keyed by zone number alone", async () => {
    await add("AMP", "B01", "1.5,1", "--model", "NQ-A4060-G2", "--zone", "1 Classrooms, 4 Exterior");
    await ok("device", "add", JOB, "--block", "HRN", "--sheet", "B02", "--at", "6,12", "--zone", "4 Exterior");
    const fours = pagingZones(host()).filter((zone) => zone.number === "4");
    expect(fours).toHaveLength(1);
    expect(fours[0]!.amp?.device.name).toBe("AMP-1-01");
  });
});

describe("two schools' closets with one name (closet amps)", () => {
  it("sizes each school's MDF on its own, and names repeated amplifier tags with their building", async () => {
    await ok("sheet", "own-site", JOB, "B02");
    await ok("closet", "edit", JOB, "IDF 1", "--name", "MDF");
    await twoBuildingsPaged();
    const closets = (await ok("closet", "amps", JOB)).closets as { closet: string; zones: { zone: string }[]; commands: string[] }[];
    expect(closets.map((c) => [c.closet, c.zones.length]).sort()).toEqual([[`MDF, ${ES}`, 2], [`MDF, ${MS}`, 2]]);
    expect(closets.flatMap((c) => c.commands).every((line) => line.includes(`"${MS}/AMP-1-01"`) || line.includes(`"${ES}/AMP-1-01"`))).toBe(true);
    expect((await ok("closet", "amps", JOB, `MDF, ${ES}`)).closets.map((c: { closet: string }) => c.closet)).toEqual([`MDF, ${ES}`]);
  });
});

describe("a zone an amplifier lists with no speakers drawn (bug 5)", () => {
  it("keeps its number in the Zone column and counts it in closet amps as existing wiring on a job that keeps paging", async () => {
    await add("AMP", "B01", "1.5,1", "--model", "NQ-A4060-G2", "--zone", "1 Classrooms, 2 Offices");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "6,6", "--zone", "1 Classrooms");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "8,6", "--zone", "1 Classrooms");
    await ok("device", "status", JOB, "SPK-1-02", "existing");
    const zones = await rows("zones");
    expect(zones.filter((row) => row.Zone).map((row) => [row.Zone, row.Name])).toEqual([["1", "Classrooms"], ["2", "Offices"]]);
    const mdf = ((await ok("closet", "amps", JOB, "MDF")).closets as { zones: { zone: string; existing?: true }[]; commands: string[]; notes: string[] }[])[0]!;
    expect(mdf.zones.map((z) => [z.zone, z.existing ?? false])).toEqual([["1 Classrooms", false], ["2 Offices", true]]);
    expect(mdf.notes.join(" ")).toMatch(/2 Offices.*existing wiring/);
    // The amplifier keeps both zones and its model: Plot can't count the existing wiring's watts.
    expect(mdf.commands).toEqual(['plot device set "Maple School" AMP-1-01 --model NQ-A4060-G2 --zone "1 Classrooms, 2 Offices"']);
  });

  it("counts a zone named for the existing wiring on an all-new job too, and not a bare leftover listing", async () => {
    await add("AMP", "B01", "1.5,1", "--model", "NQ-A4060-G2", "--zone", "1 Classrooms, 2 Gym, 3 Existing Speakers");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "6,6", "--zone", "1 Classrooms");
    const mdf = ((await ok("closet", "amps", JOB, "MDF")).closets as { zones: { zone: string; existing?: true }[] }[])[0]!;
    expect(mdf.zones.map((z) => [z.zone, z.existing ?? false])).toEqual([["1 Classrooms", false], ["3 Existing Speakers", true]]);
  });
});

describe("two Nyquist controllers on one site (item 3)", () => {
  it("hints that one controller can page both buildings, and keeps the controller in the MDF", async () => {
    await add("PA", "B02", "1.5,1");
    await add("PA", "B01", "1.5,1");
    const hint = campusControllerHint(doc())!;
    expect(hint).toMatch(new RegExp(`^${ES}/PA-1-01 and ${MS}/PA-1-01 each buy a Nyquist system controller, but both their buildings share one site\\.`));
    expect(hint).toContain(`delete ${ES}/PA-1-01`);
    expect(hint).toContain(`keep its amplifiers`);
    expect((await ok("job", "check", JOB)).checks.campusController).toMatchObject({ ok: true, hint });
  });

  it("says nothing when the second school has a site of its own, or one building has the controller", async () => {
    await add("PA", "B01", "1.5,1");
    expect(campusControllerHint(doc())).toBeNull();
    await add("PA", "B02", "1.5,1");
    await ok("sheet", "own-site", JOB, "B02");
    expect(campusControllerHint(doc())).toBeNull();
  });
});

describe("ATS signboards on one EverAlert integrator (bug 2)", () => {
  it("gives the first sign in a building the integrator (X8) and each sign after it X15", async () => {
    await ok("device", "add", JOB, "--block", "ATS", "--sheet", "B01", "--at", "4,4", "--at", "6,4", "--at", "8,4");
    await add("ATS", "B02", "4,4");
    const codes = doc().devices.filter((d) => d.blockId === "block-ats").map((d) => `${d.name}@${d.placement.kind === "placed" ? d.placement.sheetId : ""}:${typicalCodeOf(host(), d)}`);
    expect(codes).toEqual(["ATS-1-01@B1:X8", "ATS-1-02@B1:X15", "ATS-1-03@B1:X15", "ATS-1-01@B2:X8"]);
    expect(lensChecks(host()).filter((f) => f.key.startsWith("lens:ats-integrator:"))).toEqual([]);
  });

  it("warns when a second sign in a system holds its own integrator, with the line that fixes it", async () => {
    await ok("device", "add", JOB, "--block", "ATS", "--sheet", "B01", "--at", "4,4", "--at", "6,4");
    await ok("device", "set", JOB, "ATS-1-02", "--typical", "X8");
    const warn = lensChecks(host()).find((f) => f.key.startsWith("lens:ats-integrator:"))!;
    expect(warn.level).toBe("warn");
    expect(warn.text).toBe("Set ATS-1-02 to Type X15: ATS-1-01's EverAlert integrator serves every signboard in the system over Wi-Fi, so it buys a second integrator and an 18/2 it does not need. plot device set <job> ATS-1-02 --typical X15");
  });

  it("prices each sign, and the integrator once (labor)", async () => {
    await ok("device", "add", JOB, "--block", "ATS", "--sheet", "B01", "--at", "4,4", "--at", "6,4", "--at", "8,4");
    const labor = await ok("labor", "show", JOB);
    const line = (id: string) => (labor.lines as { rate: string; qty: number }[]).filter((l) => l.rate === id).reduce((sum, l) => sum + l.qty, 0);
    expect([line("lens.sign"), line("lens.integrator")]).toEqual([3, 1]);
  });
});

describe("digital wireless clocks and the network repeater (item 4)", () => {
  it("gives a new DW Type Z9 and a new network repeater Z10; a plain repeater keeps Z6", async () => {
    await ok("device", "add", JOB, "--block", "MC", "--sheet", "B01", "--at", "1.5,2");
    await ok("device", "add", JOB, "--block", "DW", "--sheet", "B01", "--at", "4,4", "--at", "6,4");
    await add("RPT", "B02", "2,2", "--model", "Sapling Network Repeater");
    await add("RPT", "B01", "9,9");
    const code = (tag: string, sheet: string) => typicalCodeOf(host(), tagged(tag).find((d) => d.placement.kind === "placed" && d.placement.sheetId === sheet)!);
    expect([code("DW-1-01", "B1"), code("DW-1-02", "B1"), code("RPT-1-01", "B2"), code("RPT-1-01", "B1")]).toEqual(["Z9", "Z9", "Z10", "Z6"]);
    const z10 = await ok("typical", "show", JOB, "Z10");
    expect(z10.wiring.parts.find((part: { id: string }) => part.id === "RPT").terminals).toEqual(["ETH [data]", "AC [mains]"]);
    expect(clockChecks(host()).filter((f) => /typical:/.test(f.key))).toEqual([]);
  });

  it("points job check at Z10 for a repeater given a CAT6 after it was placed, and at Z9 for a DW with none", async () => {
    await add("RPT", "B01", "9,9");
    await ok("device", "set", JOB, "RPT-1-01", "--cable", "A1");
    expect(clockChecks(host()).find((f) => f.key.startsWith("clock:rpt-typical:"))?.text).toBe("Set RPT-1-01 to Type Z10, the network repeater: Type Z6 is the radio repeater, with no CAT6 jack.");
    await add("DW", "B01", "4,4");
    await ok("device", "set", JOB, "DW-1-01", "--typical", "none");
    expect(clockChecks(host()).find((f) => f.key.startsWith("clock:dw-typical:"))?.text).toBe("Set DW-1-01 to Type Z9, the wireless digital clock on 120 VAC: it has no Typical.");
  });

  it("prices wireless clocks and repeaters, and not the master (labor)", async () => {
    await add("MC", "B01", "1.5,2");
    await ok("device", "add", JOB, "--block", "CW", "--sheet", "B01", "--at", "4,4", "--at", "6,4");
    await add("DW", "B01", "8,4");
    await add("RPT", "B02", "2,2", "--model", "Sapling Network Repeater");
    const labor = await ok("labor", "show", JOB);
    expect((labor.lines as { rate: string; qty: number }[]).filter((l) => l.rate === "lens.clock").reduce((sum, l) => sum + l.qty, 0)).toBe(4);
  });
});

describe("false must-fixes (bug 5)", () => {
  it("owes no wire guard for a clock in a gym office, and still owes one in the gym", async () => {
    await add("MC", "B01", "1.5,2");
    await add("CW", "B01", "4,4", "--location", "Gym Office 343");
    await add("CW", "B01", "6,4", "--location", "Gym");
    expect(clockChecks(host()).filter((f) => f.key.startsWith("clock:guard:")).map((f) => f.text)).toEqual(["Put a wire guard on CW-1-02 in Gym: every gym clock needs one (Sapling SAG-1200). Use the CWG Block."]);
  });

  it("owes no TDR between two existing LENS heads in two buildings, and still owes it when one is new", async () => {
    await add("LENS IP", "B01", "1.5,3");
    await add("LENS IP", "B02", "1.5,3");
    const heads = doc().devices.filter((d) => d.blockId === "block-lens-ip");
    expect(heads.map((d) => d.name)).toEqual([heads[0]!.name, heads[0]!.name]);
    await ok("device", "status", JOB, `${MS}/${heads[0]!.name}`, `${ES}/${heads[0]!.name}`, "existing");
    expect(lensChecks(host()).filter((f) => f.key.startsWith("lens:tdr:"))).toEqual([]);
    await add("LENS IP", "B02", "3,3");
    expect(lensChecks(host()).filter((f) => f.key.startsWith("lens:tdr:"))).toHaveLength(1);
  });

  it("renumbers a Block's Devices after `device block` moved them onto it", async () => {
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "4,4", "--at", "6,4", "--at", "8,4", "--zone", "1");
    await ok("device", "block", JOB, "SPK-1-01,SPK-1-03", "--block", "HRN");
    await ok("device", "renumber", JOB, "--block", "HRN");
    expect(doc().devices.filter((d) => d.blockId === "block-hrn").map((d) => d.name).sort()).toEqual(["HRN-1-01", "HRN-1-02"]);
    expect(doc().devices.filter((d) => d.blockId === "block-spk").map((d) => d.name)).toEqual(["SPK-1-02"]);
  });
});
