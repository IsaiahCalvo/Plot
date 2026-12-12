import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { RADIO_REACH } from "../src/document/radio-range.ts";
import { pairLocks, jobGateways, isWirelessDoor } from "../src/document/panel-layout/wireless.ts";
import { jobDoors } from "../src/document/panel-layout/doors.ts";
import { coverageGapsOn } from "../src/document/range-checks.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * Blind test set 4 job 01, New Hanover door locks (KAL-612 fixes 59):
 * /mnt/project-files/blind-test-4/01-new-hanover-door-locks/plot-result/gaps.md. Verkada ACCX-HUB-PIM hubs on two
 * cables with a supply each past the first, radio reach across outdoor gaps, pinning a lock to its hub, a desk station
 * with the intercoms, training a site and the takeover row, and five small bugs.
 */

type Row = Record<string, string>;
const root = mkdtempSync(path.join(tmpdir(), "f59-"));
const run = async (...a: string[]): Promise<any> => {
  const reply = await runCommand(root, a);
  if (!reply.ok) throw new Error(`${a.join(" ")}: ${reply.error}`);
  return reply.result;
};
const fail = async (...a: string[]): Promise<string> => {
  const reply = await runCommand(root, a);
  if (reply.ok) throw new Error(`${a.join(" ")} should refuse`);
  return reply.error;
};
const rowsOf = (table: { groups: { rows: { cells: Row }[] }[] }): Row[] => table.groups.flatMap((g) => g.rows).map((row) => row.cells);
const bom = async (job: string) => rowsOf(await run("schedule", "show", job, "bom"));
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
/** A plan picture at 1 in = 10 ft, so reach is judged in feet. */
const plan = async (job: string) => {
  await run("sheet", "plan", job, "B01", "--file", PLAN);
  await run("sheet", "scale", job, "B01", "--from", "1,20", "--to", "11,20", "--length", "100'");
};

/** An AC12 in the IDF, three M18 hubs in three rooms 100 ft apart, two C1 locks by each, on a 1 in = 10 ft plan. */
async function hubJob(job: string, opts: { name?: string } = {}): Promise<void> {
  await run("job", "new", job, "--name", opts.name ?? job);
  await plan(job);
  await run("closet", "add", job, "--floor", "1", "--name", "IDF");
  await run("closet", "spot", job, "IDF", "--sheet", "B01", "--at", "2,5");
  await run("block", "typical", job, "GW", "--typical", "M18");
  await run("block", "typical", job, "CR", "--typical", "C1");
  await run("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "2.2,5", "--model", "AC12", "--location", "IDF");
  for (const [x, room] of [[3, "Room 101"], [13, "Room 116"], [23, "Room 306"]] as const) {
    await run("device", "add", job, "--block", "GW", "--sheet", "B01", "--at", `${x},5`, "--location", room);
    await run("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", `${x - 0.5},7`);
    await run("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", `${x + 0.5},7`);
  }
}

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

describe("Verkada hub power and cable (gap 1)", () => {
  it("runs L7 data hub to hub and E2 power to the first hub only; each next hub takes a supply of its own", async () => {
    await hubJob("H");
    const cable = rowsOf(await run("schedule", "show", "H", "cable"));
    // The first hub on the bus takes both pairs from the panel; the others chain the data and take power where they hang.
    const powered = cable.filter((row) => /^GW-/.test(row.From ?? "") && row.Cable === "E2");
    expect(powered).toHaveLength(3);
    // Each next hub's 12 VDC home-runs to the closet's AL600, one fused output a hub: South River ES design p.1, p.2 (AD400
    // gateways on "12V + RS-485" from the closet AL600); New Hanover SOW Rev B ("18/2 unshielded (12 V power) cable runs
    // between remote PIMs and the AC12"). Owner OK 2026-12-02.
    const local = powered.filter((row) => /^Hub Supply in IDF/.test(row.To ?? ""));
    expect(local).toHaveLength(2);
    for (const row of local) expect(Number.parseFloat(row.Length ?? "")).toBeGreaterThan(15);
    expect(cable.filter((row) => /^GW-/.test(row.From ?? "") && row.Cable === "L7").map((row) => row.To)).toEqual([expect.stringMatching(/^ACP-1-01/), "GW-1-01", "GW-1-02"]);
    // Two hubs past the first, in two rooms: two supplies, not one shared across rooms.
    // Both now on the closet's AL600, one output each, so no AL175ULX by a hub (South River ES; owner OK 2026-12-02).
    expect((await bom("H")).find((row) => row["Part Number"] === "AL175ULX")?.Qty).toBeUndefined();
    expect((await bom("H")).some((row) => row["Part Number"] === "L7")).toBe(false);
    expect(JSON.stringify(await run("typical", "show", "H", "M18"))).toMatch(/18\/2|L7/);
    // The riser carries one E2 home, and labor counts one shielded run a hub (the calculator's C33), not one a cable.
    const riser = await run("riser", "show", "H");
    // Each hub's E2 now home-runs to the closet AL600, one output a hub (South River ES design p.1, p.2; owner OK 2026-12-02).
    expect(riser.groups.find((g: { devices: string[] }) => g.devices.includes("GW-1-02"))?.cables).toBe("(3) L7, (3) E2");
    const labor = (await run("labor", "show", "H")).lines.find((line: { rate: string }) => line.rate === "ac.wire.shielded");
    expect(labor?.qty).toBe(3);
  }, 120_000);

  it("hubs in one room still share one supply (Norwood)", async () => {
    await hubJob("H2");
    await run("device", "set", "H2", "GW-1-02", "GW-1-03", "--location", "Room 116");
    // The one supply they share is the closet's AL600 (South River ES design p.1, p.2; owner OK 2026-12-02).
    expect((await bom("H2")).find((row) => row["Part Number"] === "AL600ULACMCB")?.Qty).toBe("1");
  }, 120_000);
});

describe("pin a lock to its hub (gap 5)", () => {
  it("--hub overrides the nearest hub, none goes back, and it refuses what is no hub or no wireless lock", async () => {
    await hubJob("P");
    const pairs = () => {
      const doc = openJob(root, "P").document as never;
      const locks = jobDoors(doc).filter((door) => isWirelessDoor(door));
      const map = pairLocks(locks, jobGateways(doc), (doc as { sections: { sheets: never[] }[] }).sections.flatMap((s) => s.sheets));
      return Object.fromEntries(locks.map((lock) => [lock.lead.name, map.get(lock.id)?.name]));
    };
    expect(pairs()["CR-1-01"]).toBe("GW-1-01");
    await run("device", "set", "P", "CR-1-01", "--hub", "GW-1-03");
    expect(pairs()["CR-1-01"]).toBe("GW-1-03");
    expect((await run("device", "list", "P")).find((d: { device: string }) => d.device === "CR-1-01").fields.panel).toBe("GW-1-03");
    await run("device", "set", "P", "CR-1-01", "--hub", "none");
    expect(pairs()["CR-1-01"]).toBe("GW-1-01");
    expect(await fail("device", "set", "P", "CR-1-01", "--hub", "ACP-1-01")).toMatch(/no wireless lock gateway or hub/);
    expect(await fail("device", "set", "P", "GW-1-02", "--hub", "GW-1-01")).toMatch(/is no wireless lock/);
  }, 120_000);
});

describe("hub reach (gaps 2 and 6)", () => {
  it("the ACCX-HUB-PIM reaches 200 ft, and gateway place names it, not the Schlage PIM400-485", async () => {
    expect(RADIO_REACH["Verkada ACCX-HUB-PIM"]?.reachFt).toBe(200);
    await run("job", "new", "R", "--name", "R");
    await plan("R");
    await run("block", "typical", "R", "GW", "--typical", "M18");
    await run("block", "typical", "R", "CR", "--typical", "C1");
    for (const x of [3, 4, 5]) await run("device", "add", "R", "--block", "CR", "--sheet", "B01", "--at", `${x},7`);
    const placed = await run("gateway", "place", "R", "--dry-run");
    expect(JSON.stringify(placed)).toContain("ACCX-HUB-PIM");
    expect(JSON.stringify(placed)).not.toContain("PIM400-485");
    await run("device", "add", "R", "--block", "GW", "--sheet", "B01", "--at", "4,5");
    expect((await run("device", "range", "R", "GW-1-01")).coverage.reachFt).toBe(200);
  }, 120_000);

  it("a lock in a modular counts only a hub on its side, and gateway place hangs one out there", async () => {
    await run("job", "new", "M", "--name", "M");
    await plan("M");
    await run("block", "typical", "M", "GW", "--typical", "M18");
    await run("block", "typical", "M", "CR", "--typical", "C1");
    await run("device", "add", "M", "--block", "GW", "--sheet", "B01", "--at", "3,5", "--location", "Corridor 100");
    await run("device", "add", "M", "--block", "CR", "--sheet", "B01", "--at", "4,5", "--location", "Room 101");
    await run("device", "add", "M", "--block", "CR", "--sheet", "B01", "--at", "10,5", "--location", "Modular classroom MC1");
    const doc = openJob(root, "M").document;
    const sheetId = (doc.devices[0]!.placement as { sheetId: string }).sheetId;
    const gaps = coverageGapsOn(doc as never, doc.sections.flatMap((s) => s.sheets).find((s) => s.id === sheetId)!);
    expect(gaps).toEqual([expect.objectContaining({ kind: "lockOutdoors", lock: "CR-1-02", gateway: "GW-1-01" })]);
    const placed = await run("gateway", "place", "M", "--dry-run");
    expect(placed.gateways).toEqual([expect.objectContaining({ locks: ["CR-1-02"], location: expect.stringContaining("Modular") })]);
  }, 120_000);
});

describe("desk station with the intercoms (gap 3)", () => {
  const intercomJob = async (job: string, name: string) => {
    await run("job", "new", job, "--name", name);
    await run("device", "add", job, "--block", "IC", "--sheet", "B01", "--at", "4,5", "--typical", "A9");
  };
  const desk = async (job: string) => (await bom(job)).filter((row) => /^(ACCX-TBL-3|ACCX-TBL-STD-1|LIC-TX-)/.test(row["Part Number"] ?? "")).map((row) => `${row["Part Number"]} x${row.Qty}`);

  it("a school job's Verkada intercom buys an iPad, its stand and a desk station license; off buys none", async () => {
    await intercomJob("S", "Oak Ridge Elementary School");
    expect(await desk("S")).toEqual(["ACCX-TBL-3 x1", "ACCX-TBL-STD-1 x1", "LIC-TX-5Y-CAP x1"]);
    expect((await run("schedule", "desk-stations", "S")).deskStations).toBe("auto");
    await run("schedule", "desk-stations", "S", "off");
    expect(await desk("S")).toEqual([]);
    expect(await fail("schedule", "desk-stations", "S", "maybe")).toMatch(/auto, on or off/);
  }, 120_000);

  it("a job that is no school buys none unless turned on, and a placed desk station stands in for it", async () => {
    await intercomJob("O", "Acme Offices");
    expect(await desk("O")).toEqual([]);
    await run("schedule", "desk-stations", "O", "on");
    expect(await desk("O")).toEqual(["ACCX-TBL-3 x1", "ACCX-TBL-STD-1 x1", "LIC-TX-5Y-CAP x1"]);
    await run("device", "add", "O", "--block", "DS", "--sheet", "B01", "--at", "8,5");
    // The DS Block buys its own iPad (its Block row), stand and license: one of each, not two.
    expect(await desk("O")).toEqual(["ACCX-TBL-3 x1", "ACCX-TBL-STD-1 x1", "LIC-TX-5Y-CAP x1"]);
  }, 120_000);
});

describe("small bugs (gaps 4 and 8)", () => {
  it("a kept wireless lock prints on the BOM with Qty 0, and the Demolition List names the old model", async () => {
    await run("job", "new", "K", "--name", "K");
    await run("block", "typical", "K", "CR", "--typical", "C1");
    await run("device", "add", "K", "--block", "CR", "--sheet", "B01", "--at", "4,5");
    await run("device", "add", "K", "--block", "CR", "--sheet", "B01", "--at", "6,5");
    await run("device", "status", "K", "all", "new", "--keep", "all");
    const row = (await bom("K")).find((cells) => /kept/.test(cells.Description ?? ""));
    expect(row?.Qty).toBe("0");
    await run("device", "add", "K", "--block", "ACP", "--sheet", "B01", "--at", "8,5", "--model", "AC12");
    await run("device", "status", "K", "ACP-1-01", "replace");
    await run("device", "set", "K", "ACP-1-01", "--oldModel", "Old controller X");
    const demo = rowsOf(await run("schedule", "show", "K", "demo"));
    expect(demo.find((cells) => cells["Block Name"] === "ACP-1-01")?.["Block Description"]).toBe("Old controller X");
  }, 120_000);
});

describe("labor (gap 5, Nightly)", () => {
  it("two separate sites train a half day each, and a new controller replacing an old system takes the takeover row", async () => {
    await run("job", "new", "L", "--name", "L");
    await run("sheet", "add", "L", "--section", "B", "--name", "Second School", "--floor", "1");
    for (const [sheet, building] of [["B01", "North ES"], ["B02", "South ES"]] as const) {
      await run("sheet", "building", "L", sheet, "--building", building);
      await run("sheet", "own-site", "L", sheet);
      await run("sheet", "title", "L", sheet, "--field", "site", "--value", building);
      await run("closet", "add", "L", "--floor", "1", "--name", "IDF", "--building", building);
      await run("closet", "spot", "L", `IDF, ${building}`, "--sheet", sheet, "--at", "2,5");
      await run("device", "add", "L", "--block", "ACP", "--sheet", sheet, "--at", "2.2,5", "--model", "AC12", "--location", "IDF");
      await run("device", "add", "L", "--block", "CR", "--sheet", sheet, "--at", "6,5");
    }
    await run("riser", "sites", "L", "separate");
    const lines = async () => Object.fromEntries((await run("labor", "show", "L")).lines.map((line: { rate: string; qty: number }) => [line.rate, line.qty]));
    let by = await lines();
    expect(by["ac.training"]).toBe(2);
    expect(by["ac.system.new"]).toBe(2);
    await run("device", "status", "L", "North ES/ACP-1-01", "South ES/ACP-1-01", "replace");
    by = await lines();
    expect(by["ac.system.existing"]).toBe(2);
    expect(by["ac.system.new"]).toBeUndefined();
  }, 120_000);
});

describe("riser (gap 8)", () => {
  it("an intercom that is its own controller runs its CAT 6 off the switch side, not off the ACP", async () => {
    await run("job", "new", "I", "--name", "I");
    await run("closet", "add", "I", "--floor", "1", "--name", "IDF");
    await run("closet", "spot", "I", "IDF", "--sheet", "B01", "--at", "2,5");
    await run("device", "add", "I", "--block", "ACP", "--sheet", "B01", "--at", "2.2,5", "--model", "AC12", "--location", "IDF");
    await run("device", "add", "I", "--block", "CR", "--sheet", "B01", "--at", "6,5");
    await run("device", "add", "I", "--block", "IC", "--sheet", "B01", "--at", "8,5", "--typical", "A9", "--lockPower", "at door");
    const riser = await run("riser", "show", "I");
    const group = riser.groups.find((g: { devices: string[] }) => g.devices.includes("IC-1-01"));
    expect(group?.side).toBe("left");
    expect(riser.groups.find((g: { devices: string[] }) => g.devices.includes("CR-1-01"))?.side).toBe("right");
  }, 120_000);
});
