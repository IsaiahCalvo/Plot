// Bughunt 18: bughunt 17's left list, then a three-story K-12 addition (docs/ui/build-v4/BUGHUNT-18.md).
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { floorLabel, floorsApart, parseFloor } from "../src/document/floor-label.ts";
import { retitleForFloor } from "../src/document/duplicate.ts";
import { buildRiserModel, type RiserHost } from "../src/document/riser/riser-model.ts";
import { floorName } from "../src/document/riser/riser-words.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";

let root = "";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function fails(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} should have failed`);
  return reply.error;
}
const docOf = (job: string): PlotDocument => {
  const file = readdirSync(path.join(root, job)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, job, file), "utf8"));
};
type Rows = { rows: { cells: Record<string, string> }[]; heading?: string };
const groups = async (job: string, table: string) => {
  const shown = (await ok("schedule", "show", job, table)) as Rows & { groups?: Rows[] };
  return shown.groups ?? [shown];
};
const cells = async (job: string, table: string) => (await groups(job, table)).flatMap((g) => g.rows.map((r) => r.cells));

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bh18-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("bughunt 18: floors below grade", { timeout: 180000 }, () => {
  const JOB = "Garage";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Parking Level P1", "--floor", "P1");
    await ok("sheet", "plan", JOB, "B02", "--file", PLAN);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Parking Level P2", "--floor", "-2");
    await ok("sheet", "plan", JOB, "B03", "--file", PLAN);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "105");
    await ok("closet", "add", JOB, "--floor", "P1", "--name", "IDF P1", "--room", "P1-01");
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "17.9,7.1");
    await ok("closet", "spot", JOB, "IDF P1", "--sheet", "B02", "--at", "17.9,7.1");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "16.2,9.8", "--location", "Lobby");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "17.9,7.6", "--location", "MDF");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "16.2,9.8", "--at", "12,9", "--location", "Garage");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B02", "--at", "16.2,15.9", "--location", "Garage Stair");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B03", "--at", "16.2,9.8", "--location", "Garage");
    await ok("closet", "land-all", JOB);
  }, 180000);

  it("reads P1, Level P1, B1 and -1 as the first level below grade, and refuses 0", async () => {
    expect(parseFloor("P1")).toBe(-1);
    expect(parseFloor("level p2")).toBe(-2);
    expect(parseFloor("B1")).toBe(-1);
    expect(parseFloor("-1")).toBe(-1);
    expect(parseFloor("3")).toBe(3);
    for (const bad of ["0", "P0", "abc", "", "1.5", "-12"]) expect(parseFloor(bad)).toBeNull();
    expect(floorLabel(-1)).toBe("P1");
    expect(floorName(-2)).toBe("Level P2");
    expect(floorsApart(-1, 1)).toBe(1);
    expect(floorsApart(-2, 3)).toBe(4);
    expect(await fails("sheet", "add", JOB, "--section", "B", "--floor", "0")).toContain("P1 for the first level below grade");
    expect(await fails("closet", "add", JOB, "--floor", "abc", "--name", "X")).toContain("P1");
  });

  it("tags the garage's Devices and cables P1 and P2, and titles their schedule groups Level P1", async () => {
    const names = docOf(JOB).devices.map((d) => d.name).sort();
    expect(names).toEqual(expect.arrayContaining(["C-P1-01", "C-P1-02", "C-P2-01", "CR-P1-01", "C-1-01"]));
    const cable = await cells(JOB, "cable");
    const tags = cable.map((row) => row["Cable Tag"]);
    expect(tags).toEqual(expect.arrayContaining(["C-P1-01", "C-P2-01", "CR-D-P1-01", "C-01-01"]));
    expect(tags.join(" ")).not.toMatch(/-00-|--1|-0-/);
    const headings = (await groups(JOB, "cable")).map((g) => g.heading);
    expect(headings).toEqual(["Level P2", "Level P1", "Floor 1", "Backbones"]);
    const camera = await cells(JOB, "camera");
    expect(camera.find((row) => Object.values(row).includes("C-P1-01"))!.Floor).toBe("P1");
  });

  it("draws the riser bottom up with P2 under P1 under the 1st floor, and no floor 0", () => {
    const model = buildRiserModel(docOf(JOB) as unknown as RiserHost);
    expect(model.buildings[0]!.floors).toEqual([1, -1, -2]);
  });

  it("numbers a new Device below grade past a typed tag, and retitles a duplicated Sheet", async () => {
    await ok("device", "add", JOB, "--block", "C", "--floor", "P1", "--tag", "C-P1-07");
    await ok("device", "add", JOB, "--block", "C", "--floor", "P1");
    expect(docOf(JOB).devices.map((d) => d.name)).toContain("C-P1-08");
    expect(retitleForFloor("First Floor Plan", 1, -1)).toBe("Level P1 Plan");
    expect(retitleForFloor("Parking Level P1", -1, -2)).toBe("Parking Level P2");
    expect(retitleForFloor("First Floor Plan", 1, 2)).toBe("Second Floor Plan");
  });
});

describe("bughunt 18: left from bughunt 17", { timeout: 180000 }, () => {
  const JOB = "Office";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Second Floor", "--floor", "2");
    await ok("sheet", "plan", JOB, "B02", "--file", PLAN);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "105");
    await ok("closet", "add", JOB, "--floor", "2", "--name", "IDF 1", "--room", "205");
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "17.9,7.1");
    await ok("closet", "spot", JOB, "IDF 1", "--sheet", "B02", "--at", "17.9,7.1");
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "18.9,7.3", "--location", "Server Room 105", "--zone", "First Floor, Second Floor");
    await ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "18.9,6.8", "--location", "Server Room 105");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "10,10", "--at", "14,10", "--zone", "First Floor");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B02", "--at", "10,10", "--at", "14,10", "--zone", "Second Floor");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "17.9,7.6", "--location", "MDF");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "16.2,15.9", "--door", "100", "--location", "Main Entry");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "16.2,9.8", "--location", "Parking Garage");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "16.2,9.8", "--location", "Open Office");
    await ok("closet", "land-all", JOB);
  }, 180000);

  it("runs no speaker line from a head end with a blank Zone field while an AMP feeds every zone", async () => {
    const rows = await cells(JOB, "cable");
    expect(rows.filter((row) => row.From === "PA-1-01").map((row) => row.Cable)).not.toContain("U1");
    expect(rows.filter((row) => row.From === "AMP-1-01" && row.Cable === "U1")).toHaveLength(2);
  });

  it("numbers a head end and an AMP apart in zone tags when both feed zones", async () => {
    await ok("device", "set", JOB, "PA-1-01", "--zone", "First Floor");
    await ok("device", "set", JOB, "AMP-1-01", "--zone", "Second Floor");
    const rows = await cells(JOB, "cable");
    const tag = (from: string) => rows.find((row) => row.From === from && row.Cable === "U1")!["Cable Tag"];
    expect(tag("AMP-1-01")).toBe("ZN-01-01");
    expect(tag("SPK-2-01")).toBe("ZN-01-01");
    expect(tag("PA-1-01")).toBe("ZN-02-01");
    expect(tag("SPK-1-01")).toBe("ZN-02-01");
    await ok("undo", JOB);
    await ok("undo", JOB);
  });

  it("gives the access panel a port on its closet's switch on the Patching Schedule", async () => {
    const rows = await cells(JOB, "patching");
    const acp = rows.find((row) => row.Tag === "ACP-1-01")!;
    expect(acp.Switch).toBe("SW-MDF");
    expect(acp["Switch port"]).toMatch(/^\d+$/);
    const ports = rows.filter((row) => row.Switch === "SW-MDF").map((row) => row["Switch port"]);
    expect(new Set(ports).size).toBe(ports.length);
    expect(await fails("closet", "land-all", JOB, "MDF")).toContain("wait");
  });

  it("prints Concrete Slab, not Acoustical, for a recessed dome in a parking garage", async () => {
    const rows = await cells(JOB, "camera");
    const ceiling = (location: string) => rows.find((row) => row.Location === location)!["Ceiling Type"];
    expect(ceiling("Parking Garage")).toBe("Concrete Slab");
    expect(ceiling("Open Office")).toBe("Acoustical");
  });
});

describe("bughunt 18: a three-story K-12 addition", { timeout: 240000 }, () => {
  const JOB = "K12";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", "K-12 Addition", "--job-number", "26-180");
    for (const [sheet, floor] of [["B02", "2"], ["B03", "3"]] as const) {
      await ok("sheet", "add", JOB, "--section", "B", "--name", `Floor ${floor} Plan`, "--floor", floor);
      await ok("sheet", "plan", JOB, sheet, "--file", PLAN);
    }
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "120");
    await ok("closet", "add", JOB, "--floor", "2", "--name", "IDF 2", "--room", "220");
    await ok("closet", "add", JOB, "--floor", "3", "--name", "IDF 3", "--room", "320");
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "17.9,7.1");
    await ok("closet", "spot", JOB, "IDF 2", "--sheet", "B02", "--at", "17.9,7.1");
    await ok("closet", "spot", JOB, "IDF 3", "--sheet", "B03", "--at", "17.9,7.1");
    await ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "18.9,6.8", "--location", "MDF");
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "18.9,7.3", "--location", "MDF", "--zone", "1 First Floor, 2 Gym");
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "19.4,7.3", "--location", "MDF", "--zone", "3 Second Floor, 4 Third Floor");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "12,10", "--zone", "1 First Floor");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "7,10", "--at", "11,10", "--zone", "2 Gym", "--typical", "V3");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B02", "--at", "10,10", "--at", "14,10", "--zone", "3 Second Floor", "--typical", "V14");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B03", "--at", "10,10", "--zone", "4 Third Floor", "--typical", "V14");
    await ok("closet", "land-all", JOB);
  }, 240000);

  it("lands a gym horn's line on its zone's amplifier channel", async () => {
    // The zone's line loops speaker to speaker (Specialty Steel gap 3): one run of the zone goes home to the channel,
    // and the AV and Paging Schedule names that channel for every speaker on it.
    const rows = await cells(JOB, "cable");
    const horn = rows.find((row) => row.From === "SPK-1-02" && row.Cable === "U1")!;
    expect(rows.some((row) => row.Cable === "U1" && row.To === "AMP-1-01, Ch 2")).toBe(true);
    expect(horn.To === "AMP-1-01, Ch 2" || /^SPK-/.test(horn.To!)).toBe(true);
    const av = (await cells(JOB, "av")).find((row) => row["Device Name"] === "SPK-1-02")!;
    expect([av["Termination Board"], av["Termination Port"]]).toEqual(["AMP-1-01", "Ch 2"]);
  });

  it("runs a classroom station to its NQ-E7030 bridge port, never an amplifier channel", async () => {
    const rows = await cells(JOB, "cable");
    const station = rows.find((row) => row.From === "SPK-2-01" && row.Cable === "U5")!;
    expect(station.To).toBe("NQ-E7030 Bridge 1, Port 1");
    expect(station["Termination Location"]).toBe("MDF (120)");
    expect(rows.find((row) => row.From === "SPK-3-01" && row.Cable === "U5")!.To).toBe("NQ-E7030 Bridge 1, Port 3");
    const zone3 = (await cells(JOB, "zones")).find((row) => row.Zone === "3")!;
    expect(zone3["Fed By (Amp, Channel)"]).toBe("");
    const warned = setWarnings(docOf(JOB) as never).map((w) => setWarningText(w)).join("\n");
    expect(warned).not.toContain("Feed Zone 3");
    expect(warned).toContain("Take Zone 3 Second Floor and Zone 4 Third Floor off AMP-1-02's Zone field");
  });

  it("draws the stations on the riser to the bridges in the MDF, over the backbone", () => {
    const model = buildRiserModel(docOf(JOB) as unknown as RiserHost);
    const idf2 = model.closets.find((info) => info.closet.name === "IDF 2")!;
    expect(idf2.direct?.find((run) => run.code.includes("U5"))?.lines).toEqual(["To NQ-E7030", "(MDF)"]);
    expect(idf2.onward?.[0]?.closet.name).toBe("MDF");
  });

  it("buys an NQ-E7030 bridge for the classroom stations", async () => {
    const shown = (await ok("schedule", "show", JOB, "bom")) as { groups: Rows[] };
    const head = shown.groups.find((g) => g.heading === "Head End")!.rows.map((r) => r.cells);
    const bridge = head.find((row) => row["Part Number"] === "NQ-E7030")!;
    expect(bridge.Qty).toBe("1");
    expect(bridge.Where).toContain("PA-1-01");
  });

  it("runs no LENS input line from the head end on a job with no LENS", async () => {
    const rows = await cells(JOB, "cable");
    expect(rows.filter((row) => row.From === "PA-1-01").map((row) => row.To).join(" ")).not.toContain("LENS");
  });
});
