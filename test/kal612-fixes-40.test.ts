import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { drawingList } from "../src/document/front-data.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * KAL-612 fixes 40 (blind test 2 job 09, OWNCS, Mercury doors and an Aiphone intercom): a pair's second leaf, the A41
 * door's own rows and the door station's CAT 6A run in labor; the IX-MV7-W's own cable; the owner's PoE budget asked on
 * the RFI log; MonitorCast parts, bundled licenses and the Trove2 kit's MC-BT1212; MR52s in a second closet on the MDF
 * controller's RS-485.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-fixes-40-"));
beforeAll(() => void setNightlyForRun(true));
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});
const run = async (...argv: string[]) => (await runCommand(root, argv)) as any;
const ok = async (...argv: string[]) => {
  const reply = await run(...argv);
  expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
  return reply.result;
};
type Line = { rate: string; qty: number; devices: string[] };
const labor = async (job: string) => Object.fromEntries(((await ok("labor", "show", job)).lines as Line[]).map((line) => [`${line.rate}`, line]));
const linesOf = async (job: string, rate: string) => ((await ok("labor", "show", job)).lines as Line[]).filter((line) => line.rate === rate);
const bom = async (job: string) => {
  const table = await ok("schedule", "show", job, "bom");
  return (table.groups as { rows: { cells: Record<string, string> }[] }[]).flatMap((group) => group.rows.map((row) => row.cells));
};

describe("OWNCS doors in labor (bugs L1 to L3)", () => {
  beforeAll(async () => {
    await ok("job", "new", "L", "--name", "L");
    await ok("closet", "add", "L", "--floor", "1", "--name", "MDF", "--room", "106");
    await ok("device", "add", "L", "--block", "CR", "--sheet", "B01", "--at", "10,10", "--typical", "A43", "--leaves", "2");
    await ok("device", "add", "L", "--block", "IC", "--sheet", "B01", "--at", "12,10", "--typical", "A41");
    await ok("device", "add", "L", "--block", "DS", "--sheet", "B01", "--at", "14,10", "--model", "IX-MV7-W");
    await ok("device", "add", "L", "--block", "ACP", "--sheet", "B01", "--at", "16,10", "--location", "MDF");
  }, 120_000);

  it("adds the second leaf of a --leaves 2 exit device door", async () => {
    expect((await labor("L"))["ac.leaf.pair"]).toMatchObject({ qty: 1, devices: ["CR-1-01"] });
  });

  it("gives the A41 intercom door its own door rows and counts it in set-up", async () => {
    const by = await labor("L");
    expect(by["ac.setup.mercury.door"]?.qty).toBe(2);
    const door = (await linesOf("L", "ac.door.new")).flatMap((line) => line.devices);
    expect(door).toContain("IC-1-01");
  });

  it("counts the door station's CAT 6A run beside the master station's", async () => {
    const runs = (await linesOf("L", "ac.intercom.run")).flatMap((line) => line.devices);
    expect(runs.sort()).toEqual(["DS-1-01", "IC-1-01"]);
  });
});

describe("a PoE master station (bug B1)", () => {
  beforeAll(async () => {
    await ok("job", "new", "M", "--name", "M");
    await ok("closet", "add", "M", "--floor", "1", "--name", "MDF", "--room", "106");
    await ok("closet", "wall", "M", "MDF", "--network", "others", "--rack", "existing");
    await ok("device", "add", "M", "--block", "DS", "--sheet", "B01", "--at", "14,10", "--model", "IX-MV7-W");
    await ok("device", "add", "M", "--block", "DS", "--sheet", "B01", "--at", "16,10");
    await ok("closet", "land-all", "M");
  }, 120_000);

  it("takes a CAT 6 home run, where Verkada's iPad takes none", async () => {
    const table = await ok("schedule", "show", "M", "cable");
    const rows = (table.groups as { rows: { cells: Record<string, string> }[] }[]).flatMap((group) => group.rows);
    expect(rows.map((row) => `${row.cells["From"]} ${row.cells["Cable"]}`)).toEqual(["DS-1-01 A1"]);
  });

  it("is on the riser with its cable", async () => {
    const groups = (await ok("riser", "show", "M")).groups as { devices: string[]; cables: string }[];
    expect(groups.find((group) => group.devices.includes("DS-1-01"))?.cables).toBe("(1) A1");
    expect(groups.some((group) => group.devices.includes("DS-1-02"))).toBe(false);
  });

  it("asks the owner's IT for the PoE budget on the RFI log, and passes job check on it", async () => {
    const check = (await ok("job", "check", "M")).checks.issue;
    expect((check.noted ?? []).join(" ")).toContain("PoE: Switch SW-MDF is the owner's, and Plot does not know its PoE budget. It feeds 15.4 W");
    expect((check.failing ?? []).join(" ")).not.toContain("PoE budget");
    const rfis = drawingList(openJob(root, "M").document).rfis ?? [];
    expect(rfis.map((rfi) => rfi.description)).toContain("Owner's IT: confirm the PoE budget of switch SW-MDF in MDF. It feeds 15.4 W to DS-1-01.");
    await ok("front", "rfi", "M", "--description", "Owner IT: confirm PoE on the MDF switch.");
    expect((drawingList(openJob(root, "M").document).rfis ?? []).filter((rfi) => /PoE/.test(rfi.description)).length).toBe(1);
  });
});

describe("a MonitorCast job (gaps 3 and 8)", () => {
  beforeAll(async () => {
    await ok("job", "new", "C", "--name", "C");
    await ok("sheet", "title", "C", "B01", "--field", "systemsDescription", "--value", "Access Control (MonitorCast)");
    await ok("closet", "add", "C", "--floor", "1", "--name", "MDF", "--room", "106");
    for (const at of ["10,10", "12,10"]) await ok("device", "add", "C", "--block", "CR", "--sheet", "B01", "--at", at, "--typical", "A42");
    await ok("device", "add", "C", "--block", "ACP", "--sheet", "B01", "--at", "16,10", "--location", "MDF");
  }, 120_000);

  it("buys i-PRO's MC-MP1502 in the Trove2 kit with two MC-BT1212, no discrete Altronix supplies", async () => {
    const parts = (await bom("C")).map((cells) => `${cells["Part Number"]} x${cells["Qty"]}`);
    expect(parts).toContain("MC-T2MK7F8MC x1");
    expect(parts).toContain("MC-MP1502 x1");
    expect(parts).toContain("MC-BT1212 x2");
    expect(parts.some((part) => /AL600ULACM|AL400ULPD8|Trove2M2/.test(part))).toBe(false);
  });

  it("lists the door licenses the boards bring", async () => {
    const row = (await bom("C")).find((cells) => cells["Part Number"] === "Bundled with boards");
    expect(row).toMatchObject({ Qty: "2", Manufacturer: "i-PRO" });
    expect(row!["Description"]).toContain("2 doors use 2 of 2");
  });

  it("stays Mercury when the job never names MonitorCast", async () => {
    await ok("job", "new", "N", "--name", "N");
    await ok("closet", "add", "N", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "N", "--block", "CR", "--sheet", "B01", "--at", "10,10", "--typical", "A42");
    await ok("device", "add", "N", "--block", "ACP", "--sheet", "B01", "--at", "16,10", "--location", "MDF");
    const parts = (await bom("N")).map((cells) => cells["Part Number"]);
    expect(parts).toContain("LP1502");
    expect(parts.some((part) => /^MC-|Bundled/.test(part ?? ""))).toBe(false);
  });
});

describe("MR52 boards in a second closet (gap 5)", () => {
  beforeAll(async () => {
    await ok("job", "new", "S", "--name", "S");
    await ok("sheet", "add", "S", "--section", "B", "--name", "Third Floor Plan", "--floor", "3");
    await ok("closet", "add", "S", "--floor", "1", "--name", "MDF", "--room", "106");
    await ok("closet", "add", "S", "--floor", "3", "--room", "312");
    await ok("device", "add", "S", "--block", "CR", "--sheet", "B01", "--at", "10,10", "--typical", "A42");
    await ok("device", "add", "S", "--block", "CR", "--sheet", "B02", "--at", "10,10", "--typical", "A42");
    await ok("device", "add", "S", "--block", "ACP", "--sheet", "B01", "--at", "16,10", "--location", "MDF");
  }, 120_000);

  it("hangs the second closet's ACP on the MDF controller over RS-485, and says how to undo it", async () => {
    const added = await ok("device", "add", "S", "--block", "ACP", "--sheet", "B02", "--at", "16,10", "--location", "IT 312");
    expect(added.subpanels?.[0]).toContain("ACP-3-01 holds MR52 boards on ACP-1-01's controller");
    expect(added.subpanels?.[0]).toContain("--controller none");
    expect((await ok("panel", "show", "S", "ACP-3-01")).controller).toBe("ACP-1-01");
    expect((await ok("riser", "show", "S")).rs485).toEqual([expect.objectContaining({ from: "MDF", to: "IDF 1", runs: "RS-485: ACP-1-01 to ACP-3-01" })]);
    await ok("panel", "assign", "S", "CR-3-01", "--panel", "ACP-3-01");
    expect((await labor("S"))["ac.wire.shielded"]?.qty).toBe(1);
  });

  it("gives it a controller of its own on --controller none", async () => {
    await ok("panel", "set", "S", "ACP-3-01", "--controller", "none");
    expect((await ok("panel", "show", "S", "ACP-3-01")).controller).toBeUndefined();
    expect((await ok("riser", "show", "S")).rs485).toBeUndefined();
  });

  it("leaves a Verkada job's second closet with its own controller", async () => {
    await ok("job", "new", "V", "--name", "V");
    await ok("sheet", "add", "V", "--section", "B", "--name", "Third Floor Plan", "--floor", "3");
    await ok("closet", "add", "V", "--floor", "1", "--name", "MDF");
    await ok("closet", "add", "V", "--floor", "3", "--room", "312");
    await ok("device", "add", "V", "--block", "CR", "--sheet", "B01", "--at", "10,10", "--typical", "B5");
    await ok("device", "add", "V", "--block", "CR", "--sheet", "B02", "--at", "10,10", "--typical", "B5");
    await ok("device", "add", "V", "--block", "ACP", "--sheet", "B01", "--at", "16,10", "--location", "MDF");
    const added = await ok("device", "add", "V", "--block", "ACP", "--sheet", "B02", "--at", "16,10");
    expect(added.subpanels).toBeUndefined();
  });
});

describe("doors in the second closet's area (follow-up 1)", () => {
  const setUp = async (job: string) => {
    await ok("job", "new", job, "--name", job);
    await ok("sheet", "add", job, "--section", "B", "--name", "Third Floor Plan", "--floor", "3");
    await ok("sheet", "add", job, "--section", "B", "--name", "Fourth Floor Plan", "--floor", "4");
    await ok("closet", "add", job, "--floor", "1", "--name", "MDF", "--room", "106");
    await ok("closet", "add", job, "--floor", "3", "--room", "312");
    for (const sheet of ["B01", "B02", "B03"]) await ok("device", "add", job, "--block", "CR", "--sheet", sheet, "--at", "10,10", "--typical", "A42");
    await ok("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "16,10", "--location", "MDF");
  };

  it("lands the doors Plot homes to that closet on its boards, and says so", async () => {
    await setUp("D");
    const added = await ok("device", "add", "D", "--block", "ACP", "--sheet", "B02", "--at", "16,10", "--location", "IT 312");
    expect(added.subpanels?.[0]).toContain("CR-3-01 and CR-4-01, in its closet's area, land on its boards.");
    const sub = JSON.stringify(await ok("panel", "show", "D", "ACP-3-01"));
    expect(sub).toContain("CR-3-01");
    expect(sub).toContain("CR-4-01");
    expect(JSON.stringify(await ok("panel", "show", "D", "ACP-1-01"))).not.toContain("CR-3-01");
  });

  it("keeps a door whose panel was typed before", async () => {
    await setUp("E");
    await ok("panel", "assign", "E", "CR-4-01", "--panel", "ACP-1-01");
    const added = await ok("device", "add", "E", "--block", "ACP", "--sheet", "B02", "--at", "16,10", "--location", "IT 312");
    expect(added.subpanels?.[0]).toContain("CR-3-01, in its closet's area, lands on its boards.");
    expect(JSON.stringify(await ok("panel", "show", "E", "ACP-1-01"))).toContain("CR-4-01");
  });
});

describe("the master station's cable follows its door station (follow-up 3)", () => {
  const stationCable = async (job: string) => {
    const groups = (await ok("riser", "show", job)).groups as { devices: string[]; cables: string }[];
    return groups.find((group) => group.devices.includes("DS-1-01"))?.cables;
  };
  it("takes CAT 6A when the IX-DV door station runs on CAT 6A, and CAT 6 otherwise", async () => {
    for (const [job, cable] of [["Q6A", "A4"], ["Q6", "A1"]] as const) {
      await ok("job", "new", job, "--name", job);
      await ok("closet", "add", job, "--floor", "1", "--name", "MDF", "--room", "106");
      await ok("device", "add", job, "--block", "IC", "--sheet", "B01", "--at", "12,10", "--typical", "A41");
      if (cable === "A4") await ok("device", "set", job, "IC-1-01", "--cable", "A4");
      await ok("device", "add", job, "--block", "DS", "--sheet", "B01", "--at", "14,10", "--model", "IX-MV7-W");
      expect(await stationCable(job)).toBe(`(1) ${cable}`);
    }
  });
});
