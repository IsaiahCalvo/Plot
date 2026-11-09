import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { issueWarnings } from "../src/agent/issue-warnings.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { layoutSchedule, schedulePageItems } from "../src/document/set-schedules/layout.ts";
import { systemsWords } from "../src/document/systems-words.ts";

/** Gaps from the lead engineer's Nov 9 walks: Hazlet (paging and clocks, T1 and T2) and Davion (the "(auto)" word). */

let root = "";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
const PICTURE = path.resolve("scripts/demo/demo-aerial.png");
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (job: string): PlotDocument => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
const sheetOf = (job: string, id: string) => docOf(job).sections.flatMap((section) => section.sheets).find((sheet) => sheet.id === id)!;

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-hazlet-walk-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("the Systems Description and plan titles follow the systems on the job (T1)", () => {
  const JOB = "Follow";
  it("fills a blank description from the first Devices, and adds Clocks when clocks go on a paging job", async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "10,8", "--zone", "1");
    expect(systemsWords(docOf(JOB))).toBe("Paging");
    expect(sheetOf(JOB, "B1").titleBlock.systemsDescription).toBe("Paging");
    await ok("sheet", "title", JOB, "B01", "--field", "drawingTitle", "--value", "First Floor - Paging Plan");
    await ok("device", "add", JOB, "--block", "CL", "--sheet", "B01", "--at", "12,8");
    const plan = sheetOf(JOB, "B1");
    expect(plan.titleBlock.systemsDescription).toBe("Paging and Clocks");
    expect(plan.titleBlock.drawingTitle).toBe("First Floor - Paging and Clocks Plan");
    expect(sheetOf(JOB, "A1").titleBlock.systemsDescription).toBe("Paging and Clocks");
  });

  it("goes back when the clocks go, and leaves words he typed his own way", async () => {
    await ok("device", "delete", JOB, "CL-1-01");
    expect(sheetOf(JOB, "B1").titleBlock.systemsDescription).toBe("Paging");
    expect(sheetOf(JOB, "B1").titleBlock.drawingTitle).toBe("First Floor - Paging Plan");
    await ok("sheet", "title", JOB, "B01", "--field", "systemsDescription", "--value", "Paging (PA)");
    await ok("device", "add", JOB, "--block", "CL", "--sheet", "B01", "--at", "12,8");
    expect(sheetOf(JOB, "B1").titleBlock.systemsDescription).toBe("Paging (PA)");
  });
});

describe("a blank Location on a plan that is a picture (T2)", () => {
  it("says at Issue that Plot cannot read the rooms, and prints the building on a job of several", async () => {
    const JOB = "Scan";
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PICTURE, "--fit");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Annex", "--floor", "1");
    await ok("sheet", "plan", JOB, "B02", "--file", PICTURE, "--fit");
    await ok("sheet", "building", JOB, "B01", "--building", "North School");
    await ok("sheet", "building", JOB, "B02", "--building", "South School");
    await ok("device", "add", JOB, "--block", "CL", "--sheet", "B01", "--at", "10,8", "--at", "12,8");
    await ok("device", "add", JOB, "--block", "CL", "--sheet", "B01", "--at", "14,8", "--location", "Gym 101");
    const lines = issueWarnings(docOf(JOB)).filter((line) => /blank Location or Room/.test(line));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("2 Devices on B01");
    expect(lines[0]).toContain("is a picture");
    const shown = (await ok("schedule", "show", JOB, "clocks")) as { groups?: { rows: { cells: Record<string, string> }[] }[]; rows?: { cells: Record<string, string> }[] };
    const rooms = (shown.groups ?? [shown as { rows: { cells: Record<string, string> }[] }]).flatMap((group) => group.rows.map((row) => row.cells.Room));
    expect(rooms.filter((room) => room === "North School")).toHaveLength(2);
    expect(rooms).toContain("Gym 101");
  });
});

describe('"(auto)" on a pick Plot made (Davion walk)', () => {
  it("stays off the words that print, and trails them on the desk", () => {
    const table = { title: "Intrusion Zone Schedule", columns: [{ key: "tag", header: "Point Name", weight: 1 }, { key: "landsOn", header: "Panel/Expander and Input", weight: 1, align: "center" as const }], groups: [{ heading: "", rows: [{ deviceIds: [], cells: ["MS-1-01", "BP-1-01 Z13 (auto)"] }, { deviceIds: [], cells: ["MS-1-02", "BP-1-01 Z14"] }] }] };
    const layout = layoutSchedule(table as never, { w: 15, h: 9 } as never);
    const words = schedulePageItems(layout, 0).flatMap((item) => (item.kind === "text" ? [item] : []));
    const auto = words.find((item) => item.text === "BP-1-01 Z13")!;
    const typed = words.find((item) => item.text === "BP-1-01 Z14")!;
    expect(auto.screenTail).toBe(" (auto)");
    expect(typed.screenTail).toBeUndefined();
    // Both tags sit at the same spot: the mark does not push the printed words off center.
    expect(auto.x).toBeCloseTo(typed.x, 6);
    expect(words.some((item) => item.text.includes("(auto)"))).toBe(false);
  });
});
