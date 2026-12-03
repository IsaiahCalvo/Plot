// Device Status on a renovation (bughunt 14, left 1): New, Existing, Relocate, Remove.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { patchingRowsOf } from "../src/document/patching.ts";
import { issueWarnings } from "../src/agent/issue-warnings.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";

let root = "";
const JOB = "Reno";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function refused(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} should refuse`);
  return reply.error;
}
const docOf = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
type Rows = { rows: { cells: Record<string, string> }[] };
const cells = async (table: string) => {
  const shown = (await ok("schedule", "show", JOB, table)) as Rows & { groups?: Rows[] };
  return (shown.groups ?? [shown]).flatMap((g) => g.rows.map((r) => r.cells));
};
const byName = (name: string) => docOf().devices.find((d) => d.name === name)!;

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-status-"));
  await ok("job", "new", JOB, "--name", JOB);
  await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
  await ok("closet", "add", JOB, "--floor", "1", "--room", "Storage");
  await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "10,8", "--at", "12,8", "--at", "14,8", "--at", "16,8");
  await ok("closet", "land-all", JOB);
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("device status", { timeout: 120000 }, () => {
  it("reads an old job as all New", () => {
    expect(docOf().devices.every((d) => d.status === undefined)).toBe(true);
  });

  it("marks many at once from the command line, one undo step", async () => {
    await ok("device", "status", JOB, "C-1-01", "C-1-02", "existing");
    expect([byName("C-1-01").status, byName("C-1-02").status]).toEqual(["existing", "existing"]);
    await ok("undo", JOB);
    expect(byName("C-1-01").status).toBeUndefined();
    await ok("redo", JOB);
    expect(byName("C-1-02").status).toBe("existing");
  });

  it("refuses words it does not know, and --to without relocate", async () => {
    expect(await refused("device", "status", JOB, "C-1-01", "gone")).toMatch(/new, existing, relocate, remove, future or owner/);
    expect(await refused("device", "status", JOB, "C-1-03", "remove", "--to", "1,1")).toMatch(/relocate/);
  });

  it("keeps the old spot of a relocated Device and moves it to the new one", async () => {
    await ok("device", "status", JOB, "C-1-03", "relocate", "--to", "14,12");
    const d = byName("C-1-03");
    expect(d.movedFrom).toEqual({ xIn: 14, yIn: 8 });
    expect(d.placement.kind === "placed" && [d.placement.xIn, d.placement.yIn]).toEqual([14, 12]);
  });

  it("leaves existing and demolished Devices off cable, BOM and patching; the riser shows existing ones as existing", async () => {
    await ok("device", "status", JOB, "C-1-04", "remove");
    const cable = await cells("cable");
    expect(cable.map((r) => r.From)).toEqual(["C-1-03"]);
    const bom = await cells("bom");
    expect(bom.find((r) => r.Qty && /camera/i.test(r.Description ?? ""))?.Qty ?? bom.find((r) => r.Item !== "Total" && r.Qty === "1")?.Qty).toBe("1");
    const doc = docOf();
    expect(patchingRowsOf(doc).map((r) => r.tag)).toEqual(["C-1-03"]);
    // The riser shows Existing by default (Isaiah, 2026-11-16; closets.ts RISER_STATUS_DEFAULT), never a removed one.
    const riser = buildRiserModel(doc as never);
    expect(riser.groups.flatMap((g) => g.deviceIds).sort()).toEqual([byName("C-1-01").id, byName("C-1-02").id, byName("C-1-03").id].sort());
    expect(riser.groups.find((g) => g.deviceIds.includes(byName("C-1-01").id))!.head).toMatch(/^To Existing /);
  });

  it("marks existing on the Camera Schedule and lists removals on the Demolition List", async () => {
    const cams = await cells("camera");
    expect(cams.map((r) => r["Block Name"])).toEqual(["C-1-01 (Existing)", "C-1-02 (Existing)", "C-1-03"]);
    const demo = await cells("demo");
    expect(demo.map((r) => r["Block Name"])).toEqual(["C-1-04"]);
  });

  it("does not ask to land an existing Device's cable", async () => {
    const issues = issueWarnings(docOf()).join("\n");
    expect(issues).not.toMatch(/C-1-01's|C-1-04's/);
  });

  it("draws a later phase's Device for reference and lists it apart on the BOM", async () => {
    await ok("device", "status", JOB, "C-1-03", "new");
    await ok("device", "status", JOB, "C-1-03", "phase 2");
    expect(byName("C-1-03").status).toBe("future");
    expect(await cells("cable")).toEqual([]);
    const shown = (await ok("schedule", "show", JOB, "bom")) as { groups: { heading: string; rows: { cells: Record<string, string> }[] }[]; total?: unknown };
    const headings = shown.groups.map((g) => g.heading);
    expect(headings).toContain("Future (Phase 2) Blocks, not in this contract");
    const own = shown.groups.filter((g) => !g.heading.startsWith("Future") && g.heading !== "Other Items");
    expect(own.flatMap((g) => g.rows).some((r) => /\bCables?\b/.test(r.cells.Item ?? "") || r.cells.Where?.includes("C-1-03"))).toBe(false);
    const later = shown.groups.find((g) => g.heading.startsWith("Future (Phase 2) Blocks"))!;
    expect(later.rows.map((r) => r.cells.Qty)).toEqual(["1"]);
    const doc = docOf();
    expect(patchingRowsOf(doc).map((r) => r.tag)).toEqual([]);
    expect(buildRiserModel(doc as never).groups.flatMap((g) => g.deviceIds)).not.toContain(byName("C-1-03").id);
    const cams = await cells("camera");
    expect(cams.map((r) => r["Block Name"])).toContain("C-1-03 (Future)");
  });
  it("cables and patches an owner-furnished Device and lists it on the BOM without buying it (Paramus gap 4)", async () => {
    await ok("device", "status", JOB, "C-1-03", "owner");
    expect(byName("C-1-03").status).toBe("owner");
    expect((await cells("cable")).map((r) => r.From)).toEqual(["C-1-03"]);
    expect(patchingRowsOf(docOf()).map((r) => r.tag)).toEqual(["C-1-03"]);
    const shown = (await ok("schedule", "show", JOB, "bom")) as { groups: { heading: string; rows: { cells: Record<string, string> }[] }[] };
    const devices = shown.groups.find((g) => g.heading === "Blocks")!;
    // App words name no company: an engineer's set says "procured by owner ... install" (blind test set 7 jobs 03-04, SJPS bid set); owner OK 2026-12-02.
    expect(devices.rows.map((r) => r.cells.Description)).toEqual([expect.stringMatching(/\(owner furnished, contractor installs\)$/)]);
    expect(shown.groups.find((g) => g.heading === "Parts")?.rows.some((r) => r.cells["Part Number"] === devices.rows[0]!.cells["Part Number"]) ?? false).toBe(false);
  });

  it("changes a Block's figure in place, its Devices keeping their tags (Paramus gap 1)", async () => {
    await ok("block", "add", JOB, "--name", "PTP", "--figure", "repeater");
    await ok("device", "add", JOB, "--block", "PTP", "--sheet", "B01", "--at", "20,8");
    await ok("block", "edit", JOB, "PTP", "--figure", "equipment");
    const doc = docOf();
    expect(doc.stencil.blocks.find((b) => b.name === "PTP")!.figure).toBe("equipment");
    expect(doc.devices.some((d) => d.name === "PTP-1-01")).toBe(true);
    expect(await refused("block", "edit", JOB, "PTP", "--figure", "radio")).toMatch(/A figure is one of/);
  });
});
