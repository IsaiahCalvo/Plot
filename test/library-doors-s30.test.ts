// Library door Typicals from the ClickUp rebuilds (S6 ButterflyMX, S30-4 TD33, S27 reader only) and a per-door Lock Model (S30-15).
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

let root = "";
const JOB = "Doors";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
type Group = { heading: string; rows: { cells: Record<string, string> }[] };
const bom = async (heading: string) => ((await ok("schedule", "show", JOB, "bom")) as { groups: Group[] }).groups.find((g) => g.heading === heading)?.rows.map((r) => r.cells) ?? [];

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-doors-"));
  await ok("job", "new", JOB, "--name", JOB);
  await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
  await ok("closet", "add", JOB, "--floor", "1", "--room", "Storage");
  await ok("device", "add", JOB, "--block", "IC", "--sheet", "B01", "--at", "8,8", "--typical", "A11");
  await ok("device", "add", JOB, "--block", "IC", "--sheet", "B01", "--at", "12,8", "--typical", "A12");
  await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "16,8", "--typical", "A13");
  await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "10,12", "--at", "12,12", "--typical", "A8");
  await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,10");
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("library door Typicals A11, A12, A13", { timeout: 120000 }, () => {
  it("pass the circuit and drawing checks", async () => {
    const checked = (await ok("check", JOB, "A11", "A12", "A13")) as { pass: boolean; failing: unknown[] };
    expect(checked.failing).toEqual([]);
    expect(checked.pass).toBe(true);
  });

  it("buy the TD33, the ButterflyMX and a reader with no lock", async () => {
    const devices = await bom("Blocks");
    expect(devices.find((r) => r.Item === "A11")?.["Part Number"]).toBe("TD33");
    expect(devices.find((r) => r.Item === "A12")?.Manufacturer).toBe("ButterflyMX");
    const a13 = (await bom("Parts")).filter((r) => (r.Item ?? "").split(", ").includes("A13"));
    // The reader names the Device and is bought on its Devices row, not again under Parts (Greenwich PD gap 2);
    // its AD34 takes the back plate Verkada sells apart (KAL-699 gap 10).
    expect(a13.map((r) => r.Description).sort()).toEqual(["AD34 Single Gang Anodized Aluminum Backplate", "Junction Box (by others)"]);
    expect(devices.find((r) => r.Item === "A13")?.["Part Number"]).toBeTruthy();
  });
});

describe("a door's own Lock Model", { timeout: 120000 }, () => {
  it("buys the typed lock for that door and the Typical's for the rest", async () => {
    await ok("device", "set", JOB, "CR-1-03", "--lockModel", "Von Duprin 6400-32D");
    const strikes = (await bom("Parts")).filter((r) => r.Item === "A8" && /strike/i.test(r.Description ?? ""));
    // The typed lock is bought (job 136 gap 2), so it sorts ahead of the Typical's by-others strike.
    expect(strikes.map((r) => [r.Manufacturer, r["Part Number"], r.Qty])).toEqual([
      ["Von Duprin", "6400-32D", "1"],
      ["", "", "1"],
    ]);
  });
});
