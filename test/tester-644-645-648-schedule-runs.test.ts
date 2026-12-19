import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setWarningText } from "../src/document/issue-checks.ts";
import { closetsOf } from "../src/document/links/types.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { backboneFeet } from "../src/document/set-schedules/route-estimate.ts";
import { turnstileBank, type LaneRun } from "../src/document/set-schedules/turnstile-runs.ts";

/**
 * Tester reports from Codex's Plot bug hunt (Dec 1).
 * - #644: one turnstile power supply feeds two lanes, so both lanes' power cables end at one spot. Lane 1 within 75 ft of
 *   the closet and lane 2 past it put Supply 1 in the closet and at the desk at once.
 * - #645: a backbone between plans lined up with `sheet line-up` climbs the job's floor height, not a fixed 14 ft.
 */

const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
let root = "";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const doc = (job: string): PlotDocument => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
const at = (...spots: string[]) => spots.flatMap((spot) => ["--at", spot]);

beforeAll(() => {
  setNightlyForRun(true);
  root = mkdtempSync(path.join(tmpdir(), "plot-t644-"));
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});

describe("one turnstile power supply, one spot (#644)", { timeout: 300_000 }, () => {
  const JOB = "Gates";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "scale", JOB, "B01", "--scale", "1\" = 20'-0\"");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "24,10", "--location", "Storage");
    await ok("block", "add", JOB, "--name", "Turnstile", "--figure", "cardReader", "--category", "Doors", "--prefix", "TS", "--typical", "T1");
    await ok("block", "add", JOB, "--name", "Desk", "--figure", "deskStation", "--category", "Access Control", "--prefix", "DS");
    await ok("device", "add", JOB, "--block", "Turnstile", "--sheet", "B01", ...at("4,4", "4.5,4", "5,4"), "--location", "Lobby");
    await ok("device", "add", JOB, "--block", "Desk", "--sheet", "B01", "--at", "5,6", "--location", "Lobby Desk");
  }, 300_000);

  const power = (feet: readonly number[]) => {
    const plot = doc(JOB);
    const lanes = plot.devices.filter((device) => device.name.startsWith("TS-")).sort((a, b) => a.name.localeCompare(b.name));
    const runsOf = (device: { id: string }): LaneRun[] => {
      const k = lanes.findIndex((lane) => lane.id === device.id);
      return [{ tag: `TS-01-0${k + 1}`, closet: "MDF (Storage)", length: `${feet[k]} ft`, pathway: "Estimate: home run" }];
    };
    return turnstileBank(plot as never, runsOf).rows.filter((row) => /^TSP/.test(row.cells[0]!)).map((row) => ({ end: row.cells[5], supply: row.cells[6], length: row.cells[9] }));
  };

  it("stands the supply at the desk for both lanes when only one lane reaches the closet", () => {
    const rows = power([60, 90, 50]);
    expect(rows[0]!.supply).toBe("Turnstile Power Supply 1");
    expect(rows[1]!.supply).toBe("Turnstile Power Supply 1");
    expect(rows[0]!.end).toBe("Lobby Desk");
    expect(rows[1]!.end).toBe("Lobby Desk");
    // Lane 3 has its own supply, and its run reaches the closet.
    expect(rows[2]).toEqual({ end: "MDF (Storage)", supply: "Turnstile Power Supply 2", length: "50 ft" });
  });

  it("keeps the supply in the closet when both lanes of the pair reach it", () => {
    const rows = power([60, 70, 50]);
    expect(rows.slice(0, 2).map((row) => [row.end, row.length])).toEqual([["MDF (Storage)", "60 ft"], ["MDF (Storage)", "70 ft"]]);
  });

  it("names one supply in two rooms on no row", () => {
    for (const feet of [[60, 90, 50], [90, 60, 80], [60, 70, 50]]) {
      const rows = power(feet);
      const ends = new Map<string, Set<string>>();
      for (const row of rows) ends.set(row.supply!, (ends.get(row.supply!) ?? new Set()).add(row.end!));
      expect([...ends.values()].every((spots) => spots.size === 1)).toBe(true);
    }
  });
});

describe("a lined-up backbone climbs the job's floor height (#645)", { timeout: 300_000 }, () => {
  const JOB = "Tower";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Floor 2", "--floor", "2");
    for (const [sheet, feet] of [["B01", "10'"], ["B02", "20'"]] as const) {
      await ok("sheet", "plan", JOB, sheet, "--file", PLAN, "--page", "1");
      await ok("sheet", "scale", JOB, sheet, "--from", "10,10", "--to", "11,10", "--length", feet, "--snap", "off");
    }
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await ok("closet", "add", JOB, "--floor", "2", "--name", "IDF 2");
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "4,4");
    await ok("closet", "spot", JOB, "IDF 2", "--sheet", "B02", "--at", "14,4");
    await ok("riser", "backbone", "edit", JOB, "--from", "IDF 2", "--cables", "N1");
    await ok("sheet", "line-up", JOB, "B02", "--at", "14,4", "--to", "B01", "--to-at", "12,4");
  }, 300_000);

  const feet = () => {
    const plot = doc(JOB);
    const closet = (name: string) => closetsOf(plot as never).find((one) => one.name === name)!;
    return backboneFeet(plot as never, closet("IDF 2"), closet("MDF"))!;
  };

  it("grows by 16 ft when the floor height goes from 14 to 30 ft", async () => {
    const at14 = feet();
    await ok("schedule", "allowances", JOB, "--floor-height", "30");
    expect(feet()).toBeCloseTo(at14 + 16, 6);
    await ok("schedule", "allowances", JOB, "--floor-height", "14");
    expect(feet()).toBeCloseTo(at14, 6);
  });

  it("Issue names the job's floor height for a home run to another floor", () => {
    const text = setWarningText({ kind: "noLength", sheetId: "B2", number: "B02", tags: ["C-02-01"], closets: ["IDF 2"], deviceId: "d", otherFloor: true, floorFt: 30 });
    expect(text).toContain("Plot adds 30 ft a floor.");
  });
});

describe("elevator network drops by others are not bought (#648)", { timeout: 300_000 }, () => {
  const JOB = "Cabs";
  type Group = { heading?: string; rows: { cells: Record<string, string> }[] };
  const rowsOf = async (kind: string) => {
    const shown = (await ok("schedule", "show", JOB, kind)) as Group & { groups?: Group[] };
    return (shown.groups ?? [shown]).flatMap((g) => g.rows.map((r) => ({ heading: g.heading, ...r.cells })));
  };
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Roof", "--floor", "R");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await ok("closet", "add", JOB, "--floor", "R", "--name", "IDF", "--room", "EMR");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...at("3,4", "4,4"), "--typical", "G1");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "AMAG");
    await ok("panel", "set", JOB, "ACP-1-01", "--elevator-room", "IDF");
  }, 300_000);

  it("drops the elevator controller's network cable from the BOM once its Cable Type is by others", async () => {
    const elevator = (await rowsOf("cable")).filter((row) => row.heading === "Elevator Controllers");
    expect(elevator.length).toBeGreaterThan(0);
    const code = (elevator[0] as Record<string, string>).Cable!;
    expect(code).toBeTruthy();
    expect((await rowsOf("bom")).some((row) => (row as Record<string, string>).Item === code)).toBe(true);
    await ok("cable", "edit", JOB, code, "--by", "others");
    expect((await rowsOf("cable")).filter((row) => row.heading === "Elevator Controllers").length).toBe(elevator.length);
    expect((await rowsOf("bom")).some((row) => (row as Record<string, string>).Item === code)).toBe(false);
  });
});
