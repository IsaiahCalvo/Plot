// Look pass 11 (Nov 10): three Bill of Materials and Power Budget faults the hub read on issued sets.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { panelJob, type PanelHost } from "../src/document/panel-layout/index.ts";
import { batteryBoxes } from "../src/document/panel-layout/build.ts";
import { budgetTable, ESTIMATE_FOOT } from "../src/document/panel-layout/draw-tables.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";

let root = "";
async function ok(...argv: string[]): Promise<unknown> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (job: string): PlotDocument => {
  const file = readdirSync(path.join(root, job)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, job, file), "utf8"));
};
const rows = (job: string): string[] => bomSchedule(docOf(job) as never).groups.flatMap((group) => group.rows.map((row) => row.cells.join(" | ")));

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bom-box-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("look pass 11: the Bill of Materials and the Power Budget", { timeout: 240000 }, () => {
  it("places a lock supply and its batteries in the supply's own box, not the panel", async () => {
    const JOB = "Box";
    await ok("job", "new", JOB, "--name", "Box");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,5");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "8,8", "--door", "101", "--typical", "A3");
    const build = panelJob(docOf(JOB) as unknown as PanelHost).builds[0]!;
    const outside = build.supplies.find((supply) => supply.enclosureTag);
    expect(outside).toBeTruthy();
    expect(batteryBoxes(build)).toContain(outside!.enclosureTag);
    const supply = rows(JOB).find((row) => row.includes(outside!.product.model))!;
    expect(supply.endsWith(outside!.enclosureTag!)).toBe(true);
    const battery = rows(JOB).find((row) => row.includes("BT126"))!;
    expect(battery).toContain(outside!.enclosureTag!);
    expect(battery).not.toContain(build.panel.tag);
  });

  it("keeps a battery with its panel when the supply hangs inside", () => {
    const seven = { model: "BT126" };
    expect(batteryBoxes({ panel: { tag: "ACP-1-01" }, supplies: [], batteries: [seven] } as never)).toEqual(["ACP-1-01"]);
  });

  it("drops a detail Sheet's note pointer from a part's name", async () => {
    const JOB = "Note";
    await ok("job", "new", JOB, "--name", "Note");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "8,8", "--typical", "R7");
    const all = rows(JOB);
    expect(all.some((row) => /Junction Box/.test(row))).toBe(true);
    expect(all.filter((row) => /see note/i.test(row))).toEqual([]);
  });

  it("buys a camera once, on its Devices row, and names a bare junction box (Greenwich PD gaps 2 and 3)", () => {
    const table = bomSchedule(docOf("Note") as never);
    const [devices, parts] = table.groups;
    const camera = devices!.rows.find((row) => row.cells[0] === "R7")!;
    expect(camera.cells[4]).not.toBe("TBD");
    expect(parts!.rows.filter((row) => row.cells[4] === camera.cells[4])).toEqual([]);
    const box = parts!.rows.find((row) => /^Junction Box/.test(row.cells[2]!))!;
    // R7 keys Verkada's own junction box mount, so the bare box is not bought twice (hub job 119 gap 5).
    expect(box.cells.slice(2, 5)).toEqual(["Junction Box Mount", "Verkada", "ACC-MNT-YJBOX-1"]);
    expect(parts!.rows.filter((row) => /Field supplied|TBD/.test(row.cells.join(" ")))).toEqual([]);
  });

  it("prints the starred footnote only under a Power Budget with a starred cell", async () => {
    const JOB = "Box";
    const build = panelJob(docOf(JOB) as unknown as PanelHost).builds[0]!;
    const table = budgetTable(build);
    const starred = table.rows.some((row) => (row[3] ?? "").endsWith("*"));
    expect(table.foot).toBe(starred ? ESTIMATE_FOOT : undefined);
  });
});
