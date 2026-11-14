import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-129-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]) => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r; };
const docOf = (job: string) => parsePlot(readFileSync(path.join(root, job, readdirSync(path.join(root, job)).find((n) => n.endsWith(".plt"))!), "utf8"));

/** ClickUp rebuild job 129 (Hardyston): an in and an out reader typed with one Door name are one door. */
describe("rebuild gap 129-1: two readers at one door buy one door license", () => {
  it("counts the second reader at the same door as its exit reader", async () => {
    const job = "Pair";
    await ok("job", "new", job, "--name", job);
    await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "4,8", "--door", "AC-1-2", "--typical", "A6");
    await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "4.4,8", "--door", "AC-1-2", "--typical", "A6", "--location", "door AC-1-2 (DR, exit reader)");
    await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "9,8", "--door", "AC-1-3", "--typical", "A6");
    const rows = bomSchedule(docOf(job) as never).groups.flatMap((g) => g.rows.map((r) => r.cells as string[]));
    const lic = rows.find((r) => /^LIC-AC/.test(r[4] ?? ""));
    expect(lic?.[5]).toBe("2");
  }, 60_000);
});
