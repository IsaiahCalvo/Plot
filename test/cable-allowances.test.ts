import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { ceilingDropFt, parseCableAllowances, runAllowanceFt, withAllowance, withWasteFt } from "../src/document/cable-allowances.ts";
import { parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { cableRunsOf } from "../src/document/set-schedules/cable.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";

/** KAL-856: slack at each end, the drop from the ceiling, the floor height and waste, per job. */

let root = "";
const JOB = "Allow";
async function ok(...argv: string[]): Promise<unknown> {
  const reply = (await runCommand(root, argv)) as { ok: boolean; error?: string; result?: unknown };
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function fails(...argv: string[]): Promise<string> {
  const reply = (await runCommand(root, argv)) as { ok: boolean; error?: string };
  if (reply.ok) throw new Error(`${argv.join(" ")} should fail`);
  return reply.error ?? "";
}
const docOf = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
const feetOf = (name: string): number | null => cableRunsOf(docOf() as never).find((row) => row.device === name)?.feet ?? null;

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-allowances-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("cable allowance arithmetic", () => {
  it("adds nothing on a job that sets none", () => {
    expect(runAllowanceFt({}, "8 ft")).toBe(0);
    expect(ceilingDropFt({}, "8 ft")).toBe(0);
    expect(withWasteFt({}, 1234)).toBe(1234);
  });

  it("drops from the ceiling to the Mount Height, never below zero", () => {
    const host = { cableAllowances: { ceilingFt: 10 } };
    expect(ceilingDropFt(host, "8'-0\"")).toBe(2);
    expect(ceilingDropFt(host, "48")).toBe(6);
    expect(ceilingDropFt(host, "20 ft")).toBe(0);
    expect(ceilingDropFt(host, "")).toBe(0);
  });

  it("rounds a drawn run up to the foot and an estimate to 5 ft", () => {
    const host = { cableAllowances: { closetSlackFt: 12, deviceSlackFt: 1, ceilingFt: 9.5 } };
    // 2 more at the closet, 1 at the Device, 1.5 drop: 4.5.
    expect(runAllowanceFt(host, "8 ft")).toBe(5);
    expect(runAllowanceFt(host, "8 ft", true)).toBe(5);
    expect(runAllowanceFt({ cableAllowances: { closetSlackFt: 5 } }, "")).toBe(-5);
  });

  it("orders the waste on top, to the whole foot", () => {
    expect(withWasteFt({ cableAllowances: { wastePct: 10 } }, 1234)).toBe(1358);
  });

  it("keeps only good values and drops defaults", () => {
    expect(parseCableAllowances({ closetSlackFt: 15, deviceSlackFt: -3, ceilingFt: "9", wastePct: 99 })).toEqual({ cableAllowances: { closetSlackFt: 15 } });
    expect(parseCableAllowances(undefined)).toEqual({});
    expect(withAllowance({ closetSlackFt: 15 }, "closetSlackFt", 10)).toBeUndefined();
    expect(withAllowance(undefined, "floorToFloorFt", 12)).toEqual({ floorToFloorFt: 12 });
  });
});

describe("plot schedule allowances on a job", () => {
  it("moves the Cable Schedule and the Bill of Materials, saves, undoes", async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "scale", JOB, "B01", "--scale", `1" = 20'-0"`);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "2,2");
    await ok("device", "set", JOB, "C-1-01", "--mountHeight", "8 ft");
    // 5 in on paper at 1" = 20' is 100 ft of route.
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "homeRun", "--points", "2,2 7,2", "--to", "MDF", "--devices", "C-1-01", "--only");
    const before = feetOf("C-1-01");
    expect(before).not.toBeNull();
    expect(await ok("schedule", "allowances", JOB)).toMatchObject({ closetSlackFt: 10, deviceSlackFt: 0, ceilingFt: null, floorToFloorFt: 14, wastePct: 0 });

    await ok("schedule", "allowances", JOB, "--closet-slack", "15", "--device-slack", "2", "--ceiling", "10");
    // 5 more at the closet, 2 at the camera, 2 down from a 10 ft ceiling to 8 ft.
    expect(feetOf("C-1-01")).toBe(before! + 9);
    expect(docOf().cableAllowances).toEqual({ closetSlackFt: 15, deviceSlackFt: 2, ceilingFt: 10 });

    // A length typed by hand still wins.
    await ok("device", "set", JOB, "C-1-01", "--cableLength", "300 ft");
    expect(feetOf("C-1-01")).toBe(300);
    await ok("device", "set", JOB, "C-1-01", "--cableLength", "");

    await ok("schedule", "allowances", JOB, "--waste", "10");
    const bom = setScheduleOf(docOf() as never, "bom");
    const cables = bom.groups.find((group) => group.heading === "Cables")?.rows.map((row) => row.cells.join(" | ")) ?? [];
    expect(cables.some((line) => /with 10% extra/.test(line)), cables.join("\n")).toBe(true);

    expect(await fails("schedule", "allowances", JOB, "--ceiling", "200")).toMatch(/from 6 to 60/);
    await ok("schedule", "allowances", JOB, "--closet-slack", "default", "--device-slack", "default", "--ceiling", "off", "--waste", "0");
    expect(docOf().cableAllowances).toBeUndefined();
    expect(feetOf("C-1-01")).toBe(before);
  });

  it("opens an old job with no allowances as before, and round-trips a new one", () => {
    const doc = docOf();
    const again = parsePlot(serializePlot({ ...doc, cableAllowances: { floorToFloorFt: 12, wastePct: 5 } }));
    expect(again.cableAllowances).toEqual({ floorToFloorFt: 12, wastePct: 5 });
    expect(parsePlot(serializePlot(doc)).cableAllowances).toBeUndefined();
  });
});
